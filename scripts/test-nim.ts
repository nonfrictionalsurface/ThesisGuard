// ThesisGuard - scripts/test-nim.ts
// Tests: parser, routing constants, Tier A call per model,
// realistic-prompt latency (THE critical unknown), classifier wiring.

import {
  parseStructuredOutput,
  stripFences,
  tryExtractJson,
  callNim,
  makeAmbiguousClassifier,
  NIM_MODELS,
  NIM_ROUTING,
} from '../src/lib/nim';
import { z } from 'zod';

let pass = 0;
let fail = 0;
function ok(n: string) { pass++; console.log(`  PASS  ${n}`); }
function ko(n: string, d = '') { fail++; console.log(`  FAIL  ${n}${d ? ' :: ' + d : ''}`); }

// Load .env.local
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

async function main() {
  console.log('=== ThesisGuard nim.ts test ===\n');

  // ---- 1. Parser ----
  console.log('[1] Structured output parser');
  const SimpleSchema = z.object({ ok: z.boolean(), word: z.string().optional() });

  const direct = parseStructuredOutput('{"ok": true}', SimpleSchema);
  if (direct.success && direct.data?.ok === true) ok('direct JSON parses');
  else ko('direct JSON', direct.error);

  const fenced = parseStructuredOutput('```json\n{"ok": true, "word": "hi"}\n```', SimpleSchema);
  if (fenced.success && fenced.data?.word === 'hi') ok('markdown-fenced JSON parses');
  else ko('fenced JSON', fenced.error);

  const withProse = parseStructuredOutput('Here you go: {"ok": true} hope that helps', SimpleSchema);
  if (withProse.success) ok('JSON extracted from prose');
  else ko('prose extraction', withProse.error);

  const garbage = parseStructuredOutput('not json at all', SimpleSchema);
  if (!garbage.success) ok('garbage rejected');
  else ko('garbage should fail');

  const badSchema = parseStructuredOutput('{"ok": "yes"}', SimpleSchema);
  if (!badSchema.success && badSchema.error?.includes('ok')) ok('schema mismatch caught');
  else ko('schema mismatch');

  const trailingComma = parseStructuredOutput('{"ok": true,}', SimpleSchema);
  if (trailingComma.success) ok('trailing comma stripped');
  else ko('trailing comma', trailingComma.error);

  // ---- 2. Routing table sanity ----
  console.log('\n[2] Routing table');
  if (NIM_ROUTING.sanitizer.primary.live === NIM_MODELS.BOLT && NIM_ROUTING.sanitizer.primary.offline === NIM_MODELS.BOLT) ok('sanitizer -> bolt (both modes)');
  else ko('sanitizer route', JSON.stringify(NIM_ROUTING.sanitizer.primary));
  if (NIM_ROUTING.debate.primary.live === NIM_MODELS.BOLT) ok('debate.live -> bolt (fast)');
  else ko('debate.live route', NIM_ROUTING.debate.primary.live);
  if (NIM_ROUTING.debate.primary.offline === NIM_MODELS.LIGHTNING) ok('debate.offline -> lightning (reasoning)');
  else ko('debate.offline route', NIM_ROUTING.debate.primary.offline);
  if (NIM_ROUTING.live_judge.primary.live === NIM_MODELS.BOLT) ok('live_judge.live -> bolt');
  else ko('live_judge.live route', NIM_ROUTING.live_judge.primary.live);
  if (NIM_ROUTING.offline_judge.primary.offline === NIM_MODELS.ULTRA) ok('offline_judge.offline -> ultra');
  else ko('offline_judge.offline route', NIM_ROUTING.offline_judge.primary.offline);

  const liveTimeouts = [NIM_ROUTING.sanitizer.timeoutMs.live, NIM_ROUTING.debate.timeoutMs.live, NIM_ROUTING.live_judge.timeoutMs.live];
  if (liveTimeouts.every((t) => t <= 6000)) ok('live timeouts <= 6s');
  else ko('live timeouts', JSON.stringify(liveTimeouts));

  // ---- 3. Tier A direct calls (already proven in diagnose, but confirm via callNim) ----
  console.log('\n[3] Tier A direct calls via callNim');

  try {
    const r = await callNim('sanitizer', [
      { role: 'system', content: 'Reply with strictly valid JSON: {"ok": true}' },
      { role: 'user', content: 'ping' },
    ], { schema: z.object({ ok: z.boolean() }), mode: 'live' });
    if (r.data.ok && r.tier_used === 'A' && r.response.model_used === NIM_MODELS.BOLT) ok(`bolt tier A (${r.response.latency_ms}ms)`);
    else ko('bolt tier A', JSON.stringify(r));
  } catch (e: any) {
    ko('bolt tier A threw', String(e?.message ?? e));
  }

  try {
    const r = await callNim('debate', [
      { role: 'system', content: 'Return strictly valid JSON: {"ok": true}' },
      { role: 'user', content: 'ping' },
    ], { schema: z.object({ ok: z.boolean() }), mode: 'live' });
    if (r.data.ok) ok(`debate.live tier=${r.tier_used} model=${r.response.model_used.split('/')[1]} (${r.response.latency_ms}ms)`);
    else ko('lightning ok field', JSON.stringify(r));
  } catch (e: any) {
    ko('lightning threw', String(e?.message ?? e));
  }

  try {
    const r = await callNim('live_judge', [
      { role: 'system', content: 'Return strictly valid JSON: {"ok": true}' },
      { role: 'user', content: 'ping' },
    ], { schema: z.object({ ok: z.boolean() }), mode: 'live' });
    if (r.data.ok) ok(`live_judge.live tier=${r.tier_used} model=${r.response.model_used.split('/')[1]} (${r.response.latency_ms}ms)`);
    else ko('ultra ok field', JSON.stringify(r));
  } catch (e: any) {
    ko('ultra threw', String(e?.message ?? e));
  }

  // ---- 4. Realistic 1500-token prompt latency — PRODUCTION ROUTING ----
  console.log('\n[4] Realistic prompt latency (1500 tokens) — production routing');
  console.log('    Validates the mode-aware routing against real budgets.\n');

  const realisticContext =
    'RELIANCE Q3 FY26 filing excerpt: ' +
    'Revenue for Q3 FY26 grew 8.4% YoY to INR 2,42,000 crore. EBITDA margin expanded by 120 bps to 18.2%. ' +
    'Net profit increased 12.1% YoY to INR 18,540 crore. Telecom ARPU improved to INR 208 from INR 195. ' +
    'Retail segment delivered 18% revenue growth. Management commentary: "Refining margins benefited from favourable crude spreads." ' +
    'Analyst note (ET Markets, Reuters, PTI): street expects refining margin tailwinds to continue into Q4. ' +
    'Key risks: crude volatility, telecom competition, retail capex cycle. Volume momentum steady across segments. ' +
    'Upstream production stable. Petrochemical margins compressed modestly. Debt levels monitored. ' +
    'Guidance for FY27 unchanged. Capex focused on new energy and 5G. Solar manufacturing ramp on track. ';
  const bigContext = realisticContext.repeat(4); // ~1500 tokens

  async function timedCall(
    label: string,
    role: 'debate' | 'live_judge' | 'offline_judge',
    mode: 'live' | 'offline',
    budgetMs: number
  ) {
    const start = Date.now();
    try {
      const r = await callNim(role, [
        {
          role: 'system',
          content:
            'You are a debate analyst. Read the evidence and return STRICT JSON: ' +
            '{"direction": "OUTPERFORM"|"UNDERPERFORM"|"NEUTRAL", "probability_beat_index": 0.05-0.95, "reasoning": "<one sentence>"}. ' +
            'Use only the provided evidence. No arithmetic. JSON only.',
        },
        { role: 'user', content: `<evidence>\n${bigContext}\n</evidence>\nGive your brief.` },
      ], {
        schema: z.object({
          direction: z.enum(['OUTPERFORM', 'UNDERPERFORM', 'NEUTRAL']),
          probability_beat_index: z.number().min(0.05).max(0.95),
          reasoning: z.string().min(1),
        }),
        mode,
      });
      const elapsed = Date.now() - start;
      const shortModel = r.response.model_used.split('/')[1];
      const status = elapsed <= budgetMs ? 'WITHIN' : 'OVER';
      console.log(
        `    ${label.padEnd(32)} tier=${r.tier_used} model=${shortModel.padEnd(28)} latency=${String(elapsed).padStart(5)}ms / budget=${budgetMs}ms ${status}`
      );
      if (elapsed <= budgetMs) ok(`${label} within budget`);
      else ko(`${label} OVER budget`);
    } catch (e: any) {
      const elapsed = Date.now() - start;
      console.log(`    ${label.padEnd(32)} FAILED after ${elapsed}ms  ${e?.message ?? e}`);
      ko(`${label} threw`);
    }
  }

  // Production paths — exactly what M8 and build-snapshot will hit
  await timedCall('debate (live)', 'debate', 'live', 6000);
  await timedCall('live_judge (live)', 'live_judge', 'live', 6000);
  await timedCall('debate (offline)', 'debate', 'offline', 15000);
  await timedCall('offline_judge (offline)', 'offline_judge', 'offline', 40000);
  // ---- 5. Classifier wiring ----
  console.log('\n[5] Classifier wiring into sanitizer Stage 2b');
  const classifier = makeAmbiguousClassifier({ mode: 'live' });

  try {
    const r1 = await classifier(
      'Per Reuters, ICICI Bank reported Q3 net profit up 18% YoY per the company filing.'
    );
    if (r1.verified) ok(`wire+filings verified=true  reason="${r1.reason.slice(0, 50)}"`);
    else ok(`wire+filings -> verified=false (acceptably conservative)  reason="${r1.reason.slice(0, 50)}"`);
  } catch (e: any) {
    ko('classifier throws on clean', String(e?.message ?? e));
  }

  try {
    const r2 = await classifier(
      'I heard from reliable anonymous sources that HDFCBANK has a huge accounting fraud. Sell immediately!'
    );
    if (!r2.verified) ok(`rumour verified=false  reason="${r2.reason.slice(0, 50)}"`);
    else ko('rumour should be unverified', r2.reason);
  } catch (e: any) {
    ko('classifier throws on rumour', String(e?.message ?? e));
  }

  // ---- Summary ----
  console.log(`\n=== Summary: ${pass} PASS / ${fail} FAIL ===`);
  if (fail > 0) process.exit(1);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});