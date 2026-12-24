export type GemColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple';

export const ALL_COLORS: GemColor[] = ['red', 'blue', 'green', 'yellow', 'purple'];

export const BOARD_SIZE = 8;
export const MAX_CASCADE_WAVES = 12;
export const MAX_CONSUMABLES = 3;
export const MIN_ACTIVE_COLORS = 3;

export type TileSpecial = 'none' | 'bomb';
export type ClearKind = 'match' | 'bomb' | 'lightning';

export interface Tile {
  id: string;
  row: number;
  col: number;
  color: GemColor | null; // null for obsidian monoliths
  special: TileSpecial;
  isGold: boolean;
  isFrozen: boolean;
  isMonolith: boolean;
  justSpawned?: boolean;
  justTransformed?: boolean;
  dropRows?: number; // exact vertical distance fallen for smooth spring gravity
  isClearing?: boolean;
  clearKind?: ClearKind;
}

export type Archetype = 'bomb' | 'mono' | 'greed' | 'flex';
export type Rarity = 'common' | 'rare' | 'epic';

export interface RelicDef {
  id: string;
  name: string;
  archetype: Archetype;
  rarity: Rarity;
  cost: number;
  icon: string;
  shortTag: string;
  description: string;
  timing: 'on_match' | 'on_turn_end' | 'passive' | 'on_stage_end';
}

export type ConsumableId =
  | 'mini_bomb'
  | 'paint_brush'
  | 'polar_glove'
  | 'break_laser'
  | 'quantum_shuffle'
  | 'assimilate_potion';

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  cost: number;
  icon: string;
  needsTarget: 'none' | 'cell' | 'cell_with_color' | 'adjacent_pair';
  description: string;
}

export type BossId =
  | 'frost_core'
  | 'color_ban'
  | 'obsidian_monolith'
  | 'gravity_shackle'
  | 'time_tax'
  | 'prism_tyrant';

export interface BossDef {
  id: BossId;
  name: string;
  icon: string;
  tag: string;
  description: string;
  isFinalOnly?: boolean;
}

export type BadgeId = 'standard' | 'demolition' | 'alchemist' | 'merchant';

export interface BadgeDef {
  id: BadgeId;
  name: string;
  icon: string;
  accent: string;
  subtitle: string;
  pros: string;
  cons: string;
}

export interface StageSpec {
  stageNumber: number; // 1..9, 10+ endless
  ante: number; // 1..3, 4+
  stageInAnte: 1 | 2 | 3; // 3 = Boss
  isBoss: boolean;
  baseMoves: number;
  targetScore: number;
  baseGold: number;
}

export interface ColorPoolState {
  weights: Record<GemColor, number>; // 0 means permanently deleted
  levels: Record<GemColor, number>; // Lv.1 = 8 base chips, +6 per level
  removedColors: GemColor[];
}

export interface OwnedRelic {
  instanceId: string;
  defId: string;
}

export interface OwnedConsumable {
  instanceId: string;
  defId: ConsumableId;
}

export interface ShopOffer {
  relicOffer: { id: string; defId: string; price: number; sold: boolean } | null;
  consumables: { id: string; defId: ConsumableId; price: number; sold: boolean }[];
  colorUpgrades: { id: string; color: GemColor; price: number; sold: boolean }[];
  deleteColorOffered: boolean; // scarce! not guaranteed every shop
  canDeleteColor: boolean;
  deleteColorPrice: number;
  deleteColorSold: boolean;
  tiltOffered: boolean;
  tiltPrice: number;
  tiltSold: boolean;
  bossRerollAvailable: boolean;
  bossRerollPrice: number;
  bossRerollSold: boolean;
  rerollCost: number;
}

export interface StageClearSummary {
  stageNumber: number;
  isBoss: boolean;
  finalScore: number;
  targetScore: number;
  movesLeft: number;
  baseGold: number;
  moveBonusGold: number;
  eleganceBonusGold: number;
  interestGold: number;
  bossExtraGold: number;
  eleganceScoreBonus: number;
  totalGoldEarned: number;
  slotUnlocked: boolean;
  isRunVictory: boolean;
}

export interface FxEvent {
  type:
    | 'burst'
    | 'match_beam'
    | 'bomb_wave'
    | 'lightning'
    | 'popup'
    | 'banner'
    | 'relic_ping'
    | 'shake'
    | 'overload'
    | 'ice_shatter'
    | 'monolith_break'
    | 'gold_spark'
    | 'score_slam';
  row?: number;
  col?: number;
  cells?: { row: number; col: number }[];
  radius?: number;
  color?: string;
  text?: string;
  subtext?: string;
  relicId?: string;
  intensity?: number;
}

export interface ResolutionFrame {
  board: Tile[][];
  chips: number;
  mult: number;
  combo: number;
  fx: FxEvent[];
  activeRelicId?: string;
  activeRelicBadge?: string;
  sfx?:
    | 'match'
    | 'bomb'
    | 'lightning'
    | 'relic'
    | 'overload'
    | 'ice'
    | 'gold'
    | 'slam';
  durationMs: number;
  isSlamFrame?: boolean;
}

export interface TurnResolutionResult {
  frames: ResolutionFrame[];
  finalBoard: Tile[][];
  totalChips: number;
  totalMult: number;
  bossPenaltyMult: number;
  finalTurnScore: number;
  goldEarnedInTurn: number;
  goldSpentInTurn: number;
  movesRestoredInTurn: number;
  totalTilesCleared: number;
  maxComboReached: number;
  wasOverload: boolean;
  bossFreezeTriggered?: { row: number; col: number }[];
}

export type GamePhase =
  | 'start'
  | 'playing'
  | 'stage_clear'
  | 'draft'
  | 'shop'
  | 'victory'
  | 'gameover';

export interface RunStats {
  totalScore: number;
  bestTurnScore: number;
  stagesCleared: number;
  bombsDetonated: number;
  maxCombo: number;
  goldEarnedTotal: number;
}

export interface PersistedRecords {
  bestTotalScore: number;
  bestSingleTurn: number;
  highestStage: number;
  victories: number;
  discoveredRelics: string[];
}

export interface GameState {
  phase: GamePhase;
  badgeId: BadgeId;
  stageNumber: number;
  ante: number;
  stageInAnte: 1 | 2 | 3;
  isEndless: boolean;
  anteBossId: BossId;
  anteBossBannedColor: GemColor;

  board: Tile[][];
  colorPool: ColorPoolState;
  score: number;
  targetScore: number;
  movesLeft: number;
  maxMovesThisStage: number;
  movesTakenThisStage: number;
  comboMovesRestoredThisStage: number;

  gold: number;
  relics: OwnedRelic[];
  maxRelicSlots: number;
  consumables: OwnedConsumable[];

  draftOptions: string[]; // relic defIds
  draftRerollUsed: boolean;
  shop: ShopOffer | null;
  clearSummary: StageClearSummary | null;

  stats: RunStats;
  bossRerollCountInAnte: number;
  nextAnteBossId?: BossId;
  nextAnteBossBannedColor?: GemColor;
}
