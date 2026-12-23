import React from 'react';
import { ALL_COLORS, ColorPoolState, OwnedRelic } from '../engine/types';
import { COLOR_META } from '../engine/catalog';
import { getDominantColor } from '../engine/board';
import { normalizePoolDisplayPercent } from '../engine/run';
import { X } from 'lucide-react';

interface ColorPoolModalProps {
  pool: ColorPoolState;
  relics: OwnedRelic[];
  onClose: () => void;
}

export const ColorPoolModal: React.FC<ColorPoolModalProps> = ({
  pool,
  relics,
  onClose
}) => {
  const percents = normalizePoolDisplayPercent(pool);
  const dominant = getDominantColor(pool);
  const hasAzure = relics.some((r) => r.defId === 'azure_crystal');
  const hasEmerald = relics.some((r) => r.defId === 'emerald_heart');
  const hasDomAmp = relics.some((r) => r.defId === 'dominant_amp');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card color-pool-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>棋盘动态配色池</h3>
            <p className="muted-text">
              当前存活 {ALL_COLORS.length - pool.removedColors.length} 色 · 最多可永久删至 3 色（12连消触发过载）
            </p>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="color-pool-list">
          {ALL_COLORS.map((color) => {
            const meta = COLOR_META[color];
            const removed = pool.weights[color] === 0;
            const lvl = pool.levels[color];
            const effectiveChips =
              8 +
              (lvl - 1) * 6 +
              (color === 'blue' && hasAzure ? 6 : 0) +
              ((color === 'green' || color === 'purple') && hasEmerald ? 5 : 0) +
              (color === dominant && hasDomAmp ? 8 : 0);

            return (
              <div
                key={color}
                className={`color-pool-row ${removed ? 'color-removed' : ''}`}
              >
                <div className="color-pool-id">
                  <span
                    className="color-dot"
                    style={{ background: meta.hex, boxShadow: `0 0 10px ${meta.glow}` }}
                  />
                  <div>
                    <div className="color-pool-name">
                      {meta.name}
                      {color === dominant && !removed && (
                        <span className="pill-tag main-tag">主色</span>
                      )}
                      {removed && <span className="pill-tag removed-tag">已永久移除</span>}
                    </div>
                    <div className="color-pool-sub">
                      Lv.{lvl} · 单块基础分 <strong>{effectiveChips}</strong>
                    </div>
                  </div>
                </div>

                <div className="color-pool-bar-wrap">
                  <div className="color-pool-bar-track">
                    <div
                      className="color-pool-bar-fill"
                      style={{
                        width: `${percents[color]}%`,
                        background: meta.hex
                      }}
                    />
                  </div>
                  <span className="color-pool-pct">{percents[color]}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
