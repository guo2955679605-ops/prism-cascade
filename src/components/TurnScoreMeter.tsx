import React from 'react';
import { BossId, GemColor } from '../engine/types';
import { BOSS_MAP, COLOR_META } from '../engine/catalog';
import { Coins, Flame, Footprints, Skull, Sparkles } from 'lucide-react';

interface TurnScoreMeterProps {
  ante: number;
  stageInAnte: 1 | 2 | 3;
  stageNumber: number;
  isEndless: boolean;
  score: number;
  targetScore: number;
  movesLeft: number;
  maxMoves: number;
  movesTakenThisStage: number;
  gold: number;
  liveChips: number;
  liveMult: number;
  liveCombo: number;
  isResolving: boolean;
  isSlamming: boolean;
  bossId: BossId;
  bossBannedColor: GemColor;
  remainingMonoliths: number;
}

export const TurnScoreMeter: React.FC<TurnScoreMeterProps> = ({
  ante,
  stageInAnte,
  stageNumber,
  isEndless,
  score,
  targetScore,
  movesLeft,
  maxMoves,
  movesTakenThisStage,
  gold,
  liveChips,
  liveMult,
  liveCombo,
  isResolving,
  isSlamming,
  bossId,
  bossBannedColor,
  remainingMonoliths
}) => {
  const isBoss = stageInAnte === 3;
  const boss = BOSS_MAP[bossId];
  const pct = Math.min(100, Math.round((score / Math.max(1, targetScore)) * 100));
  const projected = Math.floor(liveChips * liveMult);
  const multOnFire = liveMult >= 3.0;

  const hasFreezeBoss =
    isBoss && (bossId === 'frost_core' || bossId === 'prism_tyrant');
  const movesUntilFreeze = hasFreezeBoss ? 2 - (movesTakenThisStage % 2) : 0;

  const bossRuleText =
    bossId === 'color_ban'
      ? `本关「${COLOR_META[bossBannedColor].name}」基础分为 0`
      : boss.description;

  return (
    <div className="hud-panel">
      {/* Stage + Resource Strip */}
      <div className="stage-header-row">
        <div className="stage-badge">
          <span className="stage-ante">
            {isEndless ? `无尽 ANTE ${ante}` : `大区 ${ante}/3`}
          </span>
          <span className={`stage-step ${isBoss ? 'is-boss' : ''}`}>
            {isBoss ? `第 ${stageNumber} 关 · BOSS` : `第 ${stageNumber} 关 (${stageInAnte}/3)`}
          </span>
        </div>

        <div className="resource-pills">
          <div className={`res-pill moves-pill ${movesLeft <= 2 ? 'low-moves' : ''}`}>
            <Footprints size={14} />
            <span>
              {movesLeft}/{maxMoves} 步
            </span>
          </div>
          <div className="res-pill gold-pill">
            <Coins size={14} />
            <span>{gold}G</span>
          </div>
        </div>
      </div>

      {/* Boss Forecast / Active Boss Card */}
      <div className={`boss-banner ${isBoss ? 'boss-active' : 'boss-preview'}`}>
        <div className="boss-banner-left">
          <span className="boss-banner-icon">{boss.icon}</span>
          <div className="boss-banner-copy">
            <div className="boss-banner-title">
              <Skull size={12} />
              <span>
                {isBoss ? `当前 BOSS：${boss.name}` : `本区 BOSS 预警：${boss.name}`}
              </span>
              {isBoss && remainingMonoliths > 0 && (
                <span className="monolith-warn-pill">
                  石碑 ×{Math.pow(0.6, remainingMonoliths).toFixed(2)}
                </span>
              )}
              {hasFreezeBoss && (
                <span
                  className={`freeze-countdown-pill ${
                    movesUntilFreeze === 1 ? 'freeze-imminent' : ''
                  }`}
                >
                  {movesUntilFreeze === 1 ? '🧊 本步后冰封!' : `🧊 ${movesUntilFreeze}步后冰封`}
                </span>
              )}
            </div>
            <div className="boss-banner-desc">{bossRuleText}</div>
          </div>
        </div>
      </div>

      {/* Target Score Progress Bar */}
      <div className="score-progress-card">
        <div className="score-progress-numbers">
          <span key={`sc_${score}`} className={`score-current ${score > 0 ? 'val-pop' : ''}`}>
            {score.toLocaleString()}
          </span>
          <span className="score-target">目标 {targetScore.toLocaleString()}</span>
        </div>
        <div className={`score-bar-track ${isSlamming ? 'score-bar-surge' : ''}`}>
          <div
            className={`score-bar-fill ${pct >= 100 ? 'score-cleared' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Iconic Balatro-style Turn Pool Meter */}
      <div
        className={[
          'turn-pool-box',
          isResolving ? 'turn-pool-live' : '',
          isSlamming ? 'turn-pool-slam' : ''
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="turn-pool-top">
          <span className="turn-pool-label">
            <Sparkles size={13} /> 单步清算总池
          </span>
          {liveCombo >= 2 && (
            <span key={`cb_${liveCombo}`} className="combo-pill val-pop">
              {liveCombo} 连消 COMBO!
            </span>
          )}
          {projected > 0 && (
            <span key={`pj_${projected}`} className="turn-pool-projected val-pop">
              = +{projected.toLocaleString()}
            </span>
          )}
        </div>

        <div className="turn-pool-equation">
          <div className="pool-num chips-box">
            <span className="pool-sub">基础分</span>
            <span
              key={`ch_${liveChips}`}
              className={`pool-val ${liveChips > 0 ? 'val-pop' : ''}`}
            >
              {liveChips.toLocaleString()}
            </span>
          </div>
          <span className="pool-times">×</span>
          <div className={`pool-num mult-box ${multOnFire ? 'mult-on-fire' : ''}`}>
            <span className="pool-sub">
              {multOnFire && <Flame size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />}
              总倍率
            </span>
            <span
              key={`mu_${liveMult}`}
              className={`pool-val ${liveMult > 1 ? 'val-pop' : ''}`}
            >
              {liveMult.toFixed(liveMult % 1 === 0 ? 0 : 2)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
