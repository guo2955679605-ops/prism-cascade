import React from 'react';
import {
  ALL_COLORS,
  BadgeId,
  ColorPoolState,
  OwnedRelic,
  RunStats,
  StageClearSummary
} from '../engine/types';
import { BADGE_MAP, COLOR_META, RELIC_MAP } from '../engine/catalog';
import { ArrowRight, Coins, Crown, Flame, RotateCcw, Sparkles } from 'lucide-react';

interface StageClearModalProps {
  summary: StageClearSummary;
  onProceed: () => void;
}

export const StageClearModal: React.FC<StageClearModalProps> = ({
  summary,
  onProceed
}) => {
  return (
    <div className="modal-backdrop">
      <div className="modal-card clear-modal">
        <div className="clear-icon-wrap">{summary.isBoss ? '👑' : '✨'}</div>
        <h2>
          {summary.isBoss
            ? `BOSS 击破！第 ${summary.stageNumber} 关达标`
            : `第 ${summary.stageNumber} 关通关！`}
        </h2>
        <div className="clear-score-line">
          <span>{summary.finalScore.toLocaleString()}</span>
          <small>/ 目标 {summary.targetScore.toLocaleString()}</small>
        </div>

        <div className="receipt-box">
          <div className="receipt-row">
            <span>通关基础赏金</span>
            <strong>+{summary.baseGold}G</strong>
          </div>
          <div className="receipt-row">
            <span>剩余步数赏金（剩 {summary.movesLeft} 步）</span>
            <strong>+{summary.moveBonusGold}G</strong>
          </div>
          {summary.eleganceBonusGold > 0 && (
            <div className="receipt-row highlight-row">
              <span>👑 优雅终结额外金币</span>
              <strong>+{summary.eleganceBonusGold}G</strong>
            </div>
          )}
          {summary.eleganceScoreBonus > 0 && (
            <div className="receipt-row highlight-row">
              <span>👑 优雅终结冲榜分</span>
              <strong>+{summary.eleganceScoreBonus.toLocaleString()}</strong>
            </div>
          )}
          {summary.interestGold > 0 && (
            <div className="receipt-row">
              <span>存款利息（每 10G 获 1G）</span>
              <strong>+{summary.interestGold}G</strong>
            </div>
          )}
          {summary.bossExtraGold > 0 && (
            <div className="receipt-row highlight-row">
              <span>⌛ 时间税吏额外赏金</span>
              <strong>+{summary.bossExtraGold}G</strong>
            </div>
          )}
          <div className="receipt-divider" />
          <div className="receipt-row receipt-total">
            <span>
              <Coins size={15} /> 本关共入账
            </span>
            <strong>+{summary.totalGoldEarned}G</strong>
          </div>
        </div>

        {summary.slotUnlocked && (
          <div className="slot-unlock-banner">
            <Sparkles size={15} /> Boss 奖励：永久解锁 <strong>+1 遗物槽位</strong>！
          </div>
        )}

        <button type="button" className="btn-primary btn-full" onClick={onProceed}>
          {summary.isRunVictory ? '查看通关荣耀' : '前往三选一遗物卡'}{' '}
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};

interface RunEndModalProps {
  mode: 'victory' | 'gameover';
  badgeId: BadgeId;
  stageNumber: number;
  relics: OwnedRelic[];
  colorPool: ColorPoolState;
  stats: RunStats;
  onEnterEndless?: () => void;
  onRestart: () => void;
}

export const RunEndModal: React.FC<RunEndModalProps> = ({
  mode,
  badgeId,
  stageNumber,
  relics,
  colorPool,
  stats,
  onEnterEndless,
  onRestart
}) => {
  const isVictory = mode === 'victory';
  const badge = BADGE_MAP[badgeId];
  const survivingColors = ALL_COLORS.filter((c) => colorPool.weights[c] > 0);

  return (
    <div className="modal-backdrop">
      <div className="modal-card end-modal">
        <div className="clear-icon-wrap">{isVictory ? '🏆' : '💥'}</div>
        <h2>{isVictory ? '全 9 关通关！棱镜主宰！' : '步数耗尽 · 挑战止步'}</h2>
        <p className="muted-text">
          {isVictory
            ? '你击碎了最终 Boss「棱镜暴君」！现在可以携带满配构筑冲刺无尽模式！'
            : `止步于第 ${stageNumber} 关 · ${badge.icon} ${badge.name}`}
        </p>

        {/* Final Build Showcase */}
        <div className="build-showcase">
          <div className="build-showcase-head">
            <span>本局最终构筑</span>
            <span className="pool-mini-dots">
              {survivingColors.map((c) => (
                <i
                  key={c}
                  style={{ background: COLOR_META[c].hex }}
                  title={`${COLOR_META[c].name} Lv.${colorPool.levels[c]}`}
                />
              ))}
            </span>
          </div>
          {relics.length > 0 ? (
            <div className="build-showcase-chips">
              {relics.map((r) => {
                const def = RELIC_MAP[r.defId];
                if (!def) return null;
                return (
                  <span key={r.instanceId} className="build-relic-chip" title={def.description}>
                    {def.icon} {def.name}
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="muted-text">空槽白板挑战</div>
          )}
        </div>

        <div className="receipt-box">
          <div className="receipt-row">
            <span>
              <Crown size={14} /> 累计总得分
            </span>
            <strong>{stats.totalScore.toLocaleString()}</strong>
          </div>
          <div className="receipt-row highlight-row">
            <span>
              <Flame size={14} /> 单步最高暴击
            </span>
            <strong>{stats.bestTurnScore.toLocaleString()}</strong>
          </div>
          <div className="receipt-row">
            <span>通过关卡数</span>
            <strong>{stats.stagesCleared} 关</strong>
          </div>
          <div className="receipt-row">
            <span>最高自动连消</span>
            <strong>{stats.maxCombo} 连消</strong>
          </div>
        </div>

        <div className="end-actions">
          {isVictory && onEnterEndless && (
            <button
              type="button"
              className="btn-primary btn-full"
              onClick={onEnterEndless}
            >
              <Sparkles size={16} /> 继续征战无尽模式（Ante 4+）
            </button>
          )}
          <button
            type="button"
            className={isVictory ? 'btn-secondary btn-full' : 'btn-primary btn-full'}
            onClick={onRestart}
          >
            <RotateCcw size={15} /> 返回主菜单开新局
          </button>
        </div>
      </div>
    </div>
  );
};
