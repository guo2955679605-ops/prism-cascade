import {
  BadgeDef,
  BadgeId,
  BossDef,
  BossId,
  ConsumableDef,
  ConsumableId,
  GemColor,
  RelicDef,
  StageSpec
} from './types';

export interface ColorMeta {
  id: GemColor;
  name: string;
  shortName: string;
  hex: string;
  glow: string;
  dark: string;
  shape: 'diamond' | 'drop' | 'leaf' | 'star' | 'hex';
}

export const COLOR_META: Record<GemColor, ColorMeta> = {
  red: {
    id: 'red',
    name: '红宝石',
    shortName: '红',
    hex: '#ff3d6e',
    glow: 'rgba(255, 61, 110, 0.72)',
    dark: '#7a1030',
    shape: 'diamond'
  },
  blue: {
    id: 'blue',
    name: '蓝晶石',
    shortName: '蓝',
    hex: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.72)',
    dark: '#0c4a6e',
    shape: 'drop'
  },
  green: {
    id: 'green',
    name: '翡翠叶',
    shortName: '绿',
    hex: '#22e58b',
    glow: 'rgba(34, 229, 139, 0.7)',
    dark: '#065f46',
    shape: 'leaf'
  },
  yellow: {
    id: 'yellow',
    name: '琥珀星',
    shortName: '黄',
    hex: '#facc15',
    glow: 'rgba(250, 204, 21, 0.72)',
    dark: '#713f12',
    shape: 'star'
  },
  purple: {
    id: 'purple',
    name: '紫水晶',
    shortName: '紫',
    hex: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.74)',
    dark: '#581c87',
    shape: 'hex'
  }
};

export const ARCHETYPE_META = {
  bomb: { label: '爆破连锁', color: '#ff5c4d', bg: 'rgba(255, 92, 77, 0.16)' },
  mono: { label: '纯色叠乘', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)' },
  greed: { label: '贪婪节奏', color: '#facc15', bg: 'rgba(250, 204, 21, 0.16)' },
  flex: { label: '通用强化', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.16)' }
} as const;

export const RARITY_META = {
  common: { label: '普通', color: '#94a3b8', border: 'rgba(148, 163, 184, 0.45)' },
  rare: { label: '稀有', color: '#38bdf8', border: 'rgba(56, 189, 248, 0.7)' },
  epic: { label: '史诗', color: '#f472b6', border: 'rgba(244, 114, 182, 0.85)' }
} as const;

export const RELICS: RelicDef[] = [
  // ================= 流派 A：爆破连锁流 (7) =================
  {
    id: 'spark_detonator',
    name: '微光雷管',
    archetype: 'bomb',
    rarity: 'common',
    cost: 6,
    icon: '💣',
    shortTag: '4+消留炸弹',
    description: '每次消除 4 个及以上同色方块时，在原地留下一颗 3×3 炸弹。',
    timing: 'on_match'
  },
  {
    id: 'chain_fusion',
    name: '连锁聚变',
    archetype: 'bomb',
    rarity: 'rare',
    cost: 8,
    icon: '☢️',
    shortTag: '5×5 & 引爆×2',
    description: '炸弹爆炸范围 +1 圈（5×5），且炸弹引爆其他炸弹时本步倍率 ×2.0。',
    timing: 'on_match'
  },
  {
    id: 'crimson_storm',
    name: '赤红雷暴',
    archetype: 'bomb',
    rarity: 'rare',
    cost: 8,
    icon: '⚡',
    shortTag: '消红25%落雷',
    description: '每次消除红色方块，有 25% 概率触发闪电劈掉随机一整列。',
    timing: 'on_match'
  },
  {
    id: 'blast_capacitor',
    name: '爆破充能',
    archetype: 'bomb',
    rarity: 'common',
    cost: 6,
    icon: '🔋',
    shortTag: '爆/雷 +60分 +2×',
    description: '每引爆 1 颗炸弹或触发 1 次闪电，本步基础分 +60、倍率 +2.0。',
    timing: 'on_match'
  },
  {
    id: 'aftershock_core',
    name: '余震核心',
    archetype: 'bomb',
    rarity: 'epic',
    cost: 10,
    icon: '🌋',
    shortTag: '爆后35%再生雷',
    description: '每次炸弹爆炸结束后，有 35% 概率在随机普通格再生 1 颗炸弹。',
    timing: 'on_match'
  },
  {
    id: 'tesla_coil',
    name: '高压线圈',
    archetype: 'bomb',
    rarity: 'rare',
    cost: 8,
    icon: '🌩️',
    shortTag: '闪电暴击×2',
    description: '闪电劈中的方块基础分 ×2，且闪电穿过炸弹时立刻引爆并额外倍率 +3.0。',
    timing: 'on_match'
  },
  {
    id: 'doomsday_fuse',
    name: '末日引信',
    archetype: 'bomb',
    rarity: 'epic',
    cost: 10,
    icon: '☄️',
    shortTag: '单步消≥15块 ×2',
    description: '结算时，若本步累计消除方块数 ≥ 15 个，本步倍率 ×2.0。',
    timing: 'on_turn_end'
  },

  // ================= 流派 B：纯色叠乘流 (7) =================
  {
    id: 'azure_crystal',
    name: '湛蓝晶体',
    archetype: 'mono',
    rarity: 'common',
    cost: 6,
    icon: '💎',
    shortTag: '蓝块基础分+10',
    description: '蓝色方块的基础得分永久 +10（可与商店升色叠加）。',
    timing: 'passive'
  },
  {
    id: 'subtractive_prism',
    name: '减色棱镜',
    archetype: 'mono',
    rarity: 'epic',
    cost: 10,
    icon: '🔮',
    shortTag: '每删1色 ×1.5',
    description: '配色池每永久移除 1 种颜色，结算时本步倍率 ×1.5（删 2 色即 ×2.25）。',
    timing: 'on_turn_end'
  },
  {
    id: 'harmonic_resonance',
    name: '同频共振',
    archetype: 'mono',
    rarity: 'rare',
    cost: 8,
    icon: '🌀',
    shortTag: '连消同色倍率翻倍',
    description: '单步内每次连续消除同一种颜色，本步倍率立即 ×1.5（连同色越多越爆炸）。',
    timing: 'on_match'
  },
  {
    id: 'monochrome_frenzy',
    name: '单色狂热',
    archetype: 'mono',
    rarity: 'rare',
    cost: 8,
    icon: '🎨',
    shortTag: '主色占比≥70% ×2',
    description: '结算时，若本步消除的方块 ≥ 70% 为同一种颜色，本步倍率 ×2.0。',
    timing: 'on_turn_end'
  },
  {
    id: 'chromatic_purity',
    name: '色彩提纯',
    archetype: 'mono',
    rarity: 'common',
    cost: 6,
    icon: '🧪',
    shortTag: '开局染4块主色',
    description: '每关开局自动将 4 颗杂色方块染成配色池占比最高的主色，并额外 +30 分/步。',
    timing: 'on_turn_end'
  },
  {
    id: 'dominant_amp',
    name: '主色增幅',
    archetype: 'mono',
    rarity: 'common',
    cost: 6,
    icon: '✨',
    shortTag: '主色基础分+15',
    description: '配色池占比最高的颜色（平局取最高等级色）单块基础分永久 +15。',
    timing: 'passive'
  },
  {
    id: 'absolute_zero',
    name: '绝对零度',
    archetype: 'mono',
    rarity: 'epic',
    cost: 10,
    icon: '❄️',
    shortTag: '场上每缺1色 ×1.6',
    description: '结算时，当前棋盘上每完全不存在 1 种颜色（含删色/清零），本步倍率 ×1.6。',
    timing: 'on_turn_end'
  },

  // ================= 流派 C：贪婪/节奏流 (7) =================
  {
    id: 'graceful_finish',
    name: '优雅终结',
    archetype: 'greed',
    rarity: 'common',
    cost: 6,
    icon: '👑',
    shortTag: '剩步+3金 & +12%分',
    description: '过关时每剩余 1 步额外给 +3 金币，且本关总分额外追加每步 +12% 冲榜赏分。',
    timing: 'on_stage_end'
  },
  {
    id: 'perpetual_tempo',
    name: '永动节拍',
    archetype: 'greed',
    rarity: 'rare',
    cost: 8,
    icon: '⏱️',
    shortTag: '自动连锁回1步',
    description: '每触发 1 次自动掉落连锁（Combo ≥ 2），恢复 1 步（每关上限恢复 4 步）。',
    timing: 'on_match'
  },
  {
    id: 'midas_touch',
    name: '点石成金',
    archetype: 'greed',
    rarity: 'common',
    cost: 6,
    icon: '🪙',
    shortTag: '消除生成黄金块',
    description: '每次消除时，随机把棋盘上 1 个普通方块变成「黄金方块」（消除基础分 ×2）。',
    timing: 'on_match'
  },
  {
    id: 'gold_rush',
    name: '黄金狂热',
    archetype: 'greed',
    rarity: 'rare',
    cost: 8,
    icon: '💰',
    shortTag: '消金+1G & +1.5×',
    description: '每消除 1 个黄金方块，立刻获得 +1 金币且本步倍率 +1.5。',
    timing: 'on_match'
  },
  {
    id: 'compound_vault',
    name: '复利金库',
    archetype: 'greed',
    rarity: 'epic',
    cost: 10,
    icon: '🏦',
    shortTag: '每10金 +0.35×乘区',
    description: '结算时，每持有 10 金币提供 +0.35× 全局乘区（例：40G 时本步倍率 ×2.4）。',
    timing: 'on_turn_end'
  },
  {
    id: 'opening_finale',
    name: '起手绝杀',
    archetype: 'greed',
    rarity: 'common',
    cost: 6,
    icon: '🎯',
    shortTag: '首步与末步 ×2.0',
    description: '每关的第 1 步和最后 1 步，结算时本步倍率 ×2.0。',
    timing: 'on_turn_end'
  },
  {
    id: 'chrono_hourglass',
    name: '时空沙漏',
    archetype: 'greed',
    rarity: 'rare',
    cost: 8,
    icon: '⏳',
    shortTag: '步数+2 & 剩步+1G',
    description: '每关初始步数 +2，且过关时每剩余 1 步额外获得 +1 金币。',
    timing: 'passive'
  },

  // ================= 通用 / 跨流派润滑卡 (4) =================
  {
    id: 'cascade_amp',
    name: '连消放大器',
    archetype: 'flex',
    rarity: 'common',
    cost: 6,
    icon: '📡',
    shortTag: '连锁增量 +2.5×',
    description: '自动掉落连锁（Combo ≥ 2）每波提供的倍率增量从 +1.0 提升至 +2.5。',
    timing: 'passive'
  },
  {
    id: 'icebreaker_maul',
    name: '破冰重锤',
    archetype: 'flex',
    rarity: 'common',
    cost: 6,
    icon: '🔨',
    shortTag: '破冰/碎碑 ×1.8',
    description: '本步每震碎 1 个冰冻块或击碎 1 座 Boss 石碑，基础分 +120 且倍率 ×1.8。',
    timing: 'on_match'
  },
  {
    id: 'rainbow_catalyst',
    name: '彩虹触媒',
    archetype: 'flex',
    rarity: 'rare',
    cost: 8,
    icon: '🌈',
    shortTag: '单步≥3色 ×1.8',
    description: '结算时，若本步累计消除了 ≥ 3 种不同颜色，本步倍率 ×1.8。',
    timing: 'on_turn_end'
  },
  {
    id: 'overload_engine',
    name: '过载引擎',
    archetype: 'flex',
    rarity: 'epic',
    cost: 10,
    icon: '⚙️',
    shortTag: '每200分 +2.0×',
    description: '结算时，本步基础分每满 200 点，额外叠加 +2.0 倍率。',
    timing: 'on_turn_end'
  }
];

export const RELIC_MAP: Record<string, RelicDef> = Object.fromEntries(
  RELICS.map((r) => [r.id, r])
);

export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'mini_bomb',
    name: '微型炸弹',
    cost: 5,
    icon: '🧨',
    needsTarget: 'cell',
    description: '免费动作：点击任意格引爆 3×3，可触发连环炸弹、碎冰与击毁石碑并计入得分！'
  },
  {
    id: 'paint_brush',
    name: '染色刷',
    cost: 5,
    icon: '🖌️',
    needsTarget: 'cell_with_color',
    description: '免费动作：选择目标颜色后点击棋盘，将 3×3 区域普通方块全部染成该颜色。'
  },
  {
    id: 'polar_glove',
    name: '极性手套',
    cost: 4,
    icon: '🧤',
    needsTarget: 'adjacent_pair',
    description: '免费动作：强制交换任意两格相邻非障碍方块（无需构成三消；若成消则免费结算）。'
  },
  {
    id: 'break_laser',
    name: '破障激光',
    cost: 6,
    icon: '🔦',
    needsTarget: 'cell',
    description: '免费动作：点中 Boss 石碑直接粉碎；点其他格则解除全盘所有冰冻（无冰冻时炸毁该格）。'
  },
  {
    id: 'quantum_shuffle',
    name: '量子洗牌',
    cost: 4,
    icon: '🔀',
    needsTarget: 'none',
    description: '免费动作：立即重排棋盘上所有普通方块，完整保留炸弹、黄金状态与位置。'
  },
  {
    id: 'assimilate_potion',
    name: '同化药水',
    cost: 6,
    icon: '⚗️',
    needsTarget: 'none',
    description: '免费动作：立刻把当前棋盘上数量最少的颜色全部染成你的主色（极易触发清色暴击）。'
  }
];

export const CONSUMABLE_MAP: Record<ConsumableId, ConsumableDef> = Object.fromEntries(
  CONSUMABLES.map((c) => [c.id, c])
) as Record<ConsumableId, ConsumableDef>;

export const BOSSES: BossDef[] = [
  {
    id: 'frost_core',
    name: '霜冻核心',
    icon: '🧊',
    tag: '定时冰冻',
    description: '每走 3 步，随机冰冻 2 个方块（冰冻块不可交换，需相邻消除或爆破震碎）。'
  },
  {
    id: 'color_ban',
    name: '禁色吞噬者',
    icon: '🚫',
    tag: '单色禁分',
    description: '本关指定颜色的方块基础分强制归零！请提前准备改色道具或切换主力色。'
  },
  {
    id: 'obsidian_monolith',
    name: '黑曜石碑',
    icon: '🗿',
    tag: '锁倍率障碍',
    description: '开局生成 3 座核心石碑，每座存活石碑使最终得分 ×0.65，相邻消除/爆破可击碎。'
  },
  {
    id: 'gravity_shackle',
    name: '重力枷锁',
    icon: '⛓️',
    tag: '连消限幅',
    description: '单步内自动掉落连锁仅前 3 波增加基础连消倍率，考验单次大消与主动爆破。'
  },
  {
    id: 'time_tax',
    name: '时间税吏',
    icon: '⌛',
    tag: '高压限步',
    description: '本关初始步数 -2，但击败后额外奖励 +6G 赏金。'
  },
  {
    id: 'prism_tyrant',
    name: '棱镜暴君',
    icon: '👁️',
    tag: '终局双机制',
    description: '开局降临 2 座黑曜石碑（每座 ×0.65 得分），且每走 3 步随机冰冻 2 个方块！',
    isFinalOnly: true
  }
];

export const BOSS_MAP: Record<BossId, BossDef> = Object.fromEntries(
  BOSSES.map((b) => [b.id, b])
) as Record<BossId, BossDef>;

export const BADGES: BadgeDef[] = [
  {
    id: 'standard',
    name: '均衡棱镜',
    icon: '💠',
    accent: '#38bdf8',
    subtitle: '经典平衡起手',
    pros: '5 遗物槽 · 10 步 · 5 色均衡 · 6G 启动资金',
    cons: '无额外负面代价，适合自由探索流派'
  },
  {
    id: 'demolition',
    name: '爆破专家',
    icon: '💣',
    accent: '#ff5c4d',
    subtitle: '流派 A 专属起手',
    pros: '开局自带「微光雷管」+ 1 颗「微型炸弹」',
    cons: '每关初始步数 -1'
  },
  {
    id: 'alchemist',
    name: '单色炼金',
    icon: '🔮',
    accent: '#c084fc',
    subtitle: '流派 B 专属起手',
    pros: '开局永久移除绿色（仅 4 色，更易连爆）',
    cons: '所有关卡目标分数 +15%'
  },
  {
    id: 'merchant',
    name: '贪婪商贩',
    icon: '🪙',
    accent: '#facc15',
    subtitle: '流派 C 专属起手',
    pros: '开局自带 18G 巨款 +「点石成金」',
    cons: '初始遗物槽减少 1 格（4 槽起手）'
  }
];

export const BADGE_MAP: Record<BadgeId, BadgeDef> = Object.fromEntries(
  BADGES.map((b) => [b.id, b])
) as Record<BadgeId, BadgeDef>;

const STANDARD_STAGES: StageSpec[] = [
  { stageNumber: 1, ante: 1, stageInAnte: 1, isBoss: false, baseMoves: 10, targetScore: 600, baseGold: 6 },
  { stageNumber: 2, ante: 1, stageInAnte: 2, isBoss: false, baseMoves: 10, targetScore: 1200, baseGold: 6 },
  { stageNumber: 3, ante: 1, stageInAnte: 3, isBoss: true, baseMoves: 12, targetScore: 2400, baseGold: 12 },
  { stageNumber: 4, ante: 2, stageInAnte: 1, isBoss: false, baseMoves: 10, targetScore: 4500, baseGold: 7 },
  { stageNumber: 5, ante: 2, stageInAnte: 2, isBoss: false, baseMoves: 10, targetScore: 8500, baseGold: 7 },
  { stageNumber: 6, ante: 2, stageInAnte: 3, isBoss: true, baseMoves: 12, targetScore: 16000, baseGold: 14 },
  { stageNumber: 7, ante: 3, stageInAnte: 1, isBoss: false, baseMoves: 10, targetScore: 32000, baseGold: 8 },
  { stageNumber: 8, ante: 3, stageInAnte: 2, isBoss: false, baseMoves: 10, targetScore: 65000, baseGold: 8 },
  { stageNumber: 9, ante: 3, stageInAnte: 3, isBoss: true, baseMoves: 12, targetScore: 140000, baseGold: 20 }
];

export function getStageSpec(stageNumber: number, badgeId: BadgeId): StageSpec {
  let spec: StageSpec;
  if (stageNumber <= STANDARD_STAGES.length) {
    spec = { ...STANDARD_STAGES[stageNumber - 1] };
  } else {
    const extra = stageNumber - 9;
    const ante = Math.floor((stageNumber - 1) / 3) + 1;
    const stageInAnte = (((stageNumber - 1) % 3) + 1) as 1 | 2 | 3;
    const isBoss = stageInAnte === 3;
    const rawTarget = 140000 * Math.pow(2.35, extra);
    const roundedTarget = Math.round(rawTarget / 1000) * 1000;
    spec = {
      stageNumber,
      ante,
      stageInAnte,
      isBoss,
      baseMoves: isBoss ? 12 : 10,
      targetScore: roundedTarget,
      baseGold: isBoss ? 22 : 10
    };
  }

  if (badgeId === 'alchemist') {
    spec.targetScore = Math.round((spec.targetScore * 1.15) / 50) * 50;
  }
  if (badgeId === 'demolition') {
    spec.baseMoves = Math.max(6, spec.baseMoves - 1);
  }
  return spec;
}
