// ThesisGuard - scripts/test-portfolio.ts
// Spec: docs/01 §FR-06.

import { buildPortfolio } from '../src/lib/portfolio';
import { Forecast, QuantTable, Portfolio, CONSTANTS, SectorName } from '../src/lib/schemas';

let pass = 0;
let fail = 0;
function ok(n: string) { pass++; console.log(`  PASS  ${n}`); }
function ko(n: string, d = '') { fail++; console.log(`  FAIL  ${n}${d ? ' :: ' + d : ''}`); }

// ---- Fixtures ----
function mkQuant(
  ticker: string, sector: SectorName, price: number, vol: number, prior: number
): QuantTable {
  return {
    ticker: ticker as any,
    sector,
    as_of_ist: '2026-12-09T18:30:00+05:30',
    market_status: 'NSE_CLOSED_LAST_CLOSE',
    last_price_inr: price,
    return_1y_pct: 10,
    return_4w_pct: 2,
    return_12w_pct: 3,
    volatility_annualized_pct: vol,
    beta_vs_nsei: 1.0,
    sharpe_1y: 0.5,
    max_drawdown_1y_pct: -15,
    quant_prior: prior,
  };
}

function mkForecast(ticker: string, sector: SectorName, p: number, delta: number, prior: number): Forecast {
  return {
    ticker: ticker as any,
    sector,
    as_of_ist: '2026-12-09T18:30:00+05:30',
    market_status: 'NSE_CLOSED_LAST_CLOSE',
    horizon_weeks: 4,
    benchmark: '^NSEI',
    direction: p > 0.55 ? 'OUTPERFORM' : p < 0.45 ? 'UNDERPERFORM' : 'NEUTRAL',
    probability_beat_index: p,
    quant_prior: prior,
    qualitative_delta: delta,
    evidence_status: 'VERIFIED',
    media_sentiment: 'NEUTRAL',
    social_noise_flag: 'CLEAN',
    thesis_summary: `${ticker} thesis`,
    plain_language_summary: `${ticker} plain`,
    downside_risk: `${ticker} risk`,
    citations: [],
  };
}

// 12-stock watchlist with realistic mix
const quant: QuantTable[] = [
  mkQuant('RELIANCE.NS', 'Energy & Conglomerate', 1324.90, 24.35, 0.35),
  mkQuant('TCS.NS', 'IT Services', 2693.00, 31.44, 0.54),
  mkQuant('HDFCBANK.NS', 'Banking & Financials', 866.50, 24.06, 0.55),
  mkQuant('INFY.NS', 'IT Services', 1252.80, 32.54, 0.53),
  mkQuant('ICICIBANK.NS', 'Banking & Financials', 1665.30, 22.48, 0.59),
  mkQuant('SBIN.NS', 'Banking & Financials', 1132.50, 24.97, 0.51),
  mkQuant('BHARTIARTL.NS', 'Telecom', 2030.90, 22.00, 0.46),
  mkQuant('ITC.NS', 'FMCG', 300.50, 23.56, 0.51),
  mkQuant('LT.NS', 'Infrastructure', 4137.50, 26.04, 0.37),
  mkQuant('SUNPHARMA.NS', 'Pharma', 1937.10, 20.55, 0.39),
  mkQuant('MARUTI.NS', 'Automobile', 13500.00, 26.35, 0.39),
  mkQuant('HINDUNILVR.NS', 'FMCG', 2233.60, 24.02, 0.54),
];

const forecasts: Forecast[] = quant.map((q) => mkForecast(q.ticker, q.sector, q.quant_prior, 0, q.quant_prior));

// Synthetic historical returns for walk-forward (250 days per stock)
const historicalDailyReturns = new Map<string, number[]>();
for (const q of quant) {
  const rets: number[] = [];
  for (let i = 0; i < 250; i++) {
    // Small positive drift + noise
    rets.push(0.0003 + (Math.random() - 0.5) * 0.02);
  }
  historicalDailyReturns.set(q.ticker, rets);
}

// ---- Main test ----
async function main() {
  console.log('=== ThesisGuard portfolio.ts test ===\n');

  const p: Portfolio = buildPortfolio({
    forecasts,
    quant,
    historicalDailyReturns,
    mode: 'initial',
  });

  console.log(`Total capital:  Rs ${p.total_capital_inr.toLocaleString('en-IN')}`);
  console.log(`Cash reserve:   Rs ${p.cash_reserve_inr.toLocaleString('en-IN')}  (${p.cash_reserve_pct}%)`);
  console.log(`Breaker:        ${p.circuit_breaker_active ? 'ACTIVE' : 'inactive'}`);
  console.log(`\nHoldings (${p.holdings.length}):`);
  console.log('TICKER          SECTOR                       SHARES   PRICE_RS    VALUE_RS    WEIGHT%');
  console.log('-'.repeat(96));
  for (const h of p.holdings) {
    console.log(
      `${h.ticker.padEnd(15)} ${h.sector.padEnd(28)} ${String(h.shares).padStart(6)}  ${h.price_inr.toFixed(2).padStart(9)}  ${h.value_inr.toFixed(0).padStart(9)}  ${h.weight_pct.toFixed(2).padStart(7)}`
    );
  }
  console.log('\nSector weights:');
  for (const [s, w] of Object.entries(p.sector_weights)) {
    console.log(`  ${s.padEnd(28)} ${(w as number).toFixed(2)}%`);
  }
  console.log('\nWalk-forward 1y:');
  console.log(`  Sharpe:      ${p.walk_forward_1y.sharpe_ratio}`);
  console.log(`  Vol (ann):   ${p.walk_forward_1y.annualized_volatility_pct}%`);
  console.log(`  MDD:         ${p.walk_forward_1y.max_drawdown_pct}%`);
  console.log('\nStress tests:');
  for (const st of p.stress_tests) {
    console.log(`  ${st.scenario.padEnd(28)} impact=${st.estimated_portfolio_impact_pct.toFixed(2)}%  breaker=${st.circuit_breaker_triggered}`);
  }
  console.log(`\nPaper trade log entries: ${p.paper_trade_log.length}`);

  console.log('\n[Invariants]');

  // 1. Stock cap 12%
  const maxStock = Math.max(...p.holdings.map((h) => h.weight_pct));
  if (maxStock <= CONSTANTS.MAX_STOCK_WEIGHT_PCT + 0.01) ok(`max stock weight ${maxStock.toFixed(2)}% <= 12%`);
  else ko('stock cap', `max ${maxStock.toFixed(2)}%`);

  // 2. Sector cap 25%
  const maxSector = Math.max(...Object.values(p.sector_weights) as number[]);
  if (maxSector <= CONSTANTS.MAX_SECTOR_WEIGHT_PCT + 0.01) ok(`max sector weight ${maxSector.toFixed(2)}% <= 25%`);
  else ko('sector cap', `max ${maxSector.toFixed(2)}%`);

  // 3. Cash in [5, 35] (or [5, 50] if breaker)
  const cashMax = p.circuit_breaker_active ? 50 : 35;
  if (p.cash_reserve_pct >= 5 && p.cash_reserve_pct <= cashMax) ok(`cash ${p.cash_reserve_pct}% in [5, ${cashMax}]`);
  else ko('cash range', `${p.cash_reserve_pct}%`);

  // 4. Reconciliation: sum(values) + cash == 1,000,000 (within Rs 10 tolerance)
  const sumValues = p.holdings.reduce((s, h) => s + h.value_inr, 0);
  const total = sumValues + p.cash_reserve_inr;
  if (Math.abs(total - 1_000_000) <= 10) ok(`reconciliation: Rs ${total.toFixed(0)} ≈ 1,000,000`);
  else ko('reconciliation', `Rs ${total.toFixed(0)}`);

  // 5. Whole shares only
  if (p.holdings.every((h) => Number.isInteger(h.shares) && h.shares > 0)) ok('all shares are positive integers');
  else ko('whole shares', '');

  // 6. No duplicates
  const tickers = p.holdings.map((h) => h.ticker);
  if (new Set(tickers).size === tickers.length) ok('no duplicate tickers');
  else ko('duplicates', '');

  // 7. Paper trade log
  if (p.paper_trade_log.length === p.holdings.length) ok(`paper trade log: ${p.paper_trade_log.length} entries`);
  else ko('trade log', `expected ${p.holdings.length}, got ${p.paper_trade_log.length}`);

  // 8. Walk-forward not all zeros
  const wfOk = p.walk_forward_1y.sharpe_ratio !== 0 || p.walk_forward_1y.annualized_volatility_pct !== 0;
  if (wfOk) ok(`walk-forward computed (Sharpe=${p.walk_forward_1y.sharpe_ratio}, MDD=${p.walk_forward_1y.max_drawdown_pct}%)`);
  else ko('walk-forward', 'all zeros');

  // 9. Stress tests present
  if (p.stress_tests.length === 2) ok('2 stress tests present');
  else ko('stress tests', `${p.stress_tests.length}`);

  // 10. Stress tests negative (adverse scenarios)
  const adverse = p.stress_tests.every((s) => s.estimated_portfolio_impact_pct <= 0);
  if (adverse) ok('all stress impacts <= 0');
  else ko('stress impact sign', '');

  // 11. as_of_ist format
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/.test(p.as_of_ist)) ok('as_of_ist matches IST format');
  else ko('as_of_ist', p.as_of_ist);

  // 12. Total weight + cash ≈ 100%
  const sumWeights = p.holdings.reduce((s, h) => s + h.weight_pct, 0);
  if (Math.abs(sumWeights + p.cash_reserve_pct - 100) <= 0.5) ok(`weights + cash = ${(sumWeights + p.cash_reserve_pct).toFixed(2)}%`);
  else ko('weight sum', `${(sumWeights + p.cash_reserve_pct).toFixed(2)}%`);

  // ---- Test rebalance mode ----
  console.log('\n[Rebalance]');
  const newForecasts = forecasts.map((f) => ({
    ...f,
    // Bump RELIANCE conviction higher, drop ITC
    probability_beat_index:
      f.ticker === 'RELIANCE.NS' ? Math.min(0.95, f.probability_beat_index + 0.10) :
      f.ticker === 'ITC.NS' ? Math.max(0.05, f.probability_beat_index - 0.10) :
      f.probability_beat_index,
  }));

  const p2 = buildPortfolio({
    forecasts: newForecasts,
    quant,
    historicalDailyReturns,
    mode: 'rebalance',
    previousPortfolio: p,
  });

  console.log(`  Cash: ${p.cash_reserve_pct}% -> ${p2.cash_reserve_pct}%`);
  console.log(`  Trade log entries: ${p2.paper_trade_log.length}`);
  const buyCount = p2.paper_trade_log.filter((e) => e.action === 'SIMULATED_BUY').length;
  const trimCount = p2.paper_trade_log.filter((e) => e.action === 'SIMULATED_TRIM').length;
  const holdCount = p2.paper_trade_log.filter((e) => e.action === 'HOLD').length;
  console.log(`  BUY=${buyCount} TRIM=${trimCount} HOLD=${holdCount}`);

  // Rebalance still respects caps
  const maxStock2 = Math.max(...p2.holdings.map((h) => h.weight_pct));
  if (maxStock2 <= CONSTANTS.MAX_STOCK_WEIGHT_PCT + 0.01) ok(`rebalance: max stock ${maxStock2.toFixed(2)}% <= 12%`);
  else ko('rebalance stock cap', `${maxStock2.toFixed(2)}%`);

  const maxSector2 = Math.max(...Object.values(p2.sector_weights) as number[]);
  if (maxSector2 <= CONSTANTS.MAX_SECTOR_WEIGHT_PCT + 0.01) ok(`rebalance: max sector ${maxSector2.toFixed(2)}% <= 25%`);
  else ko('rebalance sector cap', `${maxSector2.toFixed(2)}%`);

  console.log(`\n=== Summary: ${pass} PASS / ${fail} FAIL ===`);
  if (fail > 0) process.exit(1);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});