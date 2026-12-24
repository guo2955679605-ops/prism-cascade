import {
  ALL_COLORS,
  BOARD_SIZE,
  BossId,
  ClearKind,
  ColorPoolState,
  FxEvent,
  GemColor,
  MAX_CASCADE_WAVES,
  OwnedRelic,
  ResolutionFrame,
  Tile,
  TurnResolutionResult
} from './types';
import { COLOR_META } from './catalog';
import {
  applyGravityAndRefill,
  cloneBoard,
  countBoardColors,
  countMonoliths,
  findAnyValidMove,
  findMatchGroups,
  getDominantColor,
  shuffleBoardSafely,
  stabilizeBoardNoMatches
} from './board';

export interface TurnContext {
  board: Tile[][];
  colorPool: ColorPoolState;
  relics: OwnedRelic[];
  maxRelicSlots: number;
  gold: number;
  isBoss: boolean;
  bossId: BossId;
  bossBannedColor: GemColor;
  movesTakenThisStage: number;
  movesLeftAfter: number;
  comboMovesRestoredThisStage: number;
  isMoveAction: boolean;
  currentStageScore: number;
  targetScore: number;
}

export type TurnAction =
  | { type: 'swap'; r1: number; c1: number; r2: number; c2: number }
  | { type: 'detonate_bomb'; row: number; col: number }
  | { type: 'mini_bomb'; row: number; col: number }
  | { type: 'free_resolve'; preferredCells?: { row: number; col: number }[] };

function roundMult(m: number): number {
  return Math.round(m * 100) / 100;
}

export function getTileBaseChips(
  color: GemColor | null,
  isGold: boolean,
  pool: ColorPoolState,
  relicIds: Set<string>,
  isBoss: boolean,
  bossId: BossId,
  bossBannedColor: GemColor
): number {
  if (!color) return 0;
  if (isBoss && bossId === 'color_ban' && color === bossBannedColor) {
    return 0;
  }
  let base = 8 + (pool.levels[color] - 1) * 6;
  if (color === 'blue' && relicIds.has('azure_crystal')) {
    base += 6;
  }
  if ((color === 'green' || color === 'purple') && relicIds.has('emerald_heart')) {
    base += 5;
  }
  if (relicIds.has('dominant_amp') && color === getDominantColor(pool)) {
    base += 8;
  }
  if (isGold) {
    base *= 2;
  }
  return base;
}

export function resolveTurn(ctx: TurnContext, action: TurnAction): TurnResolutionResult {
  const relicIds = new Set(ctx.relics.map((r) => r.defId));
  let board = cloneBoard(ctx.board);
  const frames: ResolutionFrame[] = [];

  let chips = 0;
  let mult = 1.0;
  let combo = 0;
  let goldEarnedInTurn = 0;
  let goldSpentInTurn = 0;
  let movesRestoredInTurn = 0;
  let totalTilesCleared = 0;
  let maxComboReached = 0;
  let wasOverload = false;
  let hadFourPlusMatch = false;
  let hadBombOrLightning = false;
  let bombsDetonatedInTurn = 0;
  let chainFusionCount = 0;
  let crimsonLightningCount = 0;
  let aftershockRespawned = false;
  let midasTriggered = false;
  let tempoRestoredThisTurn = false;

  const clearedColorCounts: Record<GemColor, number> = {
    red: 0,
    blue: 0,
    green: 0,
    yellow: 0,
    purple: 0
  };

  let lastMatchedColor: GemColor | null = null;
  let preferredCells: { row: number; col: number }[] = [];
  const initialBombs: { row: number; col: number; isExternal?: boolean }[] = [];

  // Apply initial action
  if (action.type === 'swap') {
    const { r1, c1, r2, c2 } = action;
    const t1 = board[r1][c1];
    const t2 = board[r2][c2];
    board[r1][c1] = { ...t2, row: r1, col: c1 };
    board[r2][c2] = { ...t1, row: r2, col: c2 };
    preferredCells = [
      { row: r2, col: c2 },
      { row: r1, col: c1 }
    ];

    if (board[r1][c1].special === 'bomb') {
      initialBombs.push({ row: r1, col: c1 });
    }
    if (board[r2][c2].special === 'bomb') {
      initialBombs.push({ row: r2, col: c2 });
    }
  } else if (action.type === 'detonate_bomb') {
    initialBombs.push({ row: action.row, col: action.col });
  } else if (action.type === 'mini_bomb') {
    initialBombs.push({ row: action.row, col: action.col, isExternal: true });
  } else if (action.type === 'free_resolve') {
    preferredCells = action.preferredCells ?? [];
  }

  const bombRadius = relicIds.has('chain_fusion') ? 2 : 1;
  const cascadeMultStep = relicIds.has('cascade_amp') ? 0.75 : 0.35;

  let pendingBombs = [...initialBombs];
  let firstPass = true;

  while (combo < MAX_CASCADE_WAVES) {
    const matchGroups = findMatchGroups(board, firstPass ? preferredCells : []);
    firstPass = false;

    if (matchGroups.length === 0 && pendingBombs.length === 0) {
      break;
    }

    combo += 1;
    maxComboReached = Math.max(maxComboReached, combo);

    const waveFx: FxEvent[] = [];
    const clearedKeys = new Set<string>();
    const clearKinds = new Map<string, ClearKind>();
    const spawnedBombs = new Map<string, GemColor>();
    const lightningCols: number[] = [];
    const waveBombQueue: { row: number; col: number; fromChain: boolean; isExternal?: boolean }[] =
      pendingBombs.map((b) => ({ ...b, fromChain: false }));
    pendingBombs = [];

    let waveSfx: ResolutionFrame['sfx'] = 'match';
    let waveIceOrMonolithBroken = 0;

    // 1. Cascade bonus (Wave 2+)
    if (combo >= 2) {
      const shackleBlocked =
        ctx.isBoss && ctx.bossId === 'gravity_shackle' && combo > 2;
      if (!shackleBlocked) {
        mult = roundMult(mult + cascadeMultStep);
      }
      if (combo >= 3) {
        waveFx.push({
          type: 'banner',
          text: `${combo}× 狂潮连消!`,
          color: combo >= 5 ? '#f472b6' : '#facc15'
        });
      }
      if (
        !tempoRestoredThisTurn &&
        combo >= 3 &&
        relicIds.has('perpetual_tempo') &&
        ctx.comboMovesRestoredThisStage + movesRestoredInTurn < 2
      ) {
        tempoRestoredThisTurn = true;
        movesRestoredInTurn += 1;
        waveFx.push({
          type: 'popup',
          row: 1,
          col: 4,
          color: '#facc15',
          text: '+1 步数!',
          subtext: '永动节拍'
        });
      }
    }

    // 2. Process Match Groups
    for (const group of matchGroups) {
      let groupChips = 0;
      let goldInGroup = 0;
      if (group.isFourPlus) hadFourPlusMatch = true;

      // Energy beam connecting matched cells!
      waveFx.push({
        type: 'match_beam',
        cells: group.cells,
        color: COLOR_META[group.color].hex
      });

      for (const cell of group.cells) {
        const key = `${cell.row},${cell.col}`;
        clearedKeys.add(key);
        clearKinds.set(key, 'match');
        const tile = board[cell.row][cell.col];
        const tileChips = getTileBaseChips(
          tile.color,
          tile.isGold,
          ctx.colorPool,
          relicIds,
          ctx.isBoss,
          ctx.bossId,
          ctx.bossBannedColor
        );
        groupChips += tileChips;

        if (tile.color) {
          clearedColorCounts[tile.color] += 1;
        }
        if (tile.isGold) {
          goldInGroup += 1;
        }
        if (tile.isFrozen) {
          waveIceOrMonolithBroken += 1;
          waveFx.push({
            type: 'ice_shatter',
            row: cell.row,
            col: cell.col,
            color: '#7dd3fc'
          });
        }
        if (tile.special === 'bomb') {
          waveBombQueue.push({ row: cell.row, col: cell.col, fromChain: false });
        }

        waveFx.push({
          type: 'burst',
          row: cell.row,
          col: cell.col,
          color: COLOR_META[group.color].hex
        });

        const adj = [
          [cell.row - 1, cell.col],
          [cell.row + 1, cell.col],
          [cell.row, cell.col - 1],
          [cell.row, cell.col + 1]
        ];
        for (const [ar, ac] of adj) {
          if (ar < 0 || ar >= BOARD_SIZE || ac < 0 || ac >= BOARD_SIZE) continue;
          const aKey = `${ar},${ac}`;
          if (clearedKeys.has(aKey)) continue;
          const adjTile = board[ar][ac];
          if (adjTile.isMonolith) {
            clearedKeys.add(aKey);
            clearKinds.set(aKey, 'bomb');
            waveIceOrMonolithBroken += 1;
            waveFx.push({
              type: 'monolith_break',
              row: ar,
              col: ac,
              color: '#c084fc'
            });
            waveFx.push({
              type: 'popup',
              row: ar,
              col: ac,
              color: '#e879f9',
              text: '石碑粉碎!'
            });
          } else if (adjTile.isFrozen) {
            board[ar][ac].isFrozen = false;
            waveIceOrMonolithBroken += 1;
            waveFx.push({
              type: 'ice_shatter',
              row: ar,
              col: ac,
              color: '#7dd3fc'
            });
          }
        }
      }

      // Tightened shape bonus
      if (group.isFiveOrShape) {
        groupChips += 35;
        mult = roundMult(mult + 1.0);
        waveFx.push({ type: 'shake', intensity: 6 });
      } else if (group.isFourPlus) {
        groupChips += 15;
        mult = roundMult(mult + 0.4);
        waveFx.push({ type: 'shake', intensity: 3 });
      }

      chips += groupChips;

      if (goldInGroup > 0 && relicIds.has('gold_rush')) {
        goldEarnedInTurn += goldInGroup;
        mult = roundMult(mult + 0.6 * goldInGroup);
        waveFx.push({
          type: 'popup',
          row: group.anchor.row,
          col: group.anchor.col,
          color: '#fde047',
          text: `+${goldInGroup}G  +${(0.6 * goldInGroup).toFixed(1)}×`
        });
      } else if (groupChips > 0) {
        waveFx.push({
          type: 'popup',
          row: group.anchor.row,
          col: group.anchor.col,
          color: COLOR_META[group.color].hex,
          text: `+${groupChips}`,
          subtext: group.isFiveOrShape
            ? '5消 +1.0×'
            : group.isFourPlus
            ? '4消 +0.4×'
            : combo >= 2
            ? `${combo}连消`
            : undefined
        });
      } else {
        waveFx.push({
          type: 'popup',
          row: group.anchor.row,
          col: group.anchor.col,
          color: '#94a3b8',
          text: '0 (禁色)'
        });
      }

      // Harmonic Resonance (rebalanced to linear +1.2 Mult!)
      if (relicIds.has('harmonic_resonance')) {
        if (lastMatchedColor === group.color) {
          mult = roundMult(mult + 1.2);
          waveFx.push({
            type: 'popup',
            row: Math.max(0, group.anchor.row - 1),
            col: group.anchor.col,
            color: '#38bdf8',
            text: '同频 +1.2×'
          });
        }
        lastMatchedColor = group.color;
      } else {
        lastMatchedColor = group.color;
      }

      // Spark Detonator: 4+ match leaves Bomb
      if (relicIds.has('spark_detonator') && group.isFourPlus) {
        const aKey = `${group.anchor.row},${group.anchor.col}`;
        spawnedBombs.set(aKey, group.color);
        waveFx.push({
          type: 'gold_spark',
          row: group.anchor.row,
          col: group.anchor.col,
          color: '#fb923c'
        });
        waveFx.push({
          type: 'popup',
          row: group.anchor.row,
          col: group.anchor.col,
          color: '#fb923c',
          text: '💣 雷管生成!'
        });
      }

      // Crimson Storm: Red match 20% lightning column (cap 2/turn)
      if (
        relicIds.has('crimson_storm') &&
        group.color === 'red' &&
        crimsonLightningCount < 2 &&
        Math.random() < 0.2
      ) {
        crimsonLightningCount += 1;
        const targetCol = Math.floor(Math.random() * BOARD_SIZE);
        lightningCols.push(targetCol);
      }
    }

    // 3. Process Bombs & Lightning Chains
    const detonatedBombKeys = new Set<string>();
    let aftershockSpawnThisWave = false;

    while (waveBombQueue.length > 0 || lightningCols.length > 0) {
      while (waveBombQueue.length > 0) {
        const b = waveBombQueue.shift()!;
        const bKey = `${b.row},${b.col}`;
        if (!b.isExternal && detonatedBombKeys.has(bKey)) continue;
        if (!b.isExternal) {
          detonatedBombKeys.add(bKey);
          clearedKeys.add(bKey);
          clearKinds.set(bKey, 'bomb');
        }
        hadBombOrLightning = true;
        bombsDetonatedInTurn += 1;
        waveSfx = 'bomb';

        if (b.fromChain && relicIds.has('chain_fusion') && chainFusionCount < 3) {
          chainFusionCount += 1;
          mult = roundMult(mult * 1.35);
          waveFx.push({
            type: 'banner',
            text: '☢️ 连环聚变 ×1.35!',
            color: '#ff5c4d'
          });
        }

        if (relicIds.has('blast_capacitor')) {
          chips += 30;
          mult = roundMult(mult + 0.8);
        }

        const rRad = b.isExternal ? 1 : bombRadius;
        waveFx.push({
          type: 'bomb_wave',
          row: b.row,
          col: b.col,
          radius: rRad,
          color: '#ff5c4d'
        });
        waveFx.push({
          type: 'shake',
          intensity: rRad >= 2 || b.fromChain ? 14 : 9
        });

        let bombChips = 0;
        let bombGold = 0;

        for (let r = Math.max(0, b.row - rRad); r <= Math.min(BOARD_SIZE - 1, b.row + rRad); r++) {
          for (let c = Math.max(0, b.col - rRad); c <= Math.min(BOARD_SIZE - 1, b.col + rRad); c++) {
            const k = `${r},${c}`;
            const t = board[r][c];
            if (clearedKeys.has(k)) {
              if (t.special === 'bomb' && !detonatedBombKeys.has(k)) {
                waveBombQueue.push({ row: r, col: c, fromChain: true });
              }
              continue;
            }
            clearedKeys.add(k);
            clearKinds.set(k, 'bomb');

            if (t.isMonolith) {
              waveIceOrMonolithBroken += 1;
              waveFx.push({ type: 'monolith_break', row: r, col: c, color: '#c084fc' });
            } else {
              if (t.isFrozen) {
                waveIceOrMonolithBroken += 1;
                waveFx.push({ type: 'ice_shatter', row: r, col: c, color: '#7dd3fc' });
              }
              if (t.special === 'bomb' && !detonatedBombKeys.has(k)) {
                waveBombQueue.push({ row: r, col: c, fromChain: true });
              }
              if (t.color) {
                clearedColorCounts[t.color] += 1;
                bombChips += getTileBaseChips(
                  t.color,
                  t.isGold,
                  ctx.colorPool,
                  relicIds,
                  ctx.isBoss,
                  ctx.bossId,
                  ctx.bossBannedColor
                );
                waveFx.push({
                  type: 'burst',
                  row: r,
                  col: c,
                  color: COLOR_META[t.color].hex
                });
              }
              if (t.isGold) bombGold += 1;
            }
          }
        }

        if (!b.isExternal) {
          const selfTile = board[b.row][b.col];
          if (selfTile.color) {
            bombChips += getTileBaseChips(
              selfTile.color,
              selfTile.isGold,
              ctx.colorPool,
              relicIds,
              ctx.isBoss,
              ctx.bossId,
              ctx.bossBannedColor
            );
          }
        }

        chips += bombChips;
        if (bombGold > 0 && relicIds.has('gold_rush')) {
          goldEarnedInTurn += bombGold;
          mult = roundMult(mult + 0.6 * bombGold);
        }

        waveFx.push({
          type: 'popup',
          row: b.row,
          col: b.col,
          color: '#fb923c',
          text: `💥 +${bombChips}`
        });

        if (
          !aftershockRespawned &&
          relicIds.has('aftershock_core') &&
          Math.random() < 0.25
        ) {
          aftershockRespawned = true;
          aftershockSpawnThisWave = true;
        }
      }

      while (lightningCols.length > 0) {
        const col = lightningCols.shift()!;
        hadBombOrLightning = true;
        waveSfx = 'lightning';
        waveFx.push({ type: 'lightning', col, color: '#38bdf8' });
        waveFx.push({ type: 'banner', text: '⚡ 赤红落雷!', color: '#38bdf8' });
        waveFx.push({ type: 'shake', intensity: 10 });

        if (relicIds.has('blast_capacitor')) {
          chips += 30;
          mult = roundMult(mult + 0.8);
        }

        let boltChips = 0;
        let boltGold = 0;
        const teslaMult = relicIds.has('tesla_coil') ? 1.5 : 1;

        for (let r = 0; r < BOARD_SIZE; r++) {
          const k = `${r},${col}`;
          const t = board[r][col];
          if (t.special === 'bomb' && !detonatedBombKeys.has(k)) {
            waveBombQueue.push({ row: r, col, fromChain: true });
            if (relicIds.has('tesla_coil')) {
              mult = roundMult(mult + 1.5);
            }
          }
          if (clearedKeys.has(k)) continue;
          clearedKeys.add(k);
          clearKinds.set(k, 'lightning');

          if (t.isMonolith) {
            waveIceOrMonolithBroken += 1;
            waveFx.push({ type: 'monolith_break', row: r, col, color: '#c084fc' });
          } else {
            if (t.isFrozen) {
              waveIceOrMonolithBroken += 1;
              waveFx.push({ type: 'ice_shatter', row: r, col, color: '#7dd3fc' });
            }
            if (t.color) {
              clearedColorCounts[t.color] += 1;
              boltChips += Math.round(
                getTileBaseChips(
                  t.color,
                  t.isGold,
                  ctx.colorPool,
                  relicIds,
                  ctx.isBoss,
                  ctx.bossId,
                  ctx.bossBannedColor
                ) * teslaMult
              );
              waveFx.push({
                type: 'burst',
                row: r,
                col,
                color: '#38bdf8'
              });
            }
            if (t.isGold) boltGold += 1;
          }
        }

        chips += boltChips;
        if (boltGold > 0 && relicIds.has('gold_rush')) {
          goldEarnedInTurn += boltGold;
          mult = roundMult(mult + 0.6 * boltGold);
        }
        waveFx.push({
          type: 'popup',
          row: 3,
          col,
          color: '#38bdf8',
          text: `⚡ +${boltChips}`
        });
      }
    }

    // 4. Icebreaker Maul (additive rebalanced)
    if (waveIceOrMonolithBroken > 0 && relicIds.has('icebreaker_maul')) {
      chips += 60 * waveIceOrMonolithBroken;
      mult = roundMult(mult + 1.5 * waveIceOrMonolithBroken);
      waveFx.push({
        type: 'popup',
        row: 2,
        col: 3,
        color: '#7dd3fc',
        text: `破冰 +${(1.5 * waveIceOrMonolithBroken).toFixed(1)}×`
      });
    }

    totalTilesCleared += clearedKeys.size;

    // 5. Midas Touch (once per move)
    if (!midasTriggered && relicIds.has('midas_touch') && matchGroups.length > 0) {
      midasTriggered = true;
      const candidates: Tile[] = [];
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const k = `${r},${c}`;
          const t = board[r][c];
          if (!clearedKeys.has(k) && !t.isMonolith && !t.isGold && t.color) {
            candidates.push(t);
          }
        }
      }
      if (candidates.length > 0) {
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        board[chosen.row][chosen.col].isGold = true;
        board[chosen.row][chosen.col].justTransformed = true;
        waveFx.push({
          type: 'gold_spark',
          row: chosen.row,
          col: chosen.col,
          color: '#facc15'
        });
      }
    }

    // Build Frame A board with visible CLEARING / BLAST FLASH state on every popped tile!
    const clearingBoard = cloneBoard(board, true);
    for (const k of clearedKeys) {
      const [rStr, cStr] = k.split(',');
      const r = Number(rStr);
      const c = Number(cStr);
      clearingBoard[r][c].isClearing = true;
      clearingBoard[r][c].clearKind = clearKinds.get(k) ?? 'match';
    }

    frames.push({
      board: clearingBoard,
      chips,
      mult,
      combo,
      fx: waveFx,
      sfx: waveSfx,
      durationMs: waveSfx === 'bomb' || waveSfx === 'lightning' ? 340 : 280
    });

    // Apply Gravity & Refill with real dropRows distances
    board = applyGravityAndRefill(board, clearedKeys, ctx.colorPool, spawnedBombs);

    if (aftershockSpawnThisWave) {
      const normalCells: { row: number; col: number }[] = [];
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const t = board[r][c];
          if (!t.isMonolith && !t.isFrozen && t.special === 'none' && t.color) {
            normalCells.push({ row: r, col: c });
          }
        }
      }
      if (normalCells.length > 0) {
        const pos = normalCells[Math.floor(Math.random() * normalCells.length)];
        board[pos.row][pos.col].special = 'bomb';
        board[pos.row][pos.col].justTransformed = true;
      }
    }

    // Frame B: Visible Gravity Drop & Landing
    frames.push({
      board: cloneBoard(board, true),
      chips,
      mult,
      combo,
      fx: [],
      durationMs: 240
    });
  }

  // Overload Finisher (rebalanced: +120 Chips, ×1.4 Mult)
  if (combo >= MAX_CASCADE_WAVES && findMatchGroups(board).length > 0) {
    wasOverload = true;
    chips += 120;
    mult = roundMult(mult * 1.4);
    board = stabilizeBoardNoMatches(board, ctx.colorPool);
    frames.push({
      board: cloneBoard(board),
      chips,
      mult,
      combo,
      fx: [
        { type: 'overload', color: '#f472b6' },
        { type: 'shake', intensity: 16 },
        { type: 'banner', text: '⚡ OVERLOAD 过载 ×1.4!', color: '#f472b6' }
      ],
      sfx: 'overload',
      durationMs: 460
    });
  }

  // =========================================================================
  // End-of-Turn Left-to-Right Relic Sweep (Balatro-style!)
  // =========================================================================
  const totalColoredCleared = ALL_COLORS.reduce(
    (s, c) => s + clearedColorCounts[c],
    0
  );
  const distinctColorsCleared = ALL_COLORS.filter(
    (c) => clearedColorCounts[c] > 0
  ).length;
  const maxSingleColorCleared = Math.max(
    ...ALL_COLORS.map((c) => clearedColorCounts[c])
  );
  const currentBoardCounts = countBoardColors(board);
  const missingColorsOnBoard = ALL_COLORS.filter(
    (c) => currentBoardCounts[c] === 0
  ).length;
  const emptyRelicSlots = Math.max(0, ctx.maxRelicSlots - ctx.relics.length);

  let effectiveGoldNow = ctx.gold + goldEarnedInTurn;

  for (const relic of ctx.relics) {
    let badgeText: string | null = null;

    switch (relic.defId) {
      case 'chromatic_purity': {
        chips += 18;
        badgeText = '+18 分';
        break;
      }
      case 'shrapnel_prism': {
        if (hadBombOrLightning) {
          chips += 40;
          badgeText = '+40 分';
        }
        break;
      }
      case 'volatile_stock': {
        if (bombsDetonatedInTurn === 0) {
          chips += 20;
          badgeText = '+20 分';
        }
        break;
      }
      case 'heavy_anvil': {
        if (combo === 1) {
          chips += 45;
          mult = roundMult(mult + 1.0);
          badgeText = '+45 +1×';
        }
        break;
      }
      case 'overload_engine': {
        const stacks = Math.floor(chips / 250);
        if (stacks > 0) {
          const addM = roundMult(stacks * 1.2);
          mult = roundMult(mult + addM);
          badgeText = `+${addM}×`;
        }
        break;
      }
      case 'doomsday_fuse': {
        if (totalTilesCleared >= 18) {
          mult = roundMult(mult * 1.5);
          badgeText = '×1.5';
        }
        break;
      }
      case 'subtractive_prism': {
        const removed = ctx.colorPool.removedColors.length;
        if (removed > 0) {
          const factor = Math.pow(1.35, removed);
          mult = roundMult(mult * factor);
          badgeText = `×${factor.toFixed(2)}`;
        }
        break;
      }
      case 'monochrome_frenzy': {
        if (
          totalColoredCleared >= 6 &&
          maxSingleColorCleared / totalColoredCleared >= 0.75
        ) {
          mult = roundMult(mult * 1.45);
          badgeText = '×1.45';
        }
        break;
      }
      case 'spectrum_tax': {
        if (distinctColorsCleared === 1 && totalColoredCleared >= 3) {
          mult = roundMult(mult * 1.6);
          badgeText = '×1.6';
        }
        break;
      }
      case 'absolute_zero': {
        if (missingColorsOnBoard > 0) {
          const factor = Math.pow(1.3, missingColorsOnBoard);
          mult = roundMult(mult * factor);
          badgeText = `×${factor.toFixed(2)}`;
        }
        break;
      }
      case 'compound_vault': {
        const tens = Math.floor(effectiveGoldNow / 10);
        if (tens > 0) {
          const bonus = Math.min(1.2, tens * 0.15);
          const factor = 1 + bonus;
          mult = roundMult(mult * factor);
          badgeText = `×${factor.toFixed(2)}`;
        }
        break;
      }
      case 'opening_finale': {
        if (
          ctx.isMoveAction &&
          (ctx.movesTakenThisStage === 1 ||
            ctx.movesLeftAfter + movesRestoredInTurn === 0)
        ) {
          mult = roundMult(mult * 1.4);
          badgeText = '×1.4';
        }
        break;
      }
      case 'blood_coin': {
        if (ctx.isMoveAction && effectiveGoldNow >= 2) {
          effectiveGoldNow -= 2;
          goldSpentInTurn += 2;
          mult = roundMult(mult * 1.55);
          badgeText = '-2G ×1.55';
        }
        break;
      }
      case 'last_stand': {
        if (ctx.movesLeftAfter + movesRestoredInTurn <= 3) {
          mult = roundMult(mult * 1.6);
          badgeText = '×1.6';
        }
        break;
      }
      case 'rainbow_catalyst': {
        if (distinctColorsCleared >= 4) {
          mult = roundMult(mult * 1.45);
          badgeText = '×1.45';
        }
        break;
      }
      case 'minimalist_seal': {
        if (emptyRelicSlots > 0) {
          const factor = Math.pow(1.25, emptyRelicSlots);
          mult = roundMult(mult * factor);
          badgeText = `×${factor.toFixed(2)}`;
        }
        break;
      }
      case 'four_match_oath': {
        if (hadFourPlusMatch) {
          mult = roundMult(mult * 1.45);
          badgeText = '×1.45';
        }
        break;
      }
      case 'glass_prism': {
        if (chips >= 300) {
          mult = roundMult(mult * 1.7);
          badgeText = '×1.7!';
        } else {
          mult = roundMult(Math.max(0.5, mult * 0.8));
          badgeText = '×0.8 裂';
        }
        break;
      }
      case 'boss_slayer': {
        if (ctx.isBoss) {
          mult = roundMult(mult * 1.45);
          badgeText = '×1.45';
        }
        break;
      }
    }

    if (badgeText) {
      frames.push({
        board: cloneBoard(board),
        chips,
        mult,
        combo,
        fx: [{ type: 'relic_ping', relicId: relic.instanceId, text: badgeText }],
        activeRelicId: relic.instanceId,
        activeRelicBadge: badgeText,
        sfx: 'relic',
        durationMs: 280
      });
    }
  }

  // Boss Monolith Penalty Check (×0.60 per monolith)
  const remainingMonoliths = countMonoliths(board);
  const bossPenaltyMult =
    ctx.isBoss && remainingMonoliths > 0 ? Math.pow(0.6, remainingMonoliths) : 1.0;

  const finalTurnScore = Math.floor(chips * mult * bossPenaltyMult);

  // Slam Frame with big score impact!
  frames.push({
    board: cloneBoard(board),
    chips,
    mult: roundMult(mult * bossPenaltyMult),
    combo,
    fx: [
      {
        type: 'shake',
        intensity:
          finalTurnScore >= 4000 ? 15 : finalTurnScore >= 1000 ? 9 : 4
      },
      {
        type: 'score_slam',
        color: finalTurnScore >= 2000 ? '#f472b6' : '#facc15',
        text: `+${finalTurnScore.toLocaleString()}`,
        subtext:
          bossPenaltyMult < 1
            ? `石碑压制 ×${bossPenaltyMult.toFixed(2)}`
            : finalTurnScore >= 2000
            ? '🔥 超级清算!'
            : '总池清算'
      }
    ],
    sfx: 'slam',
    durationMs: 420,
    isSlamFrame: true
  });

  // Boss Frost Trigger every 2 moves (more intense!)
  const projectedScore = ctx.currentStageScore + finalTurnScore;
  let bossFreezeTriggered: { row: number; col: number }[] | undefined;

  if (
    ctx.isMoveAction &&
    ctx.isBoss &&
    (ctx.bossId === 'frost_core' || ctx.bossId === 'prism_tyrant') &&
    ctx.movesTakenThisStage > 0 &&
    ctx.movesTakenThisStage % 2 === 0 &&
    projectedScore < ctx.targetScore
  ) {
    const candidates: { row: number; col: number }[] = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const t = board[r][c];
        if (!t.isMonolith && !t.isFrozen && t.color) {
          candidates.push({ row: r, col: c });
        }
      }
    }
    bossFreezeTriggered = [];
    const freezeFx: FxEvent[] = [];
    for (let i = 0; i < 2 && candidates.length > 0; i++) {
      const idx = Math.floor(Math.random() * candidates.length);
      const pos = candidates.splice(idx, 1)[0];
      board[pos.row][pos.col].isFrozen = true;
      bossFreezeTriggered.push(pos);
      freezeFx.push({
        type: 'ice_shatter',
        row: pos.row,
        col: pos.col,
        color: '#38bdf8'
      });
    }
    if (bossFreezeTriggered.length > 0) {
      freezeFx.push({
        type: 'banner',
        color: '#7dd3fc',
        text: '🧊 BOSS 极寒冰封 ×2!'
      });
      frames.push({
        board: cloneBoard(board),
        chips,
        mult: roundMult(mult * bossPenaltyMult),
        combo,
        fx: freezeFx,
        sfx: 'ice',
        durationMs: 360
      });
    }
  }

  if (!findAnyValidMove(board)) {
    board = shuffleBoardSafely(board, ctx.colorPool);
    frames.push({
      board: cloneBoard(board),
      chips,
      mult: roundMult(mult * bossPenaltyMult),
      combo,
      fx: [
        {
          type: 'banner',
          color: '#c084fc',
          text: '🔀 无可消步 · 自动洗牌'
        }
      ],
      durationMs: 340
    });
  }

  return {
    frames,
    finalBoard: cloneBoard(board, false),
    totalChips: chips,
    totalMult: mult,
    bossPenaltyMult,
    finalTurnScore,
    goldEarnedInTurn,
    goldSpentInTurn,
    movesRestoredInTurn,
    totalTilesCleared,
    maxComboReached,
    wasOverload,
    bossFreezeTriggered
  };
}
