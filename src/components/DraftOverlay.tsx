import React, { useState } from 'react';
import { OwnedRelic } from '../engine/types';
import { ARCHETYPE_META, RARITY_META, RELIC_MAP } from '../engine/catalog';
import { getRelicSellValue } from '../engine/run';
import { RelicTray } from './RelicTray';
import { Coins, RefreshCw, Sparkles } from 'lucide-react';

interface DraftOverlayProps {
  options: string[];
  ownedRelics: OwnedRelic[];
  maxSlots: number;
  gold: number;
  stageNumber: number;
  isBossReward: boolean;
  rerollUsed: boolean;
  onSelectRelic: (defId: string) => void;
  onReplaceRelic: (sellInstanceId: string, newDefId: string) => void;
  onMoveRelic: (fromIndex: number, toIndex: number) => void;
  onSellRelic: (instanceId: string) => void;
  onRerollDraft: () => void;
  onSkip: () => void;
}

const DRAFT_REROLL_COST = 5;

export const DraftOverlay: React.FC<DraftOverlayProps> = ({
  options,
  ownedRelics,
  maxSlots,
  gold,
  stageNumber,
  isBossReward,
  rerollUsed,
  onSelectRelic,
  onReplaceRelic,
  onMoveRelic,
  onSellRelic,
  onRerollDraft,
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
            当前金币 <strong style={{ color: '#facc15' }}>{gold}G</strong> · 槽位{' '}
            {ownedRelics.length}/{maxSlots}
            {isFull ? '（已满：选卡后可原子替换旧卡并领回收金）' : ' · 构筑你的核心流派'}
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
              槽位已满！点击下面任意 1 张旧卡卖出腾位，并立刻收入「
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
                      onReplaceRelic(r.instanceId, needSpaceFor);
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

        {/* Current Build Reference right inside Draft */}
        {ownedRelics.length > 0 && (
          <RelicTray
            relics={ownedRelics}
            maxSlots={maxSlots}
            compactTitle={`当前已装备遗物 (${ownedRelics.length}/${maxSlots})`}
            disabled={false}
            onMoveRelic={onMoveRelic}
            onSellRelic={onSellRelic}
          />
        )}

        <div className="overlay-footer overlay-footer-row">
          <button
            type="button"
            className="btn-secondary"
            disabled={rerollUsed || gold < DRAFT_REROLL_COST}
            onClick={() => {
              setNeedSpaceFor(null);
              onRerollDraft();
            }}
          >
            <RefreshCw size={15} />
            {rerollUsed ? '本轮已重随' : `换一批三选一 (${DRAFT_REROLL_COST}G)`}
          </button>

          <button type="button" className="btn-secondary" onClick={onSkip}>
            <Coins size={15} /> 跳过选牌，改领 +4G 进商店
          </button>
        </div>
      </div>
    </div>
  );
};
