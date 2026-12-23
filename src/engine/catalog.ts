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
    glow: 'rgba(255, 61, 110, 0.78)',
    dark: '#7a1030',
    shape: 'diamond'
  },
  blue: {
    id: 'blue',
    name: '蓝晶石',
    shortName: '蓝',
    hex: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.78)',
    dark: '#0c4a6e',
    shape: 'drop'
  },
  green: {
    id: 'green',
    name: '翡翠叶',
    shortName: '绿',
    hex: '#22e58b',
    glow: 'rgba(34, 229, 139, 0.76)',
    dark: '#065f46',
    shape: 'leaf'
  },
  yellow: {
    id: 'yellow',
    name: '琥珀星',
    shortName: '黄',
    hex: '#facc15',
    glow: 'rgba(250, 204, 21, 0.78)',
    dark: '#713f12',
    shape: 'star'
  },
  purple: {
    id: 'purple',
    name: '紫水晶',
    shortName: '紫',
    hex: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.8)',
    dark: '#581c87',
    shape: 'hex'
  }
};

export const ARCHETYPE_META = {
  bomb: { label: '爆破连锁', color: '#ff5c4d', bg: 'rgba(255, 92, 77, 0.16)' },
  mono: { label: '纯色叠乘', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)' },
  greed: { label: '贪婪节奏', color: '#facc15', bg: 'rgba(250, 204, 21, 0.16)' },
  flex: { label: '策略变奏', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.16)' }
} as const;

export const RARITY_META = {
  common: { label: '普通', color: '#94a3b8', border: 'rgba(148, 163, 184, 0.45)' },
  rare: { label: '稀有', color: '#38bdf8', border: 'rgba(56, 189, 248, 0.72)' },
  epic: { label: '史诗', color: '#f472b6', border: 'rgba(244, 114, 182, 0.9)' }
} as const;

// 36 Relics: tightened multipliers + meaningful tradeoffs so god-builds are earned, not handed out!
export const RELICS: RelicDef[] = [
  // ================= 流派 A：爆破连锁流 (9) =================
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
    rarity: 'epic',
    cost: 10,
    icon: '☢️',
    shortTag: '5×5 & 引爆×1.35',
    description: '炸弹爆炸范围 +1 圈（5×5），且炸弹引爆其他炸弹时本步倍率 ×1.35（每步上限 3 次）。',
    timing: 'on_match'
  },
  {
    id: 'crimson_storm',
    name: '赤红雷暴',
    archetype: 'bomb',
    rarity: 'rare',
    cost: 8,
    icon: '⚡',
    shortTag: '消红20%落雷',
    description: '每次消除红色方块，有 20% 概率触发等离闪电劈掉随机一整列（每步上限 2 次）。',
    timing: 'on_match'
  },
  {
    id: 'blast_capacitor',
    name: '爆破充能',
    archetype: 'bomb',
    rarity: 'common',
    cost: 6,
    icon: '🔋',
    shortTag: '爆/雷 +30分 +0.8×',
    description: '每引爆 1 颗炸弹或触发 1 次闪电，本步基础分 +30、倍率 +0.8。',
    timing: 'on_match'
  },
  {
    id: 'aftershock_core',
    name: '余震核心',
    archetype: 'bomb',
    rarity: 'epic',
    cost: 10,
    icon: '🌋',
    shortTag: '爆后25%再生雷',
    description: '炸弹爆炸后有 25% 概率在随机普通格再生 1 颗炸弹（每步最多再生 1 颗）。',
    timing: 'on_match'
  },
  {
    id: 'tesla_coil',
    name: '高压线圈',
    archetype: 'bomb',
    rarity: 'rare',
    cost: 8,
    icon: '🌩️',
    shortTag: '闪电暴击×1.5',
    description: '闪电劈中的方块基础分 ×1.5，且闪电穿过炸弹时直接引爆并额外倍率 +1.5。',
    timing: 'on_match'
  },
  {
    id: 'doomsday_fuse',
    name: '末日引信',
    archetype: 'bomb',
    rarity: 'epic',
    cost: 10,
    icon: '☄️',
    shortTag: '单步消≥18块 ×1.5',
    description: '结算时，若本步累计消除方块数 ≥ 18 个，本步倍率 ×1.5。',
    timing: 'on_turn_end'
  },
  {
    id: 'shrapnel_prism',
    name: '破片棱镜',
    archetype: 'bomb',
    rarity: 'common',
    cost: 6,
    icon: '💥',
    shortTag: '每爆1次 +25分',
    description: '每波消除中若存在 ≥ 1 次炸弹或闪电触发，结算时额外 +40 基础分。',
    timing: 'on_turn_end'
  },
  {
    id: 'volatile_stock',
    name: '军火储备',
    archetype: 'bomb',
    rarity: 'rare',
    cost: 8,
    icon: '🧨',
    shortTag: '开局埋1雷 · 倍率+0.5',
    description: '每关开局在棋盘随机放置 1 颗炸弹；若本步未引爆炸弹则基础分 +20。',
    timing: 'on_turn_end'
  },

  // ================= 流派 B：纯色叠乘流 (9) =================
  {
    id: 'azure_crystal',
    name: '湛蓝晶体',
    archetype: 'mono',
    rarity: 'common',
    cost: 6,
    icon: '💎',
    shortTag: '蓝块基础分+6',
    description: '蓝色方块的单块基础得分永久 +6（可与商店升色叠加）。',
    timing: 'passive'
  },
  {
    id: 'emerald_heart',
    name: '翡翠之心',
    archetype: 'mono',
    rarity: 'common',
    cost: 6,
    icon: '🍀',
    shortTag: '绿/紫基础分+5',
    description: '绿色与紫色方块的单块基础得分永久 +5。',
    timing: 'passive'
  },
  {
    id: 'subtractive_prism',
    name: '减色棱镜',
    archetype: 'mono',
    rarity: 'epic',
    cost: 10,
    icon: '🔮',
    shortTag: '每删1色 ×1.35',
    description: '配色池每永久移除 1 种颜色，结算时本步倍率 ×1.35（删 2 色即 ×1.82）。',
    timing: 'on_turn_end'
  },
  {
    id: 'harmonic_resonance',
    name: '同频共振',
    archetype: 'mono',
    rarity: 'rare',
    cost: 8,
    icon: '🌀',
    shortTag: '连消同色 +1.2×',
    description: '单步内每次连续消除同一种颜色，本步倍率额外 +1.2（线性稳健叠加）。',
    timing: 'on_match'
  },
  {
    id: 'monochrome_frenzy',
    name: '单色狂热',
    archetype: 'mono',
    rarity: 'rare',
    cost: 8,
    icon: '🎨',
    shortTag: '同色≥75%且≥6块 ×1.45',
    description: '结算时，若本步消除 ≥ 6 颗方块且 ≥ 75% 为同色，本步倍率 ×1.45。',
    timing: 'on_turn_end'
  },
  {
    id: 'chromatic_purity',
    name: '色彩提纯',
    archetype: 'mono',
    rarity: 'common',
    cost: 6,
    icon: '🧪',
    shortTag: '开局染3块主色',
    description: '每关开局自动将 3 颗杂色方块染成你的主色，每步结算额外 +18 基础分。',
    timing: 'on_turn_end'
  },
  {
    id: 'dominant_amp',
    name: '主色增幅',
    archetype: 'mono',
    rarity: 'common',
    cost: 6,
    icon: '✨',
    shortTag: '主色基础分+8',
    description: '配色池占比最高的颜色（平局取高等级色）单块基础分永久 +8。',
    timing: 'passive'
  },
  {
    id: 'absolute_zero',
    name: '绝对零度',
    archetype: 'mono',
    rarity: 'epic',
    cost: 10,
    icon: '❄️',
    shortTag: '场上每缺1色 ×1.3',
    description: '结算时，当前棋盘上每完全不存在 1 种颜色（含删色/清零），本步倍率 ×1.3。',
    timing: 'on_turn_end'
  },
  {
    id: 'spectrum_tax',
    name: '纯色誓约',
    archetype: 'mono',
    rarity: 'rare',
    cost: 8,
    icon: '⚖️',
    shortTag: '仅消1色时 ×1.6',
    description: '高门槛誓约：若本步仅消除了单一颜色（无任何其他颜色混入），结算倍率 ×1.6！',
    timing: 'on_turn_end'
  },

  // ================= 流派 C：贪婪/节奏流 (9) =================
  {
    id: 'graceful_finish',
    name: '优雅终结',
    archetype: 'greed',
    rarity: 'common',
    cost: 6,
    icon: '👑',
    shortTag: '剩步+2金 & +8%分',
    description: '过关时每剩余 1 步额外给 +2 金币，且本关总分额外追加每步 +8% 冲榜赏分。',
    timing: 'on_stage_end'
  },
  {
    id: 'perpetual_tempo',
    name: '永动节拍',
    archetype: 'greed',
    rarity: 'rare',
    cost: 8,
    icon: '⏱️',
    shortTag: '3连消回1步',
    description: '单步达成 ≥ 3 次自动连消时，恢复 1 步（每关上限恢复 2 步）。',
    timing: 'on_match'
  },
  {
    id: 'midas_touch',
    name: '点石成金',
    archetype: 'greed',
    rarity: 'common',
    cost: 6,
    icon: '🪙',
    shortTag: '每步镀金1块',
    description: '每步首次消除后，随机把棋盘上 1 个普通方块变成「黄金方块」（消除基础分 ×2）。',
    timing: 'on_match'
  },
  {
    id: 'gold_rush',
    name: '黄金狂热',
    archetype: 'greed',
    rarity: 'rare',
    cost: 8,
    icon: '💰',
    shortTag: '消金+1G & +0.6×',
    description: '每消除 1 个黄金方块，立刻获得 +1 金币且本步倍率 +0.6。',
    timing: 'on_match'
  },
  {
    id: 'compound_vault',
    name: '复利金库',
    archetype: 'greed',
    rarity: 'epic',
    cost: 10,
    icon: '🏦',
    shortTag: '每10金 +0.15×(封顶)',
    description: '结算时，每持有 10 金币提供 +0.15× 全局乘区（最高 +1.2×，即封顶 ×2.2）。',
    timing: 'on_turn_end'
  },
  {
    id: 'opening_finale',
    name: '起手绝杀',
    archetype: 'greed',
    rarity: 'common',
    cost: 6,
    icon: '🎯',
    shortTag: '首步与末步 ×1.4',
    description: '每关的第 1 步和最后 1 步，结算时本步倍率 ×1.4。',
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
  {
    id: 'blood_coin',
    name: '掷金豪赌',
    archetype: 'greed',
    rarity: 'epic',
    cost: 10,
    icon: '🎲',
    shortTag: '耗2G换本步 ×1.55',
    description: '高风险代价：每次有效行动消耗 2 金币（金币足够时触发），换取本步结算倍率 ×1.55！',
    timing: 'on_turn_end'
  },
  {
    id: 'last_stand',
    name: '绝境孤注',
    archetype: 'greed',
    rarity: 'rare',
    cost: 8,
    icon: '🔥',
    shortTag: '剩≤3步时 ×1.6',
    description: '仅当本步行动后剩余步数 ≤ 3 步时触发：本步结算倍率 ×1.6！',
    timing: 'on_turn_end'
  },

  // ================= 策略变奏 / 通用与代价卡 (9) =================
  {
    id: 'cascade_amp',
    name: '连消放大器',
    archetype: 'flex',
    rarity: 'common',
    cost: 6,
    icon: '📡',
    shortTag: '连锁增量 +0.75×',
    description: '自动掉落连锁（Combo ≥ 2）每波倍率增量从 +0.35 提升至 +0.75。',
    timing: 'passive'
  },
  {
    id: 'icebreaker_maul',
    name: '破冰重锤',
    archetype: 'flex',
    rarity: 'common',
    cost: 6,
    icon: '🔨',
    shortTag: '破冰/碎碑 +60 +1.5×',
    description: '每震碎 1 个冰冻块或击碎 1 座 Boss 石碑，本步基础分 +60 且倍率 +1.5。',
    timing: 'on_match'
  },
  {
    id: 'rainbow_catalyst',
    name: '彩虹触媒',
    archetype: 'flex',
    rarity: 'rare',
    cost: 8,
    icon: '🌈',
    shortTag: '单步≥4色 ×1.45',
    description: '结算时，若本步累计消除了 ≥ 4 种不同颜色，本步倍率 ×1.45。',
    timing: 'on_turn_end'
  },
  {
    id: 'overload_engine',
    name: '过载引擎',
    archetype: 'flex',
    rarity: 'epic',
    cost: 10,
    icon: '⚙️',
    shortTag: '每250分 +1.2×',
    description: '结算时，本步基础分每满 250 点，额外叠加 +1.2 倍率。',
    timing: 'on_turn_end'
  },
  {
    id: 'heavy_anvil',
    name: '铁砧重压',
    archetype: 'flex',
    rarity: 'common',
    cost: 6,
    icon: '⚓',
    shortTag: '无连消时 +45分 +1×',
    description: '若本步只有 1 波消除（未触发自动连消），保底获得 +45 基础分与 +1.0 倍率。',
    timing: 'on_turn_end'
  },
  {
    id: 'minimalist_seal',
    name: '留白印章',
    archetype: 'flex',
    rarity: 'rare',
    cost: 8,
    icon: '🈳',
    shortTag: '每空1遗物槽 ×1.25',
    description: '克制美学：遗物栏每保留 1 个空槽位，结算时本步倍率 ×1.25！',
    timing: 'on_turn_end'
  },
  {
    id: 'four_match_oath',
    name: '精准四连戒',
    archetype: 'flex',
    rarity: 'rare',
    cost: 8,
    icon: '💍',
    shortTag: '含4+消时 ×1.45',
    description: '本步内只要至少完成过 1 次 4 消或 5 消，结算时本步倍率 ×1.45。',
    timing: 'on_turn_end'
  },
  {
    id: 'glass_prism',
    name: '琉璃险棱',
    archetype: 'flex',
    rarity: 'epic',
    cost: 10,
    icon: '🪞',
    shortTag: '高风险：分≥300才×1.7',
    description: '若本步基础分 ≥ 300，倍率 ×1.7；否则本步倍率反被压制为 ×0.8！',
    timing: 'on_turn_end'
  },
  {
    id: 'boss_slayer',
    name: '弑君徽记',
    archetype: 'flex',
    rarity: 'rare',
    cost: 8,
    icon: '⚔️',
    shortTag: 'Boss关全场 ×1.45',
    description: '在每大区第 3 关 Boss 战中，每步结算额外获得 ×1.45 倍率。',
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
    cost: 6,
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
    cost: 5,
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
    description: '免费动作：点中 Boss 石碑直接粉碎；点其他格则解除全盘所有冰冻（无冰冻时汽化该格）。'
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
    cost: 8,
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
    tag: '高压冰冻',
    description: '每走 2 步，随机冰冻 2 个方块（冰冻块不可交换，需相邻消除或爆破震碎）。'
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
    description: '开局生成 3 座核心石碑，每座存活石碑使最终得分 ×0.60，相邻消除/爆破可击碎。'
  },
  {
    id: 'gravity_shackle',
    name: '重力枷锁',
    icon: '⛓️',
    tag: '连消限幅',
    description: '单步内自动掉落连锁仅前 2 波增加基础连消倍率，考验单次大消与主动爆破。'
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
    description: '开局降临 2 座黑曜石碑（每座 ×0.60 得分），且每走 2 步随机冰冻 2 个方块！',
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
    pros: '5 遗物槽 · 10 步 · 5 色均衡 · 4G 启动资金',
    cons: '无额外负面代价，适合自由见招拆招'
  },
  {
    id: 'demolition',
    name: '爆破专家',
    icon: '💣',
    accent: '#ff5c4d',
    subtitle: '流派 A 专属起手',
    pros: '开局自带核心遗物「微光雷管」',
    cons: '每关初始步数 -1 且 0G 起步'
  },
  {
    id: 'alchemist',
    name: '单色炼金',
    icon: '🔮',
    accent: '#c084fc',
    subtitle: '流派 B 专属起手',
    pros: '开局蓝色占比提升至 36% + 自带 1 支「染色刷」',
    cons: '所有关卡目标分数 +15%'
  },
  {
    id: 'merchant',
    name: '贪婪商贩',
    icon: '🪙',
    accent: '#facc15',
    subtitle: '流派 C 专属起手',
    pros: '开局自带 12G 资金 +「点石成金」',
    cons: '初始遗物槽减少 1 格（4 槽起手）'
  }
];

export const BADGE_MAP: Record<BadgeId, BadgeDef> = Object.fromEntries(
  BADGES.map((b) => [b.id, b])
) as Record<BadgeId, BadgeDef>;

// Tightened 9-stage progression curve: every stage demands real decisions & build synergy!
const STANDARD_STAGES: StageSpec[] = [
  { stageNumber: 1, ante: 1, stageInAnte: 1, isBoss: false, baseMoves: 10, targetScore: 850, baseGold: 4 },
  { stageNumber: 2, ante: 1, stageInAnte: 2, isBoss: false, baseMoves: 10, targetScore: 1750, baseGold: 4 },
  { stageNumber: 3, ante: 1, stageInAnte: 3, isBoss: true, baseMoves: 11, targetScore: 3400, baseGold: 8 },
  { stageNumber: 4, ante: 2, stageInAnte: 1, isBoss: false, baseMoves: 10, targetScore: 6200, baseGold: 5 },
  { stageNumber: 5, ante: 2, stageInAnte: 2, isBoss: false, baseMoves: 10, targetScore: 11000, baseGold: 5 },
  { stageNumber: 6, ante: 2, stageInAnte: 3, isBoss: true, baseMoves: 11, targetScore: 19500, baseGold: 10 },
  { stageNumber: 7, ante: 3, stageInAnte: 1, isBoss: false, baseMoves: 10, targetScore: 34000, baseGold: 6 },
  { stageNumber: 8, ante: 3, stageInAnte: 2, isBoss: false, baseMoves: 10, targetScore: 60000, baseGold: 6 },
  { stageNumber: 9, ante: 3, stageInAnte: 3, isBoss: true, baseMoves: 12, targetScore: 110000, baseGold: 14 }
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
    const rawTarget = 110000 * Math.pow(2.15, extra);
    const roundedTarget = Math.round(rawTarget / 1000) * 1000;
    spec = {
      stageNumber,
      ante,
      stageInAnte,
      isBoss,
      baseMoves: isBoss ? 12 : 10,
      targetScore: roundedTarget,
      baseGold: isBoss ? 16 : 8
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
