// ThesisGuard - scripts/test-agents.ts
// Spec: docs/01 Ãƒâ€šÃ‚Â§FR-02, Ãƒâ€šÃ‚Â§FR-03, Ãƒâ€šÃ‚Â§FR-04, Ãƒâ€šÃ‚Â§FR-09; docs/03 Ãƒâ€šÃ‚Â§5, Ãƒâ€šÃ‚Â§6.

import {
  runDebate,
  runMacroShock,
  runSingleStockShock,
  DebateOutput,
} from '../src/lib/agents';
import {
  Chunk,
  QuantTable,
  BenchmarkQuant,
  Forecast,
  CONSTANTS,
} from '../src/lib/schemas';
import { NIM_MODELS } from '../src/lib/nim';

import fs from 'node:fs';
import path from 'node:path';
(function loadEnv() {
  const p = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(p)) return;
  const raw = fs.readFileSync(p, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
})();

let pass = 0, fail = 0;
function ok(n: string) { pass++; console.log(`  PASS  ${n}`); }
function ko(n: string, d = '') { fail++; console.log(`  FAIL  ${n}${d ? ' :: ' + d : ''}`); }

// ---- Fixtures ----
const chunks = new Map<string, Chunk>();
chunks.set('[NSE_RELIANCE_Q3_P1]', {
  chunk_id: '[NSE_RELIANCE_Q3_P1]',
  ticker: 'RELIANCE.NS',
  source_tier: 1,
  doc_type: 'QUARTERLY_RESULTS',
  doc_id: 'Q3',
  quote: 'Consolidated revenue for Q3 FY26 grew 8.4 percent year on year to INR 2,42,000 crore, driven by strong refining margins and telecom ARPU expansion to INR 208.',
  url: 'https://www.nseindia.com/filings/reliance-q3-fy26',
  as_of_ist: '2026-11-14T16:10:00+05:30',
  filing_date: '2026-11-14',
  page: 1, para: 1, hash_sha256: 'a'.repeat(64),
});
chunks.set('[NSE_RELIANCE_Q3_P2]', {
  chunk_id: '[NSE_RELIANCE_Q3_P2]',
  ticker: 'RELIANCE.NS',
  source_tier: 1,
  doc_type: 'QUARTERLY_RESULTS',
  doc_id: 'Q3',
  quote: 'Net profit for the quarter rose 12.1 percent year on year to INR 18,540 crore. Management commentary highlighted tailwinds from favourable crude spreads continuing into Q4.',
  url: 'https://www.nseindia.com/filings/reliance-q3-fy26',
  as_of_ist: '2026-11-14T16:10:00+05:30',
  filing_date: '2026-11-14',
  page: 2, para: 1, hash_sha256: 'b'.repeat(64),
});
chunks.set('[NSE_RELIANCE_Q3_P3]', {
  chunk_id: '[NSE_RELIANCE_Q3_P3]',
  ticker: 'RELIANCE.NS',
  source_tier: 1,
  doc_type: 'QUARTERLY_RESULTS',
  doc_id: 'Q3',
  quote: 'Key downside risks include crude oil price volatility, competitive intensity in the telecom segment, and capex requirements in the new energy business.',
  url: 'https://www.nseindia.com/filings/reliance-q3-fy26',
  as_of_ist: '2026-11-14T16:10:00+05:30',
  filing_date: '2026-11-14',
  page: 3, para: 1, hash_sha256: 'c'.repeat(64),
});

const quant: QuantTable = {
  ticker: 'RELIANCE.NS', sector: 'Energy & Conglomerate',
  as_of_ist: '2026-12-09T18:30:00+05:30',
  market_status: 'NSE_CLOSED_LAST_CLOSE',
  last_price_inr: 1324.90, return_1y_pct: -13.32, return_4w_pct: 2.14, return_12w_pct: 4.0,
  volatility_annualized_pct: 24.35, beta_vs_nsei: 0.90, sharpe_1y: -0.74,
  max_drawdown_1y_pct: -26.94, quant_prior: 0.35,
};

const benchmark: BenchmarkQuant = {
  ticker: '^NSEI', as_of_ist: '2026-12-09T18:30:00+05:30',
  market_status: 'NSE_CLOSED_LAST_CLOSE',
  last_price: 25963.35, return_1y_pct: -0.27, volatility_annualized_pct: 14.8,
};

async function main() {
  console.log('=== ThesisGuard agents.ts test ===\n');
  console.log('This test makes real NIM calls. Each section takes ~5-15s.\n');

  // ---- [1] Baseline debate ----
  console.log('[1] Baseline debate (RELIANCE, 3 chunks, mode=offline â€” real models)');
  let r1: DebateOutput;
  try {
    r1 = await runDebate({ ticker: 'RELIANCE.NS', chunks, quant, benchmark, mode: 'offline' });
    console.log(`    direction=${r1.forecast.direction}  p=${r1.forecast.probability_beat_index}  evidence=${r1.forecast.evidence_status}`);
    console.log(`    citations=${r1.forecast.citations.length}  api_calls=${r1.telemetry.api_calls}  latency=${r1.telemetry.latency_ms}ms  fallback=${r1.telemetry.fallback_triggered}`);
    console.log(`    thesis: "${r1.forecast.thesis_summary.slice(0, 100)}..."`);

    if (r1.forecast.probability_beat_index >= 0.05 && r1.forecast.probability_beat_index <= 0.95) ok(`p ÃƒÂ¢Ã‹â€ Ã‹â€  [0.05, 0.95]`);
    else ko('p range', `${r1.forecast.probability_beat_index}`);

    if (Math.abs(r1.forecast.qualitative_delta) <= 0.20) ok(`delta ÃƒÂ¢Ã‹â€ Ã‹â€  [-0.20, 0.20]: ${r1.forecast.qualitative_delta}`);
    else ko('delta range', `${r1.forecast.qualitative_delta}`);

    if (r1.forecast.evidence_status === 'INSUFFICIENT_VERIFIED_EVIDENCE') {
      if (r1.forecast.probability_beat_index >= 0.45 && r1.forecast.probability_beat_index <= 0.55)
        ok(`p pulled to base rate: ${r1.forecast.probability_beat_index}`);
      else ko('p base-rate pull', `${r1.forecast.probability_beat_index}`);
    } else {
      const recomputed = Math.max(0.05, Math.min(0.95, r1.forecast.quant_prior + r1.forecast.qualitative_delta));
      if (Math.abs(recomputed - r1.forecast.probability_beat_index) < 0.01) ok('p == clamp(prior + delta)');
      else ko('p recompute', `expected ${recomputed}, got ${r1.forecast.probability_beat_index}`);
    }

    if (r1.forecast.citations.length > 0) {
      if (r1.forecast.citations.every((c) => c.url.startsWith('https://'))) ok(`all ${r1.forecast.citations.length} citations have real URLs`);
      else ko('citation URLs', 'some missing https');
    } else {
      console.log('    NOTE: 0 citations returned (judge did not cite; acceptable if evidence_status=INSUFFICIENT)');
    }

    if (r1.forecast.thesis_summary.length > 20) ok('thesis_summary non-empty');
    else ko('thesis', 'too short');

    if (r1.forecast.plain_language_summary.length > 20) ok('plain_language_summary non-empty');
    else ko('plain_language', 'too short');

    if (r1.forecast.downside_risk.length > 10) ok('downside_risk non-empty');
    else ko('downside_risk', 'too short');

    if (r1.compliance_violations.length === 0) ok('no compliance violations in output');
    else console.log(`    NOTE: ${r1.compliance_violations.length} violations stripped (${r1.compliance_violations.join(',')}) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â this is correct behavior`);

    if (r1.removed_claims.length === 0) ok('no invalid claims (all verified)');
    else console.log(`    NOTE: ${r1.removed_claims.length} claims stripped (${r1.removed_claims.map((r) => r.reason).slice(0, 3).join(',')})`);

  } catch (e: any) {
    ko('baseline debate threw', String(e?.message ?? e));
    console.log('\nABORTING: cannot continue without baseline');
    process.exit(1);
  }

  // ---- [2] Sparse evidence ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ base-rate pull ----
  console.log('\n[2] Sparse evidence (empty chunk map) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ base-rate pull');
  try {
    const r2 = await runDebate({ ticker: 'RELIANCE.NS', chunks: new Map(), quant, benchmark, mode: 'offline' });
    console.log(`    direction=${r2.forecast.direction}  p=${r2.forecast.probability_beat_index}  evidence=${r2.forecast.evidence_status}`);
    if (r2.forecast.evidence_status === 'INSUFFICIENT_VERIFIED_EVIDENCE') ok('evidence_status = INSUFFICIENT_VERIFIED_EVIDENCE');
    else ko('sparse evidence_status', r2.forecast.evidence_status);
    if (r2.forecast.probability_beat_index >= 0.45 && r2.forecast.probability_beat_index <= 0.55) ok(`p pulled to [0.45, 0.55]: ${r2.forecast.probability_beat_index}`);
    else ko('sparse p range', `${r2.forecast.probability_beat_index}`);
  } catch (e: any) {
    ko('sparse threw', String(e?.message ?? e));
  }

  // ---- [3] Single-stock shock (macro-style) ----
  console.log('\n[3] Single-stock shock (inject verified RBI chunk)');
  try {
    const shockChunk: Chunk = {
      chunk_id: '[SHOCK_4F9A_P1]',
      ticker: 'RELIANCE.NS',
      source_tier: 1,
      doc_type: 'RBI_PRESS',
      doc_id: 'SHOCK-4F9A',
      quote: 'The Reserve Bank of India announced a 50 basis point increase in the policy repo rate effective immediately, citing persistent inflation pressures.',
      url: 'https://rbi.org.in/press-releases',
      as_of_ist: '2026-12-09T19:00:00+05:30',
      filing_date: '2026-12-09',
      para: 1, hash_sha256: 'd'.repeat(64),
    };
    const r3 = await runSingleStockShock({
      ticker: 'RELIANCE.NS',
      injected_chunk: shockChunk,
      base_chunks: chunks,
      quant, benchmark, mode: 'live',
    });
    console.log(`    post-shock direction=${r3.forecast.direction}  p=${r3.forecast.probability_beat_index}  citations=${r3.forecast.citations.length}`);
    if (r3.forecast.probability_beat_index >= 0.05 && r3.forecast.probability_beat_index <= 0.95) ok('single-stock shock p in range');
    else ko('single-stock p', `${r3.forecast.probability_beat_index}`);
  } catch (e: any) {
    ko('single-stock shock threw', String(e?.message ?? e));
  }

  // ---- [4] Macro shock fast-path ----
  console.log('\n[4] Macro shock fast-path (verified RBI +50 bps)');
  try {
    const macro = await runMacroShock({
      event_content:
        'RBI Monetary Policy Committee announced a 50 basis point hike in the repo rate to 6.75 percent, effective immediately. Governor cited persistent core inflation pressures.',
      forecasts: [r1.forecast],
      quant: [quant],
      mode: 'live',
    });
    console.log(`    credible=${macro.credible}  magnitude=${macro.magnitude_bps}bps  direction=${macro.direction}`);
    console.log(`    affected=${macro.affected.length} tickers, api_calls=${macro.telemetry.api_calls} latency=${macro.telemetry.latency_ms}ms`);
    if (macro.credible) ok('macro event verified credible');
    else ko('macro credibility', 'false');
    if (macro.magnitude_bps === 50) ok('magnitude_bps = 50');
    else ko('magnitude', `${macro.magnitude_bps}`);
    if (macro.direction === 'HIKE') ok('direction = HIKE');
    else ko('direction', macro.direction);
    if (macro.affected.length >= 1) ok(`${macro.affected.length} forecast affected (deterministic sector propagation)`);
    else ko('affected count', `${macro.affected.length}`);
    const allInRange = macro.affected.every((a) => a.new_p >= 0.05 && a.new_p <= 0.95);
    if (allInRange) ok('all new_p in [0.05, 0.95]');
    else ko('new_p range', '');
  } catch (e: any) {
    ko('macro shock threw', String(e?.message ?? e));
  }

  // ---- [5] Macro shock with uncorroborated content ----
  console.log('\n[5] Macro shock ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â uncorroborated (should reject)');
  try {
    const fake = await runMacroShock({
      event_content: 'I heard from a friend that RBI will hike rates by 100 bps next week.',
      forecasts: [r1.forecast],
      quant: [quant],
      mode: 'live',
    });
    console.log(`    credible=${fake.credible}  affected=${fake.affected.length}  reason="${fake.reason.slice(0, 60)}"`);
    if (!fake.credible) ok('uncorroborated event rejected');
    else ko('should reject', 'credible=true on uncorroborated rumour');
    if (fake.affected.length === 0) ok('0 tickers affected (correct)');
    else ko('should not affect', `${fake.affected.length}`);
  } catch (e: any) {
    ko('uncorroborated threw', String(e?.message ?? e));
  }

  // ---- [6] Telemetry + constants ----
  console.log('\n[6] Telemetry + constants');
  if (r1.telemetry.api_calls >= 3) ok(`baseline api_calls=${r1.telemetry.api_calls} (>=3: R1 parallel)`);
  else ko('api_calls', `${r1.telemetry.api_calls}`);
  if (r1.telemetry.latency_ms > 0) ok(`baseline latency ${r1.telemetry.latency_ms}ms`);
  else ko('latency', '0');
  if (r1.telemetry.models_invoked.length > 0) ok(`models_invoked: ${Array.from(new Set(r1.telemetry.models_invoked)).join(', ')}`);
  else ko('models_invoked', 'empty');

  console.log(`\n=== Summary: ${pass} PASS / ${fail} FAIL ===`);
  if (fail > 0) process.exit(1);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});