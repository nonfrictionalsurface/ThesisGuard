// ThesisGuard Ã¢â‚¬â€ src/lib/market-data.ts
// Deterministic quant engine over adjclose data from yahoo-finance2 v3.
// Zero LLM arithmetic. All metrics computed in pure TypeScript.
// Spec: docs/01 Ã‚Â§FR-01, Ã‚Â§FR-03; docs/03 Ã‚Â§3; docs/13 Ã‚Â§4.4.

import YahooFinance from 'yahoo-finance2';
import {
  QuantTable,
  QuantTableSchema,
  BenchmarkQuant,
  BenchmarkQuantSchema,
  MarketStatus,
  SectorNameEnum,
  SectorName,
} from './schemas';
import { BENCHMARK_TICKER, WATCHLIST, WATCHLIST_MAP } from './watchlist';

// ============================================================
// 1. YAHOO CLIENT (v3 class-based init, browser UA, 429 retry)
// ============================================================

const yf = new (YahooFinance as any)({
  suppressNotices: ['yahooSurvey'],
  fetchOptions: {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      Accept: 'application/json,text/plain,*/*',
    },
  },
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// TTL cache (5 min) + request coalescing (docs/03 Ã‚Â§3)
const CHART_TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { data: any; expiry: number }>();
const inflight = new Map<string, Promise<any>>();

// Yahoo backend occasionally returns transient errors from its internal
// Redis timeseries cache ("Error occurred while retrieving timeseries,
// keys: [RedisKey [key=TF[1,YF_HIST][...]]"). These are NOT rate limits
// and retry cleanly. Treat 429 / Redis / network blips as transient.
function isTransientYahooError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    msg.includes('429') ||
    lower.includes('too many requests') ||
    lower.includes('redis') ||
    lower.includes('timeseries') ||
    lower.includes('error occurred while retrieving') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('socket hang up') ||
    lower.includes('timeout')
  );
}

const MAX_ATTEMPTS = 5;

async function cachedChart(symbol: string, period1: Date, period2: Date): Promise<any> {
  const key = `${symbol}:${period1.getTime()}:${period2.getTime()}`;
  const now = Date.now();

  const cached = cache.get(key);
  if (cached && cached.expiry > now) return cached.data;

  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    let lastErr: any = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const chart = await yf.chart(symbol, { period1, period2, interval: '1d' });
        cache.set(key, { data: chart, expiry: Date.now() + CHART_TTL_MS });
        return chart;
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message ?? err ?? '');
        if (!isTransientYahooError(msg)) throw err;
        const wait = 1200 * attempt + Math.floor(Math.random() * 600);
        console.log(`     retry ${symbol} attempt ${attempt}/${MAX_ATTEMPTS} in ${wait}ms (${msg.slice(0, 60)})`);
        await sleep(wait);
      }
    }
    throw lastErr;
  })();

  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}

// ============================================================
// 2. TIME HELPERS — moved to time.ts (leaf module)
// ============================================================

import { nowIST, currentMarketStatus } from './time';
export { nowIST, currentMarketStatus };

// ============================================================
// 3. MATH PRIMITIVES (pure, deterministic)
// ============================================================

function pctChange(from: number, to: number): number {
  if (from === 0) return 0;
  return ((to - from) / from) * 100;
}

function stdev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sq = values.reduce((a, b) => a + (b - mean) ** 2, 0);
  return Math.sqrt(sq / (values.length - 1));
}

function dailyReturns(prices: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const p = prices[i - 1];
    if (p > 0) out.push(prices[i] / p - 1);
  }
  return out;
}

export function computeMaxDrawdownPct(prices: number[]): number {
  if (prices.length < 2) return 0;
  let peak = prices[0];
  let worst = 0;
  for (const p of prices) {
    if (p > peak) peak = p;
    const dd = ((p - peak) / peak) * 100;
    if (dd < worst) worst = dd;
  }
  return worst; // <= 0
}

export function computeSharpe(daily: number[], riskFreeAnnualPct: number): number {
  if (daily.length < 20) return 0;
  const meanDaily = daily.reduce((a, b) => a + b, 0) / daily.length;
  const volDaily = stdev(daily);
  if (volDaily === 0) return 0;
  const annualReturn = meanDaily * 252;
  const annualVol = volDaily * Math.sqrt(252);
  return (annualReturn - riskFreeAnnualPct / 100) / annualVol;
}

export function computeBeta(stockReturns: number[], benchReturns: number[]): number {
  const n = Math.min(stockReturns.length, benchReturns.length);
  if (n < 20) return 1.0;
  const s = stockReturns.slice(-n);
  const b = benchReturns.slice(-n);
  const ms = s.reduce((a, x) => a + x, 0) / n;
  const mb = b.reduce((a, x) => a + x, 0) / n;
  let cov = 0;
  let varB = 0;
  for (let i = 0; i < n; i++) {
    cov += (s[i] - ms) * (b[i] - mb);
    varB += (b[i] - mb) ** 2;
  }
  if (varB === 0) return 1.0;
  return cov / varB;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

// ============================================================
// 4. QUANT PRIOR FORMULA (documented, auditable)
// ============================================================
//
// base               = 0.50
// momentum_tilt      = clamp((stock_12w_ret - bench_12w_ret)/100 * 1.5, -0.10, +0.10)
// vol_tilt           = clamp((1 - stock_vol/bench_vol) * 0.05, -0.05, +0.05)
// sharpe_tilt        = clamp(sharpe_1y * 0.03, -0.05, +0.05)
// quant_prior        = clamp(base + momentum_tilt + vol_tilt + sharpe_tilt, 0.30, 0.70)
//
// Final forecast bound is [0.05, 0.95] after LLM qualitative_delta (Ã‚Â±0.20).
// Here we stay tighter (0.30Ã¢â‚¬â€œ0.70) because this is *pre-LLM*.

function computeQuantPrior(
  stock12wRet: number,
  bench12wRet: number,
  stockVol: number,
  benchVol: number,
  sharpe1y: number
): number {
  const momentumTilt = clamp(((stock12wRet - bench12wRet) / 100) * 1.5, -0.10, 0.10);
  const volRatio = benchVol === 0 ? 1 : stockVol / benchVol;
  const volTilt = clamp((1 - volRatio) * 0.05, -0.05, 0.05);
  const sharpeTilt = clamp(sharpe1y * 0.03, -0.05, 0.05);
  return clamp(0.5 + momentumTilt + volTilt + sharpeTilt, 0.3, 0.7);
}

// ============================================================
// 5. CHART PARSING
// ============================================================

interface Bar {
  date: string;
  adjclose: number;
  close: number;
}

function extractBars(chart: any): Bar[] {
  const quotes = chart?.quotes ?? [];
  const bars: Bar[] = [];
  for (const q of quotes) {
    const ac = typeof q.adjclose === 'number' && Number.isFinite(q.adjclose) && q.adjclose > 0 ? q.adjclose : null;
    const c = typeof q.close === 'number' && Number.isFinite(q.close) && q.close > 0 ? q.close : null;
    if (ac === null || c === null || !q.date) continue;
    const dateStr = typeof q.date === 'string' ? q.date : new Date(q.date).toISOString();
    bars.push({ date: dateStr.slice(0, 10), adjclose: ac, close: c });
  }
  return bars;
}

// ============================================================
// 6. PUBLIC API: benchmark + quant table
// ============================================================

async function fetchChart(symbol: string): Promise<{ bars: Bar[]; status: MarketStatus }> {
  const period2 = new Date();
  const period1 = new Date(period2.getTime() - 370 * 24 * 60 * 60 * 1000);
  const chart = await cachedChart(symbol, period1, period2);
  return { bars: extractBars(chart), status: currentMarketStatus() };
}

export async function computeBenchmarkQuant(): Promise<BenchmarkQuant> {
  const { bars, status } = await fetchChart(BENCHMARK_TICKER);
  if (bars.length < 200) {
    throw new Error(`Benchmark ${BENCHMARK_TICKER} has only ${bars.length} bars`);
  }
  const adj = bars.map((b) => b.adjclose);
  const ret1y = pctChange(adj[0], adj[adj.length - 1]);
  const vol = stdev(dailyReturns(adj)) * Math.sqrt(252) * 100;
  return BenchmarkQuantSchema.parse({
    ticker: '^NSEI',
    as_of_ist: nowIST(),
    market_status: status,
    last_price: bars[bars.length - 1].close,
    return_1y_pct: round2(ret1y),
    volatility_annualized_pct: round2(vol),
  });
}

export async function computeQuantTable(
  ticker: string,
  bench: { return12w_pct: number; vol_pct: number; dailyReturns: number[] }
): Promise<QuantTable> {
  const entry = WATCHLIST_MAP.get(ticker);
  if (!entry) throw new Error(`Unknown watchlist ticker: ${ticker}`);

  const { bars, status } = await fetchChart(ticker);
  if (bars.length < 200) {
    throw new Error(`${ticker} has only ${bars.length} adjclose bars (need 200+)`);
  }

  const adj = bars.map((b) => b.adjclose);
  const lastAdj = adj[adj.length - 1];
  const lastClose = bars[bars.length - 1].close;
  const firstAdj = adj[0];

  const ret1y = pctChange(firstAdj, lastAdj);
  const ret12w = adj.length >= 60 ? pctChange(adj[adj.length - 60], lastAdj) : 0;
  const ret4w = adj.length >= 20 ? pctChange(adj[adj.length - 20], lastAdj) : 0;

  const daily = dailyReturns(adj);
  const volAnnual = stdev(daily) * Math.sqrt(252) * 100;
  const sharpe = computeSharpe(daily, 6.5);
  const mdd = computeMaxDrawdownPct(adj);
  const beta = computeBeta(daily, bench.dailyReturns);
  const prior = computeQuantPrior(ret12w, bench.return12w_pct, volAnnual, bench.vol_pct, sharpe);

  return QuantTableSchema.parse({
    ticker,
    sector: entry.sector,
    as_of_ist: nowIST(),
    market_status: status,
    last_price_inr: round2(lastClose),
    return_1y_pct: round2(ret1y),
    return_4w_pct: round2(ret4w),
    return_12w_pct: round2(ret12w),
    volatility_annualized_pct: round2(volAnnual),
    beta_vs_nsei: round2(beta),
    sharpe_1y: round2(sharpe),
    max_drawdown_1y_pct: round2(mdd),
    quant_prior: round2(prior),
  });
}

export interface AllQuantResult {
  benchmark: BenchmarkQuant;
  quant: QuantTable[];
  errors: { ticker: string; error: string }[];
}

export async function computeAllQuantTables(): Promise<AllQuantResult> {
  // Fetch benchmark first
  const { bars: benchBars, status } = await fetchChart(BENCHMARK_TICKER);
  if (benchBars.length < 200) {
    throw new Error(`Benchmark ${BENCHMARK_TICKER} has only ${benchBars.length} bars`);
  }
  const benchAdj = benchBars.map((b) => b.adjclose);
  const benchDaily = dailyReturns(benchAdj);
  const benchRet12w =
    benchAdj.length >= 60 ? pctChange(benchAdj[benchAdj.length - 60], benchAdj[benchAdj.length - 1]) : 0;
  const benchVol = stdev(benchDaily) * Math.sqrt(252) * 100;

  const benchmark: BenchmarkQuant = BenchmarkQuantSchema.parse({
    ticker: '^NSEI',
    as_of_ist: nowIST(),
    market_status: status,
    last_price: round2(benchBars[benchBars.length - 1].close),
    return_1y_pct: round2(pctChange(benchAdj[0], benchAdj[benchAdj.length - 1])),
    volatility_annualized_pct: round2(benchVol),
  });

  const benchContext = { return12w_pct: benchRet12w, vol_pct: benchVol, dailyReturns: benchDaily };

  const quant: QuantTable[] = [];
  const errors: { ticker: string; error: string }[] = [];

  for (const entry of WATCHLIST) {
    try {
      const row = await computeQuantTable(entry.ticker, benchContext);
      quant.push(row);
    } catch (err: any) {
      errors.push({ ticker: entry.ticker, error: String(err?.message ?? err) });
    }
    await sleep(350); // pacing (matches smoke-test)
  }

  return { benchmark, quant, errors };
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

// Re-export for convenience
export { WATCHLIST, WATCHLIST_MAP, BENCHMARK_TICKER };
export interface SandboxQuant {
  ticker: string;
  as_of_ist: string;
  market_status: MarketStatus;
  last_price_inr: number;
  return_1y_pct: number;
  return_4w_pct: number;
  return_12w_pct: number;
  volatility_annualized_pct: number;
  beta_vs_nsei: number;
  sharpe_1y: number;
  max_drawdown_1y_pct: number;
  quant_prior: number;
  bars_used: number;
}

export async function computeSandboxQuant(ticker: string): Promise<SandboxQuant> {
  const [benchRes, stockRes] = await Promise.all([
    fetchChart(BENCHMARK_TICKER),
    fetchChart(ticker),
  ]);

  if (stockRes.bars.length < 30) {
    throw new Error('NOT_FOUND:' + ticker + ' returned only ' + stockRes.bars.length + ' price bars');
  }

  const benchAdj = benchRes.bars.map((b) => b.adjclose);
  const benchDaily = dailyReturns(benchAdj);
  const benchRet12w =
    benchAdj.length >= 60 ? pctChange(benchAdj[benchAdj.length - 60], benchAdj[benchAdj.length - 1]) : 0;
  const benchVol = stdev(benchDaily) * Math.sqrt(252) * 100;

  const adj = stockRes.bars.map((b) => b.adjclose);
  const lastAdj = adj[adj.length - 1];
  const lastClose = stockRes.bars[stockRes.bars.length - 1].close;
  const firstAdj = adj[0];

  const ret1y = pctChange(firstAdj, lastAdj);
  const ret12w = adj.length >= 60 ? pctChange(adj[adj.length - 60], lastAdj) : ret1y;
  const ret4w = adj.length >= 20 ? pctChange(adj[adj.length - 20], lastAdj) : ret1y;

  const daily = dailyReturns(adj);
  const volAnnual = stdev(daily) * Math.sqrt(252) * 100;
  const sharpe = computeSharpe(daily, 6.5);
  const mdd = computeMaxDrawdownPct(adj);
  const beta = computeBeta(daily, benchDaily);
  const prior = computeQuantPrior(ret12w, benchRet12w, volAnnual, benchVol, sharpe);

  return {
    ticker,
    as_of_ist: nowIST(),
    market_status: stockRes.status,
    last_price_inr: round2(lastClose),
    return_1y_pct: round2(ret1y),
    return_4w_pct: round2(ret4w),
    return_12w_pct: round2(ret12w),
    volatility_annualized_pct: round2(volAnnual),
    beta_vs_nsei: round2(beta),
    sharpe_1y: round2(sharpe),
    max_drawdown_1y_pct: round2(mdd),
    quant_prior: round2(prior),
    bars_used: stockRes.bars.length,
  };
}
