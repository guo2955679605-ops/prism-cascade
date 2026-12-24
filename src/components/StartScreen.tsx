import React, { useState } from 'react';
import { BadgeId, GameState, PersistedRecords } from '../engine/types';
import {
  ARCHETYPE_META,
  BADGES,
  BADGE_MAP,
  RARITY_META,
  RELICS
} from '../engine/catalog';
import {
  BookOpen,
  Flame,
  HelpCircle,
  Play,
  RotateCcw,
  Trophy,
  X
} from 'lucide-react';

interface StartScreenProps {
  records: PersistedRecords;
  savedRun: GameState | null;
  onStartRun: (badgeId: BadgeId) => void;
  onResumeRun: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  records,
  savedRun,
  onStartRun,
  onResumeRun
}) => {
  const [selectedBadge, setSelectedBadge] = useState<BadgeId>('standard');
  const [showCodex, setShowCodex] = useState(false);
  const [showRules, setShowRules] = useState(false);

  return (
    <div className="start-screen">
      <div className="start-inner">
        <div className="brand-hero">
          <div className="prism-emblem" aria-hidden="true">
            <div className="prism-diamond" />
          </div>
          <div className="brand-kicker">MATCH-3 × ROGUELIKE DECKBUILDER</div>
          <h1 className="brand-title">棱镜狂潮</h1>
          <div className="brand-sub">PRISM CASCADE</div>
          <p className="brand-tagline">
            8×8 霓虹三消 · 单步总池乘法暴击 · 9 关 Boss 构筑博弈
          </p>
        </div>

        {/* Records Strip */}
        <div className="records-strip">
          <div className="record-pill">
            <Trophy size={14} color="#facc15" />
            <span>通关 {records.victories} 次</span>
          </div>
          <div className="record-pill">
            <Flame size={14} color="#ff5c4d" />
            <span>最高单步 {records.bestSingleTurn.toLocaleString()}</span>
          </div>
          <button
            type="button"
            className="record-pill record-btn"
            onClick={() => setShowCodex(true)}
          >
            <BookOpen size={14} color="#38bdf8" />
            <span>
              遗物图鉴 ({records.discoveredRelics.length}/{RELICS.length})
            </span>
          </button>
          <button
            type="button"
            className="record-pill record-btn"
            onClick={() => setShowRules(true)}
          >
            <HelpCircle size={14} color="#c084fc" />
            <span>玩法速览</span>
          </button>
        </div>

        {/* Resume Saved Run Banner */}
        {savedRun && (
          <button
            type="button"
            className="resume-banner"
            onClick={onResumeRun}
          >
            <div className="resume-banner-left">
              <span className="resume-icon">
                {BADGE_MAP[savedRun.badgeId]?.icon ?? '💠'}
              </span>
              <div>
                <div className="resume-title">
                  <RotateCcw size={13} /> 继续上次未完成的对局
                </div>
                <div className="resume-sub">
                  {BADGE_MAP[savedRun.badgeId]?.name} · 第 {savedRun.stageNumber} 关 ·{' '}
                  {savedRun.relics.length}/{savedRun.maxRelicSlots} 遗物 · {savedRun.gold}G
                </div>
              </div>
            </div>
            <span className="resume-cta">继续 →</span>
          </button>
        )}

        {/* Starter Badge Selection */}
        <div className="badge-section">
          <div className="section-label">选择开局徽章（决定起手流派）</div>
          <div className="badge-grid">
            {BADGES.map((badge) => {
              const active = selectedBadge === badge.id;
              return (
                <button
                  key={badge.id}
                  type="button"
                  className={`badge-card ${active ? 'badge-active' : ''}`}
                  style={{ '--badge-accent': badge.accent } as React.CSSProperties}
                  onClick={() => setSelectedBadge(badge.id)}
                >
                  <div className="badge-top">
                    <span className="badge-icon">{badge.icon}</span>
                    <div>
                      <div className="badge-name">{badge.name}</div>
                      <div className="badge-subtitle">{badge.subtitle}</div>
                    </div>
                  </div>
                  <div className="badge-pros">＋ {badge.pros}</div>
                  <div className="badge-cons">－ {badge.cons}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="start-cta-row">
          <button
            type="button"
            className="btn-primary btn-launch"
            onClick={() => onStartRun(selectedBadge)}
          >
            <Play size={18} /> 开始一局新挑战
          </button>
        </div>

        <div className="start-tips">
          <span>📱 手机端自动存档，支持滑动/点选交换与双击引爆炸弹</span>
          <span>🃏 遗物从左到右结算，把 +倍率 摆左侧、×倍率 摆右侧收益最高</span>
        </div>
      </div>

      {/* Rules Quick Guide Modal */}
      {showRules && (
        <div className="modal-backdrop" onClick={() => setShowRules(false)}>
          <div className="modal-card rules-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>30 秒看懂《棱镜狂潮》</h3>
                <p className="muted-text">三消手速 × 小丑牌多乘区策略</p>
              </div>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => setShowRules(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="rules-list">
              <div className="rule-item">
                <strong>1. 单步总池清算（基础分 × 总倍率）</strong>
                <p>
                  一步内的全部消除、连消、炸弹与闪电都实时灌入「基础分池」与「总倍率池」，最后再按遗物槽从左到右依次触发乘区，轰然砸入目标进度条！
                </p>
              </div>
              <div className="rule-item">
                <strong>2. 遗物排布决定上限</strong>
                <p>
                  随时点击遗物卡可左移/右移或卖出换钱。把提供 <code>+基础分 / +倍率</code> 的遗物放左侧，把提供 <code>×倍率</code> 的史诗遗物放右侧，收益直接拉满。
                </p>
              </div>
              <div className="rule-item">
                <strong>3. 炸弹与免费消耗品</strong>
                <p>
                  棋盘上的 💣 炸弹<strong>双击或与任意相邻方块交换</strong>就能直接引爆并连环引爆！下方 3 格消耗品使用<strong>完全不耗步数</strong>，专用来垫 4 消与反制 Boss。
                </p>
              </div>
              <div className="rule-item">
                <strong>4. 提前备战每 3 关一次的 Boss</strong>
                <p>
                  大区第 1 关顶部就会预告本区 Boss（定时冰冻、禁色、锁倍率石碑等），记得在商店备好染色刷、破障激光或 Boss 重随券！
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Relic Codex Modal */}
      {showCodex && (
        <div className="modal-backdrop" onClick={() => setShowCodex(false)}>
          <div
            className="modal-card codex-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>全部遗物图鉴（{RELICS.length} 张）</h3>
                <p className="muted-text">
                  爆破连锁 / 纯色叠乘 / 贪婪节奏 / 策略变奏
                </p>
              </div>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => setShowCodex(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="codex-grid">
              {RELICS.map((r) => {
                const arch = ARCHETYPE_META[r.archetype];
                const rarity = RARITY_META[r.rarity];
                const seen = records.discoveredRelics.includes(r.id);
                return (
                  <div
                    key={r.id}
                    className={`codex-item ${seen ? 'codex-seen' : ''}`}
                    style={{ borderColor: rarity.border }}
                  >
                    <div className="codex-item-head">
                      <span>{r.icon}</span>
                      <strong>{r.name}</strong>
                      <span
                        className="pill-tag"
                        style={{ color: arch.color, background: arch.bg }}
                      >
                        {arch.label}
                      </span>
                    </div>
                    <p>{r.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
