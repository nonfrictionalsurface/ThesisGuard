import fs from 'fs';
import path from 'path';
import { computeAllQuantTables } from '../src/lib/market-data';
import { runDebate } from '../src/lib/agents';
import { buildPortfolio } from '../src/lib/portfolio';
import { loadChunks } from '../src/lib/storage';
import { nowIST } from '../src/lib/time';
import { WATCHLIST } from '../src/lib/watchlist';
import { Forecast } from '../src/lib/schemas';

function loadLocalEnv(): void {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
}

const OUT_DIR = path.join(process.cwd(), 'data', 'processed');

function writeJson(rel: string, data: unknown) {
  const full = path.join(OUT_DIR, rel);
  fs.writeFileSync(full, JSON.stringify(data, null, 0), 'utf8');
  console.log('  WROTE ' + rel);
}

async function main() {
  loadLocalEnv();
  console.log('=== ThesisGuard Offline Snapshot Builder ===\n');
  console.log('1. Fetching live market data...');
  const { benchmark, quant, historicalDailyReturns, errors } = await computeAllQuantTables();

  if (errors.length > 0 || quant.length < WATCHLIST.length) {
    console.error('   ABORT: fetched ' + quant.length + '/' + WATCHLIST.length + ' tickers. Existing baseline left untouched.');
    for (const e of errors) console.error('   - ' + e.ticker + ': ' + e.error);
    process.exit(1);
  }

  console.log('\n2. Running Multi-Agent Debate (offline mode)...');
  const finalForecasts: Forecast[] = [];

  for (const q of quant) {
    console.log('   > Analyzing ' + q.ticker + '...');
    const chunks = loadChunks(q.ticker);

    try {
      const result = await runDebate({
        ticker: q.ticker,
        chunks,
        quant: q,
        benchmark,
        mode: 'offline',
      });

      const f = result.forecast;
      console.log('     Status: ' + f.evidence_status + ' | Dir: ' + f.direction + ' | P: ' + f.probability_beat_index + ' | Citations: ' + f.citations.length);
      finalForecasts.push(f);
    } catch (err: any) {
      console.error('     FAILED: ' + String(err?.message ?? err));
      finalForecasts.push({
        ticker: q.ticker,
        sector: q.sector,
        as_of_ist: nowIST(),
        market_status: q.market_status,
        horizon_weeks: 4,
        benchmark: '^NSEI',
        direction: 'NEUTRAL',
        probability_beat_index: Math.max(0.45, Math.min(0.55, q.quant_prior)),
        quant_prior: q.quant_prior,
        qualitative_delta: 0,
        evidence_status: 'INSUFFICIENT_VERIFIED_EVIDENCE',
        media_sentiment: 'NEUTRAL',
        social_noise_flag: 'CLEAN',
        thesis_summary: 'Debate inference failed; probability defaulted to base-rate band.',
        plain_language_summary: 'Automated analysis encountered an error, so the estimate stays near neutral.',
        downside_risk: 'Historical maximum drawdown of ' + q.max_drawdown_1y_pct + '% observed over the past year.',
        citations: [],
      });
    }
  }

  console.log('\n3. Building Paper Portfolio with 1Y historical daily returns...');
  const portfolio = buildPortfolio({
    forecasts: finalForecasts,
    quant,
    historicalDailyReturns,
    mode: 'initial',
  });
  const wf = portfolio.walk_forward_1y;
  console.log('   Holdings: ' + portfolio.holdings.length + ' | Cash: ' + portfolio.cash_reserve_pct + '%');
  console.log('   Walk-forward 1Y: Sharpe=' + wf.sharpe_ratio + ' | Vol=' + wf.annualized_volatility_pct + '% | MDD=' + wf.max_drawdown_pct + '%');

  console.log('\n4. Writing outputs...');
  writeJson('forecasts.json', {
    version: '2.1.0',
    generated_at_ist: nowIST(),
    baseline_type: 'Offline Debate Snapshot with verified citations and persisted quant table',
    benchmark,
    quant,
    forecasts: finalForecasts,
  });

  writeJson('portfolio.json', portfolio);

  console.log('\n=== Build Complete ===');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});