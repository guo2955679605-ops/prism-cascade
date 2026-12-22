import {
  ALL_COLORS,
  BOARD_SIZE,
  BossId,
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
  gold: number;
  isBoss: boolean;
  bossId: BossId;
  bossBannedColor: GemColor;
  movesTakenThisStage: number; // after this move if move-consuming
  movesLeftAfter: number;
  comboMovesRestoredThisStage: number;
  isMoveAction: boolean; // false for free consumables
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
  let base = pool.levels[color] * 10;
  if (color === 'blue' && relicIds.has('azure_crystal')) {
    base += 10;
  }
  if (relicIds.has('dominant_amp') && color === getDominantColor(pool)) {
    base += 15;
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
  let movesRestoredInTurn = 0;
  let totalTilesCleared = 0;
  let maxComboReached = 0;
  let wasOverload = false;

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

    frames.push({
      board: cloneBoard(board),
      chips,
      mult,
      combo,
      fx: [],
      durationMs: 130
    });
  } else if (action.type === 'detonate_bomb') {
    initialBombs.push({ row: action.row, col: action.col });
  } else if (action.type === 'mini_bomb') {
    initialBombs.push({ row: action.row, col: action.col, isExternal: true });
  } else if (action.type === 'free_resolve') {
    preferredCells = action.preferredCells ?? [];
  }

  const bombRadius = relicIds.has('chain_fusion') ? 2 : 1;
  const cascadeMultStep = relicIds.has('cascade_amp') ? 2.5 : 1.0;

  // Cascade Loop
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
        ctx.isBoss && ctx.bossId === 'gravity_shackle' && combo > 3;
      if (!shackleBlocked) {
        mult = roundMult(mult + cascadeMultStep);
      }
      if (
        relicIds.has('perpetual_tempo') &&
        ctx.comboMovesRestoredThisStage + movesRestoredInTurn < 4
      ) {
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

      for (const cell of group.cells) {
        const key = `${cell.row},${cell.col}`;
        clearedKeys.add(key);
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

        // Adjacent ice / monolith shatter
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
            waveIceOrMonolithBroken += 1;
            waveFx.push({
              type: 'monolith_break',
              row: ar,
              col: ac,
              color: '#a855f7'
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

      // Shape bonus
      if (group.isFiveOrShape) {
        groupChips += 50;
        mult = roundMult(mult + 2.5);
      } else if (group.isFourPlus) {
        groupChips += 20;
        mult = roundMult(mult + 1.0);
      }

      chips += groupChips;

      // Gold Rush relic
      if (goldInGroup > 0 && relicIds.has('gold_rush')) {
        goldEarnedInTurn += goldInGroup;
        mult = roundMult(mult + 1.5 * goldInGroup);
        waveFx.push({
          type: 'popup',
          row: group.anchor.row,
          col: group.anchor.col,
          color: '#fde047',
          text: `+${goldInGroup}G  +${(1.5 * goldInGroup).toFixed(1)}×`
        });
      } else if (groupChips > 0) {
        waveFx.push({
          type: 'popup',
          row: group.anchor.row,
          col: group.anchor.col,
          color: COLOR_META[group.color].hex,
          text: `+${groupChips}`,
          subtext: group.isFiveOrShape
            ? '5消 +2.5×'
            : group.isFourPlus
            ? '4消 +1×'
            : combo >= 2
            ? `${combo}连消!`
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

      // Harmonic Resonance (consecutive same-color match)
      if (relicIds.has('harmonic_resonance')) {
        if (lastMatchedColor === group.color) {
          mult = roundMult(mult * 1.5);
          waveFx.push({
            type: 'popup',
            row: Math.max(0, group.anchor.row - 1),
            col: group.anchor.col,
            color: '#38bdf8',
            text: '同频 ×1.5!'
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
          type: 'popup',
          row: group.anchor.row,
          col: group.anchor.col,
          color: '#fb923c',
          text: '💣 雷管生成!'
        });
      }

      // Crimson Storm: Red match 25% lightning column
      if (
        relicIds.has('crimson_storm') &&
        group.color === 'red' &&
        Math.random() < 0.25
      ) {
        const targetCol = Math.floor(Math.random() * BOARD_SIZE);
        lightningCols.push(targetCol);
      }
    }

    // 3. Process Bombs & Lightning Chains (BFS!)
    const detonatedBombKeys = new Set<string>();
    const aftershockPendingCount = { count: 0 };

    while (waveBombQueue.length > 0 || lightningCols.length > 0) {
      // Handle Bombs
      while (waveBombQueue.length > 0) {
        const b = waveBombQueue.shift()!;
        const bKey = `${b.row},${b.col}`;
        if (!b.isExternal && detonatedBombKeys.has(bKey)) continue;
        if (!b.isExternal) {
          detonatedBombKeys.add(bKey);
          clearedKeys.add(bKey);
        }
        waveSfx = 'bomb';

        if (b.fromChain && relicIds.has('chain_fusion')) {
          mult = roundMult(mult * 2.0);
          waveFx.push({
            type: 'popup',
            row: b.row,
            col: b.col,
            color: '#ff6b4a',
            text: '连环聚变 ×2!'
          });
        }

        if (relicIds.has('blast_capacitor')) {
          chips += 60;
          mult = roundMult(mult + 2.0);
        }

        const rRad = b.isExternal ? 1 : bombRadius;
        waveFx.push({
          type: 'bomb_wave',
          row: b.row,
          col: b.col,
          radius: rRad,
          color: '#ff6b4a'
        });
        waveFx.push({
          type: 'shake',
          intensity: rRad >= 2 || b.fromChain ? 10 : 6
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

            if (t.isMonolith) {
              waveIceOrMonolithBroken += 1;
              waveFx.push({ type: 'monolith_break', row: r, col: c, color: '#a855f7' });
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

        // Also score the detonating bomb tile itself if not external and wasn't counted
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
          mult = roundMult(mult + 1.5 * bombGold);
        }

        waveFx.push({
          type: 'popup',
          row: b.row,
          col: b.col,
          color: '#fb923c',
          text: `💥 +${bombChips}`
        });

        if (relicIds.has('aftershock_core') && Math.random() < 0.35) {
          aftershockPendingCount.count += 1;
        }
      }

      // Handle Lightning Columns
      while (lightningCols.length > 0) {
        const col = lightningCols.shift()!;
        waveSfx = 'lightning';
        waveFx.push({ type: 'lightning', col, color: '#38bdf8' });
        waveFx.push({ type: 'shake', intensity: 7 });

        if (relicIds.has('blast_capacitor')) {
          chips += 60;
          mult = roundMult(mult + 2.0);
        }

        let boltChips = 0;
        let boltGold = 0;
        const teslaMult = relicIds.has('tesla_coil') ? 2 : 1;

        for (let r = 0; r < BOARD_SIZE; r++) {
          const k = `${r},${col}`;
          const t = board[r][col];
          if (t.special === 'bomb' && !detonatedBombKeys.has(k)) {
            waveBombQueue.push({ row: r, col, fromChain: true });
            if (relicIds.has('tesla_coil')) {
              mult = roundMult(mult + 3.0);
            }
          }
          if (clearedKeys.has(k)) continue;
          clearedKeys.add(k);

          if (t.isMonolith) {
            waveIceOrMonolithBroken += 1;
            waveFx.push({ type: 'monolith_break', row: r, col, color: '#a855f7' });
          } else {
            if (t.isFrozen) {
              waveIceOrMonolithBroken += 1;
              waveFx.push({ type: 'ice_shatter', row: r, col, color: '#7dd3fc' });
            }
            if (t.color) {
              clearedColorCounts[t.color] += 1;
              boltChips +=
                getTileBaseChips(
                  t.color,
                  t.isGold,
                  ctx.colorPool,
                  relicIds,
                  ctx.isBoss,
                  ctx.bossId,
                  ctx.bossBannedColor
                ) * teslaMult;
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
          mult = roundMult(mult + 1.5 * boltGold);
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

    // 4. Icebreaker Maul trigger
    if (waveIceOrMonolithBroken > 0 && relicIds.has('icebreaker_maul')) {
      chips += 120 * waveIceOrMonolithBroken;
      mult = roundMult(mult * Math.pow(1.8, waveIceOrMonolithBroken));
      waveFx.push({
        type: 'popup',
        row: 2,
        col: 3,
        color: '#7dd3fc',
        text: `破冰重锤 ×${Math.pow(1.8, waveIceOrMonolithBroken).toFixed(1)}!`
      });
    }

    totalTilesCleared += clearedKeys.size;

    // 5. Midas Touch: turn 1 surviving normal tile into Gold
    if (relicIds.has('midas_touch') && matchGroups.length > 0) {
      const candidates: Tile[] = [];
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const k = `${r},${c}`;
          const t = board[r][c];
          if (
            !clearedKeys.has(k) &&
            !t.isMonolith &&
            !t.isGold &&
            t.color
          ) {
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

    // Frame A: Pop / Blast moment
    frames.push({
      board: cloneBoard(board),
      chips,
      mult,
      combo,
      fx: waveFx,
      sfx: waveSfx,
      durationMs: 250
    });

    // Apply Gravity & Refill
    board = applyGravityAndRefill(board, clearedKeys, ctx.colorPool, spawnedBombs);

    // Aftershock Core: spawn extra bombs on random normal tiles
    if (aftershockPendingCount.count > 0) {
      const normalCells: { row: number; col: number }[] = [];
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const t = board[r][c];
          if (!t.isMonolith && !t.isFrozen && t.special === 'none' && t.color) {
            normalCells.push({ row: r, col: c });
          }
        }
      }
      for (let i = 0; i < aftershockPendingCount.count && normalCells.length > 0; i++) {
        const idx = Math.floor(Math.random() * normalCells.length);
        const pos = normalCells.splice(idx, 1)[0];
        board[pos.row][pos.col].special = 'bomb';
        board[pos.row][pos.col].justTransformed = true;
      }
    }

    // Frame B: Post-Gravity Refill
    frames.push({
      board: cloneBoard(board),
      chips,
      mult,
      combo,
      fx: [],
      durationMs: 180
    });
  }

  // Overload Finisher if board still has matches at wave 15!
  if (combo >= MAX_CASCADE_WAVES && findMatchGroups(board).length > 0) {
    wasOverload = true;
    chips += 300;
    mult = roundMult(mult * 2.0);
    board = stabilizeBoardNoMatches(board, ctx.colorPool);
    frames.push({
      board: cloneBoard(board),
      chips,
      mult,
      combo,
      fx: [
        { type: 'overload', color: '#f472b6' },
        { type: 'shake', intensity: 14 },
        {
          type: 'popup',
          row: 3,
          col: 3,
          color: '#f472b6',
          text: '⚡ OVERLOAD 过载!',
          subtext: '+300 分  ×2.0 倍率'
        }
      ],
      sfx: 'overload',
      durationMs: 420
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

  const effectiveGoldNow = ctx.gold + goldEarnedInTurn;

  for (const relic of ctx.relics) {
    let badgeText: string | null = null;

    switch (relic.defId) {
      case 'chromatic_purity': {
        chips += 30;
        badgeText = '+30 分';
        break;
      }
      case 'overload_engine': {
        const stacks = Math.floor(chips / 200);
        if (stacks > 0) {
          const addM = stacks * 2.0;
          mult = roundMult(mult + addM);
          badgeText = `+${addM.toFixed(0)}×`;
        }
        break;
      }
      case 'doomsday_fuse': {
        if (totalTilesCleared >= 15) {
          mult = roundMult(mult * 2.0);
          badgeText = '×2.0';
        }
        break;
      }
      case 'subtractive_prism': {
        const removed = ctx.colorPool.removedColors.length;
        if (removed > 0) {
          const factor = Math.pow(1.5, removed);
          mult = roundMult(mult * factor);
          badgeText = `×${factor.toFixed(2)}`;
        }
        break;
      }
      case 'monochrome_frenzy': {
        if (
          totalColoredCleared >= 3 &&
          maxSingleColorCleared / totalColoredCleared >= 0.7
        ) {
          mult = roundMult(mult * 2.0);
          badgeText = '×2.0';
        }
        break;
      }
      case 'absolute_zero': {
        if (missingColorsOnBoard > 0) {
          const factor = Math.pow(1.6, missingColorsOnBoard);
          mult = roundMult(mult * factor);
          badgeText = `×${factor.toFixed(2)}`;
        }
        break;
      }
      case 'compound_vault': {
        const tens = Math.floor(effectiveGoldNow / 10);
        if (tens > 0) {
          const factor = 1 + tens * 0.35;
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
          mult = roundMult(mult * 2.0);
          badgeText = '×2.0';
        }
        break;
      }
      case 'rainbow_catalyst': {
        if (distinctColorsCleared >= 3) {
          mult = roundMult(mult * 1.8);
          badgeText = '×1.8';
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
        durationMs: 260
      });
    }
  }

  // Boss Monolith Penalty Check
  const remainingMonoliths = countMonoliths(board);
  const bossPenaltyMult =
    ctx.isBoss && remainingMonoliths > 0 ? Math.pow(0.65, remainingMonoliths) : 1.0;

  const finalTurnScore = Math.floor(chips * mult * bossPenaltyMult);

  // Slam Frame
  frames.push({
    board: cloneBoard(board),
    chips,
    mult: roundMult(mult * bossPenaltyMult),
    combo,
    fx: [
      { type: 'shake', intensity: finalTurnScore >= 5000 ? 12 : finalTurnScore >= 1000 ? 7 : 4 },
      {
        type: 'popup',
        row: 3,
        col: 3,
        color: '#facc15',
        text: `+${finalTurnScore.toLocaleString()}`,
        subtext:
          bossPenaltyMult < 1
            ? `石碑压制 ×${bossPenaltyMult.toFixed(2)}`
            : '总池清算!'
      }
    ],
    sfx: 'slam',
    durationMs: 360
  });

  // Boss Frost Trigger every 3 moves (only if stage not yet cleared)
  const projectedScore = ctx.currentStageScore + finalTurnScore;
  let bossFreezeTriggered: { row: number; col: number }[] | undefined;

  if (
    ctx.isMoveAction &&
    ctx.isBoss &&
    (ctx.bossId === 'frost_core' || ctx.bossId === 'prism_tyrant') &&
    ctx.movesTakenThisStage > 0 &&
    ctx.movesTakenThisStage % 3 === 0 &&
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
        type: 'popup',
        row: 2,
        col: 3,
        color: '#7dd3fc',
        text: '🧊 Boss 冰封 ×2!'
      });
      frames.push({
        board: cloneBoard(board),
        chips,
        mult: roundMult(mult * bossPenaltyMult),
        combo,
        fx: freezeFx,
        sfx: 'ice',
        durationMs: 320
      });
    }
  }

  // Ensure no deadlock on board
  if (!findAnyValidMove(board)) {
    board = shuffleBoardSafely(board, ctx.colorPool);
    frames.push({
      board: cloneBoard(board),
      chips,
      mult: roundMult(mult * bossPenaltyMult),
      combo,
      fx: [
        {
          type: 'popup',
          row: 3,
          col: 3,
          color: '#c084fc',
          text: '🔀 无可消步·自动洗牌'
        }
      ],
      durationMs: 320
    });
  }

  return {
    frames,
    finalBoard: board,
    totalChips: chips,
    totalMult: mult,
    bossPenaltyMult,
    finalTurnScore,
    goldEarnedInTurn,
    movesRestoredInTurn,
    totalTilesCleared,
    maxComboReached,
    wasOverload,
    bossFreezeTriggered
  };
}
