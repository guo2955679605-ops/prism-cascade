import {
  ALL_COLORS,
  BadgeId,
  BossId,
  ColorPoolState,
  ConsumableId,
  GameState,
  GemColor,
  MIN_ACTIVE_COLORS,
  OwnedConsumable,
  OwnedRelic,
  PersistedRecords,
  ShopOffer,
  StageClearSummary
} from './types';
import {
  BOSSES,
  CONSUMABLES,
  RELICS,
  RELIC_MAP,
  getStageSpec
} from './catalog';
import { createStageBoard, getActiveColors, getDominantColor } from './board';

const RECORDS_KEY = 'prism_cascade_records_v2';
const ACTIVE_RUN_KEY = 'prism_cascade_active_run_v2';

export function saveActiveRun(state: GameState | null): void {
  try {
    if (!state || state.phase === 'gameover') {
      localStorage.removeItem(ACTIVE_RUN_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_RUN_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveRun(): GameState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (
      !parsed ||
      !Array.isArray(parsed.board) ||
      parsed.board.length !== 8 ||
      parsed.phase === 'gameover'
    ) {
      return null;
    }
    return {
      ...parsed,
      draftRerollUsed: parsed.draftRerollUsed ?? false
    };
  } catch {
    return null;
  }
}

let instanceUid = 1;
export function nextInstanceId(prefix: string): string {
  instanceUid += 1;
  return `${prefix}_${Date.now().toString(36)}_${instanceUid}`;
}

export function loadRecords(): PersistedRecords {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedRecords>;
      return {
        bestTotalScore: parsed.bestTotalScore ?? 0,
        bestSingleTurn: parsed.bestSingleTurn ?? 0,
        highestStage: parsed.highestStage ?? 0,
        victories: parsed.victories ?? 0,
        discoveredRelics: parsed.discoveredRelics ?? []
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    bestTotalScore: 0,
    bestSingleTurn: 0,
    highestStage: 0,
    victories: 0,
    discoveredRelics: []
  };
}

export function saveRecords(
  current: PersistedRecords,
  update: Partial<PersistedRecords>,
  newlyOwnedRelicIds: string[] = []
): PersistedRecords {
  const discovered = new Set([...current.discoveredRelics, ...newlyOwnedRelicIds]);
  const merged: PersistedRecords = {
    bestTotalScore: Math.max(current.bestTotalScore, update.bestTotalScore ?? 0),
    bestSingleTurn: Math.max(current.bestSingleTurn, update.bestSingleTurn ?? 0),
    highestStage: Math.max(current.highestStage, update.highestStage ?? 0),
    victories: current.victories + (update.victories ?? 0),
    discoveredRelics: Array.from(discovered)
  };
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return merged;
}

export function pickBossForAnte(ante: number, excludeBossId?: BossId): BossId {
  if (ante === 3 && excludeBossId !== 'prism_tyrant') {
    return 'prism_tyrant';
  }
  const pool = BOSSES.filter(
    (b) => (!b.isFinalOnly || ante >= 3) && b.id !== excludeBossId
  );
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function pickBannedColor(pool: ColorPoolState): GemColor {
  const active = getActiveColors(pool);
  if (active.length <= 1) return active[0] ?? 'red';
  const dominant = getDominantColor(pool);
  if (Math.random() < 0.6) return dominant;
  return active[Math.floor(Math.random() * active.length)];
}

export function createInitialColorPool(badgeId: BadgeId): ColorPoolState {
  if (badgeId === 'alchemist') {
    // Tilt toward blue instead of giving away a free permanent color deletion!
    return {
      weights: { red: 16, blue: 36, green: 16, yellow: 16, purple: 16 },
      levels: { red: 1, blue: 1, green: 1, yellow: 1, purple: 1 },
      removedColors: []
    };
  }
  return {
    weights: { red: 20, blue: 20, green: 20, yellow: 20, purple: 20 },
    levels: { red: 1, blue: 1, green: 1, yellow: 1, purple: 1 },
    removedColors: []
  };
}

export function computeStageMoves(
  baseMoves: number,
  relics: OwnedRelic[],
  isBoss: boolean,
  bossId: BossId
): number {
  let moves = baseMoves;
  if (relics.some((r) => r.defId === 'chrono_hourglass')) {
    moves += 2;
  }
  if (isBoss && bossId === 'time_tax') {
    moves = Math.max(5, moves - 2);
  }
  return moves;
}

export function startNewRun(badgeId: BadgeId): GameState {
  const colorPool = createInitialColorPool(badgeId);
  const relics: OwnedRelic[] = [];
  const consumables: OwnedConsumable[] = [];
  let gold = 4;
  let maxRelicSlots = 5;

  if (badgeId === 'demolition') {
    gold = 0;
    relics.push({ instanceId: nextInstanceId('rel'), defId: 'spark_detonator' });
  } else if (badgeId === 'alchemist') {
    consumables.push({ instanceId: nextInstanceId('con'), defId: 'paint_brush' });
  } else if (badgeId === 'merchant') {
    gold = 12;
    maxRelicSlots = 4;
    relics.push({ instanceId: nextInstanceId('rel'), defId: 'midas_touch' });
  }

  const stageSpec = getStageSpec(1, badgeId);
  const anteBossId = pickBossForAnte(1);
  const anteBossBannedColor = pickBannedColor(colorPool);
  const maxMoves = computeStageMoves(
    stageSpec.baseMoves,
    relics,
    stageSpec.isBoss,
    anteBossId
  );

  const board = createStageBoard(colorPool, {
    isBoss: stageSpec.isBoss,
    bossId: anteBossId,
    hasChromaticPurity: relics.some((r) => r.defId === 'chromatic_purity'),
    hasVolatileStock: relics.some((r) => r.defId === 'volatile_stock')
  });

  return {
    phase: 'playing',
    badgeId,
    stageNumber: 1,
    ante: 1,
    stageInAnte: 1,
    isEndless: false,
    anteBossId,
    anteBossBannedColor,
    board,
    colorPool,
    score: 0,
    targetScore: stageSpec.targetScore,
    movesLeft: maxMoves,
    maxMovesThisStage: maxMoves,
    movesTakenThisStage: 0,
    comboMovesRestoredThisStage: 0,
    gold,
    relics,
    maxRelicSlots,
    consumables,
    draftOptions: [],
    draftRerollUsed: false,
    shop: null,
    clearSummary: null,
    stats: {
      totalScore: 0,
      bestTurnScore: 0,
      stagesCleared: 0,
      bombsDetonated: 0,
      maxCombo: 0,
      goldEarnedTotal: gold
    },
    bossRerollCountInAnte: 0
  };
}

// Strict rarity gating across 36-relic pool: no easy early Epic exodia!
export function generateDraftOptions(
  ownedRelics: OwnedRelic[],
  ante: number,
  isBossReward: boolean
): string[] {
  const ownedIds = new Set(ownedRelics.map((r) => r.defId));
  const available = RELICS.filter((r) => !ownedIds.has(r.id));
  if (available.length <= 3) {
    return available.map((r) => r.id);
  }

  const picked: string[] = [];
  const used = new Set<string>();

  for (let i = 0; i < 3; i++) {
    const roll = Math.random();
    let targetRarity: 'common' | 'rare' | 'epic';
    if (isBossReward) {
      targetRarity = i === 0 ? 'epic' : roll < 0.35 ? 'epic' : 'rare';
    } else if (ante === 1) {
      targetRarity = roll < 0.72 ? 'common' : roll < 0.96 ? 'rare' : 'epic';
    } else if (ante === 2) {
      targetRarity = roll < 0.46 ? 'common' : roll < 0.88 ? 'rare' : 'epic';
    } else {
      targetRarity = roll < 0.28 ? 'common' : roll < 0.76 ? 'rare' : 'epic';
    }

    let pool = available.filter(
      (r) => r.rarity === targetRarity && !used.has(r.id)
    );
    if (pool.length === 0) {
      pool = available.filter((r) => !used.has(r.id));
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (chosen) {
      used.add(chosen.id);
      picked.push(chosen.id);
    }
  }

  return picked;
}

// Tightened shop scarcity: Color Deletion is RARE & expensive (22G -> 34G) and never in Stage 1!
// Also offers 1 paid Relic to deepen gold vs. build decisions.
export function generateShopOffer(state: GameState, rerollCost = 4): ShopOffer {
  const ownedIds = new Set(state.relics.map((r) => r.defId));
  const availableRelics = RELICS.filter((r) => !ownedIds.has(r.id));
  let relicOffer: ShopOffer['relicOffer'] = null;
  if (availableRelics.length > 0) {
    const roll = Math.random();
    const targetRarity: 'common' | 'rare' | 'epic' =
      state.ante === 1
        ? roll < 0.65
          ? 'common'
          : roll < 0.94
          ? 'rare'
          : 'epic'
        : roll < 0.4
        ? 'common'
        : roll < 0.84
        ? 'rare'
        : 'epic';
    let pool = availableRelics.filter((r) => r.rarity === targetRarity);
    if (pool.length === 0) pool = availableRelics;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const price =
      chosen.rarity === 'epic' ? 16 : chosen.rarity === 'rare' ? 12 : 9;
    relicOffer = {
      id: nextInstanceId('shop_r'),
      defId: chosen.id,
      price,
      sold: false
    };
  }

  const shuffledCons = [...CONSUMABLES].sort(() => Math.random() - 0.5);
  const consumables = shuffledCons.slice(0, 2).map((c) => ({
    id: nextInstanceId('shop_c'),
    defId: c.id as ConsumableId,
    price: c.cost,
    sold: false
  }));

  const activeColors = getActiveColors(state.colorPool);
  const shuffledColors = [...activeColors].sort(() => Math.random() - 0.5);
  const colorUpgrades = shuffledColors.slice(0, 2).map((color) => {
    const lvl = state.colorPool.levels[color];
    return {
      id: nextInstanceId('shop_u'),
      color,
      price: 5 + (lvl - 1) * 3,
      sold: false
    };
  });

  const nextStageSpec = getStageSpec(state.stageNumber + 1, state.badgeId);
  const canDeleteColor = activeColors.length > MIN_ACTIVE_COLORS;
  const removedSoFar = state.colorPool.removedColors.length;

  // Never guaranteed in Stage 1; scarce chance (40% normal, 55% after Boss) in later shops
  const deleteRollChance = state.stageInAnte === 3 ? 0.55 : 0.4;
  const deleteColorOffered =
    canDeleteColor && state.stageNumber >= 2 && Math.random() < deleteRollChance;
  const deleteColorPrice = removedSoFar === 0 ? 22 : 34;

  const tiltOffered = Math.random() < 0.65;

  return {
    relicOffer,
    consumables,
    colorUpgrades,
    deleteColorOffered,
    canDeleteColor,
    deleteColorPrice,
    deleteColorSold: false,
    tiltOffered,
    tiltPrice: 10,
    tiltSold: false,
    bossRerollAvailable: nextStageSpec.isBoss,
    bossRerollPrice: 9 + state.bossRerollCountInAnte * 5,
    bossRerollSold: false,
    rerollCost
  };
}

export function buildStageClearSummary(state: GameState): StageClearSummary {
  const spec = getStageSpec(state.stageNumber, state.badgeId);
  const hasGraceful = state.relics.some((r) => r.defId === 'graceful_finish');
  const hasHourglass = state.relics.some((r) => r.defId === 'chrono_hourglass');

  const baseGold = spec.baseGold;
  const moveBonusGold = state.movesLeft * (1 + (hasHourglass ? 1 : 0));
  const eleganceBonusGold = hasGraceful ? state.movesLeft * 2 : 0;
  const interestGold = Math.min(4, Math.floor(state.gold / 10));
  const bossExtraGold = spec.isBoss && state.anteBossId === 'time_tax' ? 6 : 0;
  const eleganceScoreBonus = hasGraceful
    ? Math.floor(state.score * 0.08 * state.movesLeft)
    : 0;

  const totalGoldEarned =
    baseGold + moveBonusGold + eleganceBonusGold + interestGold + bossExtraGold;

  const slotUnlocked =
    spec.isBoss && state.ante <= 2 && state.maxRelicSlots < 7;
  const isRunVictory = state.stageNumber === 9 && !state.isEndless;

  return {
    stageNumber: state.stageNumber,
    isBoss: spec.isBoss,
    finalScore: state.score + eleganceScoreBonus,
    targetScore: state.targetScore,
    movesLeft: state.movesLeft,
    baseGold,
    moveBonusGold,
    eleganceBonusGold,
    interestGold,
    bossExtraGold,
    eleganceScoreBonus,
    totalGoldEarned,
    slotUnlocked,
    isRunVictory
  };
}

export function removeColorFromPool(
  pool: ColorPoolState,
  targetColor: GemColor
): ColorPoolState {
  const active = getActiveColors(pool);
  if (active.length <= MIN_ACTIVE_COLORS || pool.weights[targetColor] === 0) {
    return pool;
  }
  const removedWeight = pool.weights[targetColor];
  const remaining = active.filter((c) => c !== targetColor);
  const newWeights = { ...pool.weights, [targetColor]: 0 };

  const share = Math.floor(removedWeight / remaining.length);
  let remainder = removedWeight - share * remaining.length;
  for (const c of remaining) {
    newWeights[c] += share + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
  }

  return {
    weights: newWeights,
    levels: { ...pool.levels },
    removedColors: [...pool.removedColors, targetColor]
  };
}

export function tiltColorPool(
  pool: ColorPoolState,
  fromColor: GemColor,
  toColor: GemColor
): ColorPoolState {
  if (
    fromColor === toColor ||
    pool.weights[fromColor] <= 5 ||
    pool.weights[toColor] <= 0
  ) {
    return pool;
  }
  const delta = Math.min(8, pool.weights[fromColor] - 5);
  return {
    weights: {
      ...pool.weights,
      [fromColor]: pool.weights[fromColor] - delta,
      [toColor]: pool.weights[toColor] + delta
    },
    levels: { ...pool.levels },
    removedColors: [...pool.removedColors]
  };
}

export function getRelicSellValue(defId: string): number {
  const def = RELIC_MAP[defId];
  return def ? Math.max(2, Math.floor(def.cost * 0.45)) : 2;
}

export function advanceToNextStage(state: GameState): GameState {
  const nextStageNumber = state.stageNumber + 1;
  const spec = getStageSpec(nextStageNumber, state.badgeId);
  const isNewAnte = spec.ante > state.ante;

  const anteBossId = isNewAnte
    ? state.nextAnteBossId ?? pickBossForAnte(spec.ante, state.anteBossId)
    : state.anteBossId;
  const anteBossBannedColor = isNewAnte
    ? state.nextAnteBossBannedColor ?? pickBannedColor(state.colorPool)
    : state.anteBossBannedColor;

  const maxMoves = computeStageMoves(
    spec.baseMoves,
    state.relics,
    spec.isBoss,
    anteBossId
  );

  const board = createStageBoard(state.colorPool, {
    isBoss: spec.isBoss,
    bossId: anteBossId,
    hasChromaticPurity: state.relics.some((r) => r.defId === 'chromatic_purity'),
    hasVolatileStock: state.relics.some((r) => r.defId === 'volatile_stock')
  });

  return {
    ...state,
    phase: 'playing',
    stageNumber: nextStageNumber,
    ante: spec.ante,
    stageInAnte: spec.stageInAnte,
    anteBossId,
    anteBossBannedColor,
    nextAnteBossId: undefined,
    nextAnteBossBannedColor: undefined,
    board,
    score: 0,
    targetScore: spec.targetScore,
    movesLeft: maxMoves,
    maxMovesThisStage: maxMoves,
    movesTakenThisStage: 0,
    comboMovesRestoredThisStage: 0,
    draftOptions: [],
    draftRerollUsed: false,
    shop: null,
    clearSummary: null,
    bossRerollCountInAnte: isNewAnte ? 0 : state.bossRerollCountInAnte
  };
}

export function normalizePoolDisplayPercent(
  pool: ColorPoolState
): Record<GemColor, number> {
  const total = ALL_COLORS.reduce((s, c) => s + pool.weights[c], 0);
  const res = {} as Record<GemColor, number>;
  for (const c of ALL_COLORS) {
    res[c] = total > 0 ? Math.round((pool.weights[c] / total) * 100) : 0;
  }
  return res;
}
