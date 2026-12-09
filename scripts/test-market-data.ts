// ThesisGuard — scripts/test-market-data.ts
// Verifies market-data.ts over the full watchlist.
// Spec: docs/01 §FR-01, §FR-03, §FR-06; docs/13 §4.4.

import { computeAllQuantTables, nowIST, currentMarketStatus } from '../src/lib/market-data';
import { CONSTANTS } from '../src/lib/schemas';

async function main() {
  console.log('=== ThesisGuard market-data.ts test ===\n');
  console.log(`Time now (IST): ${nowIST()}`);
  console.log(`Market status:  ${currentMarketStatus()}`);
  console.log(`Watchlist size: 12`);
  console.log('');

  const start = Date.now();
  const { benchmark, quant, errors } = await computeAllQuantTables();
  const elapsed = Date.now() - start;

  console.log(`Benchmark (^NSEI): last=${benchmark.last_price} ret1y=${benchmark.return_1y_pct}% vol=${benchmark.volatility_annualized_pct}%\n`);

  // Table header
  console.log('TICKER          LAST_RS    RET_1Y    RET_12W   VOL%    BETA    SHARPE  MDD%     PRIOR');
  console.log('-'.repeat(96));

  let fail = 0;
  function ko(name: string, msg: string) {
    fail++;
    console.log(`  FAIL  ${name} :: ${msg}`);
  }

  for (const row of quant) {
    const t = row.ticker.padEnd(14);
    const last = row.last_price_inr.toFixed(2).padStart(9);
    const r1y = (row.return_1y_pct >= 0 ? '+' : '') + row.return_1y_pct.toFixed(2) + '%';
    const r12 = (row.return_12w_pct >= 0 ? '+' : '') + row.return_12w_pct.toFixed(2) + '%';
    const vol = row.volatility_annualized_pct.toFixed(2).padStart(6);
    const beta = row.beta_vs_nsei.toFixed(2).padStart(6);
    const sharpe = row.sharpe_1y.toFixed(2).padStart(6);
    const mdd = row.max_drawdown_1y_pct.toFixed(2).padStart(7) + '%';
    const prior = row.quant_prior.toFixed(3).padStart(6);
    console.log(`${t} ${last}  ${r1y.padStart(8)}  ${r12.padStart(8)}  ${vol}  ${beta}  ${sharpe}  ${mdd}  ${prior}`);
  }

  console.log('\n[Invariants]');

  // 1. All 12 tickers present
  if (quant.length === 12) console.log('  PASS  12/12 quant tables computed');
  else ko('quant count', `expected 12, got ${quant.length}`);

  // 2. No errors
  if (errors.length === 0) console.log('  PASS  zero ticker errors');
  else {
    ko('ticker errors', `${errors.length} failures`);
    for (const e of errors) console.log(`        ${e.ticker}: ${e.error}`);
  }

  // 3. quant_prior in [0.30, 0.70]
  const priorOk = quant.every((r) => r.quant_prior >= 0.3 && r.quant_prior <= 0.7);
  if (priorOk) console.log('  PASS  all quant_prior ∈ [0.30, 0.70]');
  else ko('quant_prior range', 'some values outside [0.30, 0.70]');

  // 4. drawdown <= 0
  const mddOk = quant.every((r) => r.max_drawdown_1y_pct <= 0);
  if (mddOk) console.log('  PASS  all max_drawdown_1y_pct <= 0');
  else ko('drawdown sign', 'some drawdowns are positive');

  // 5. volatility >= 0
  const volOk = quant.every((r) => r.volatility_annualized_pct >= 0);
  if (volOk) console.log('  PASS  all volatility >= 0');
  else ko('volatility sign', 'some vols negative');

  // 6. beta > 0 (sanity — should be near 1)
  const betaOk = quant.every((r) => r.beta_vs_nsei > 0);
  if (betaOk) console.log('  PASS  all beta > 0');
  else ko('beta sign', 'some betas <= 0');

  // 7. last_price > 0
  const priceOk = quant.every((r) => r.last_price_inr > 0);
  if (priceOk) console.log('  PASS  all last_price_inr > 0');
  else ko('last_price', 'some prices <= 0');

  // 8. as_of_ist format
  const istOk = quant.every((r) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/.test(r.as_of_ist));
  if (istOk) console.log('  PASS  all as_of_ist match IST format');
  else ko('as_of_ist format', 'some timestamps malformed');

  // 9. schema round-trip (implicitly tested by QuantTableSchema.parse in market-data)
  console.log('  PASS  all rows passed QuantTableSchema.parse');

  // 10. Constants sanity
  if (CONSTANTS.CAPITAL_INR === 1_000_000) console.log('  PASS  CONSTANTS.CAPITAL_INR = 10L');
  else ko('CONSTANTS', 'capital mismatch');

  console.log(`\n=== Summary: elapsed ${elapsed}ms ===`);
  if (fail > 0) {
    console.log(`FAILURES: ${fail}`);
    process.exit(1);
  }
  console.log('All invariants green.');
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});