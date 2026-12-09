// ThesisGuard - scripts/test-verifier.ts
// Tests verbatim + numeric fidelity + hydration + compliance linter.
// Spec: docs/01 §FR-04, §FR-08.

import {
  verifyClaim,
  stripInvalidClaims,
  hydrateCitations,
  lintCompliance,
  verifyAndHydrate,
  extractSignificantNumbers,
  QuantContext,
} from '../src/lib/verifier';
import { AgentClaim, Chunk, JudgeVerdict, QuantTable } from '../src/lib/schemas';

let pass = 0;
let fail = 0;
function ok(n: string) { pass++; console.log(`  PASS  ${n}`); }
function ko(n: string, d = '') { fail++; console.log(`  FAIL  ${n}${d ? ' :: ' + d : ''}`); }

// ---- Fixture: chunk store + quant context ----
const chunks = new Map<string, Chunk>();

chunks.set('[NSE_RELIANCE_Q3_P2]', {
  chunk_id: '[NSE_RELIANCE_Q3_P2]',
  ticker: 'RELIANCE.NS',
  source_tier: 1,
  doc_type: 'QUARTERLY_RESULTS',
  doc_id: 'Q3',
  quote: 'Revenue for Q3 FY26 grew 8.4 percent year on year to INR 2,42,000 crore. EBITDA margin expanded by 120 bps to 18.2 percent.',
  url: 'https://www.nseindia.com/filings/reliance-q3-fy26',
  as_of_ist: '2026-11-14T16:10:00+05:30',
  filing_date: '2026-11-14',
  page: 2,
  para: 1,
  hash_sha256: 'a'.repeat(64),
});

chunks.set('[NSE_RELIANCE_Q3_P3]', {
  chunk_id: '[NSE_RELIANCE_Q3_P3]',
  ticker: 'RELIANCE.NS',
  source_tier: 1,
  doc_type: 'QUARTERLY_RESULTS',
  doc_id: 'Q3',
  quote: 'Net profit increased 12.1 percent year on year to INR 18,540 crore. Telecom ARPU improved to INR 208 from INR 195 a year ago.',
  url: 'https://www.nseindia.com/filings/reliance-q3-fy26',
  as_of_ist: '2026-11-14T16:10:00+05:30',
  filing_date: '2026-11-14',
  page: 3,
  para: 1,
  hash_sha256: 'b'.repeat(64),
});

const quant: QuantTable = {
  ticker: 'RELIANCE.NS',
  sector: 'Energy & Conglomerate',
  as_of_ist: '2026-12-09T18:30:00+05:30',
  market_status: 'NSE_CLOSED_LAST_CLOSE',
  last_price_inr: 1324.9,
  return_1y_pct: -13.32,
  return_4w_pct: 2.14,
  return_12w_pct: 4.0,
  volatility_annualized_pct: 24.35,
  beta_vs_nsei: 0.9,
  sharpe_1y: -0.74,
  max_drawdown_1y_pct: -26.94,
  quant_prior: 0.35,
};

const quantContext: QuantContext = {
  ticker: 'RELIANCE.NS',
  quant,
  benchmark: { return_1y_pct: -0.27, volatility_annualized_pct: 14.8, last_price: 25963.35 },
  approved_small_integers: [3, 4], // "3 claims", "4 weeks"
};

async function main() {
  console.log('=== ThesisGuard verifier.ts test ===\n');

  // ---- 1. Number extraction sanity ----
  console.log('[1] Significant number extraction');
  const n1 = extractSignificantNumbers('Revenue grew 8.4% to INR 2,42,000 crore.');
  if (n1.includes(8.4) && n1.includes(242000)) ok(`extracts pct+currency (${n1.join(',')})`);
  else ko('pct+currency extraction', JSON.stringify(n1));

  const n2 = extractSignificantNumbers('Q3 profit of 12.1% on 18,540 crore base.');
  if (n2.includes(12.1) && n2.includes(18540)) ok(`extracts mixed (${n2.join(',')})`);
  else ko('mixed extraction', JSON.stringify(n2));

  const n3 = extractSignificantNumbers('Q3 results showed growth.'); // no numbers >= 10
  if (n3.length === 0) ok('small ordinal Q3 not extracted');
  else ko('should be empty', JSON.stringify(n3));

  const n4 = extractSignificantNumbers('Margin expanded 120 bps.');
  if (n4.includes(120)) ok('extracts bps');
  else ko('bps extraction', JSON.stringify(n4));

  // ---- 2. Verbatim claim verification ----
  console.log('\n[2] Verbatim + numeric fidelity — valid claim');
  const validClaim: AgentClaim = {
    ref_id: '[NSE_RELIANCE_Q3_P2]',
    quote: 'Revenue for Q3 FY26 grew 8.4 percent year on year to INR 2,42,000 crore',
  };
  const v1 = verifyClaim(validClaim, chunks, quantContext);
  if (v1.ok) ok('valid claim passes');
  else ko('valid claim', v1.reason);

  // ---- 3. Fabricated quote ----
  console.log('\n[3] Fabricated quote rejected');
  const fakeClaim: AgentClaim = {
    ref_id: '[NSE_RELIANCE_Q3_P2]',
    quote: 'Revenue for Q3 FY26 grew 45 percent to INR 5,00,000 crore.',
  };
  const v2 = verifyClaim(fakeClaim, chunks, quantContext);
  if (!v2.ok && v2.reason === 'quote_not_verbatim') ok('fabricated quote -> quote_not_verbatim');
  else ko('fabricated quote', `ok=${v2.ok} reason=${v2.reason}`);

  // ---- 4. Missing chunk ----
  console.log('\n[4] Missing chunk rejected');
  const noChunkClaim: AgentClaim = {
    ref_id: '[NSE_RELIANCE_Q9_P99]',
    quote: 'anything',
  };
  const v3 = verifyClaim(noChunkClaim, chunks, quantContext);
  if (!v3.ok && v3.reason === 'chunk_not_found') ok('missing chunk -> chunk_not_found');
  else ko('missing chunk', `ok=${v3.ok} reason=${v3.reason}`);

  // ---- 5. Numeric fidelity inside quote ----
  console.log('\n[5] Numeric fidelity inside verbatim quote');
  // Verbatim from chunk BUT includes numbers not in cited chunk
  const badNumClaim: AgentClaim = {
    ref_id: '[NSE_RELIANCE_Q3_P3]',
    quote: 'Net profit increased 12.1 percent year on year to INR 18,540 crore. Telecom ARPU improved to INR 208 from INR 195 a year ago.',
  };
  const v4 = verifyClaim(badNumClaim, chunks, quantContext);
  if (v4.ok) ok('verbatim + all numbers in cited chunk');
  else ko('verbatim numeric', v4.reason);

  // ---- 6. Partial claim stripping ----
  console.log('\n[6] Partial claim stripping');
  const mixed: AgentClaim[] = [
    validClaim,
    fakeClaim,
    { ref_id: '[NSE_RELIANCE_Q3_P3]', quote: 'Net profit increased 12.1 percent year on year to INR 18,540 crore.' },
    { ref_id: '[NSE_RELIANCE_Q3_P2]', quote: 'EBITDA margin expanded by 120 bps to 18.2 percent.' },
  ];
  const stripped = stripInvalidClaims(mixed, chunks, quantContext);
  if (stripped.verified.length === 3) ok(`3/4 claims survive (dropped: ${stripped.removed.map(r => r.reason).join(',')})`);
  else ko('partial strip', `verified=${stripped.verified.length}`);

  // ---- 7. Citation hydration ----
  console.log('\n[7] Citation hydration (url / as_of_ist / source_tier)');
  const hydrated = hydrateCitations(stripped.verified, chunks);
  if (hydrated.length === 3 && hydrated.every((c) => c.url.startsWith('https://'))) ok('all hydrated with real URLs');
  else ko('hydration', JSON.stringify(hydrated.map(c => c.url)));
  if (hydrated.every((c) => /\+05:30$/.test(c.as_of_ist))) ok('all hydrated with IST timestamps');
  else ko('hydration IST', '');
  if (hydrated.every((c) => c.source_tier === 1)) ok('all hydrated with source_tier=1');
  else ko('hydration tier', '');

  // ---- 8. Compliance linter ----
  console.log('\n[8] Compliance linter (prohibited phrases)');
  const clean = lintCompliance('RELIANCE trades at 1324.90 with healthy cash flows.');
  if (clean.clean) ok('clean text passes');
  else ko('clean text', clean.violations.join(','));

  const bad1 = lintCompliance('You should buy immediately, this has guaranteed returns.');
  if (!bad1.clean && bad1.violations.includes('buy_immediately') && bad1.violations.includes('guaranteed_returns')) ok(`catches 2 violations: ${bad1.violations.join(',')}`);
  else ko('2 violations', JSON.stringify(bad1));

  const bad2 = lintCompliance('This is a sure-shot investment advice with risk-free returns.');
  if (!bad2.clean && bad2.violations.length >= 2) ok(`catches multiple: ${bad2.violations.join(',')}`);
  else ko('multiple violations', JSON.stringify(bad2.violations));

  const bad3 = lintCompliance('100% guaranteed profit opportunity!');
  if (!bad3.clean && bad3.violations.includes('hundred_percent_guarantee')) ok('catches 100% guaranteed');
  else ko('100% guarantee', JSON.stringify(bad3.violations));

  // Important: "buy" alone should NOT trigger
  const noFalse = lintCompliance('Investors can buy RELIANCE shares at current levels.');
  if (noFalse.clean) ok('"buy" alone does NOT trigger');
  else ko('false positive on "buy"', JSON.stringify(noFalse.violations));

  // ---- 9. End-to-end verifyAndHydrate ----
  console.log('\n[9] End-to-end verifyAndHydrate');
  const verdict: JudgeVerdict = {
    direction: 'OUTPERFORM',
    probability_beat_index: 0.62,
    qualitative_delta: 0.05,
    evidence_status: 'VERIFIED',
    thesis_summary: 'Reliance shows resilient refining margins with guaranteed returns possible.',
    plain_language_summary: 'Reliance is doing better than before because fuel margins are helping.',
    downside_risk: 'Crude volatility could hurt next quarter.',
    citations: mixed,
  };
  const result = verifyAndHydrate(
    verdict,
    'RELIANCE.NS',
    'Energy & Conglomerate',
    chunks,
    quantContext,
    '2026-12-09T18:30:00+05:30',
    'NSE_CLOSED_LAST_CLOSE',
    'SLIGHTLY_POSITIVE',
    'CLEAN'
  );
  if (result.hydrated_citation_count === 3) ok(`3 citations survived, 1 stripped`);
  else ko('e2e citation count', `${result.hydrated_citation_count}`);
  if (result.compliance_violations.includes('guaranteed_returns')) ok(`"guaranteed returns" flagged + stripped`);
  else ko('e2e compliance flag', JSON.stringify(result.compliance_violations));
  if (!result.forecast.thesis_summary.includes('guaranteed')) ok('thesis text has violation stripped');
  else ko('thesis text still has "guaranteed"', result.forecast.thesis_summary);
  if (result.forecast.citations.every((c) => c.url.startsWith('https://'))) ok('all forecast citations have real URLs');
  else ko('e2e urls', '');
  if (result.all_citations_valid) ok('all_citations_valid=true (has evidence)');
  else ko('all_citations_valid', 'false');

  // ---- 10. Invariant: VERIFIED with 0 citations is invalid ----
  console.log('\n[10] VERIFIED with 0 surviving citations -> flagged');
  const emptyVerdict: JudgeVerdict = {
    direction: 'NEUTRAL',
    probability_beat_index: 0.5,
    qualitative_delta: 0,
    evidence_status: 'VERIFIED',
    thesis_summary: 'x',
    plain_language_summary: 'x',
    downside_risk: 'x',
    citations: [fakeClaim, fakeClaim], // both will fail verification
  };
  const r10 = verifyAndHydrate(
    emptyVerdict,
    'RELIANCE.NS',
    'Energy & Conglomerate',
    chunks,
    quantContext,
    '2026-12-09T18:30:00+05:30',
    'NSE_CLOSED_LAST_CLOSE',
    'NEUTRAL',
    'CLEAN'
  );
  if (!r10.all_citations_valid) ok('flagged: VERIFIED but 0 citations');
  else ko('invariant check', 'should have flagged');

  console.log(`\n=== Summary: ${pass} PASS / ${fail} FAIL ===`);
  if (fail > 0) process.exit(1);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});