import React, { useState } from 'react';
import { BadgeId, PersistedRecords } from '../engine/types';
import { ARCHETYPE_META, BADGES, RARITY_META, RELICS } from '../engine/catalog';
import { BookOpen, Flame, Play, Trophy, X } from 'lucide-react';

interface StartScreenProps {
  records: PersistedRecords;
  onStartRun: (badgeId: BadgeId) => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  records,
  onStartRun
}) => {
  const [selectedBadge, setSelectedBadge] = useState<BadgeId>('standard');
  const [showCodex, setShowCodex] = useState(false);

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
        </div>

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
            <Play size={18} /> 开始一局挑战
          </button>
        </div>

        <div className="start-tips">
          <span>📱 支持手机滑动/点选交换，双击炸弹直接引爆</span>
          <span>🃏 遗物从左到右依次结算，把 ×倍率 放右侧最爽</span>
        </div>
      </div>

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
                  爆破连锁 / 纯色叠乘 / 贪婪节奏 / 通用润滑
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
