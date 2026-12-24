import React, { useState } from 'react';
import { OwnedRelic } from '../engine/types';
import { ARCHETYPE_META, RARITY_META, RELIC_MAP } from '../engine/catalog';
import { getRelicSellValue } from '../engine/run';
import { ArrowLeft, ArrowRight, Coins, X } from 'lucide-react';

export interface RelicLiveStatus {
  label: string;
  ready?: boolean;
}

interface RelicTrayProps {
  relics: OwnedRelic[];
  maxSlots: number;
  activeRelicId?: string;
  activeRelicBadge?: string;
  liveStatusMap?: Record<string, RelicLiveStatus>;
  compactTitle?: string;
  disabled: boolean;
  onMoveRelic: (fromIndex: number, toIndex: number) => void;
  onSellRelic: (instanceId: string) => void;
}

export const RelicTray: React.FC<RelicTrayProps> = ({
  relics,
  maxSlots,
  activeRelicId,
  activeRelicBadge,
  liveStatusMap,
  compactTitle,
  disabled,
  onMoveRelic,
  onSellRelic
}) => {
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const inspectedIndex = inspectedId
    ? relics.findIndex((r) => r.instanceId === inspectedId)
    : -1;
  const inspectedRelic = inspectedIndex >= 0 ? relics[inspectedIndex] : null;
  const inspectedDef = inspectedRelic ? RELIC_MAP[inspectedRelic.defId] : null;

  const emptyCount = Math.max(0, maxSlots - relics.length);

  return (
    <div className="relic-tray-wrap">
      <div className="relic-tray-header">
        <span className="section-label">
          {compactTitle ?? `遗物构筑槽 (${relics.length}/${maxSlots})`}
        </span>
        <span className="tray-hint">左→右依次结算 · 点击可调序或卖出</span>
      </div>

      <div className="relic-tray-slots">
        {relics.map((item, idx) => {
          const def = RELIC_MAP[item.defId];
          if (!def) return null;
          const rarity = RARITY_META[def.rarity];
          const arch = ARCHETYPE_META[def.archetype];
          const isFiring = activeRelicId === item.instanceId;
          const isInspected = inspectedId === item.instanceId;
          const status = liveStatusMap?.[item.defId];

          return (
            <button
              key={item.instanceId}
              type="button"
              draggable={!disabled}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null && dragIndex !== idx && !disabled) {
                  onMoveRelic(dragIndex, idx);
                }
                setDragIndex(null);
              }}
              onClick={() =>
                setInspectedId((prev) =>
                  prev === item.instanceId ? null : item.instanceId
                )
              }
              className={[
                'relic-card-mini',
                isFiring ? 'relic-firing' : '',
                isInspected ? 'relic-inspected' : '',
                status?.ready ? 'relic-ready-glow' : ''
              ]
                .filter(Boolean)
                .join(' ')}
              style={
                {
                  '--rarity-border': rarity.border,
                  '--arch-color': arch.color
                } as React.CSSProperties
              }
            >
              {isFiring && activeRelicBadge && (
                <span className="relic-trigger-pill">{activeRelicBadge}</span>
              )}
              {!isFiring && status && (
                <span
                  className={`relic-live-badge ${
                    status.ready ? 'relic-live-ready' : ''
                  }`}
                >
                  {status.label}
                </span>
              )}
              <span className="relic-mini-order">{idx + 1}</span>
              <span className="relic-mini-icon">{def.icon}</span>
              <span className="relic-mini-name">{def.name}</span>
              <span className="relic-mini-tag">{def.shortTag}</span>
            </button>
          );
        })}

        {Array.from({ length: emptyCount }).map((_, idx) => (
          <div key={`empty_${idx}`} className="relic-slot-empty">
            <span>空槽</span>
          </div>
        ))}
      </div>

      {inspectedRelic && inspectedDef && (
        <div className="relic-inspector">
          <div className="relic-inspector-top">
            <div className="relic-inspector-title">
              <span className="relic-inspector-icon">{inspectedDef.icon}</span>
              <div>
                <div className="relic-inspector-name">
                  {inspectedDef.name}
                  <span
                    className="pill-tag"
                    style={{
                      color: ARCHETYPE_META[inspectedDef.archetype].color,
                      background: ARCHETYPE_META[inspectedDef.archetype].bg
                    }}
                  >
                    {ARCHETYPE_META[inspectedDef.archetype].label}
                  </span>
                  <span
                    className="pill-tag"
                    style={{ color: RARITY_META[inspectedDef.rarity].color }}
                  >
                    {RARITY_META[inspectedDef.rarity].label}
                  </span>
                </div>
                <p className="relic-inspector-desc">{inspectedDef.description}</p>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn-sm"
              onClick={() => setInspectedId(null)}
              aria-label="关闭详情"
            >
              <X size={16} />
            </button>
          </div>

          <div className="relic-inspector-actions">
            <button
              type="button"
              className="btn-chip"
              disabled={disabled || inspectedIndex <= 0}
              onClick={() => onMoveRelic(inspectedIndex, inspectedIndex - 1)}
            >
              <ArrowLeft size={14} /> 左移
            </button>
            <button
              type="button"
              className="btn-chip"
              disabled={disabled || inspectedIndex >= relics.length - 1}
              onClick={() => onMoveRelic(inspectedIndex, inspectedIndex + 1)}
            >
              右移 <ArrowRight size={14} />
            </button>
            <button
              type="button"
              className="btn-chip btn-danger-soft"
              disabled={disabled}
              onClick={() => {
                onSellRelic(inspectedRelic.instanceId);
                setInspectedId(null);
              }}
            >
              <Coins size={14} /> 卖出 +{getRelicSellValue(inspectedDef.id)}G
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
