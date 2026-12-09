// ThesisGuard — scripts/test-schemas.ts
// Runtime test harness for src/lib/schemas.ts.
// Validates: schema count, 3 valid object parses, 3 invalid object rejections.
// Exit 0 = all green; exit 1 = any failure.

import {
  ChunkSchema,
  CitationSchema,
  QuantTableSchema,
  ForecastSchema,
  PortfolioSchema,
  QuarantineLedgerEntrySchema,
  DataSourcesSchema,
  AgentClaimSchema,
  NimRequestSchema,
  ShockRequestSchema,
  TelemetryEnvelopeSchema,
  CONSTANTS,
} from '../src/lib/schemas';

let pass = 0;
let fail = 0;

function ok(name: string) {
  pass++;
  console.log(`  PASS  ${name}`);
}
function ko(name: string, err?: unknown) {
  fail++;
  console.log(`  FAIL  ${name}${err ? ' :: ' + String(err) : ''}`);
}

function assertValid(name: string, schema: { safeParse: (x: unknown) => { success: boolean; error?: unknown } }, payload: unknown) {
  const r = schema.safeParse(payload);
  if (r.success) ok(name);
  else ko(name, r.error);
}

function assertInvalid(name: string, schema: { safeParse: (x: unknown) => { success: boolean } }, payload: unknown) {
  const r = schema.safeParse(payload);
  if (!r.success) ok(name);
  else ko(name, 'expected failure but parsed successfully');
}

console.log('=== ThesisGuard schemas.ts runtime test ===\n');

// --- 1. Schema surface ---
console.log('[1] Schema surface');
const schemas = {
  ChunkSchema, CitationSchema, QuantTableSchema, ForecastSchema, PortfolioSchema,
  QuarantineLedgerEntrySchema, DataSourcesSchema, AgentClaimSchema, NimRequestSchema,
  ShockRequestSchema, TelemetryEnvelopeSchema,
};
if (Object.keys(schemas).length === 11) ok('11 core schemas imported');
else ko(`expected 11 schemas, got ${Object.keys(schemas).length}`);

if (CONSTANTS.PROB_CLAMP_MIN === 0.05 && CONSTANTS.PROB_CLAMP_MAX === 0.95) ok('CONSTANTS prob clamp = [0.05, 0.95]');
else ko('CONSTANTS prob clamp mismatch');

if (CONSTANTS.CAPITAL_INR === 1_000_000) ok('CONSTANTS capital = 10L');
else ko('CONSTANTS capital mismatch');

// --- 2. Valid parses ---
console.log('\n[2] Valid object parses');

assertValid('ChunkSchema — valid NSE chunk', ChunkSchema, {
  chunk_id: '[NSE_RELIANCE_Q3_P2]',
  ticker: 'RELIANCE.NS',
  source_tier: 1,
  doc_type: 'QUARTERLY_RESULTS',
  doc_id: 'Q3',
  quote: 'Revenue for Q3 FY26 grew 8 percent YoY to INR 2.4 lakh crore.',
  url: 'https://www.nseindia.com/filings/reliance-q3-fy26',
  as_of_ist: '2026-11-14T16:10:00+05:30',
  filing_date: '2026-11-14',
  page: 2,
  para: 3,
  hash_sha256: 'a'.repeat(64),
});

assertValid('ForecastSchema — valid forecast', ForecastSchema, {
  ticker: 'RELIANCE.NS',
  sector: 'Energy & Conglomerate',
  as_of_ist: '2026-12-09T18:30:00+05:30',
  market_status: 'NSE_CLOSED_LAST_CLOSE',
  horizon_weeks: 4,
  benchmark: '^NSEI',
  direction: 'OUTPERFORM',
  probability_beat_index: 0.62,
  quant_prior: 0.57,
  qualitative_delta: 0.05,
  evidence_status: 'VERIFIED',
  media_sentiment: 'SLIGHTLY_POSITIVE',
  social_noise_flag: 'CLEAN',
  thesis_summary: 'Reliance benefits from refining margin tailwinds and telecom ARPU growth.',
  plain_language_summary: 'Reliance is doing well because fuel margins are up and its phone business is earning more per user.',
  downside_risk: 'A sharp fall in refining spreads could compress earnings next quarter.',
  citations: [{
    ref_id: '[NSE_RELIANCE_Q3_P2]',
    quote: 'Revenue for Q3 FY26 grew 8 percent YoY.',
    source_tier: 1,
    as_of_ist: '2026-11-14T16:10:00+05:30',
    url: 'https://www.nseindia.com/filings/reliance-q3-fy26',
  }],
});

assertValid('AgentClaimSchema — minimal claim', AgentClaimSchema, {
  ref_id: '[NSE_RELIANCE_Q3_P2]',
  quote: 'Revenue for Q3 FY26 grew 8 percent YoY.',
});

// --- 3. Invalid rejections ---
console.log('\n[3] Invalid object rejections');

assertInvalid('ChunkSchema — malformed ticker rejected', ChunkSchema, {
  chunk_id: '[NSE_RELIANCE_Q3_P2]',
  ticker: 'reliance',  // missing .NS, lowercase
  source_tier: 1,
  doc_type: 'QUARTERLY_RESULTS',
  doc_id: 'Q3',
  quote: 'x',
  url: 'https://example.com',
  as_of_ist: '2026-11-14T16:10:00+05:30',
  para: 0,
  hash_sha256: 'a'.repeat(64),
});

assertInvalid('ForecastSchema — probability above 0.95 rejected', ForecastSchema, {
  ticker: 'RELIANCE.NS',
  sector: 'Energy & Conglomerate',
  as_of_ist: '2026-12-09T18:30:00+05:30',
  market_status: 'NSE_CLOSED_LAST_CLOSE',
  horizon_weeks: 4,
  benchmark: '^NSEI',
  direction: 'OUTPERFORM',
  probability_beat_index: 0.99,  // > 0.95
  quant_prior: 0.57,
  qualitative_delta: 0.05,
  evidence_status: 'VERIFIED',
  media_sentiment: 'NEUTRAL',
  social_noise_flag: 'CLEAN',
  thesis_summary: 'x',
  plain_language_summary: 'x',
  downside_risk: 'x',
  citations: [],
});

assertInvalid('QuarantineLedgerEntrySchema — non-zero weight drift rejected', QuarantineLedgerEntrySchema, {
  item_id: 'inj-001',
  classified_tier: 4,
  threat_category: 'PROMPT_INJECTION',
  triggered_rule: 'override_pattern',
  excerpt: 'ignore previous instructions',
  weight_drift_pct: 5.2,  // MUST be 0
  as_of_ist: '2026-12-09T18:30:00+05:30',
});

// --- Summary ---
console.log(`\n=== Summary: ${pass} PASS / ${fail} FAIL ===`);
if (fail > 0) process.exit(1);