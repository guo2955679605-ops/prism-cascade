import React, { useState } from 'react';
import {
  BossId,
  ColorPoolState,
  ConsumableId,
  GemColor,
  MAX_CONSUMABLES,
  OwnedConsumable,
  ShopOffer
} from '../engine/types';
import { BOSS_MAP, COLOR_META, CONSUMABLE_MAP } from '../engine/catalog';
import { getActiveColors } from '../engine/board';
import { normalizePoolDisplayPercent } from '../engine/run';
import { ArrowRight, Coins, RefreshCw, Skull, Sparkles, Trash2 } from 'lucide-react';

interface ShopOverlayProps {
  shop: ShopOffer;
  gold: number;
  colorPool: ColorPoolState;
  consumables: OwnedConsumable[];
  nextStageNumber: number;
  nextIsBoss: boolean;
  anteBossId: BossId;
  anteBossBannedColor: GemColor;
  onBuyConsumable: (offerId: string, defId: ConsumableId, price: number) => void;
  onBuyColorUpgrade: (offerId: string, color: GemColor, price: number) => void;
  onDeleteColor: (color: GemColor, price: number) => void;
  onTiltColor: (fromColor: GemColor, toColor: GemColor, price: number) => void;
  onRerollBoss: (price: number) => void;
  onRerollShop: () => void;
  onContinue: () => void;
}

export const ShopOverlay: React.FC<ShopOverlayProps> = ({
  shop,
  gold,
  colorPool,
  consumables,
  nextStageNumber,
  nextIsBoss,
  anteBossId,
  anteBossBannedColor,
  onBuyConsumable,
  onBuyColorUpgrade,
  onDeleteColor,
  onTiltColor,
  onRerollBoss,
  onRerollShop,
  onContinue
}) => {
  const [mode, setMode] = useState<'none' | 'delete' | 'tilt'>('none');
  const [tiltFrom, setTiltFrom] = useState<GemColor | null>(null);

  const activeColors = getActiveColors(colorPool);
  const percents = normalizePoolDisplayPercent(colorPool);
  const boss = BOSS_MAP[anteBossId];
  const consumablesFull = consumables.length >= MAX_CONSUMABLES;

  const bossRuleText =
    anteBossId === 'color_ban'
      ? `「${COLOR_META[anteBossBannedColor].name}」基础分为 0`
      : boss.description;

  return (
    <div className="overlay-screen">
      <div className="overlay-container shop-container">
        <div className="shop-top-bar">
          <div>
            <div className="overlay-eyebrow">
              <Sparkles size={14} /> 霓虹黑市 · 备战第 {nextStageNumber} 关
            </div>
            <h2>补给与配色改造商店</h2>
          </div>
          <div className="shop-gold-pill">
            <Coins size={18} />
            <span>{gold}G</span>
          </div>
        </div>

        {/* Next Boss Preview Reminder */}
        <div className={`boss-banner ${nextIsBoss ? 'boss-active' : 'boss-preview'}`}>
          <div className="boss-banner-left">
            <span className="boss-banner-icon">{boss.icon}</span>
            <div className="boss-banner-copy">
              <div className="boss-banner-title">
                <Skull size={13} />
                <span>
                  {nextIsBoss
                    ? `下一关即 BOSS 战：${boss.name}！`
                    : `本区 BOSS 预警：${boss.name}`}
                </span>
              </div>
              <div className="boss-banner-desc">{bossRuleText}</div>
            </div>
          </div>
          {shop.bossRerollAvailable && (
            <button
              type="button"
              className="btn-chip boss-reroll-btn"
              disabled={shop.bossRerollSold || gold < shop.bossRerollPrice}
              onClick={() => onRerollBoss(shop.bossRerollPrice)}
            >
              <RefreshCw size={13} />
              {shop.bossRerollSold ? '已重随' : `重随 Boss (${shop.bossRerollPrice}G)`}
            </button>
          )}
        </div>

        <div className="shop-sections">
          {/* Consumables */}
          <div className="shop-block">
            <div className="shop-block-head">
              <span>一次性消耗品（不耗步数）</span>
              <span className="muted-text">
                背包 {consumables.length}/{MAX_CONSUMABLES}
              </span>
            </div>
            <div className="shop-grid-2">
              {shop.consumables.map((item) => {
                const def = CONSUMABLE_MAP[item.defId];
                const disabled =
                  item.sold || consumablesFull || gold < item.price;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`shop-item-card ${item.sold ? 'is-sold' : ''}`}
                    disabled={disabled}
                    onClick={() =>
                      onBuyConsumable(item.id, item.defId, item.price)
                    }
                  >
                    <div className="shop-item-top">
                      <span className="shop-item-icon">{def.icon}</span>
                      <span className="shop-item-name">{def.name}</span>
                      <span className="shop-price">
                        {item.sold ? '已售' : `${item.price}G`}
                      </span>
                    </div>
                    <p className="shop-item-desc">{def.description}</p>
                    {consumablesFull && !item.sold && (
                      <span className="shop-warn">道具栏已满 (3/3)</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Base Score Upgrades */}
          <div className="shop-block">
            <div className="shop-block-head">
              <span>颜色基础分永久升级</span>
              <span className="muted-text">永久 +6 分/块</span>
            </div>
            <div className="shop-grid-2">
              {shop.colorUpgrades.map((item) => {
                const meta = COLOR_META[item.color];
                const lvl = colorPool.levels[item.color];
                const curVal = 8 + (lvl - 1) * 6;
                const nextVal = 8 + lvl * 6;
                const disabled = item.sold || gold < item.price;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`shop-item-card ${item.sold ? 'is-sold' : ''}`}
                    disabled={disabled}
                    onClick={() =>
                      onBuyColorUpgrade(item.id, item.color, item.price)
                    }
                    style={{ '--accent-border': meta.hex } as React.CSSProperties}
                  >
                    <div className="shop-item-top">
                      <span
                        className="color-dot"
                        style={{ background: meta.hex, boxShadow: `0 0 10px ${meta.glow}` }}
                      />
                      <span className="shop-item-name">
                        {meta.name} Lv.{lvl} → Lv.{lvl + 1}
                      </span>
                      <span className="shop-price">
                        {item.sold ? '已升' : `${item.price}G`}
                      </span>
                    </div>
                    <p className="shop-item-desc">
                      单块基础分 {curVal} → {nextVal}（当前占比 {percents[item.color]}%）
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rare Tile Pool Services */}
          <div className="shop-block">
            <div className="shop-block-head">
              <span>稀有黑市改造（非每轮必出）</span>
              <span className="muted-text">当前 {activeColors.length} 色存活</span>
            </div>
            <div className="shop-grid-2">
              <button
                type="button"
                className={`shop-item-card ${
                  shop.deleteColorSold || !shop.deleteColorOffered ? 'is-sold' : ''
                }`}
                disabled={
                  !shop.deleteColorOffered ||
                  !shop.canDeleteColor ||
                  shop.deleteColorSold ||
                  gold < shop.deleteColorPrice
                }
                onClick={() =>
                  setMode((m) => (m === 'delete' ? 'none' : 'delete'))
                }
              >
                <div className="shop-item-top">
                  <Trash2 size={18} color="#f472b6" />
                  <span className="shop-item-name">永久删色券（稀有）</span>
                  <span className="shop-price">
                    {shop.deleteColorSold
                      ? '已用'
                      : !shop.canDeleteColor
                      ? '已达3色下限'
                      : !shop.deleteColorOffered
                      ? '本轮缺货'
                      : `${shop.deleteColorPrice}G`}
                  </span>
                </div>
                <p className="shop-item-desc">
                  {shop.deleteColorOffered
                    ? '本轮稀有上架！永久移除 1 种颜色，极大拉高连消与纯色倍率。'
                    : '黑市稀有紧俏货，第 2 关起随机概率上架（也可尝试刷新商店碰运气）。'}
                </p>
              </button>

              <button
                type="button"
                className={`shop-item-card ${
                  shop.tiltSold || !shop.tiltOffered ? 'is-sold' : ''
                }`}
                disabled={
                  !shop.tiltOffered || shop.tiltSold || gold < shop.tiltPrice
                }
                onClick={() => {
                  setTiltFrom(null);
                  setMode((m) => (m === 'tilt' ? 'none' : 'tilt'));
                }}
              >
                <div className="shop-item-top">
                  <span className="shop-item-icon">⚖️</span>
                  <span className="shop-item-name">色彩倾斜调配</span>
                  <span className="shop-price">
                    {shop.tiltSold
                      ? '已用'
                      : !shop.tiltOffered
                      ? '本轮缺货'
                      : `${shop.tiltPrice}G`}
                  </span>
                </div>
                <p className="shop-item-desc">
                  将一种副色占比 -8%，转移给指定主色 +8%，稳步塑造主色盘面。
                </p>
              </button>
            </div>

            {mode === 'delete' &&
              shop.deleteColorOffered &&
              !shop.deleteColorSold &&
              shop.canDeleteColor && (
                <div className="service-picker">
                  <div className="service-picker-title">
                    选择要<strong>永久移除</strong>的颜色（扣 {shop.deleteColorPrice}G）：
                  </div>
                  <div className="color-btn-row">
                    {activeColors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className="color-pick-btn"
                        style={{ borderColor: COLOR_META[c].hex }}
                        onClick={() => {
                          onDeleteColor(c, shop.deleteColorPrice);
                          setMode('none');
                        }}
                      >
                        <span
                          className="color-dot"
                          style={{ background: COLOR_META[c].hex }}
                        />
                        移除{COLOR_META[c].shortName} ({percents[c]}%)
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {mode === 'tilt' && shop.tiltOffered && !shop.tiltSold && (
              <div className="service-picker">
                {!tiltFrom ? (
                  <>
                    <div className="service-picker-title">
                      第 1 步：选择要<strong>减少 -8%</strong> 的颜色：
                    </div>
                    <div className="color-btn-row">
                      {activeColors
                        .filter((c) => colorPool.weights[c] > 5)
                        .map((c) => (
                          <button
                            key={c}
                            type="button"
                            className="color-pick-btn"
                            style={{ borderColor: COLOR_META[c].hex }}
                            onClick={() => setTiltFrom(c)}
                          >
                            <span
                              className="color-dot"
                              style={{ background: COLOR_META[c].hex }}
                            />
                            减少{COLOR_META[c].shortName} ({percents[c]}%)
                          </button>
                        ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="service-picker-title">
                      第 2 步：把「{COLOR_META[tiltFrom].name}」的权重转给哪个颜色（扣 {shop.tiltPrice}G）？
                    </div>
                    <div className="color-btn-row">
                      {activeColors
                        .filter((c) => c !== tiltFrom)
                        .map((c) => (
                          <button
                            key={c}
                            type="button"
                            className="color-pick-btn"
                            style={{ borderColor: COLOR_META[c].hex }}
                            onClick={() => {
                              onTiltColor(tiltFrom, c, shop.tiltPrice);
                              setTiltFrom(null);
                              setMode('none');
                            }}
                          >
                            <span
                              className="color-dot"
                              style={{ background: COLOR_META[c].hex }}
                            />
                            增强{COLOR_META[c].shortName} ({percents[c]}%)
                          </button>
                        ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="shop-footer">
          <button
            type="button"
            className="btn-secondary"
            disabled={gold < shop.rerollCost}
            onClick={onRerollShop}
          >
            <RefreshCw size={15} /> 刷新货架 ({shop.rerollCost}G)
          </button>
          <button type="button" className="btn-primary" onClick={onContinue}>
            进入第 {nextStageNumber} 关 <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
