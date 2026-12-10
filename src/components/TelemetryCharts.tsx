'use client';

import React, { useId, useMemo, useState } from 'react';
import './telemetry-charts.css';

interface TelemetryChartsProps {
  portfolio?: unknown;
  forecasts?: unknown;
  mode?: 'all' | 'calibration' | 'risk';
}

interface CapRow {
  label: string;
  weightPct: number;
}

interface ThresholdBar {
  id: string;
  label: string;
  impactPct: number;
  triggered: boolean;
}

interface ForecastDot {
  ticker: string;
  prob: number;
  prior: number | null;
  delta: number | null;
  pulled: boolean;
  verified: boolean;
  statusLabel: string;
  cx: number;
  cy: number;
}

interface DrawdownPoint {
  label: string;
  dd: number;
  breaker: boolean;
}

const SP_W = 1120;
const SP_H = 116;
const S_PAD_L = 28;
const S_PAD_R = 28;
const S_PLOT_W = SP_W - S_PAD_L - S_PAD_R;

function toSpectrumX(p: number): number {
  return S_PAD_L + Math.min(1, Math.max(0, p)) * S_PLOT_W;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function readNum(...vals: unknown[]): number | null {
  for (const v of vals) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

function readRatioProb(...vals: unknown[]): number | null {
  const n = readNum(...vals);
  if (n === null) return null;
  if (n > 1 && n <= 100) return n / 100;
  if (n >= 0 && n <= 1) return n;
  return null;
}

function formatScenario(raw: string): string {
  if (raw === 'RBI_RATE_HIKE_100BPS') return 'Stress: RBI +100 bps hike';
  if (raw === 'TOP_SECTOR_CRASH_15PCT') return 'Stress: Top sector -15% crash';
  const cleaned = raw.replace(/_/g, ' ').toLowerCase();
  return cleaned ? 'Stress: ' + cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : 'Stress scenario';
}

export function TelemetryCharts({ portfolio, forecasts, mode = 'all' }: TelemetryChartsProps) {
  const showRisk = mode === 'all' || mode === 'risk';
  const showCalibration = mode === 'all' || mode === 'calibration';
  const rawId = useId();
  const gradId = 'tgtc-grad-' + rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const data = useMemo(() => {
    const pRec = asRecord(portfolio);
    const wfRec = asRecord(pRec?.walk_forward_1y) ?? asRecord(pRec?.walkForward1y);

    const cashPct = readNum(pRec?.cash_reserve_pct, pRec?.cash_pct, pRec?.cashReservePct) ?? 0;
    const rawMdd = readNum(wfRec?.max_drawdown_pct, wfRec?.maxDrawdownPct, pRec?.max_drawdown_pct) ?? 0;
    const realMdd = rawMdd > 0 ? -rawMdd : rawMdd;
    const sharpe = readNum(wfRec?.sharpe_ratio, wfRec?.sharpeRatio);
    const volPct = readNum(wfRec?.annualized_volatility_pct, wfRec?.annualizedVolatilityPct);
    const breakerActive = Boolean(pRec?.circuit_breaker_active ?? pRec?.circuitBreakerActive ?? realMdd <= -10);

    const thresholdBars: ThresholdBar[] = [
      {
        id: 'wf-mdd',
        label: '1Y walk-forward MDD',
        impactPct: Number(realMdd.toFixed(2)),
        triggered: realMdd <= -10,
      },
    ];

    const rawStress = Array.isArray(pRec?.stress_tests) ? pRec.stress_tests : [];
    for (let i = 0; i < rawStress.length; i++) {
      const r = asRecord(rawStress[i]);
      if (!r) continue;
      const scenario = String(r.scenario ?? '').trim();
      const rawImpact = readNum(r.estimated_portfolio_impact_pct, r.impact_pct);
      if (rawImpact === null) continue;
      const normImpact = rawImpact > 0 ? -rawImpact : rawImpact;
      thresholdBars.push({
        id: scenario || `stress-${i}`,
        label: formatScenario(scenario),
        impactPct: Number(normImpact.toFixed(2)),
        triggered: Boolean(r.circuit_breaker_triggered ?? normImpact <= -10),
      });
    }

    const maxThresholdAbs = Math.max(
      12.5,
      Math.ceil(thresholdBars.reduce((m, b) => Math.max(m, Math.abs(b.impactPct)), 10) + 1.5)
    );

    const rawSeries =
      (Array.isArray(wfRec?.drawdown_series) && wfRec.drawdown_series) ||
      (Array.isArray(wfRec?.drawdowns) && wfRec.drawdowns) ||
      (Array.isArray(wfRec?.equity_curve) && wfRec.equity_curve) ||
      (Array.isArray(wfRec?.series) && wfRec.series) ||
      (Array.isArray(pRec?.drawdown_series) && pRec.drawdown_series) ||
      null;

    const drawdownSeries: DrawdownPoint[] = [];
    if (rawSeries && rawSeries.length > 1) {
      let runningPeak = -Infinity;
      for (let i = 0; i < rawSeries.length; i++) {
        const pt = rawSeries[i];
        const r = asRecord(pt);
        let dd = r ? readNum(r.drawdown_pct, r.drawdown, r.dd) : typeof pt === 'number' ? pt : null;
        if (dd === null && r) {
          const nav = readNum(r.nav, r.equity, r.value, r.portfolio_value);
          if (nav !== null && nav > 0) {
            runningPeak = Math.max(runningPeak, nav);
            dd = ((nav - runningPeak) / runningPeak) * 100;
          }
        }
        if (dd !== null) {
          const norm = dd > 0 ? -dd : dd;
          const label = r?.date
            ? String(r.date).slice(0, 7)
            : r?.label
            ? String(r.label)
            : `P${i + 1}`;
          drawdownSeries.push({ label, dd: Number(norm.toFixed(2)), breaker: norm <= -10 });
        }
      }
    }

    const isLiveSeries = drawdownSeries.length > 1;
    let troughIdx = 0;
    for (let i = 1; i < drawdownSeries.length; i++) {
      if (drawdownSeries[i].dd < drawdownSeries[troughIdx].dd) troughIdx = i;
    }

    const rawHoldings = Array.isArray(pRec?.holdings) ? pRec.holdings : [];
    const holdingRows: Array<{ ticker: string; sector: string | null; weightPct: number }> = [];

    for (const item of rawHoldings) {
      const r = asRecord(item);
      if (!r) continue;
      const ticker = String(r.ticker ?? r.symbol ?? '').replace(/\.NS$/i, '').trim();
      const pctField = readNum(r.weight_pct, r.weightPct);
      const ratioField = readNum(r.weight);
      const weightPct =
        pctField !== null
          ? pctField
          : ratioField !== null
          ? Math.abs(ratioField) <= 1
            ? ratioField * 100
            : ratioField
          : 0;
      const sectorRaw = r.sector ?? r.industry;
      const sector = typeof sectorRaw === 'string' && sectorRaw.trim() ? sectorRaw.trim() : null;
      if (ticker && weightPct > 0) {
        holdingRows.push({ ticker, sector, weightPct: Number(weightPct.toFixed(2)) });
      }
    }

    const sectorMap = new Map<string, number>();
    const rawSectorWeights = pRec?.sector_weights ?? pRec?.sectorWeights ?? pRec?.sector_exposures;
    if (Array.isArray(rawSectorWeights)) {
      for (const item of rawSectorWeights) {
        const r = asRecord(item);
        if (!r) continue;
        const name = String(r.sector ?? r.name ?? '').trim();
        const w = readNum(r.weight_pct, r.weightPct, r.weight);
        if (name && w !== null && w > 0) sectorMap.set(name, Number(w.toFixed(2)));
      }
    } else {
      const swRec = asRecord(rawSectorWeights);
      if (swRec) {
        for (const [k, v] of Object.entries(swRec)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            sectorMap.set(k, Number(v.toFixed(2)));
          }
        }
      }
    }

    if (sectorMap.size === 0) {
      for (const h of holdingRows) {
        if (!h.sector) continue;
        sectorMap.set(h.sector, Number(((sectorMap.get(h.sector) ?? 0) + h.weightPct).toFixed(2)));
      }
    }

    const useHoldingsFallback = sectorMap.size === 0 && holdingRows.length > 0;
    const capLimit = useHoldingsFallback ? 12 : 25;
    const capRows: CapRow[] = useHoldingsFallback
      ? [...holdingRows]
          .sort((a, b) => b.weightPct - a.weightPct)
          .slice(0, 6)
          .map((h) => ({ label: h.ticker, weightPct: h.weightPct }))
      : Array.from(sectorMap.entries())
          .map(([label, weightPct]) => ({ label, weightPct }))
          .sort((a, b) => b.weightPct - a.weightPct)
          .slice(0, 8);

    const fList = Array.isArray(forecasts)
      ? forecasts
      : Array.isArray(asRecord(forecasts)?.items)
      ? (asRecord(forecasts)?.items as unknown[])
      : Array.isArray(asRecord(forecasts)?.forecasts)
      ? (asRecord(forecasts)?.forecasts as unknown[])
      : [];

    const rawDots: Array<Omit<ForecastDot, 'cx' | 'cy'>> = [];
    for (const item of fList) {
      const r = asRecord(item);
      if (!r) continue;
      const ticker = String(r.ticker ?? r.symbol ?? '').replace(/\.NS$/i, '').trim();
      if (!ticker) continue;
      const prob =
        readRatioProb(
          r.probability_beat_index,
          r.calibrated_probability,
          r.final_probability,
          r.final_prob,
          r.calibrated_prob,
          r.probability_up,
          r.prob_up,
          r.up_probability,
          r.probability,
          r.posterior,
          r.p_final,
          r.finalProb
        ) ?? 0.5;
      const prior = readRatioProb(
        r.quant_prior,
        r.prior_probability,
        r.prior_prob,
        r.base_rate,
        r.prior
      );
      const delta = readNum(r.qualitative_delta, r.qualitativeDelta);
      const clampedProb = Number(Math.min(0.95, Math.max(0.05, prob)).toFixed(2));
      const normPrior = prior !== null ? Number(prior.toFixed(2)) : null;
      const normDelta = delta !== null ? Number(delta.toFixed(2)) : null;
      const rawStatus = String(r.evidence_status ?? r.evidenceStatus ?? '').toUpperCase();
      const verified = rawStatus === 'VERIFIED';
      const pulled =
        normPrior !== null &&
        normDelta !== null &&
        Math.abs(clampedProb - (normPrior + normDelta)) >= 0.005;

      rawDots.push({
        ticker,
        prob: clampedProb,
        prior: normPrior,
        delta: normDelta,
        pulled,
        verified,
        statusLabel: verified ? 'VERIFIED TIER-1' : 'BASE-RATE ABSTENTION',
      });
    }

    rawDots.sort((a, b) => Number(b.verified) - Number(a.verified) || b.prob - a.prob);

    let lastVerifiedX = -999;
    let verifiedRowToggle = false;
    let unverifiedIdx = 0;
    const forecastDots: ForecastDot[] = rawDots.map((dot) => {
      const cx = toSpectrumX(dot.prob);
      let cy = 66;
      if (dot.verified) {
        if (Math.abs(cx - lastVerifiedX) < 130) verifiedRowToggle = !verifiedRowToggle;
        cy = verifiedRowToggle ? 54 : 38;
        lastVerifiedX = cx;
      } else {
        cy = 62 + (unverifiedIdx % 3) * 13;
        unverifiedIdx += 1;
      }
      return { ...dot, cx, cy };
    });

    return {
      cashPct: Number(cashPct.toFixed(2)),
      realMdd: Number(realMdd.toFixed(2)),
      sharpe,
      volPct,
      breakerActive,
      thresholdBars,
      maxThresholdAbs,
      drawdownSeries,
      isLiveSeries,
      troughIdx,
      capRows,
      capLimit,
      useHoldingsFallback,
      forecastDots,
    };
  }, [portfolio, forecasts]);

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [selectedBarId, setSelectedBarId] = useState<string>('wf-mdd');
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);

  const activeIdx =
    hoverIdx !== null && hoverIdx < data.drawdownSeries.length ? hoverIdx : data.troughIdx;
  const activePoint = data.drawdownSeries[activeIdx] ?? { label: 'P1', dd: 0, breaker: false };
  const activeBar =
    data.thresholdBars.find((b) => b.id === selectedBarId) ??
    data.thresholdBars[0] ?? { id: 'wf-mdd', label: '1Y MDD', impactPct: 0, triggered: false };
  const activeDot =
    data.forecastDots.find((d) => d.ticker === selectedTicker) ?? data.forecastDots[0] ?? null;

  const ddW = 560;
  const ddH = 188;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = ddW - padL - padR;
  const plotH = ddH - padT - padB;
  const lowestDd = data.drawdownSeries.reduce((m, p) => Math.min(m, p.dd), -10);
  const minDD = Math.min(-13.5, Math.floor(lowestDd - 2));
  const maxDD = 1.5;

  const toX = (i: number) => padL + (i / Math.max(1, data.drawdownSeries.length - 1)) * plotW;
  const toY = (dd: number) => padT + ((maxDD - dd) / (maxDD - minDD)) * plotH;

  const linePath = data.isLiveSeries
    ? data.drawdownSeries
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(pt.dd).toFixed(1)}`)
        .join(' ')
    : '';
  const zeroY = toY(0);
  const breakerY = toY(-10);
  const areaPath = data.isLiveSeries
    ? `${linePath} L ${toX(data.drawdownSeries.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${toX(0).toFixed(1)} ${zeroY.toFixed(1)} Z`
    : '';

  const labelStep = Math.max(1, Math.ceil(data.drawdownSeries.length / 6));
  const hitWidth = Math.max(8, plotW / Math.max(1, data.drawdownSeries.length));
  const breakerTickLeft = `${Math.min(98, (10 / data.maxThresholdAbs) * 100).toFixed(2)}%`;

  return (
    <section className="tgtc-grid" aria-label="Quantitative risk and calibration telemetry">
      {showRisk && (
        <>
      <div className="tgtc-card">
        <div className="tgtc-head">
          <div>
            <span className="tgtc-kicker">Risk Telemetry // Circuit Breaker</span>
            <h3 className="tgtc-title">
              {data.isLiveSeries
                ? '1Y Drawdown vs. -10.0% Lock'
                : 'Drawdown & Stress Tests vs. -10.0% Lock'}
            </h3>
          </div>
          {data.isLiveSeries ? (
            <div className="tgtc-readout">
              <span>{activePoint.label}</span>
              <strong className={activePoint.breaker ? 'tgtc-val-warn' : 'tgtc-val-accent'}>
                {activePoint.dd.toFixed(2)}%
              </strong>
              <span className={`tgtc-badge ${activePoint.breaker ? 'tgtc-badge--warn' : 'tgtc-badge--ok'}`}>
                {activePoint.breaker ? 'BREAKER' : 'NOMINAL'}
              </span>
            </div>
          ) : (
            <div className="tgtc-readout">
              <strong className={activeBar.triggered ? 'tgtc-val-warn' : 'tgtc-val-accent'}>
                {activeBar.impactPct.toFixed(2)}%
              </strong>
              <span className={`tgtc-badge ${activeBar.triggered ? 'tgtc-badge--warn' : 'tgtc-badge--ok'}`}>
                {activeBar.triggered ? 'BREAKER TRIPPED' : 'WITHIN LIMIT'}
              </span>
            </div>
          )}
        </div>

        {data.isLiveSeries ? (
          <svg viewBox={`0 0 ${ddW} ${ddH}`} className="tgtc-svg" role="img" aria-label="1 year drawdown chart">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.16" />
                <stop offset="70%" stopColor="#f59e0b" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0.28" />
              </linearGradient>
            </defs>

            <line x1={padL} y1={zeroY} x2={ddW - padR} y2={zeroY} stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            <text x={6} y={zeroY + 3.5} fill="#8b9a93" fontSize="10" fontFamily="monospace">
              0.0%
            </text>

            <line
              x1={padL}
              y1={breakerY}
              x2={ddW - padR}
              y2={breakerY}
              stroke="#f59e0b"
              strokeWidth="1.4"
              strokeDasharray="5 4"
            />
            <text x={6} y={breakerY + 3.5} fill="#f59e0b" fontSize="10" fontFamily="monospace">
              -10%
            </text>

            <path d={areaPath} fill={`url(#${gradId})`} />
            <path d={linePath} fill="none" stroke="#f1f5f3" strokeWidth="2" />

            {data.drawdownSeries.map((pt, idx) => {
              const cx = toX(idx);
              const cy = toY(pt.dd);
              const isActive = idx === activeIdx;
              const showDot = data.drawdownSeries.length <= 24 || isActive;
              const showLabel =
                idx === 0 || idx === data.drawdownSeries.length - 1 || idx % labelStep === 0;

              return (
                <g
                  key={`${pt.label}-${idx}`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onClick={() => setHoverIdx(idx)}
                >
                  <rect x={cx - hitWidth / 2} y={padT} width={hitWidth} height={plotH} fill="transparent" />
                  {isActive && (
                    <line
                      x1={cx}
                      y1={padT}
                      x2={cx}
                      y2={ddH - padB}
                      stroke="rgba(255,255,255,0.3)"
                      strokeDasharray="2 2"
                    />
                  )}
                  {showDot && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isActive ? 5.2 : 3.2}
                      fill={pt.breaker ? '#f59e0b' : '#10b981'}
                      stroke="#090d0b"
                      strokeWidth="1.5"
                    />
                  )}
                  {showLabel && (
                    <text
                      x={cx}
                      y={ddH - 8}
                      textAnchor="middle"
                      fill={isActive ? '#f1f5f3' : '#7a8a83'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {pt.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        ) : (
          <div className="tgtc-bars" role="list" aria-label="Drawdown and stress test thresholds">
            {data.thresholdBars.map((bar) => {
              const isActive = bar.id === activeBar.id;
              const widthPct = Math.min(100, (Math.abs(bar.impactPct) / data.maxThresholdAbs) * 100);
              return (
                <button
                  key={bar.id}
                  type="button"
                  className={`tgtc-bar-row tgtc-bar-row--interactive ${isActive ? 'is-active' : ''}`}
                  onMouseEnter={() => setSelectedBarId(bar.id)}
                  onClick={() => setSelectedBarId(bar.id)}
                >
                  <span className="tgtc-bar-meta">
                    <span className="tgtc-bar-name">{bar.label}</span>
                    <span className={`tgtc-bar-num ${bar.triggered ? 'tgtc-val-warn' : ''}`}>
                      {bar.impactPct.toFixed(2)}% / -10.0%
                    </span>
                  </span>
                  <span className="tgtc-track tgtc-track--tall" title="Amber marker marks -10.0% circuit breaker">
                    <span className="tgtc-tick" style={{ left: breakerTickLeft }} />
                    <span
                      className={`tgtc-fill ${bar.triggered ? 'tgtc-fill--warn' : 'tgtc-fill--cap'}`}
                      style={{ width: `${widthPct.toFixed(2)}%`, display: 'block' }}
                    />
                  </span>
                </button>
              );
            })}

            <div className="tgtc-scale">
              <span>0.0%</span>
              <span className="tgtc-val-warn">-10.0% breaker</span>
              <span>-{data.maxThresholdAbs.toFixed(1)}%</span>
            </div>

            <div className="tgtc-mini-stats">
              <div className="tgtc-mini-stat">
                <span>1Y MDD</span>
                <strong className={data.realMdd <= -10 ? 'tgtc-val-warn' : ''}>
                  {data.realMdd.toFixed(2)}%
                </strong>
              </div>
              <div className="tgtc-mini-stat">
                <span>1Y Sharpe</span>
                <strong>{data.sharpe !== null ? data.sharpe.toFixed(2) : 'N/A'}</strong>
              </div>
              <div className="tgtc-mini-stat">
                <span>1Y Vol</span>
                <strong>{data.volPct !== null ? `${data.volPct.toFixed(2)}%` : 'N/A'}</strong>
              </div>
            </div>
          </div>
        )}

        <div className="tgtc-foot">
          <span>Amber tick: &minus;10.0% circuit breaker trigger</span>
          <span className="tgtc-badge tgtc-badge--neutral">
            {data.isLiveSeries ? 'LIVE WALK-FORWARD' : 'EXACT SNAPSHOT DATA'}
          </span>
        </div>
      </div>

      <div className="tgtc-card">
        <div className="tgtc-head">
          <div>
            <span className="tgtc-kicker">Waterfilling Guardrails</span>
            <h3 className="tgtc-title">
              {data.useHoldingsFallback
                ? 'Top Holdings (12% Cap) & Cash'
                : 'Sector Exposure (25% Cap) & Cash'}
            </h3>
          </div>
          <div className="tgtc-readout">
            <span>CASH</span>
            <strong className="tgtc-val-accent">{data.cashPct.toFixed(2)}%</strong>
          </div>
        </div>

        <div className="tgtc-bars">
          <div className="tgtc-bar-row">
            <div className="tgtc-bar-meta">
              <span className="tgtc-bar-name">Defensive cash reserve</span>
              <span className="tgtc-bar-num">
                {data.cashPct.toFixed(2)}% / {data.breakerActive ? '50.0%' : '35.0%'}
              </span>
            </div>
            <div className="tgtc-track" title="Amber marker indicates 35% normal cash ceiling">
              <span className="tgtc-tick" style={{ left: '70%' }} />
              <div
                className="tgtc-fill tgtc-fill--cash"
                style={{ width: `${Math.min(100, (data.cashPct / 50) * 100).toFixed(2)}%` }}
              />
            </div>
          </div>

          {data.capRows.map((row) => (
            <div key={row.label} className="tgtc-bar-row">
              <div className="tgtc-bar-meta">
                <span className="tgtc-bar-name">{row.label}</span>
                <span className="tgtc-bar-num">
                  {row.weightPct.toFixed(2)}% / {data.capLimit.toFixed(1)}%
                </span>
              </div>
              <div className="tgtc-track">
                <div
                  className="tgtc-fill tgtc-fill--cap"
                  style={{ width: `${Math.min(100, (row.weightPct / data.capLimit) * 100).toFixed(2)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="tgtc-foot">
          <span>Amber tick: 35% normal cash ceiling</span>
          <span className={`tgtc-badge ${data.breakerActive ? 'tgtc-badge--warn' : 'tgtc-badge--ok'}`}>
            {data.breakerActive ? '+15PP BUFFER ON' : 'CAPS ENFORCED'}
          </span>
        </div>
      </div>

        </>
      )}

      {showCalibration && data.forecastDots.length > 0 && (
        <div className="tgtc-card tgtc-span-full">
          <div className="tgtc-head">
            <div>
              <span className="tgtc-kicker">Bounded Calibration // Clamp [0.05 &ndash; 0.95]</span>
              <h3 className="tgtc-title">Watchlist Conviction &amp; Base-Rate Abstention Band</h3>
            </div>
            {activeDot && (
              <div className="tgtc-readout">
                <strong>{activeDot.ticker}</strong>
                <strong className={activeDot.verified ? 'tgtc-val-accent' : 'tgtc-val-warn'}>
                  P = {activeDot.prob.toFixed(2)}
                </strong>
                {activeDot.prior !== null && (
                  <span>
                    (Prior {activeDot.prior.toFixed(2)}
                    {activeDot.delta !== null
                      ? ` \u00b7 AI \u0394 ${activeDot.delta >= 0 ? '+' : ''}${activeDot.delta.toFixed(2)}`
                      : ` \u00b7 Net ${activeDot.prob - activeDot.prior >= 0 ? '+' : ''}${(activeDot.prob - activeDot.prior).toFixed(2)}`}
                    {activeDot.pulled ? ' \u00b7 clamped' : ''})
                  </span>
                )}
                <span
                  className={`tgtc-badge ${activeDot.verified ? 'tgtc-badge--ok' : 'tgtc-badge--warn'}`}
                >
                  {activeDot.statusLabel}
                </span>
              </div>
            )}
          </div>

          <svg
            viewBox={`0 0 ${SP_W} ${SP_H}`}
            className="tgtc-svg"
            role="img"
            aria-label="Conviction probability calibration spectrum"
          >
            <rect
              x={toSpectrumX(0.3)}
              y={22}
              width={toSpectrumX(0.7) - toSpectrumX(0.3)}
              height={74}
              fill="rgba(16, 185, 129, 0.05)"
              stroke="rgba(16, 185, 129, 0.22)"
              strokeDasharray="4 4"
            />
            <rect
              x={toSpectrumX(0.45)}
              y={22}
              width={toSpectrumX(0.55) - toSpectrumX(0.45)}
              height={74}
              fill="rgba(245, 158, 11, 0.14)"
              stroke="rgba(245, 158, 11, 0.5)"
            />

            <line x1={toSpectrumX(0.05)} y1={22} x2={toSpectrumX(0.05)} y2={96} stroke="rgba(239,68,68,0.6)" strokeWidth="1.5" />
            <line x1={toSpectrumX(0.95)} y1={22} x2={toSpectrumX(0.95)} y2={96} stroke="rgba(239,68,68,0.6)" strokeWidth="1.5" />

            <text x={toSpectrumX(0.05)} y={14} textAnchor="start" fill="#8b9a93" fontSize="10" fontFamily="monospace">
              0.05 CLAMP
            </text>
            <text x={toSpectrumX(0.3)} y={14} textAnchor="middle" fill="#6ee7b7" fontSize="10" fontFamily="monospace">
              0.30 PRIOR
            </text>
            <text x={toSpectrumX(0.5)} y={14} textAnchor="middle" fill="#f59e0b" fontSize="10" fontFamily="monospace">
              0.45-0.55 ABSTAIN
            </text>
            <text x={toSpectrumX(0.7)} y={14} textAnchor="middle" fill="#6ee7b7" fontSize="10" fontFamily="monospace">
              0.70 PRIOR
            </text>
            <text x={toSpectrumX(0.95)} y={14} textAnchor="end" fill="#8b9a93" fontSize="10" fontFamily="monospace">
              0.95 CLAMP
            </text>

            <line x1={toSpectrumX(0)} y1={96} x2={toSpectrumX(1)} y2={96} stroke="rgba(255,255,255,0.16)" strokeWidth="1" />

            {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
              <text
                key={tick}
                x={toSpectrumX(tick)}
                y={111}
                textAnchor="middle"
                fill="#7a8a83"
                fontSize="10"
                fontFamily="monospace"
              >
                {tick.toFixed(2)}
              </text>
            ))}

            {data.forecastDots.map((dot) => {
              const isSelected = activeDot?.ticker === dot.ticker;
              const showInlineLabel = dot.verified || isSelected;
              const anchor = dot.cx > SP_W - 170 ? 'end' : 'start';
              const labelX = anchor === 'end' ? dot.cx - 9 : dot.cx + 9;

              return (
                <g
                  key={dot.ticker}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setSelectedTicker(dot.ticker)}
                  onClick={() => setSelectedTicker(dot.ticker)}
                >
                  <circle
                    cx={dot.cx}
                    cy={dot.cy}
                    r={isSelected ? 6.5 : dot.verified ? 5.2 : 3.8}
                    fill={dot.verified ? '#10b981' : '#f59e0b'}
                    stroke={isSelected ? '#ffffff' : '#090d0b'}
                    strokeWidth={isSelected ? 2 : 1.3}
                  />
                  {showInlineLabel && (
                    <text
                      x={labelX}
                      y={dot.cy + 3.5}
                      textAnchor={anchor}
                      fill={isSelected ? '#ffffff' : '#d1fae5'}
                      fontSize="11"
                      fontWeight={isSelected ? '700' : '600'}
                      fontFamily="monospace"
                    >
                      {dot.ticker} {dot.prob.toFixed(2)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <div className="tgtc-chips" role="list" aria-label="Watchlist conviction selector">
            {data.forecastDots.map((dot) => {
              const isSelected = activeDot?.ticker === dot.ticker;
              return (
                <button
                  key={dot.ticker}
                  type="button"
                  className={`tgtc-chip ${dot.verified ? 'is-verified' : 'is-abstain'} ${
                    isSelected ? 'is-active' : ''
                  }`}
                  onMouseEnter={() => setSelectedTicker(dot.ticker)}
                  onClick={() => setSelectedTicker(dot.ticker)}
                >
                  <span
                    className={`tgtc-dot ${dot.verified ? 'tgtc-dot--verified' : 'tgtc-dot--abstain'}`}
                  />
                  {dot.ticker} {dot.prob.toFixed(2)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}