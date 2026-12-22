import React, { useState } from 'react';
import { OwnedRelic } from '../engine/types';
import { ARCHETYPE_META, RARITY_META, RELIC_MAP } from '../engine/catalog';
import { getRelicSellValue } from '../engine/run';
import { Coins, Sparkles } from 'lucide-react';

interface DraftOverlayProps {
  options: string[];
  ownedRelics: OwnedRelic[];
  maxSlots: number;
  stageNumber: number;
  isBossReward: boolean;
  onSelectRelic: (defId: string) => void;
  onSellExisting: (instanceId: string) => void;
  onSkip: () => void;
}

export const DraftOverlay: React.FC<DraftOverlayProps> = ({
  options,
  ownedRelics,
  maxSlots,
  stageNumber,
  isBossReward,
  onSelectRelic,
  onSellExisting,
  onSkip
}) => {
  const [needSpaceFor, setNeedSpaceFor] = useState<string | null>(null);
  const isFull = ownedRelics.length >= maxSlots;

  const handleCardClick = (defId: string) => {
    if (isFull) {
      setNeedSpaceFor(defId);
    } else {
      onSelectRelic(defId);
    }
  };

  return (
    <div className="overlay-screen">
      <div className="overlay-container draft-container">
        <div className="overlay-head">
          <div className="overlay-eyebrow">
            <Sparkles size={14} />
            {isBossReward
              ? `BOSS 战利品 · 必出高稀有度`
              : `第 ${stageNumber} 关过关奖励 · 免费三选一`}
          </div>
          <h2>选择 1 张遗物强化卡</h2>
          <p className="muted-text">
            当前槽位 {ownedRelics.length}/{maxSlots}
            {isFull ? '（已满：可点击卡片后卖出旧卡腾位，或跳过领 4G）' : ' · 构筑你的 1+1 > 10 流派'}
          </p>
        </div>

        <div className="draft-cards-grid">
          {options.map((defId) => {
            const def = RELIC_MAP[defId];
            if (!def) return null;
            const arch = ARCHETYPE_META[def.archetype];
            const rarity = RARITY_META[def.rarity];
            const isPendingReplace = needSpaceFor === defId;

            return (
              <button
                key={defId}
                type="button"
                className={`draft-card ${isPendingReplace ? 'draft-card-selected' : ''}`}
                style={
                  {
                    '--rarity-border': rarity.border,
                    '--arch-color': arch.color
                  } as React.CSSProperties
                }
                onClick={() => handleCardClick(defId)}
              >
                <div className="draft-card-badges">
                  <span
                    className="pill-tag"
                    style={{ color: arch.color, background: arch.bg }}
                  >
                    {arch.label}
                  </span>
                  <span className="pill-tag" style={{ color: rarity.color }}>
                    {rarity.label}
                  </span>
                </div>
                <div className="draft-card-icon">{def.icon}</div>
                <div className="draft-card-name">{def.name}</div>
                <div className="draft-card-short">{def.shortTag}</div>
                <p className="draft-card-desc">{def.description}</p>
                <span className="draft-card-cta">
                  {isFull ? '选此卡并替换旧卡' : '免费收入构筑'}
                </span>
              </button>
            );
          })}
        </div>

        {isFull && needSpaceFor && (
          <div className="replace-panel">
            <div className="replace-title">
              槽位已满！请点击下面任意 1 张旧卡卖出腾位，然后自动收入「
              {RELIC_MAP[needSpaceFor]?.name}」：
            </div>
            <div className="replace-list">
              {ownedRelics.map((r) => {
                const def = RELIC_MAP[r.defId];
                if (!def) return null;
                return (
                  <button
                    key={r.instanceId}
                    type="button"
                    className="btn-chip btn-danger-soft"
                    onClick={() => {
                      onSellExisting(r.instanceId);
                      onSelectRelic(needSpaceFor);
                      setNeedSpaceFor(null);
                    }}
                  >
                    {def.icon} 卖掉 {def.name} (+{getRelicSellValue(def.id)}G)
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="overlay-footer">
          <button type="button" className="btn-secondary" onClick={onSkip}>
            <Coins size={15} /> 跳过选牌，改领 +4G 进入商店
          </button>
        </div>
      </div>
    </div>
  );
};
