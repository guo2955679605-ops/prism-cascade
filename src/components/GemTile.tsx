import React from 'react';
import { COLOR_META } from '../engine/catalog';
import { GemColor, Tile } from '../engine/types';

export interface SwapVisualOffset {
  dx: number;
  dy: number;
  invalid: boolean;
}

interface GemTileProps {
  tile: Tile;
  isSelected: boolean;
  isBannedColor: boolean;
  isPreviewHighlighted: boolean;
  isHinted?: boolean;
  swapOffset?: SwapVisualOffset;
}

function renderGemSvg(tileId: string, color: GemColor, isGold: boolean) {
  const meta = COLOR_META[color];
  const gradId = `g_${tileId}`;
  const hiId = `hi_${tileId}`;

  return (
    <svg viewBox="0 0 64 64" className="gem-svg" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="28%" stopColor={meta.hex} />
          <stop offset="100%" stopColor={meta.dark} />
        </linearGradient>
        <linearGradient id={hiId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {meta.shape === 'diamond' && (
        <>
          <polygon
            points="32,6 56,32 32,58 8,32"
            fill={`url(#${gradId})`}
            stroke={isGold ? '#fde047' : meta.hex}
            strokeWidth={isGold ? '3.5' : '2'}
          />
          <polygon points="32,14 46,32 32,48 18,32" fill={`url(#${hiId})`} />
          <polygon points="32,6 44,24 32,20 20,24" fill="#ffffff" opacity="0.42" />
        </>
      )}

      {meta.shape === 'drop' && (
        <>
          <path
            d="M32 6 C42 20, 54 30, 54 41 C54 52, 44 58, 32 58 C20 58, 10 52, 10 41 C10 30, 22 20, 32 6 Z"
            fill={`url(#${gradId})`}
            stroke={isGold ? '#fde047' : meta.hex}
            strokeWidth={isGold ? '3.5' : '2'}
          />
          <ellipse
            cx="26"
            cy="34"
            rx="7"
            ry="12"
            transform="rotate(-16 26 34)"
            fill={`url(#${hiId})`}
          />
        </>
      )}

      {meta.shape === 'leaf' && (
        <>
          <polygon
            points="32,8 55,26 47,55 17,55 9,26"
            fill={`url(#${gradId})`}
            stroke={isGold ? '#fde047' : meta.hex}
            strokeWidth={isGold ? '3.5' : '2'}
            strokeLinejoin="round"
          />
          <polygon points="32,16 45,28 40,46 24,46 19,28" fill={`url(#${hiId})`} />
        </>
      )}

      {meta.shape === 'star' && (
        <>
          <polygon
            points="32,5 39,23 58,32 39,41 32,59 25,41 6,32 25,23"
            fill={`url(#${gradId})`}
            stroke={isGold ? '#fde047' : meta.hex}
            strokeWidth={isGold ? '3.5' : '2'}
            strokeLinejoin="round"
          />
          <polygon
            points="32,16 36,27 47,32 36,37 32,48 28,37 17,32 28,27"
            fill="#ffffff"
            opacity="0.48"
          />
        </>
      )}

      {meta.shape === 'hex' && (
        <>
          <polygon
            points="32,6 54,19 54,45 32,58 10,45 10,19"
            fill={`url(#${gradId})`}
            stroke={isGold ? '#fde047' : meta.hex}
            strokeWidth={isGold ? '3.5' : '2'}
            strokeLinejoin="round"
          />
          <polygon points="32,14 46,22 46,42 32,50 18,42 18,22" fill={`url(#${hiId})`} />
        </>
      )}
    </svg>
  );
}

export const GemTile: React.FC<GemTileProps> = React.memo(
  ({
    tile,
    isSelected,
    isBannedColor,
    isPreviewHighlighted,
    isHinted,
    swapOffset
  }) => {
    const dropRows = tile.dropRows ?? 0;

    const animStyle: React.CSSProperties = {
      ...(tile.color
        ? {
            '--gem-glow': COLOR_META[tile.color].glow,
            '--gem-hex': COLOR_META[tile.color].hex
          }
        : {}),
      ...(dropRows > 0
        ? {
            '--drop-rows': dropRows,
            '--drop-ms': `${Math.min(340, 150 + dropRows * 28)}ms`
          }
        : {}),
      ...(swapOffset
        ? {
            '--swap-dx': `${swapOffset.dx * 100}%`,
            '--swap-dy': `${swapOffset.dy * 100}%`
          }
        : {})
    } as React.CSSProperties;

    const swapClass = swapOffset
      ? swapOffset.invalid
        ? 'tile-swap-invalid'
        : 'tile-swap-slide'
      : '';

    const clearClass = tile.isClearing
      ? tile.clearKind === 'bomb'
        ? 'tile-clearing-bomb'
        : tile.clearKind === 'lightning'
        ? 'tile-clearing-lightning'
        : 'tile-clearing-match'
      : '';

    if (tile.isMonolith) {
      return (
        <div
          className={[
            'tile-inner tile-monolith',
            isPreviewHighlighted ? 'tile-target-preview' : '',
            dropRows > 0 ? 'tile-gravity-drop' : '',
            clearClass
          ]
            .filter(Boolean)
            .join(' ')}
          style={animStyle}
          title="Boss 黑曜石碑：每座使本步最终得分 ×0.60，相邻消除或爆破击碎"
        >
          <div className="monolith-core">
            <span className="monolith-icon">🗿</span>
            <span className="monolith-badge">×0.60</span>
          </div>
        </div>
      );
    }

    const color = tile.color!;

    return (
      <div
        className={[
          'tile-inner',
          isSelected ? 'tile-selected' : '',
          tile.isGold ? 'tile-gold' : '',
          tile.special === 'bomb' ? 'tile-bomb' : '',
          tile.isFrozen ? 'tile-frozen' : '',
          isBannedColor ? 'tile-banned' : '',
          dropRows > 0 ? 'tile-gravity-drop' : '',
          tile.justTransformed ? 'tile-transform-anim' : '',
          isPreviewHighlighted ? 'tile-target-preview' : '',
          isHinted ? 'tile-hint-pulse' : '',
          swapClass,
          clearClass
        ]
          .filter(Boolean)
          .join(' ')}
        style={animStyle}
      >
        {renderGemSvg(tile.id, color, tile.isGold)}

        {tile.isGold && (
          <span className="tile-gold-tag" aria-label="黄金方块 2倍基础分">
            2×
          </span>
        )}

        {tile.special === 'bomb' && (
          <div className="tile-bomb-overlay" aria-label="炸弹，双击或任意交换引爆">
            <span>💣</span>
          </div>
        )}

        {isBannedColor && !tile.isFrozen && (
          <span className="tile-ban-tag">0</span>
        )}

        {tile.isFrozen && (
          <div className="tile-ice-overlay" aria-label="已冰冻">
            <span className="tile-ice-icon">❄️</span>
          </div>
        )}
      </div>
    );
  }
);
