// ThesisGuard - src/lib/portfolio.ts
// Rs 10,00,000 long-only NSE cash portfolio risk engine.
// Deterministic only. Zero LLM. Zero framework imports.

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

interface InnerBuild {
  holdings: InternalHolding[];
  cashInr: number;
  cashPct: number;
}

function computeConvictionScore(p: number, volPct: number): number {
  const conviction = Math.max(0.01, p - 0.30);
  const vol = Math.max(0.01, volPct);
  return conviction / vol;
}

function computeTargetCashPct(avgP: number, forceBreaker: boolean): number {
  const raw = 35 - ((avgP - 0.45) / 0.15) * 30;
  let cash = Math.max(CONSTANTS.CASH_RESERVE_MIN_PCT, Math.min(CONSTANTS.CASH_RESERVE_MAX_PCT, raw));
  if (forceBreaker) cash = Math.min(CONSTANTS.CASH_RESERVE_CIRCUIT_BREAKER_PCT, cash + 15);
  return cash;
}

function waterFillCaps(
  rawWeights: Map<string, number>,
  sectorOf: Map<string, SectorName>
): Map<string, number> {
  const weights = new Map(rawWeights);
  const MAX_ITER = 100;

  for (let iter = 0; iter < MAX_ITER; iter++) {
    let worstViolation = 0;
    let violatingStock: string | null = null;
    let violatingSector: SectorName | null = null;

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

    if (!violatingStock && !violatingSector) break;

    let excess = 0;
    if (violatingStock) {
      const w = weights.get(violatingStock)!;
      excess = w - CONSTANTS.MAX_STOCK_WEIGHT_PCT;
      weights.set(violatingStock, CONSTANTS.MAX_STOCK_WEIGHT_PCT);
    } else if (violatingSector) {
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

    const uncapped = Array.from(weights.entries()).filter(([t, w]) => {
      if (w >= CONSTANTS.MAX_STOCK_WEIGHT_PCT - 1e-9) return false;
      const s = sectorOf.get(t);
      if (!s) return false;
      let sectorTotal = 0;
      for (const [t2, w2] of weights) {
        if (sectorOf.get(t2) === s) sectorTotal += w2;
      }
      return sectorTotal < CONSTANTS.MAX_SECTOR_WEIGHT_PCT - 1e-9;
    });

    if (uncapped.length === 0) break;

    const totalUncapped = uncapped.reduce((s, [, w]) => s + w, 0);
    if (totalUncapped <= 0) break;

    for (const [t, w] of uncapped) {
      weights.set(t, w + (w / totalUncapped) * excess);
    }
  }

  return weights;
}

function solveWholeShares(
  weights: Map<string, number>,
  priceMap: Map<string, number>,
  forceBreaker: boolean
): { holdings: InternalHolding[]; cashInr: number } {
  const holdings: InternalHolding[] = [];
  const targetCapital = CONSTANTS.CAPITAL_INR;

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

    const candidates = Array.from(weights.entries())
      .filter(([t]) => {
        const price = priceMap.get(t);
        if (!price || price > cash) return false;
        const h = holdingMap.get(t);
        const curVal = h?.value_inr ?? 0;
        if (((curVal + price) / targetCapital) * 100 > CONSTANTS.MAX_STOCK_WEIGHT_PCT + 1e-9) return false;
        const sector = WATCHLIST_MAP.get(t)!.sector;
        const sectorVal = sectorValues.get(sector) ?? 0;
        if (((sectorVal + price) / targetCapital) * 100 > CONSTANTS.MAX_SECTOR_WEIGHT_PCT + 1e-9) return false;
        return true;
      })
      .sort(([ta], [tb]) => (priceMap.get(ta) ?? Infinity) - (priceMap.get(tb) ?? Infinity));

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

function checkHardInvariants(
  holdings: InternalHolding[],
  forceBreaker: boolean
): { ok: boolean; cashInr: number; cashPct: number } {
  const cap = CONSTANTS.CAPITAL_INR;
  const maxCashPct = forceBreaker
    ? CONSTANTS.CASH_RESERVE_CIRCUIT_BREAKER_PCT
    : CONSTANTS.CASH_RESERVE_MAX_PCT;

  let invested = 0;
  const sectorTotals = new Map<SectorName, number>();
  for (const h of holdings) {
    if (round2(h.weight_pct) > CONSTANTS.MAX_STOCK_WEIGHT_PCT) {
      return { ok: false, cashInr: 0, cashPct: 0 };
    }
    invested += h.value_inr;
    sectorTotals.set(h.sector, (sectorTotals.get(h.sector) ?? 0) + h.weight_pct);
  }
  for (const [, sw] of sectorTotals) {
    if (round2(sw) > CONSTANTS.MAX_SECTOR_WEIGHT_PCT) {
      return { ok: false, cashInr: 0, cashPct: 0 };
    }
  }

  const cashInr = cap - invested;
  const cashPct = (cashInr / cap) * 100;
  if (
    cashInr < 0 ||
    round2(cashPct) < CONSTANTS.CASH_RESERVE_MIN_PCT ||
    round2(cashPct) > maxCashPct
  ) {
    return { ok: false, cashInr, cashPct };
  }
  return { ok: true, cashInr, cashPct };
}

// Lock sub-no-trade-band holdings back to previous share counts when doing so
// preserves all stock, sector, and cash reserve limits so logged trades equal cash_delta_inr.
function applyNoTradeBand(
  target: InnerBuild,
  previousPortfolio: Portfolio,
  forceBreaker: boolean
): InnerBuild {
  const cap = CONSTANTS.CAPITAL_INR;
  const prevMap = new Map(previousPortfolio.holdings.map((h) => [h.ticker as string, h]));

  const makeLocked = (lockTickers: Set<string>): InternalHolding[] =>
    target.holdings.map((curr) => {
      if (!lockTickers.has(curr.ticker)) return { ...curr };
      const prev = prevMap.get(curr.ticker);
      if (!prev) return { ...curr };
      const value = prev.shares * curr.price_inr;
      return {
        ...curr,
        shares: prev.shares,
        value_inr: value,
        weight_pct: (value / cap) * 100,
      };
    });

  const subBand = target.holdings
    .map((curr) => {
      const prev = prevMap.get(curr.ticker);
      if (!prev) return null;
      const prevWeightAtCurr = ((prev.shares * curr.price_inr) / cap) * 100;
      const deltaPct = Math.abs(curr.weight_pct - prevWeightAtCurr);
      if (curr.shares === prev.shares || deltaPct >= CONSTANTS.NO_TRADE_BAND_PCT) return null;
      return { ticker: curr.ticker, deltaPct };
    })
    .filter((x): x is { ticker: string; deltaPct: number } => x !== null)
    .sort((a, b) => a.deltaPct - b.deltaPct);

  if (subBand.length === 0) return target;

  const allLocked = makeLocked(new Set(subBand.map((x) => x.ticker)));
  const allCheck = checkHardInvariants(allLocked, forceBreaker);
  if (allCheck.ok) {
    return { holdings: allLocked, cashInr: allCheck.cashInr, cashPct: allCheck.cashPct };
  }

  const accepted = new Set<string>();
  let best: InnerBuild = target;
  for (const item of subBand) {
    const trial = new Set(accepted);
    trial.add(item.ticker);
    const locked = makeLocked(trial);
    const check = checkHardInvariants(locked, forceBreaker);
    if (check.ok) {
      accepted.add(item.ticker);
      best = { holdings: locked, cashInr: check.cashInr, cashPct: check.cashPct };
    }
  }
  return best;
}

function computeWalkForward(
  holdings: InternalHolding[],
  historicalReturns: Map<string, number[]> | undefined
): WalkForwardResult {
  if (!historicalReturns || holdings.length === 0) {
    return { sharpe_ratio: 0, annualized_volatility_pct: 0, max_drawdown_pct: 0 };
  }

  let len = Infinity;
  for (const h of holdings) {
    const r = historicalReturns.get(h.ticker);
    if (!r || r.length === 0) {
      return { sharpe_ratio: 0, annualized_volatility_pct: 0, max_drawdown_pct: 0 };
    }
    len = Math.min(len, r.length);
  }
  if (!Number.isFinite(len) || len < 20) {
    return { sharpe_ratio: 0, annualized_volatility_pct: 0, max_drawdown_pct: 0 };
  }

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

function runStressTests(holdings: InternalHolding[]): StressTestResult[] {
  const totalCapital = CONSTANTS.CAPITAL_INR;
  const sectorValues = new Map<SectorName, number>();
  for (const h of holdings) {
    sectorValues.set(h.sector, (sectorValues.get(h.sector) ?? 0) + h.value_inr);
  }

  let rbiImpact = 0;
  for (const [sector, value] of sectorValues) {
    const sens = MACRO_SECTOR_SENSITIVITY[sector];
    if (!sens) continue;
    rbiImpact += (value / totalCapital) * sens.rateHike100BpsPriceImpactPct;
  }

  let topSector: SectorName | null = null;
  let topValue = 0;
  for (const [s, v] of sectorValues) {
    if (v > topValue) {
      topValue = v;
      topSector = s;
    }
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

  const prevMap = new Map(previousPortfolio.holdings.map((h) => [h.ticker as string, h]));
  const currMap = new Map(holdings.map((h) => [h.ticker, h]));

  for (const [t, curr] of currMap) {
    const prev = prevMap.get(t);
    const deltaShares = curr.shares - (prev?.shares ?? 0);
    const prevWeight = prev ? ((prev.shares * curr.price_inr) / CONSTANTS.CAPITAL_INR) * 100 : 0;
    const deltaPct = Math.abs(curr.weight_pct - prevWeight);

    if (deltaShares === 0) {
      log.push({
        action: 'HOLD',
        ticker: t as any,
        shares: curr.shares,
        price_inr: curr.price_inr,
        reason: 'No-trade band (<' + CONSTANTS.NO_TRADE_BAND_PCT + '%): hold',
        as_of_ist: asOfIst,
      });
      continue;
    }

    const suffix = deltaPct < CONSTANTS.NO_TRADE_BAND_PCT ? ' (cap/cash constraint)' : '';
    log.push({
      action: deltaShares > 0 ? 'SIMULATED_BUY' : 'SIMULATED_TRIM',
      ticker: t as any,
      shares: Math.abs(deltaShares),
      price_inr: curr.price_inr,
      reason:
        'Rebalance' +
        suffix +
        ': ' +
        deltaPct.toFixed(2) +
        '% weight delta, ' +
        CONSTANTS.FRICTION_BPS +
        ' bps friction',
      as_of_ist: asOfIst,
    });
  }

  for (const [t, prev] of prevMap) {
    if (!currMap.has(t)) {
      log.push({
        action: 'SIMULATED_TRIM',
        ticker: t as any,
        shares: prev.shares,
        price_inr: prev.price_inr,
        reason: 'Full exit on rebalance',
        as_of_ist: asOfIst,
      });
    }
  }

  return log;
}

function buildInner(input: PortfolioInput, forceBreaker: boolean): InnerBuild {
  const quantByTicker = new Map(input.quant.map((q) => [q.ticker, q]));
  const scores = new Map<string, number>();
  for (const f of input.forecasts) {
    const q = quantByTicker.get(f.ticker);
    if (!q) continue;
    scores.set(f.ticker, computeConvictionScore(f.probability_beat_index, q.volatility_annualized_pct));
  }

  const avgP =
    input.forecasts.length > 0
      ? input.forecasts.reduce((s, f) => s + f.probability_beat_index, 0) / input.forecasts.length
      : 0.5;
  const cashPct = computeTargetCashPct(avgP, forceBreaker);
  const equityPct = 100 - cashPct;

  const sumScores = Array.from(scores.values()).reduce((a, b) => a + b, 0);
  const rawWeights = new Map<string, number>();
  if (sumScores > 0) {
    for (const [t, s] of scores) {
      rawWeights.set(t, (s / sumScores) * equityPct);
    }
  }

  const sectorOf = new Map<string, SectorName>();
  for (const [t] of rawWeights) {
    const entry = WATCHLIST_MAP.get(t);
    if (entry) sectorOf.set(t, entry.sector);
  }
  const cappedWeights = waterFillCaps(rawWeights, sectorOf);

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

  const pass1 = buildInner(input, false);
  const stress1 = runStressTests(pass1.holdings);
  const walk1 = computeWalkForward(pass1.holdings, input.historicalDailyReturns);

  const inheritedBreaker =
    input.mode === 'rebalance' &&
    !input.historicalDailyReturns &&
    Boolean(input.previousPortfolio?.circuit_breaker_active);

  const breakerNeeded =
    stress1.some((s) => s.circuit_breaker_triggered) ||
    walk1.max_drawdown_pct <= CONSTANTS.DRAWDOWN_CIRCUIT_BREAKER_PCT ||
    inheritedBreaker;

  const resolveWalk = (computed: WalkForwardResult): WalkForwardResult =>
    input.historicalDailyReturns || !input.previousPortfolio
      ? computed
      : input.previousPortfolio.walk_forward_1y;

  let finalInner = pass1;
  let finalStress = stress1;
  let finalWalk = resolveWalk(walk1);
  let breakerActive = false;

  if (breakerNeeded) {
    finalInner = buildInner(input, true);
    finalStress = runStressTests(finalInner.holdings);
    finalWalk = resolveWalk(computeWalkForward(finalInner.holdings, input.historicalDailyReturns));
    breakerActive = true;
  }

  if (input.mode === 'rebalance' && input.previousPortfolio) {
    const banded = applyNoTradeBand(finalInner, input.previousPortfolio, breakerActive);
    const bandedStress = runStressTests(banded.holdings);
    const bandedWalk = resolveWalk(computeWalkForward(banded.holdings, input.historicalDailyReturns));
    const triggersNewBreaker =
      !breakerActive &&
      (bandedStress.some((s) => s.circuit_breaker_triggered) ||
        bandedWalk.max_drawdown_pct <= CONSTANTS.DRAWDOWN_CIRCUIT_BREAKER_PCT);
    if (!triggersNewBreaker) {
      finalInner = banded;
      finalStress = bandedStress;
      finalWalk = bandedWalk;
    }
  }

  const sectorWeights = new Map<SectorName, number>();
  for (const h of finalInner.holdings) {
    sectorWeights.set(h.sector, (sectorWeights.get(h.sector) ?? 0) + h.weight_pct);
  }

  const paperTradeLog = buildTradeLog(finalInner.holdings, input.mode, input.previousPortfolio, asOfIst);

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