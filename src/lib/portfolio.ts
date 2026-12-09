// ThesisGuard - src/lib/portfolio.ts
// Rs 10,00,000 long-only NSE cash portfolio risk engine.
// Deterministic only. Zero LLM. Zero framework imports.
// Spec: docs/01 §FR-06, §FR-10; docs/03 §8.
//
// Guarantees:
//   - sum of weights <= 100% (rest in cash)
//   - every stock <= 12%
//   - every sector <= 25%
//   - cash in [5, 35] normal / [5, 50] breaker
//   - whole shares only; residual swept to cash
//   - stress tests: RBI +100bps, top-sector -15%
//   - breaker at -10% historical MDD or stress impact

import {
  Forecast,
  Portfolio,
  QuantTable,
  Holding,
  PaperTradeLogEntry,
  StressTestResult,
  WalkForwardResult,
  PortfolioSchema,
  CONSTANTS,
  SectorName,
} from './schemas';
import { MACRO_SECTOR_SENSITIVITY, WATCHLIST_MAP } from './watchlist';
import { nowIST } from './time';

// ============================================================
// 1. TYPES
// ============================================================

export interface PortfolioInput {
  forecasts: Forecast[];
  quant: QuantTable[];
  historicalDailyReturns?: Map<string, number[]>;
  mode: 'initial' | 'rebalance';
  previousPortfolio?: Portfolio;
}

interface InternalHolding {
  ticker: string;
  sector: SectorName;
  shares: number;
  price_inr: number;
  value_inr: number;
  weight_pct: number;
}

// ============================================================
// 2. CONVICTION SCORING
// ============================================================

// score_i = max(0.01, p_i - 0.30) / vol_i
// - favors high conviction (p >> 0.5)
// - penalizes high volatility
// - never zero (min 0.01) so every stock gets token weight if needed
function computeConvictionScore(p: number, volPct: number): number {
  const conviction = Math.max(0.01, p - 0.30);
  const vol = Math.max(0.01, volPct);
  return conviction / vol;
}

// ============================================================
// 3. CASH DETERMINATION
// ============================================================

function computeTargetCashPct(avgP: number, forceBreaker: boolean): number {
  // Map avg_p ∈ [0.45, 0.60] → cash ∈ [35, 5]
  // Below 0.45 → 35% (defensive); above 0.60 → 5% (aggressive)
  const raw = 35 - ((avgP - 0.45) / 0.15) * 30;
  let cash = Math.max(CONSTANTS.CASH_RESERVE_MIN_PCT, Math.min(CONSTANTS.CASH_RESERVE_MAX_PCT, raw));
  if (forceBreaker) cash = Math.min(CONSTANTS.CASH_RESERVE_CIRCUIT_BREAKER_PCT, cash + 15);
  return cash;
}

// ============================================================
// 4. WATER-FILLING CAPS
// ============================================================

// Iteratively cap stocks at 12% and sectors at 25%, redistribute
// excess proportionally to uncapped stocks.
function waterFillCaps(
  rawWeights: Map<string, number>,
  sectorOf: Map<string, SectorName>
): Map<string, number> {
  const weights = new Map(rawWeights);
  const MAX_ITER = 100;

  for (let iter = 0; iter < MAX_ITER; iter++) {
    // Identify violations
    let worstViolation = 0;
    let violatingStock: string | null = null;
    let violatingSector: SectorName | null = null;

    // Stock-level
    for (const [t, w] of weights) {
      if (w > CONSTANTS.MAX_STOCK_WEIGHT_PCT + 1e-9) {
        const excess = w - CONSTANTS.MAX_STOCK_WEIGHT_PCT;
        if (excess > worstViolation) {
          worstViolation = excess;
          violatingStock = t;
          violatingSector = null;
        }
      }
    }

    // Sector-level
    const sectorWeights = new Map<SectorName, number>();
    for (const [t, w] of weights) {
      const s = sectorOf.get(t);
      if (!s) continue;
      sectorWeights.set(s, (sectorWeights.get(s) ?? 0) + w);
    }
    for (const [s, w] of sectorWeights) {
      if (w > CONSTANTS.MAX_SECTOR_WEIGHT_PCT + 1e-9) {
        const excess = w - CONSTANTS.MAX_SECTOR_WEIGHT_PCT;
        if (excess > worstViolation) {
          worstViolation = excess;
          violatingStock = null;
          violatingSector = s;
        }
      }
    }

    if (!violatingStock && !violatingSector) break; // converged

    // Cap the violator and collect excess
    let excess = 0;
    if (violatingStock) {
      const w = weights.get(violatingStock)!;
      excess = w - CONSTANTS.MAX_STOCK_WEIGHT_PCT;
      weights.set(violatingStock, CONSTANTS.MAX_STOCK_WEIGHT_PCT);
    } else if (violatingSector) {
      // Cap proportional: each stock in sector scaled by 25/sectorWeight
      const sectorStocks: string[] = [];
      let sectorWeight = 0;
      for (const [t, w] of weights) {
        if (sectorOf.get(t) === violatingSector) {
          sectorStocks.push(t);
          sectorWeight += w;
        }
      }
      const scale = CONSTANTS.MAX_SECTOR_WEIGHT_PCT / sectorWeight;
      for (const t of sectorStocks) {
        const old = weights.get(t)!;
        const nw = old * scale;
        excess += old - nw;
        weights.set(t, nw);
      }
    }

    // Redistribute excess proportionally to UNcapped stocks
    const uncapped = Array.from(weights.entries()).filter(([t, w]) => {
      if (w >= CONSTANTS.MAX_STOCK_WEIGHT_PCT - 1e-9) return false;
      const s = sectorOf.get(t);
      if (!s) return false;
      // Sector has room?
      let sectorTotal = 0;
      for (const [t2, w2] of weights) {
        if (sectorOf.get(t2) === s) sectorTotal += w2;
      }
      return sectorTotal < CONSTANTS.MAX_SECTOR_WEIGHT_PCT - 1e-9;
    });

    if (uncapped.length === 0) {
      // Everything capped → excess goes to cash. Reduce total.
      break;
    }

    const totalUncapped = uncapped.reduce((s, [, w]) => s + w, 0);
    if (totalUncapped <= 0) break;

    for (const [t, w] of uncapped) {
      weights.set(t, w + (w / totalUncapped) * excess);
    }
  }

  return weights;
}

// ============================================================
// 5. WHOLE-SHARE SOLVER + TOP-UP
// ============================================================

function solveWholeShares(
  weights: Map<string, number>,
  priceMap: Map<string, number>,
  forceBreaker: boolean
): { holdings: InternalHolding[]; cashInr: number } {
  const holdings: InternalHolding[] = [];
  const targetCapital = CONSTANTS.CAPITAL_INR;

  // Initial floor-based allocation
  let investedInr = 0;
  for (const [t, w] of weights) {
    const price = priceMap.get(t);
    if (!price || price <= 0) continue;
    const targetInr = (w / 100) * targetCapital;
    const shares = Math.floor(targetInr / price);
    if (shares === 0) continue;
    const value = shares * price;
    investedInr += value;
    holdings.push({
      ticker: t,
      sector: WATCHLIST_MAP.get(t)!.sector,
      shares,
      price_inr: price,
      value_inr: value,
      weight_pct: (value / targetCapital) * 100,
    });
  }

  // Top-up if cash % exceeds allowed max (whole-share flooring drift)
  const maxCashPct = forceBreaker
    ? CONSTANTS.CASH_RESERVE_CIRCUIT_BREAKER_PCT
    : CONSTANTS.CASH_RESERVE_MAX_PCT;
  const maxCashInr = (maxCashPct / 100) * targetCapital;

  let cash = targetCapital - investedInr;
  let safety = 0;
  while (cash > maxCashInr && safety < 500) {
    safety++;
    const holdingMap = new Map(holdings.map((h) => [h.ticker, h]));
    const sectorValues = new Map<SectorName, number>();
    for (const h of holdings) {
      sectorValues.set(h.sector, (sectorValues.get(h.sector) ?? 0) + h.value_inr);
    }

    // Pick highest-conviction stock with cap headroom and price <= cash
    const candidates = Array.from(weights.entries())
      .filter(([t]) => {
        const price = priceMap.get(t);
        if (!price || price > cash) return false;
        const h = holdingMap.get(t);
        const curVal = h?.value_inr ?? 0;
        if ((curVal + price) / targetCapital * 100 > CONSTANTS.MAX_STOCK_WEIGHT_PCT + 1e-9) return false;
        const sector = WATCHLIST_MAP.get(t)!.sector;
        const sectorVal = sectorValues.get(sector) ?? 0;
        if ((sectorVal + price) / targetCapital * 100 > CONSTANTS.MAX_SECTOR_WEIGHT_PCT + 1e-9) return false;
        return true;
      })
      .sort(([ta], [tb]) => {
        const qa = priceMap.get(ta) ?? Infinity;
        const qb = priceMap.get(tb) ?? Infinity;
        return qa - qb; // cheaper first (more headroom per rupee)
      });

    if (candidates.length === 0) break;

    const [t] = candidates[0];
    const price = priceMap.get(t)!;
    const h = holdingMap.get(t);
    if (h) {
      h.shares += 1;
      h.value_inr += price;
      h.weight_pct = (h.value_inr / targetCapital) * 100;
    } else {
      holdings.push({
        ticker: t,
        sector: WATCHLIST_MAP.get(t)!.sector,
        shares: 1,
        price_inr: price,
        value_inr: price,
        weight_pct: (price / targetCapital) * 100,
      });
    }
    investedInr += price;
    cash = targetCapital - investedInr;
  }

  return { holdings, cashInr: cash };
}

// ============================================================
// 6. WALK-FORWARD BACKTEST
// ============================================================

function computeWalkForward(
  holdings: InternalHolding[],
  historicalReturns: Map<string, number[]> | undefined
): WalkForwardResult {
  if (!historicalReturns || holdings.length === 0) {
    return { sharpe_ratio: 0, annualized_volatility_pct: 0, max_drawdown_pct: 0 };
  }

  // Align lengths (min across holdings)
  let len = Infinity;
  for (const h of holdings) {
    const r = historicalReturns.get(h.ticker);
    if (!r || r.length === 0) return { sharpe_ratio: 0, annualized_volatility_pct: 0, max_drawdown_pct: 0 };
    len = Math.min(len, r.length);
  }
  if (!Number.isFinite(len) || len < 20) {
    return { sharpe_ratio: 0, annualized_volatility_pct: 0, max_drawdown_pct: 0 };
  }

  // Portfolio daily return = sum_i (w_i * r_i,t)
  const weights = holdings.map((h) => h.weight_pct / 100);
  const portfolioDaily: number[] = [];
  for (let t = 0; t < len; t++) {
    let dr = 0;
    for (let i = 0; i < holdings.length; i++) {
      const rs = historicalReturns.get(holdings[i].ticker)!;
      dr += weights[i] * rs[rs.length - len + t];
    }
    portfolioDaily.push(dr);
  }

  const mean = portfolioDaily.reduce((a, b) => a + b, 0) / portfolioDaily.length;
  const variance = portfolioDaily.reduce((a, b) => a + (b - mean) ** 2, 0) / (portfolioDaily.length - 1);
  const std = Math.sqrt(variance);
  const annualReturn = mean * 252;
  const annualVol = std * Math.sqrt(252);
  const sharpe = annualVol > 0 ? (annualReturn - 0.065) / annualVol : 0;

  // Max drawdown from cumulative equity curve
  let equity = 1.0;
  let peak = 1.0;
  let mdd = 0;
  for (const r of portfolioDaily) {
    equity *= 1 + r;
    if (equity > peak) peak = equity;
    const dd = (equity - peak) / peak;
    if (dd < mdd) mdd = dd;
  }

  return {
    sharpe_ratio: round2(sharpe),
    annualized_volatility_pct: round2(annualVol * 100),
    max_drawdown_pct: round2(mdd * 100),
  };
}

// ============================================================
// 7. STRESS TESTS
// ============================================================

function runStressTests(holdings: InternalHolding[]): StressTestResult[] {
  const totalCapital = CONSTANTS.CAPITAL_INR;
  const sectorValues = new Map<SectorName, number>();
  for (const h of holdings) {
    sectorValues.set(h.sector, (sectorValues.get(h.sector) ?? 0) + h.value_inr);
  }

  // Test 1: RBI +100 bps
  let rbiImpact = 0;
  for (const [sector, value] of sectorValues) {
    const sens = MACRO_SECTOR_SENSITIVITY[sector];
    if (!sens) continue;
    const sectorPct = value / totalCapital;
    rbiImpact += sectorPct * sens.rateHike100BpsPriceImpactPct;
  }

  // Test 2: top sector -15%
  let topSector: SectorName | null = null;
  let topValue = 0;
  for (const [s, v] of sectorValues) {
    if (v > topValue) { topValue = v; topSector = s; }
  }
  const crashImpact = topSector ? (topValue / totalCapital) * -15 : 0;

  const breakerThreshold = CONSTANTS.DRAWDOWN_CIRCUIT_BREAKER_PCT;

  return [
    {
      scenario: 'RBI_RATE_HIKE_100BPS',
      estimated_portfolio_impact_pct: round2(rbiImpact),
      circuit_breaker_triggered: rbiImpact <= breakerThreshold,
    },
    {
      scenario: 'TOP_SECTOR_CRASH_15PCT',
      estimated_portfolio_impact_pct: round2(crashImpact),
      circuit_breaker_triggered: crashImpact <= breakerThreshold,
    },
  ];
}

// ============================================================
// 8. PAPER TRADE LOG
// ============================================================

function buildTradeLog(
  holdings: InternalHolding[],
  mode: 'initial' | 'rebalance',
  previousPortfolio: Portfolio | undefined,
  asOfIst: string
): PaperTradeLogEntry[] {
  const log: PaperTradeLogEntry[] = [];

  if (mode === 'initial' || !previousPortfolio) {
    for (const h of holdings) {
      log.push({
        action: 'SIMULATED_BUY',
        ticker: h.ticker as any,
        shares: h.shares,
        price_inr: h.price_inr,
        reason: 'Initial baseline allocation',
        as_of_ist: asOfIst,
      });
    }
    return log;
  }

  // Rebalance: compare current to previous
  const prevMap = new Map(previousPortfolio.holdings.map((h) => [h.ticker, h]));
  const currMap = new Map(holdings.map((h) => [h.ticker, h]));

  for (const [t, curr] of currMap) {
    const prev = prevMap.get(t);
    const deltaShares = curr.shares - (prev?.shares ?? 0);
    const deltaPct = Math.abs(curr.weight_pct - (prev?.weight_pct ?? 0));

    if (deltaShares === 0 || deltaPct < CONSTANTS.NO_TRADE_BAND_PCT) {
      log.push({
        action: 'HOLD',
        ticker: t as any,
        shares: curr.shares,
        price_inr: curr.price_inr,
        reason: `No-trade band (<${CONSTANTS.NO_TRADE_BAND_PCT}%): hold`,
        as_of_ist: asOfIst,
      });
      continue;
    }
    log.push({
      action: deltaShares > 0 ? 'SIMULATED_BUY' : 'SIMULATED_TRIM',
      ticker: t as any,
      shares: Math.abs(deltaShares),
      price_inr: curr.price_inr,
      reason: `Rebalance: ${deltaPct.toFixed(2)}% weight delta, ${CONSTANTS.FRICTION_BPS} bps friction`,
      as_of_ist: asOfIst,
    });
  }

  // Any previous holding not in current = trim to zero
  for (const [t, prev] of prevMap) {
    if (!currMap.has(t)) {
      log.push({
        action: 'SIMULATED_TRIM',
        ticker: t as any,
        shares: prev.shares,
        price_inr: prev.price_inr,
        reason: `Full exit on rebalance`,
        as_of_ist: asOfIst,
      });
    }
  }

  return log;
}

// ============================================================
// 9. MAIN BUILDER
// ============================================================

interface InnerBuild {
  holdings: InternalHolding[];
  cashInr: number;
  cashPct: number;
}

function buildInner(input: PortfolioInput, forceBreaker: boolean): InnerBuild {
  // 1. Conviction scores
  const quantByTicker = new Map(input.quant.map((q) => [q.ticker, q]));
  const scores = new Map<string, number>();
  for (const f of input.forecasts) {
    const q = quantByTicker.get(f.ticker);
    if (!q) continue;
    scores.set(f.ticker, computeConvictionScore(f.probability_beat_index, q.volatility_annualized_pct));
  }

  // 2. Cash target
  const avgP =
    input.forecasts.length > 0
      ? input.forecasts.reduce((s, f) => s + f.probability_beat_index, 0) / input.forecasts.length
      : 0.5;
  const cashPct = computeTargetCashPct(avgP, forceBreaker);
  const equityPct = 100 - cashPct;

  // 3. Raw weights
  const sumScores = Array.from(scores.values()).reduce((a, b) => a + b, 0);
  const rawWeights = new Map<string, number>();
  if (sumScores > 0) {
    for (const [t, s] of scores) {
      rawWeights.set(t, (s / sumScores) * equityPct);
    }
  }

  // 4. Water-fill caps
  const sectorOf = new Map<string, SectorName>();
  for (const [t] of rawWeights) {
    const entry = WATCHLIST_MAP.get(t);
    if (entry) sectorOf.set(t, entry.sector);
  }
  const cappedWeights = waterFillCaps(rawWeights, sectorOf);

  // 5. Whole-share solver + top-up
  const priceMap = new Map(input.quant.map((q) => [q.ticker, q.last_price_inr]));
  const { holdings, cashInr } = solveWholeShares(cappedWeights, priceMap, forceBreaker);

  return {
    holdings,
    cashInr,
    cashPct: (cashInr / CONSTANTS.CAPITAL_INR) * 100,
  };
}

export function buildPortfolio(input: PortfolioInput): Portfolio {
  const asOfIst = nowIST();

  // Pass 1: normal build (no breaker)
  const pass1 = buildInner(input, false);
  const stress1 = runStressTests(pass1.holdings);
  const walk1 = computeWalkForward(pass1.holdings, input.historicalDailyReturns);

  // Breaker check: stress OR historical MDD
  const breakerNeeded =
    stress1.some((s) => s.circuit_breaker_triggered) ||
    walk1.max_drawdown_pct <= CONSTANTS.DRAWDOWN_CIRCUIT_BREAKER_PCT;

  let finalInner = pass1;
  let finalStress = stress1;
  let finalWalk = walk1;
  let breakerActive = false;

  if (breakerNeeded) {
    finalInner = buildInner(input, true);
    finalStress = runStressTests(finalInner.holdings);
    finalWalk = computeWalkForward(finalInner.holdings, input.historicalDailyReturns);
    breakerActive = true;
  }

  // Sector weights
  const sectorWeights = new Map<SectorName, number>();
  for (const h of finalInner.holdings) {
    sectorWeights.set(h.sector, (sectorWeights.get(h.sector) ?? 0) + h.weight_pct);
  }

  // Paper trade log
  const paperTradeLog = buildTradeLog(finalInner.holdings, input.mode, input.previousPortfolio, asOfIst);

  // Cast holdings to schema
  const holdings: Holding[] = finalInner.holdings.map((h) => ({
    ticker: h.ticker as any,
    sector: h.sector,
    shares: h.shares,
    price_inr: round2(h.price_inr),
    value_inr: round2(h.value_inr),
    weight_pct: round2(h.weight_pct),
  }));

  const portfolio: Portfolio = {
    as_of_ist: asOfIst,
    total_capital_inr: 1_000_000,
    cash_reserve_inr: round2(finalInner.cashInr),
    cash_reserve_pct: round2(finalInner.cashPct),
    circuit_breaker_active: breakerActive,
    holdings,
    sector_weights: Object.fromEntries(
      Array.from(sectorWeights.entries()).map(([s, w]) => [s, round2(w)])
    ) as any,
    walk_forward_1y: finalWalk,
    stress_tests: finalStress,
    paper_trade_log: paperTradeLog,
  };

  return PortfolioSchema.parse(portfolio);
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}