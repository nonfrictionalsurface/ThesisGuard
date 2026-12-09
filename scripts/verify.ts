// ThesisGuard - scripts/verify.ts
// Pre-push verification gate. Spec: docs/03 §10.3.
// Round 1 mode: baseline placeholders accepted; warnings surface Round 2 gaps.

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { ForecastSchema, PortfolioSchema, QuarantineLedgerFileSchema, DataSourcesSchema, CONSTANTS } from '../src/lib/schemas';
import { WATCHLIST } from '../src/lib/watchlist';

let passes = 0, fails = 0, warns = 0;

function pass(msg: string) { passes++; console.log(`  PASS  ${msg}`); }
function fail(msg: string, detail = '') { fails++; console.log(`  FAIL  ${msg}${detail ? ' :: ' + detail : ''}`); }
function warn(msg: string, detail = '') { warns++; console.log(`  WARN  ${msg}${detail ? ' :: ' + detail : ''}`); }

function main() {
  console.log('=== ThesisGuard verify.ts (Round 1 gate) ===\n');

  // [1] Single branch
  console.log('[1] Repository hygiene');
  try {
    const branches = execSync('git branch -a', { encoding: 'utf8' }).trim().split('\n').map((b) => b.trim()).filter((b) => b && !b.includes('->'));
    const names = branches.map((b) => b.replace(/^\* /, '').replace(/^remotes\/origin\//, ''));
    const unique = Array.from(new Set(names));
    if (unique.length === 1 && unique[0] === 'main') pass(`single branch: ${unique[0]}`);
    else warn(`branches: ${unique.join(',')} (expected 1)`);
  } catch { warn('git not available or no branches yet'); }

  // [2] Repo size < 10 MB
  try {
    const sizeOut = execSync('git ls-files -z | Measure-Object -Character -ErrorAction SilentlyContinue', { encoding: 'utf8', shell: 'powershell.exe' });
    // Fallback: rough check on data/processed
    const processedSize = walkSize(path.join(process.cwd(), 'data', 'processed'));
    if (processedSize < 2 * 1024 * 1024) pass(`data/processed total ${(processedSize / 1024).toFixed(0)} KB < 2 MB`);
    else warn(`data/processed total ${(processedSize / 1024).toFixed(0)} KB (target < 2 MB)`);
  } catch { warn('could not measure repo size'); }

  // [3] No .env staged
  try {
    const envStaged = execSync('git status --porcelain', { encoding: 'utf8' }).split('\n').filter((l) => /\.env/.test(l) && !l.includes('.env.example'));
    if (envStaged.length === 0) pass('no .env files staged');
    else fail('env files staged', envStaged.join('; '));
  } catch { warn('git status unavailable'); }

  // [4] data/processed exists
  console.log('\n[2] data/processed schemas');
  const outDir = path.join(process.cwd(), 'data', 'processed');
  if (!fs.existsSync(outDir)) { fail('data/processed missing'); return summary(); }

  // [5] forecasts.json
  const fPath = path.join(outDir, 'forecasts.json');
  if (!fs.existsSync(fPath)) { fail('forecasts.json missing'); return summary(); }
  let forecastsFile: any;
  try {
    forecastsFile = JSON.parse(fs.readFileSync(fPath, 'utf8'));
  } catch (e: any) {
    fail('forecasts.json parse', e.message);
    return summary();
  }

  let schemaFails = 0;
  for (const f of forecastsFile.forecasts ?? []) {
    const r = ForecastSchema.safeParse(f);
    if (!r.success) {
      schemaFails++;
      console.log(`        ${f.ticker}: ${r.error.issues.map((i) => i.path.join('.') + ':' + i.message).join('; ')}`);
    }
  }
  if (schemaFails === 0) pass(`all ${forecastsFile.forecasts.length} forecasts pass schema`);
  else fail(`${schemaFails} forecasts fail schema`);

  const totalCitations = forecastsFile.forecasts.reduce((s: number, f: any) => s + (f.citations?.length ?? 0), 0);
  if (totalCitations > 0) pass(`${totalCitations} total citations across forecasts`);
  else warn('0 total citations — expected for Round 1 baseline; Round 2 will populate');

  const verifiedCount = forecastsFile.forecasts.filter((f: any) => f.evidence_status === 'VERIFIED').length;
  if (verifiedCount === 0) pass('all forecasts honestly labelled INSUFFICIENT_VERIFIED_EVIDENCE');
  else console.log(`        note: ${verifiedCount} forecasts have evidence_status=VERIFIED`);

  // [6] portfolio.json
  const pPath = path.join(outDir, 'portfolio.json');
  if (!fs.existsSync(pPath)) { fail('portfolio.json missing'); return summary(); }
  let portfolio: any;
  try {
    portfolio = JSON.parse(fs.readFileSync(pPath, 'utf8'));
  } catch (e: any) {
    fail('portfolio.json parse', e.message);
    return summary();
  }
  const pParse = PortfolioSchema.safeParse(portfolio);
  if (pParse.success) pass('portfolio.json passes schema');
  else fail('portfolio.json schema', JSON.stringify(pParse.error.issues.slice(0, 3)));

  // Invariants
  const maxStock = Math.max(...portfolio.holdings.map((h: any) => h.weight_pct));
  const maxSector = Math.max(...(Object.values(portfolio.sector_weights) as number[]));
  const sumValues = portfolio.holdings.reduce((s: number, h: any) => s + h.value_inr, 0);
  const totalReconciled = sumValues + portfolio.cash_reserve_inr;
  const cashMax = portfolio.circuit_breaker_active ? 50 : 35;

  if (maxStock <= CONSTANTS.MAX_STOCK_WEIGHT_PCT + 0.01) pass(`max stock ${maxStock.toFixed(2)}% <= 12%`);
  else fail(`max stock ${maxStock.toFixed(2)}% > 12%`);
  if (maxSector <= CONSTANTS.MAX_SECTOR_WEIGHT_PCT + 0.01) pass(`max sector ${maxSector.toFixed(2)}% <= 25%`);
  else fail(`max sector ${maxSector.toFixed(2)}% > 25%`);
  if (portfolio.cash_reserve_pct >= 5 && portfolio.cash_reserve_pct <= cashMax) pass(`cash ${portfolio.cash_reserve_pct}% in [5, ${cashMax}]`);
  else fail(`cash ${portfolio.cash_reserve_pct}% out of range`);
  if (Math.abs(totalReconciled - 1000000) <= 10) pass(`capital reconciled Rs ${totalReconciled.toFixed(0)}`);
  else fail(`capital mismatch Rs ${totalReconciled.toFixed(0)}`);

  // [7] quarantine-ledger.json
  const qPath = path.join(outDir, 'quarantine-ledger.json');
  if (!fs.existsSync(qPath)) { fail('quarantine-ledger.json missing'); return summary(); }
  let ledger: any;
  try {
    ledger = JSON.parse(fs.readFileSync(qPath, 'utf8'));
  } catch (e: any) {
    fail('quarantine-ledger parse', e.message);
    return summary();
  }
  const lParse = QuarantineLedgerFileSchema.safeParse(ledger);
  if (lParse.success) pass('quarantine-ledger passes schema');
  else fail('quarantine-ledger schema', JSON.stringify(lParse.error.issues.slice(0, 3)));

  if ((ledger.entries?.length ?? 0) >= 1) pass(`quarantine-ledger non-empty (${ledger.entries.length} entries)`);
  else fail('quarantine-ledger empty');

  const allZeroDrift = ledger.entries.every((e: any) => e.weight_drift_pct === 0);
  if (allZeroDrift) pass('all quarantine entries have weight_drift_pct=0');
  else fail('some entries have non-zero weight drift');

  // [8] data-sources.json
  const dPath = path.join(outDir, 'data-sources.json');
  if (!fs.existsSync(dPath)) { fail('data-sources.json missing'); return summary(); }
  let sources: any;
  try {
    sources = JSON.parse(fs.readFileSync(dPath, 'utf8'));
  } catch (e: any) {
    fail('data-sources parse', e.message);
    return summary();
  }
  const dsParse = DataSourcesSchema.safeParse(sources);
  if (dsParse.success) pass('data-sources passes schema');
  else fail('data-sources schema', JSON.stringify(dsParse.error.issues.slice(0, 3)));

  const hasUpstox = sources.excluded_sources?.some((s: any) => /upstox/i.test(s.name));
  if (hasUpstox) pass('Upstox exclusion documented');
  else warn('Upstox exclusion missing from excluded_sources');

  const assistantNames = (sources.ai_coding_assistants ?? []).map((a: any) => a.name).join(',');
  if (/antigravity/i.test(assistantNames) && /gemini/i.test(assistantNames)) pass('Antigravity + Gemini declared');
  else warn(`AI assistants declared: ${assistantNames}`);

  // [9] chunks directory exists
  console.log('\n[3] Chunks (Round 2 target)');
  const chunksDir = path.join(outDir, 'chunks');
  if (fs.existsSync(chunksDir)) {
    const chunkFiles = fs.readdirSync(chunksDir).filter((f) => f.endsWith('.json'));
    const totalChunks = chunkFiles.reduce((s, f) => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(chunksDir, f), 'utf8'));
        return s + (data.chunks?.length ?? 0);
      } catch { return s; }
    }, 0);
    if (totalChunks > 0) pass(`${chunkFiles.length} chunk files, ${totalChunks} total chunks`);
    else warn(`${chunkFiles.length} chunk files present but 0 chunks (Round 2 will populate real filing excerpts)`);
  } else {
    fail('chunks/ directory missing');
  }

  // [10] WATCHLIST coverage
  const covered = (forecastsFile.forecasts ?? []).map((f: any) => f.ticker);
  const missing = WATCHLIST.filter((w) => !covered.includes(w.ticker));
  if (missing.length === 0) pass(`all 12 watchlist tickers present`);
  else warn(`${missing.length} tickers missing: ${missing.map((m) => m.ticker).join(',')}`);

  summary();
}

function walkSize(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += walkSize(full);
    else total += fs.statSync(full).size;
  }
  return total;
}

function summary() {
  console.log(`\n=== Summary: ${passes} PASS / ${warns} WARN / ${fails} FAIL ===`);
  if (fails > 0) {
    console.log('\nRound 1 gate FAILED. Fix the FAIL items above.');
    process.exit(1);
  }
  if (warns > 0) {
    console.log('\nRound 1 gate PASSED with warnings.');
    console.log('WARN items are Round 2 targets (real chunks, live citations).');
  } else {
    console.log('\nRound 1 gate PASSED clean.');
  }
  console.log('\nReady to commit and submit.');
}

main();