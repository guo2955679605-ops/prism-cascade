import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_COLORS,
  BOARD_SIZE,
  BadgeId,
  ConsumableId,
  GameState,
  GemColor,
  MAX_CONSUMABLES,
  PersistedRecords,
  TurnResolutionResult
} from './engine/types';
import {
  COLOR_META,
  CONSUMABLE_MAP,
  RELIC_MAP,
  getStageSpec
} from './engine/catalog';
import {
  applyGravityAndRefill,
  canSwapCells,
  cloneBoard,
  countBoardColors,
  countMonoliths,
  findBestHintMove,
  findMatchGroups,
  getActiveColors,
  getDominantColor,
  shuffleBoardSafely
} from './engine/board';
import { TurnAction, resolveTurn } from './engine/resolver';
import {
  advanceToNextStage,
  buildStageClearSummary,
  generateDraftOptions,
  generateShopOffer,
  getRelicSellValue,
  loadActiveRun,
  loadRecords,
  nextInstanceId,
  pickBannedColor,
  pickBossForAnte,
  removeColorFromPool,
  saveActiveRun,
  saveRecords,
  startNewRun,
  tiltColorPool
} from './engine/run';
import { sfx } from './audio/sfx';
import { BoardFxHandle } from './fx/BoardFxCanvas';
import { ActiveConsumableMode, GameBoard } from './components/GameBoard';
import { RelicLiveStatus, RelicTray } from './components/RelicTray';
import { TurnScoreMeter } from './components/TurnScoreMeter';
import { ColorPoolModal } from './components/ColorPoolModal';
import { DraftOverlay } from './components/DraftOverlay';
import { ShopOverlay } from './components/ShopOverlay';
import { StartScreen } from './components/StartScreen';
import { RunEndModal, StageClearModal } from './components/EndModal';
import {
  FastForward,
  Home,
  Lightbulb,
  Palette,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeRelicLiveStatus(
  game: GameState,
  board: GameState['board']
): Record<string, RelicLiveStatus> {
  const map: Record<string, RelicLiveStatus> = {};
  const isBossStage = game.stageInAnte === 3;
  const emptySlots = Math.max(0, game.maxRelicSlots - game.relics.length);
  const boardCounts = countBoardColors(board);
  const missingOnBoard = ALL_COLORS.filter((c) => boardCounts[c] === 0).length;

  for (const r of game.relics) {
    switch (r.defId) {
      case 'opening_finale':
        if (game.movesTakenThisStage === 0) {
          map[r.defId] = { label: '首步×1.4', ready: true };
        } else if (game.movesLeft === 1) {
          map[r.defId] = { label: '末步×1.4', ready: true };
        }
        break;
      case 'last_stand':
        if (game.movesLeft <= 4) {
          map[r.defId] = { label: '就绪×1.6', ready: true };
        }
        break;
      case 'boss_slayer':
        if (isBossStage) {
          map[r.defId] = { label: '生效×1.45', ready: true };
        }
        break;
      case 'blood_coin':
        if (game.gold >= 2) {
          map[r.defId] = { label: '-2G×1.55', ready: true };
        } else {
          map[r.defId] = { label: '缺金币', ready: false };
        }
        break;
      case 'compound_vault': {
        const tens = Math.floor(game.gold / 10);
        if (tens > 0) {
          const factor = 1 + Math.min(1.2, tens * 0.15);
          map[r.defId] = { label: `×${factor.toFixed(2)}`, ready: true };
        }
        break;
      }
      case 'subtractive_prism': {
        const rem = game.colorPool.removedColors.length;
        if (rem > 0) {
          map[r.defId] = {
            label: `×${Math.pow(1.35, rem).toFixed(2)}`,
            ready: true
          };
        }
        break;
      }
      case 'absolute_zero':
        if (missingOnBoard > 0) {
          map[r.defId] = {
            label: `×${Math.pow(1.3, missingOnBoard).toFixed(2)}`,
            ready: true
          };
        }
        break;
      case 'minimalist_seal':
        if (emptySlots > 0) {
          map[r.defId] = {
            label: `×${Math.pow(1.25, emptySlots).toFixed(2)}`,
            ready: true
          };
        }
        break;
      case 'perpetual_tempo':
        map[r.defId] = {
          label: `回步 ${game.comboMovesRestoredThisStage}/2`,
          ready: game.comboMovesRestoredThisStage < 2
        };
        break;
    }
  }
  return map;
}

export default function App() {
  const [records, setRecords] = useState<PersistedRecords>(() => loadRecords());
  const [savedRun, setSavedRun] = useState<GameState | null>(() => loadActiveRun());
  const [game, setGame] = useState<GameState | null>(null);
  const [displayBoard, setDisplayBoard] = useState<GameState['board'] | null>(
    null
  );
  const [isAnimating, setIsAnimating] = useState(false);
  const [liveChips, setLiveChips] = useState(0);
  const [liveMult, setLiveMult] = useState(1);
  const [liveCombo, setLiveCombo] = useState(0);
  const [isSlamming, setIsSlamming] = useState(false);
  const [activeRelicId, setActiveRelicId] = useState<string | undefined>();
  const [activeRelicBadge, setActiveRelicBadge] = useState<string | undefined>();
  const [shakeLevel, setShakeLevel] = useState(0);
  const [fastMode, setFastMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showColorPool, setShowColorPool] = useState(false);
  const [activeConsumable, setActiveConsumable] =
    useState<ActiveConsumableMode | null>(null);
  const [hintMove, setHintMove] = useState<{
    r1: number;
    c1: number;
    r2: number;
    c2: number;
  } | null>(null);
  const [activityTick, setActivityTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const fxRef = useRef<BoardFxHandle>(null);
  const animTokenRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auto-save active run to localStorage after every settled state update
  useEffect(() => {
    if (!game || isAnimating) return;
    if (game.phase === 'gameover') {
      saveActiveRun(null);
      setSavedRun(null);
    } else {
      saveActiveRun(game);
      setSavedRun(game);
    }
  }, [game, isAnimating]);

  // Idle smart move hint after 6.5 seconds of inactivity during playing phase
  useEffect(() => {
    setHintMove(null);
    if (!game || game.phase !== 'playing' || isAnimating || activeConsumable) {
      return;
    }
    const timer = window.setTimeout(() => {
      const best = findBestHintMove(game.board);
      if (best) setHintMove(best);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [game, isAnimating, activeConsumable, activityTick]);

  const syncRecords = useCallback(
    (update: Partial<PersistedRecords>, relicIds: string[] = []) => {
      setRecords((prev) => saveRecords(prev, update, relicIds));
    },
    []
  );

  const handleStartRun = (badgeId: BadgeId) => {
    sfx.unlock();
    sfx.playSelect();
    animTokenRef.current += 1;
    const fresh = startNewRun(badgeId);
    setGame(fresh);
    setDisplayBoard(fresh.board);
    setIsAnimating(false);
    setLiveChips(0);
    setLiveMult(1);
    setLiveCombo(0);
    setHintMove(null);
    setActiveConsumable(null);
    syncRecords(
      { highestStage: 1 },
      fresh.relics.map((r) => r.defId)
    );
  };

  const handleResumeRun = () => {
    if (!savedRun) return;
    sfx.unlock();
    sfx.playSelect();
    animTokenRef.current += 1;
    setGame(savedRun);
    setDisplayBoard(savedRun.board);
    setIsAnimating(false);
    setLiveChips(0);
    setLiveMult(1);
    setLiveCombo(0);
    setHintMove(null);
    setActiveConsumable(null);
    showToast(`已恢复第 ${savedRun.stageNumber} 关对局进度`);
  };

  const handleQuitToMenu = () => {
    animTokenRef.current += 1;
    setIsAnimating(false);
    setActiveConsumable(null);
    setHintMove(null);
    if (game && game.phase !== 'gameover') {
      saveActiveRun(game);
      setSavedRun(game);
    }
    setGame(null);
    setDisplayBoard(null);
  };

  const handleManualHint = () => {
    if (!game || game.phase !== 'playing' || isAnimating) return;
    sfx.playSelect();
    const best = findBestHintMove(game.board);
    if (best) {
      setHintMove(best);
    } else {
      showToast('当前无可用提示');
    }
  };

  const enterShopWithBossPreview = (stateBeforeShop: GameState): GameState => {
    const nextSpec = getStageSpec(
      stateBeforeShop.stageNumber + 1,
      stateBeforeShop.badgeId
    );
    const isEnteringNewAnte = nextSpec.ante > stateBeforeShop.ante;
    const nextAnteBossId = isEnteringNewAnte
      ? stateBeforeShop.nextAnteBossId ??
        pickBossForAnte(nextSpec.ante, stateBeforeShop.anteBossId)
      : undefined;
    const nextAnteBossBannedColor = isEnteringNewAnte
      ? stateBeforeShop.nextAnteBossBannedColor ??
        pickBannedColor(stateBeforeShop.colorPool)
      : undefined;

    const prepared: GameState = {
      ...stateBeforeShop,
      nextAnteBossId,
      nextAnteBossBannedColor
    };
    return {
      ...prepared,
      phase: 'shop',
      shop: generateShopOffer(prepared)
    };
  };

  const runTurnAnimation = useCallback(
    async (
      currentState: GameState,
      result: TurnResolutionResult,
      isMoveAction: boolean,
      consumedInstanceId?: string
    ) => {
      const token = ++animTokenRef.current;
      setIsAnimating(true);
      setActiveConsumable(null);
      setHintMove(null);
      setLiveChips(0);
      setLiveMult(1);
      setLiveCombo(0);

      let relicStep = 0;
      const speed = fastMode ? 0.52 : 1;

      for (const frame of result.frames) {
        if (animTokenRef.current !== token) return;
        setDisplayBoard(frame.board);
        setLiveChips(frame.chips);
        setLiveMult(frame.mult);
        setLiveCombo(frame.combo);
        setIsSlamming(Boolean(frame.isSlamFrame));
        setActiveRelicId(frame.activeRelicId);
        setActiveRelicBadge(frame.activeRelicBadge);

        if (frame.fx.length > 0) {
          fxRef.current?.emit(frame.fx);
          const shakeEv = frame.fx.find((e) => e.type === 'shake');
          if (shakeEv?.intensity) {
            setShakeLevel(shakeEv.intensity);
            window.setTimeout(() => setShakeLevel(0), 210);
          }
        }

        if (frame.sfx === 'match') sfx.playMatch(frame.combo);
        else if (frame.sfx === 'bomb') sfx.playBomb();
        else if (frame.sfx === 'lightning') sfx.playLightning();
        else if (frame.sfx === 'relic') {
          sfx.playRelic(relicStep++);
        } else if (frame.sfx === 'overload') sfx.playOverload();
        else if (frame.sfx === 'ice') sfx.playIce();
        else if (frame.sfx === 'gold') sfx.playCoin();
        else if (frame.sfx === 'slam') sfx.playSlam(result.finalTurnScore);

        await sleep(Math.max(70, Math.round(frame.durationMs * speed)));
      }

      if (animTokenRef.current !== token) return;

      setActiveRelicId(undefined);
      setActiveRelicBadge(undefined);
      setIsSlamming(false);

      const newScore = currentState.score + result.finalTurnScore;
      const newGold = Math.max(
        0,
        currentState.gold + result.goldEarnedInTurn - result.goldSpentInTurn
      );
      const baseMovesAfter = isMoveAction
        ? currentState.movesLeft - 1
        : currentState.movesLeft;
      const newMovesLeft = Math.max(
        0,
        baseMovesAfter + result.movesRestoredInTurn
      );
      const newMovesTaken = isMoveAction
        ? currentState.movesTakenThisStage + 1
        : currentState.movesTakenThisStage;
      const newComboRestored =
        currentState.comboMovesRestoredThisStage + result.movesRestoredInTurn;

      const updatedConsumables = consumedInstanceId
        ? currentState.consumables.filter(
            (c) => c.instanceId !== consumedInstanceId
          )
        : currentState.consumables;

      const updatedStats = {
        ...currentState.stats,
        totalScore: currentState.stats.totalScore + result.finalTurnScore,
        bestTurnScore: Math.max(
          currentState.stats.bestTurnScore,
          result.finalTurnScore
        ),
        maxCombo: Math.max(currentState.stats.maxCombo, result.maxComboReached),
        goldEarnedTotal:
          currentState.stats.goldEarnedTotal + result.goldEarnedInTurn
      };

      let nextState: GameState = {
        ...currentState,
        board: result.finalBoard,
        score: newScore,
        gold: newGold,
        movesLeft: newMovesLeft,
        movesTakenThisStage: newMovesTaken,
        comboMovesRestoredThisStage: newComboRestored,
        consumables: updatedConsumables,
        stats: updatedStats
      };

      if (newScore >= currentState.targetScore) {
        const summary = buildStageClearSummary(nextState);
        sfx.playVictory();
        nextState = {
          ...nextState,
          phase: 'stage_clear',
          score: summary.finalScore,
          gold: nextState.gold + summary.totalGoldEarned,
          maxRelicSlots: summary.slotUnlocked
            ? nextState.maxRelicSlots + 1
            : nextState.maxRelicSlots,
          clearSummary: summary,
          stats: {
            ...nextState.stats,
            totalScore:
              nextState.stats.totalScore + summary.eleganceScoreBonus,
            stagesCleared: nextState.stats.stagesCleared + 1,
            goldEarnedTotal:
              nextState.stats.goldEarnedTotal + summary.totalGoldEarned
          }
        };
        syncRecords(
          {
            bestTotalScore: nextState.stats.totalScore,
            bestSingleTurn: nextState.stats.bestTurnScore,
            highestStage: nextState.stageNumber,
            victories: summary.isRunVictory ? 1 : 0
          },
          nextState.relics.map((r) => r.defId)
        );
      } else if (newMovesLeft <= 0) {
        sfx.playInvalid();
        nextState = {
          ...nextState,
          phase: 'gameover'
        };
        syncRecords(
          {
            bestTotalScore: nextState.stats.totalScore,
            bestSingleTurn: nextState.stats.bestTurnScore,
            highestStage: nextState.stageNumber
          },
          nextState.relics.map((r) => r.defId)
        );
      } else {
        syncRecords({
          bestTotalScore: nextState.stats.totalScore,
          bestSingleTurn: nextState.stats.bestTurnScore
        });
      }

      setDisplayBoard(result.finalBoard);
      setGame(nextState);
      setIsAnimating(false);
    },
    [fastMode, syncRecords]
  );

  const executeTurn = useCallback(
    (
      action: TurnAction,
      isMoveAction: boolean,
      boardOverride?: GameState['board'],
      consumedInstanceId?: string
    ) => {
      if (!game || game.phase !== 'playing' || isAnimating) return;
      const spec = getStageSpec(game.stageNumber, game.badgeId);

      const result = resolveTurn(
        {
          board: boardOverride ?? game.board,
          colorPool: game.colorPool,
          relics: game.relics,
          maxRelicSlots: game.maxRelicSlots,
          gold: game.gold,
          isBoss: spec.isBoss,
          bossId: game.anteBossId,
          bossBannedColor: game.anteBossBannedColor,
          movesTakenThisStage: isMoveAction
            ? game.movesTakenThisStage + 1
            : game.movesTakenThisStage,
          movesLeftAfter: isMoveAction ? game.movesLeft - 1 : game.movesLeft,
          comboMovesRestoredThisStage: game.comboMovesRestoredThisStage,
          isMoveAction,
          currentStageScore: game.score,
          targetScore: game.targetScore
        },
        action
      );

      runTurnAnimation(game, result, isMoveAction, consumedInstanceId);
    },
    [game, isAnimating, runTurnAnimation]
  );

  const handleSwap = (r1: number, c1: number, r2: number, c2: number) => {
    if (!game || isAnimating) return;
    if (!canSwapCells(game.board, r1, c1, r2, c2)) {
      sfx.playInvalid();
      setShakeLevel(3);
      window.setTimeout(() => setShakeLevel(0), 160);
      return;
    }
    executeTurn({ type: 'swap', r1, c1, r2, c2 }, true);
  };

  const handleDetonateBomb = (row: number, col: number) => {
    if (!game || isAnimating) return;
    if (game.board[row][col].special !== 'bomb') return;
    executeTurn({ type: 'detonate_bomb', row, col }, true);
  };

  // ==================== Consumables ====================
  const handleArmConsumable = (instanceId: string, defId: ConsumableId) => {
    if (!game || isAnimating) return;
    sfx.unlock();

    if (activeConsumable?.instanceId === instanceId) {
      setActiveConsumable(null);
      return;
    }

    if (defId === 'quantum_shuffle') {
      const shuffled = shuffleBoardSafely(game.board, game.colorPool);
      sfx.playSwap();
      fxRef.current?.emit([
        { type: 'banner', color: '#c084fc', text: '🔀 量子洗牌!' }
      ]);
      const next: GameState = {
        ...game,
        board: shuffled,
        consumables: game.consumables.filter((c) => c.instanceId !== instanceId)
      };
      setGame(next);
      setDisplayBoard(shuffled);
      return;
    }

    if (defId === 'assimilate_potion') {
      const counts = countBoardColors(game.board);
      const mainColor = getDominantColor(game.colorPool);
      const candidates = ALL_COLORS.filter(
        (c) => c !== mainColor && counts[c] > 0
      );
      if (candidates.length === 0) {
        showToast('棋盘上已经没有其他杂色可同化！');
        return;
      }
      candidates.sort((a, b) => counts[a] - counts[b]);
      const leastColor = candidates[0];
      const nextBoard = cloneBoard(game.board);
      let changed = 0;
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (nextBoard[r][c].color === leastColor && !nextBoard[r][c].isMonolith) {
            nextBoard[r][c].color = mainColor;
            nextBoard[r][c].justTransformed = true;
            changed++;
          }
        }
      }
      sfx.playRelic(2);
      fxRef.current?.emit([
        {
          type: 'banner',
          color: COLOR_META[mainColor].hex,
          text: `⚗️ 同化 ${changed} 颗${COLOR_META[leastColor].shortName}→${COLOR_META[mainColor].shortName}!`
        }
      ]);
      if (findMatchGroups(nextBoard).length > 0) {
        executeTurn({ type: 'free_resolve' }, false, nextBoard, instanceId);
      } else {
        const next: GameState = {
          ...game,
          board: nextBoard,
          consumables: game.consumables.filter(
            (c) => c.instanceId !== instanceId
          )
        };
        setGame(next);
        setDisplayBoard(nextBoard);
      }
      return;
    }

    sfx.playSelect();
    setActiveConsumable({
      instanceId,
      defId,
      paintColor: defId === 'paint_brush' ? getDominantColor(game.colorPool) : undefined
    });
  };

  const handleConsumableCellClick = (row: number, col: number) => {
    if (!game || !activeConsumable || isAnimating) return;
    const { instanceId, defId, paintColor } = activeConsumable;

    if (defId === 'mini_bomb') {
      executeTurn({ type: 'mini_bomb', row, col }, false, undefined, instanceId);
      return;
    }

    if (defId === 'paint_brush') {
      const targetColor = paintColor ?? getDominantColor(game.colorPool);
      const nextBoard = cloneBoard(game.board);
      for (let r = Math.max(0, row - 1); r <= Math.min(BOARD_SIZE - 1, row + 1); r++) {
        for (let c = Math.max(0, col - 1); c <= Math.min(BOARD_SIZE - 1, col + 1); c++) {
          if (!nextBoard[r][c].isMonolith) {
            nextBoard[r][c].color = targetColor;
            nextBoard[r][c].justTransformed = true;
          }
        }
      }
      sfx.playRelic(1);
      fxRef.current?.emit([
        {
          type: 'popup',
          row,
          col,
          color: COLOR_META[targetColor].hex,
          text: `🖌️ 染成${COLOR_META[targetColor].shortName}!`
        }
      ]);
      setActiveConsumable(null);
      if (findMatchGroups(nextBoard).length > 0) {
        executeTurn(
          { type: 'free_resolve', preferredCells: [{ row, col }] },
          false,
          nextBoard,
          instanceId
        );
      } else {
        const next: GameState = {
          ...game,
          board: nextBoard,
          consumables: game.consumables.filter((c) => c.instanceId !== instanceId)
        };
        setGame(next);
        setDisplayBoard(nextBoard);
      }
      return;
    }

    if (defId === 'break_laser') {
      const nextBoard = cloneBoard(game.board);
      const clicked = nextBoard[row][col];
      setActiveConsumable(null);

      if (clicked.isMonolith) {
        const cleared = new Set([`${row},${col}`]);
        const dropped = applyGravityAndRefill(
          nextBoard,
          cleared,
          game.colorPool,
          new Map()
        );
        sfx.playLightning();
        fxRef.current?.emit([
          { type: 'monolith_break', row, col, color: '#e879f9' },
          { type: 'popup', row, col, color: '#e879f9', text: '🔦 石碑粉碎!' }
        ]);
        if (findMatchGroups(dropped).length > 0) {
          executeTurn({ type: 'free_resolve' }, false, dropped, instanceId);
        } else {
          setGame({
            ...game,
            board: dropped,
            consumables: game.consumables.filter(
              (c) => c.instanceId !== instanceId
            )
          });
          setDisplayBoard(dropped);
        }
        return;
      }

      let unfrozen = 0;
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (nextBoard[r][c].isFrozen) {
            nextBoard[r][c].isFrozen = false;
            unfrozen++;
          }
        }
      }
      if (unfrozen > 0) {
        sfx.playIce();
        fxRef.current?.emit([
          {
            type: 'banner',
            color: '#7dd3fc',
            text: `🔦 解除全盘 ${unfrozen} 处冰冻!`
          }
        ]);
        setGame({
          ...game,
          board: nextBoard,
          consumables: game.consumables.filter((c) => c.instanceId !== instanceId)
        });
        setDisplayBoard(nextBoard);
      } else {
        const cleared = new Set([`${row},${col}`]);
        const dropped = applyGravityAndRefill(
          nextBoard,
          cleared,
          game.colorPool,
          new Map()
        );
        sfx.playLightning();
        fxRef.current?.emit([
          { type: 'burst', row, col, color: '#38bdf8' },
          { type: 'popup', row, col, color: '#38bdf8', text: '🔦 单格汽化!' }
        ]);
        if (findMatchGroups(dropped).length > 0) {
          executeTurn({ type: 'free_resolve' }, false, dropped, instanceId);
        } else {
          setGame({
            ...game,
            board: dropped,
            consumables: game.consumables.filter(
              (c) => c.instanceId !== instanceId
            )
          });
          setDisplayBoard(dropped);
        }
      }
    }
  };

  const handlePolarGloveSwap = (
    r1: number,
    c1: number,
    r2: number,
    c2: number
  ) => {
    if (!game || !activeConsumable || isAnimating) return;
    if (!canSwapCells(game.board, r1, c1, r2, c2, true)) {
      sfx.playInvalid();
      return;
    }
    const instanceId = activeConsumable.instanceId;
    setActiveConsumable(null);

    const nextBoard = cloneBoard(game.board);
    const t1 = nextBoard[r1][c1];
    const t2 = nextBoard[r2][c2];
    nextBoard[r1][c1] = { ...t2, row: r1, col: c1 };
    nextBoard[r2][c2] = { ...t1, row: r2, col: c2 };

    if (
      t1.special === 'bomb' ||
      t2.special === 'bomb' ||
      findMatchGroups(nextBoard).length > 0
    ) {
      executeTurn(
        { type: 'swap', r1, c1, r2, c2 },
        false,
        game.board,
        instanceId
      );
    } else {
      fxRef.current?.emit([
        { type: 'popup', row: r2, col: c2, color: '#38bdf8', text: '🧤 强制换位!' }
      ]);
      setGame({
        ...game,
        board: nextBoard,
        consumables: game.consumables.filter((c) => c.instanceId !== instanceId)
      });
      setDisplayBoard(nextBoard);
    }
  };

  // ==================== Relic Management ====================
  const handleMoveRelic = (fromIndex: number, toIndex: number) => {
    if (!game || isAnimating) return;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= game.relics.length ||
      toIndex >= game.relics.length
    ) {
      return;
    }
    const copy = [...game.relics];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    sfx.playSelect();
    setGame({ ...game, relics: copy });
  };

  const handleSellRelic = (instanceId: string) => {
    if (!game || isAnimating) return;
    const target = game.relics.find((r) => r.instanceId === instanceId);
    if (!target) return;
    const val = getRelicSellValue(target.defId);
    sfx.playCoin();
    showToast(`卖出「${RELIC_MAP[target.defId]?.name}」，获得 +${val}G`);
    setGame({
      ...game,
      gold: game.gold + val,
      relics: game.relics.filter((r) => r.instanceId !== instanceId)
    });
  };

  // ==================== Stage Clear / Draft / Shop ====================
  const handleProceedFromClear = () => {
    if (!game || !game.clearSummary) return;
    sfx.playSelect();
    if (game.clearSummary.isRunVictory) {
      setGame({ ...game, phase: 'victory' });
      return;
    }
    const draftOptions = generateDraftOptions(
      game.relics,
      game.ante,
      game.clearSummary.isBoss
    );
    setGame({
      ...game,
      phase: 'draft',
      draftOptions,
      draftRerollUsed: false
    });
  };

  const handleEnterEndless = () => {
    if (!game) return;
    sfx.playSelect();
    const draftOptions = generateDraftOptions(game.relics, game.ante, true);
    setGame({
      ...game,
      isEndless: true,
      phase: 'draft',
      draftOptions,
      draftRerollUsed: false
    });
  };

  const handleSelectDraftRelic = (defId: string) => {
    if (!game) return;
    sfx.playRelic(2);
    const updatedRelics = [
      ...game.relics,
      { instanceId: nextInstanceId('rel'), defId }
    ];
    syncRecords({}, [defId]);
    setGame(
      enterShopWithBossPreview({
        ...game,
        relics: updatedRelics
      })
    );
  };

  // Atomic sell + acquire when relic slots are full (fixes stale state overwrite bug!)
  const handleReplaceDraftRelic = (sellInstanceId: string, newDefId: string) => {
    if (!game) return;
    const sold = game.relics.find((r) => r.instanceId === sellInstanceId);
    if (!sold) return;
    const sellVal = getRelicSellValue(sold.defId);
    sfx.playRelic(2);
    syncRecords({}, [newDefId]);
    const updatedRelics = [
      ...game.relics.filter((r) => r.instanceId !== sellInstanceId),
      { instanceId: nextInstanceId('rel'), defId: newDefId }
    ];
    showToast(
      `卖掉「${RELIC_MAP[sold.defId]?.name}」(+${sellVal}G) 并收入「${RELIC_MAP[newDefId]?.name}」`
    );
    setGame(
      enterShopWithBossPreview({
        ...game,
        gold: game.gold + sellVal,
        relics: updatedRelics
      })
    );
  };

  const handleRerollDraft = () => {
    if (!game || game.draftRerollUsed || game.gold < 5) return;
    sfx.playSelect();
    const fresh = generateDraftOptions(
      game.relics,
      game.ante,
      game.clearSummary?.isBoss ?? false
    );
    setGame({
      ...game,
      gold: game.gold - 5,
      draftOptions: fresh,
      draftRerollUsed: true
    });
    showToast('已刷新本轮三选一！');
  };

  const handleSkipDraft = () => {
    if (!game) return;
    sfx.playCoin();
    setGame(
      enterShopWithBossPreview({
        ...game,
        gold: game.gold + 4
      })
    );
  };

  const handleBuyShopRelic = (offerId: string, defId: string, price: number) => {
    if (!game || !game.shop || !game.shop.relicOffer) return;
    if (
      game.shop.relicOffer.id !== offerId ||
      game.shop.relicOffer.sold ||
      game.gold < price ||
      game.relics.length >= game.maxRelicSlots
    ) {
      return;
    }
    sfx.playRelic(2);
    syncRecords({}, [defId]);
    setGame({
      ...game,
      gold: game.gold - price,
      relics: [...game.relics, { instanceId: nextInstanceId('rel'), defId }],
      shop: {
        ...game.shop,
        relicOffer: { ...game.shop.relicOffer, sold: true }
      }
    });
    showToast(`黑市购入遗物「${RELIC_MAP[defId]?.name}」！`);
  };

  const handleBuyConsumable = (
    offerId: string,
    defId: ConsumableId,
    price: number
  ) => {
    if (!game || !game.shop) return;
    if (game.gold < price || game.consumables.length >= MAX_CONSUMABLES) return;
    sfx.playCoin();
    setGame({
      ...game,
      gold: game.gold - price,
      consumables: [
        ...game.consumables,
        { instanceId: nextInstanceId('con'), defId }
      ],
      shop: {
        ...game.shop,
        consumables: game.shop.consumables.map((c) =>
          c.id === offerId ? { ...c, sold: true } : c
        )
      }
    });
    showToast(`购入「${CONSUMABLE_MAP[defId].name}」`);
  };

  const handleBuyColorUpgrade = (
    offerId: string,
    color: GemColor,
    price: number
  ) => {
    if (!game || !game.shop || game.gold < price) return;
    sfx.playCoin();
    const newLevel = game.colorPool.levels[color] + 1;
    setGame({
      ...game,
      gold: game.gold - price,
      colorPool: {
        ...game.colorPool,
        levels: {
          ...game.colorPool.levels,
          [color]: newLevel
        }
      },
      shop: {
        ...game.shop,
        colorUpgrades: game.shop.colorUpgrades.map((u) =>
          u.id === offerId ? { ...u, sold: true } : u
        )
      }
    });
    showToast(`${COLOR_META[color].name} 升级至 Lv.${newLevel} (+6分/块)`);
  };

  const handleDeleteColor = (color: GemColor, price: number) => {
    if (!game || !game.shop || game.gold < price) return;
    sfx.playOverload();
    const newPool = removeColorFromPool(game.colorPool, color);
    const activeLeft = getActiveColors(newPool).length;
    setGame({
      ...game,
      gold: game.gold - price,
      colorPool: newPool,
      shop: {
        ...game.shop,
        deleteColorSold: true,
        canDeleteColor: activeLeft > 3
      }
    });
    showToast(`已永久移除「${COLOR_META[color].name}」！当前剩余 ${activeLeft} 色`);
  };

  const handleTiltColor = (
    fromColor: GemColor,
    toColor: GemColor,
    price: number
  ) => {
    if (!game || !game.shop || game.gold < price) return;
    sfx.playCoin();
    const newPool = tiltColorPool(game.colorPool, fromColor, toColor);
    setGame({
      ...game,
      gold: game.gold - price,
      colorPool: newPool,
      shop: {
        ...game.shop,
        tiltSold: true
      }
    });
    showToast(
      `配色倾斜：${COLOR_META[fromColor].shortName} → ${COLOR_META[toColor].shortName}`
    );
  };

  const handleRerollBoss = (price: number) => {
    if (!game || !game.shop || game.gold < price) return;
    sfx.playRelic(3);
    const newBoss = pickBossForAnte(game.ante, game.anteBossId);
    const newBanned = pickBannedColor(game.colorPool);
    setGame({
      ...game,
      gold: game.gold - price,
      anteBossId: newBoss,
      anteBossBannedColor: newBanned,
      bossRerollCountInAnte: game.bossRerollCountInAnte + 1,
      shop: {
        ...game.shop,
        bossRerollSold: true
      }
    });
    showToast('已重随本区 Boss 词条！');
  };

  const handleRerollShop = () => {
    if (!game || !game.shop || game.gold < game.shop.rerollCost) return;
    sfx.playSelect();
    const nextCost = game.shop.rerollCost + 2;
    setGame({
      ...game,
      gold: game.gold - game.shop.rerollCost,
      shop: generateShopOffer(game, nextCost)
    });
  };

  const handleContinueFromShop = () => {
    if (!game) return;
    sfx.playSelect();
    const next = advanceToNextStage(game);
    setGame(next);
    setDisplayBoard(next.board);
    setLiveChips(0);
    setLiveMult(1);
    setLiveCombo(0);
    setHintMove(null);
    setActiveConsumable(null);
    syncRecords({ highestStage: next.stageNumber });
  };

  const liveRelicStatusMap = useMemo(() => {
    if (!game || !displayBoard) return {};
    return computeRelicLiveStatus(game, displayBoard);
  }, [game, displayBoard]);

  // ==================== Render ====================
  if (!game || !displayBoard) {
    return (
      <StartScreen
        records={records}
        savedRun={savedRun}
        onStartRun={handleStartRun}
        onResumeRun={handleResumeRun}
      />
    );
  }

  const isBossStage = game.stageInAnte === 3;
  const remainingMonoliths = isBossStage ? countMonoliths(displayBoard) : 0;
  const activeColors = getActiveColors(game.colorPool);
  const nextStageSpec = getStageSpec(game.stageNumber + 1, game.badgeId);
  const isEnteringNewAnte = nextStageSpec.ante > game.ante;
  const upcomingBossId =
    isEnteringNewAnte && game.nextAnteBossId
      ? game.nextAnteBossId
      : game.anteBossId;
  const upcomingBossBannedColor =
    isEnteringNewAnte && game.nextAnteBossBannedColor
      ? game.nextAnteBossBannedColor
      : game.anteBossBannedColor;

  return (
    <div className="app-shell">
      {/* Top Global Utility Bar */}
      <header className="top-bar">
        <div className="top-bar-left">
          <button
            type="button"
            className="icon-btn"
            onClick={handleQuitToMenu}
            title="存档并返回主菜单"
            aria-label="存档并返回主菜单"
          >
            <Home size={16} />
          </button>
          <span className="top-brand">棱镜狂潮</span>
        </div>

        <div className="top-bar-right">
          <button
            type="button"
            className="pill-action-btn"
            onClick={() => setShowColorPool(true)}
            title="查看配色池与颜色等级"
          >
            <Palette size={14} />
            <span className="pool-mini-dots">
              {activeColors.map((c) => (
                <i key={c} style={{ background: COLOR_META[c].hex }} />
              ))}
            </span>
            <span>{activeColors.length}色</span>
          </button>

          <button
            type="button"
            className={`icon-btn ${hintMove ? 'icon-btn-active' : ''}`}
            disabled={isAnimating || game.phase !== 'playing'}
            onClick={handleManualHint}
            title="高亮推荐可消步"
            aria-label="高亮提示"
          >
            <Lightbulb size={15} />
          </button>

          <button
            type="button"
            className={`icon-btn ${fastMode ? 'icon-btn-active' : ''}`}
            onClick={() => setFastMode((f) => !f)}
            title="切换 1× / 2× 结算动画速度"
          >
            <FastForward size={15} />
            <span className="btn-mini-txt">{fastMode ? '2×' : '1×'}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => setMuted(sfx.toggleMute())}
            title={muted ? '开启音效' : '静音'}
            aria-label="音效开关"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      {/* Main Dual-Column Responsive Cockpit */}
      <main className="cockpit">
        <aside className="cockpit-left">
          <TurnScoreMeter
            ante={game.ante}
            stageInAnte={game.stageInAnte}
            stageNumber={game.stageNumber}
            isEndless={game.isEndless}
            score={game.score}
            targetScore={game.targetScore}
            movesLeft={game.movesLeft}
            maxMoves={game.maxMovesThisStage}
            movesTakenThisStage={game.movesTakenThisStage}
            gold={game.gold}
            liveChips={liveChips}
            liveMult={liveMult}
            liveCombo={liveCombo}
            isResolving={isAnimating}
            isSlamming={isSlamming}
            bossId={game.anteBossId}
            bossBannedColor={game.anteBossBannedColor}
            remainingMonoliths={remainingMonoliths}
          />
        </aside>

        <section className="cockpit-right">
          <RelicTray
            relics={game.relics}
            maxSlots={game.maxRelicSlots}
            activeRelicId={activeRelicId}
            activeRelicBadge={activeRelicBadge}
            liveStatusMap={liveRelicStatusMap}
            disabled={isAnimating}
            onMoveRelic={handleMoveRelic}
            onSellRelic={handleSellRelic}
          />

          {/* Active Consumable Banner */}
          {activeConsumable && (
            <div className="targeting-banner">
              <div className="targeting-banner-row">
                <span>
                  {CONSUMABLE_MAP[activeConsumable.defId].icon}{' '}
                  <strong>{CONSUMABLE_MAP[activeConsumable.defId].name}</strong>
                  ：
                  {activeConsumable.defId === 'mini_bomb' &&
                    '点击棋盘任意格引爆 3×3'}
                  {activeConsumable.defId === 'paint_brush' &&
                    '选好下方目标色后点击棋盘染 3×3'}
                  {activeConsumable.defId === 'polar_glove' &&
                    '滑动或点选两格相邻方块强制换位'}
                  {activeConsumable.defId === 'break_laser' &&
                    '点中石碑直接粉碎，或点任意格全盘解冻'}
                </span>
                <button
                  type="button"
                  className="icon-btn-sm"
                  onClick={() => setActiveConsumable(null)}
                >
                  <X size={15} />
                </button>
              </div>

              {activeConsumable.defId === 'paint_brush' && (
                <div className="paint-color-bar">
                  {activeColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`paint-swatch ${
                        activeConsumable.paintColor === c
                          ? 'paint-swatch-active'
                          : ''
                      }`}
                      style={{
                        background: COLOR_META[c].hex,
                        boxShadow:
                          activeConsumable.paintColor === c
                            ? `0 0 12px ${COLOR_META[c].hex}`
                            : undefined
                      }}
                      onClick={() =>
                        setActiveConsumable((prev) =>
                          prev ? { ...prev, paintColor: c } : null
                        )
                      }
                    >
                      {COLOR_META[c].shortName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <GameBoard
            board={displayBoard}
            disabled={isAnimating || game.phase !== 'playing'}
            isColorBanBoss={isBossStage && game.anteBossId === 'color_ban'}
            bannedColor={game.anteBossBannedColor}
            shakeLevel={shakeLevel}
            liveCombo={liveCombo}
            isSlamming={isSlamming}
            hintMove={hintMove}
            activeConsumable={activeConsumable}
            fxRef={fxRef}
            onSwap={handleSwap}
            onDetonateBomb={handleDetonateBomb}
            onConsumableCellClick={handleConsumableCellClick}
            onPolarGloveSwap={handlePolarGloveSwap}
            onUserActivity={() => setActivityTick((t) => t + 1)}
          />

          {/* Consumables Tray */}
          <div className="consumables-bar">
            <span className="section-label">
              免费消耗品 ({game.consumables.length}/{MAX_CONSUMABLES})
            </span>
            <div className="consumables-slots">
              {game.consumables.map((c) => {
                const def = CONSUMABLE_MAP[c.defId];
                const armed = activeConsumable?.instanceId === c.instanceId;
                return (
                  <button
                    key={c.instanceId}
                    type="button"
                    disabled={isAnimating}
                    className={`consumable-btn ${armed ? 'consumable-armed' : ''}`}
                    title={def.description}
                    onClick={() => handleArmConsumable(c.instanceId, c.defId)}
                  >
                    <span className="consumable-icon">{def.icon}</span>
                    <span className="consumable-name">{def.name}</span>
                  </button>
                );
              })}
              {Array.from({
                length: Math.max(0, MAX_CONSUMABLES - game.consumables.length)
              }).map((_, i) => (
                <div key={`c_empty_${i}`} className="consumable-empty">
                  空道具槽
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Modals & Overlays */}
      {showColorPool && (
        <ColorPoolModal
          pool={game.colorPool}
          relics={game.relics}
          onClose={() => setShowColorPool(false)}
        />
      )}

      {game.phase === 'stage_clear' && game.clearSummary && (
        <StageClearModal
          summary={game.clearSummary}
          onProceed={handleProceedFromClear}
        />
      )}

      {game.phase === 'draft' && (
        <DraftOverlay
          options={game.draftOptions}
          ownedRelics={game.relics}
          maxSlots={game.maxRelicSlots}
          gold={game.gold}
          stageNumber={game.stageNumber}
          isBossReward={game.clearSummary?.isBoss ?? false}
          rerollUsed={game.draftRerollUsed}
          onSelectRelic={handleSelectDraftRelic}
          onReplaceRelic={handleReplaceDraftRelic}
          onMoveRelic={handleMoveRelic}
          onSellRelic={handleSellRelic}
          onRerollDraft={handleRerollDraft}
          onSkip={handleSkipDraft}
        />
      )}

      {game.phase === 'shop' && game.shop && (
        <ShopOverlay
          shop={game.shop}
          gold={game.gold}
          colorPool={game.colorPool}
          relics={game.relics}
          maxRelicSlots={game.maxRelicSlots}
          consumables={game.consumables}
          nextStageNumber={game.stageNumber + 1}
          nextIsBoss={nextStageSpec.isBoss}
          upcomingBossId={upcomingBossId}
          upcomingBossBannedColor={upcomingBossBannedColor}
          isEnteringNewAnte={isEnteringNewAnte}
          onBuyShopRelic={handleBuyShopRelic}
          onMoveRelic={handleMoveRelic}
          onSellRelic={handleSellRelic}
          onBuyConsumable={handleBuyConsumable}
          onBuyColorUpgrade={handleBuyColorUpgrade}
          onDeleteColor={handleDeleteColor}
          onTiltColor={handleTiltColor}
          onRerollBoss={handleRerollBoss}
          onRerollShop={handleRerollShop}
          onContinue={handleContinueFromShop}
        />
      )}

      {(game.phase === 'victory' || game.phase === 'gameover') && (
        <RunEndModal
          mode={game.phase}
          badgeId={game.badgeId}
          stageNumber={game.stageNumber}
          relics={game.relics}
          colorPool={game.colorPool}
          stats={game.stats}
          onEnterEndless={
            game.phase === 'victory' ? handleEnterEndless : undefined
          }
          onRestart={handleQuitToMenu}
        />
      )}

      {toast && <div className="toast-pill">{toast}</div>}
    </div>
  );
}
