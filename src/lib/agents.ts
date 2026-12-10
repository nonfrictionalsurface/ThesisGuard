// ThesisGuard - src/lib/agents.ts
// Multi-agent debate orchestrator. Zero framework imports.

import { z } from 'zod';
import {
  Chunk,
  QuantTable,
  BenchmarkQuant,
  Forecast,
  Citation,
  AgentClaim,
  NimMode,
  MarketStatus,
  MediaSentiment,
  SocialNoiseFlag,
  SectorName,
  CONSTANTS,
} from './schemas';
import { callNim } from './nim';
import { stripInvalidClaims, lintCompliance, RemovedClaim, QuantContext } from './verifier';
import { nowIST } from './time';
import { WATCHLIST_MAP, MACRO_SECTOR_SENSITIVITY } from './watchlist';

export interface DebateTelemetry {
  models_invoked: string[];
  api_calls: number;
  latency_ms: number;
  fallback_triggered: boolean;
}

function emptyTelemetry(): DebateTelemetry {
  return { models_invoked: [], api_calls: 0, latency_ms: 0, fallback_triggered: false };
}

function mergeTelemetry(
  t: DebateTelemetry,
  r: { response: { model_used: string; latency_ms: number; fallback_triggered: boolean } }
) {
  t.models_invoked.push(r.response.model_used);
  t.api_calls += 1;
  t.latency_ms += r.response.latency_ms;
  if (r.response.fallback_triggered) t.fallback_triggered = true;
}

function formatChunkId(id: string): string {
  let inner = id.trim();
  while (inner.startsWith('[')) inner = inner.slice(1);
  while (inner.endsWith(']')) inner = inner.slice(0, -1);
  return '[' + inner.trim() + ']';
}

function collapseWs(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function directionFromProb(p: number): 'OUTPERFORM' | 'UNDERPERFORM' | 'NEUTRAL' {
  if (p > 0.55) return 'OUTPERFORM';
  if (p < 0.45) return 'UNDERPERFORM';
  return 'NEUTRAL';
}

function buildQuantBlock(q: QuantTable, b: BenchmarkQuant): string {
  return [
    'TICKER: ' + q.ticker + ' (' + q.sector + ')',
    'Last price: INR ' + q.last_price_inr,
    'Return 1Y: ' + q.return_1y_pct + '%  |  12W: ' + q.return_12w_pct + '%  |  4W: ' + q.return_4w_pct + '%',
    'Volatility (ann): ' + q.volatility_annualized_pct + '%',
    'Beta vs ^NSEI: ' + q.beta_vs_nsei + '  |  Sharpe 1Y: ' + q.sharpe_1y,
    'Max drawdown 1Y: ' + q.max_drawdown_1y_pct + '%  |  quant_prior: ' + q.quant_prior,
    'Benchmark ^NSEI: last ' + b.last_price + '  |  1Y ' + b.return_1y_pct + '%  |  vol ' + b.volatility_annualized_pct + '%',
  ].join('\n');
}

function buildChunksBlock(chunks: Map<string, Chunk>, max: number = 100): string {
  const parts: string[] = [];
  let count = 0;
  for (const [id, chunk] of chunks) {
    if (count >= max) break;
    parts.push(formatChunkId(id) + ' (tier ' + chunk.source_tier + ')\n"' + chunk.quote + '"');
    count++;
  }
  return parts.join('\n\n');
}

const AGENT_SYSTEM_BASE =
  'You are a financial research analyst. Output STRICT JSON only - no prose, no markdown, no comments.\n' +
  'HARD RULES:\n' +
  '- NEVER perform arithmetic. No percentages, no computed numbers.\n' +
  '- NEVER emit URLs, timestamps, or ticker symbols unless present in evidence.\n' +
  '- NEVER emit advisory phrases ("guaranteed", "buy immediately", "risk-free", "sure-shot").\n' +
  '- If evidence is insufficient, say so and set confidence < 0.5.\n';

const LiveAgentSchema = z.object({
  reasoning: z.string().min(10),
  confidence: z.number().min(0).max(1).optional(),
});

const FullAgentSchema = z.object({
  role: z.enum(['bull', 'bear', 'auditor']),
  claims: z.array(z.object({
    ref_id: z.string().min(3),
    quote: z.string().min(5).max(800),
  })).default([]),
  reasoning: z.string().min(1),
  confidence: z.number().min(0).max(1),
});

const LiveRebuttalSchema = z.object({
  reasoning: z.string().min(10),
});

const FullRebuttalSchema = z.object({
  role: z.enum(['bull', 'bear']),
  target_ref_id: z.string().optional(),
  rebuttal_claims: z.array(z.object({
    ref_id: z.string().min(3),
    quote: z.string().min(5).max(800),
  })).default([]),
  reasoning: z.string().min(1),
});

const LiveJudgeSchema = z.object({
  direction: z.enum(['OUTPERFORM', 'UNDERPERFORM', 'NEUTRAL']),
  qualitative_delta: z.number().min(-0.20).max(0.20),
  thesis_summary: z.string().min(20),
  plain_language_summary: z.string().min(20),
  downside_risk: z.string().min(10),
});

const FullJudgeSchema = LiveJudgeSchema.extend({
  evidence_status: z.enum(['VERIFIED', 'INSUFFICIENT_VERIFIED_EVIDENCE']).default('VERIFIED'),
  citations: z.array(z.object({
    ref_id: z.string().min(3),
    quote: z.string().min(5).max(800),
  })).default([]),
});

type LiveVerdict = z.infer<typeof LiveJudgeSchema>;
type FullVerdict = z.infer<typeof FullJudgeSchema>;

interface AgentResult {
  brief: { claims: AgentClaim[]; reasoning: string; confidence: number } | null;
  telemetry: DebateTelemetry;
}

async function runAgent(
  role: 'bull' | 'bear' | 'auditor',
  ticker: string,
  quantBlock: string,
  chunksBlock: string,
  mode: NimMode
): Promise<AgentResult> {
  const telemetry = emptyTelemetry();
  const roleLabel =
    role === 'bull' ? 'Bull Analyst (build the strongest verified UPSIDE case)' :
    role === 'bear' ? 'Bear Analyst (build the strongest verified DOWNSIDE case)' :
    'Risk & Macro Auditor (RBI/macro sensitivity, volatility, cross-source conflicts)';

  const isOffline = mode === 'offline';
  const outputSpec = isOffline
    ? 'Output STRICT JSON: {"role":"' + role + '","claims":[{"ref_id":"[...]","quote":"<verbatim>"}],"reasoning":"<1-3 sentences>","confidence":<0-1>}'
    : 'Output STRICT JSON: {"reasoning":"<2-4 sentences>","confidence":<0-1>}';

  const messages = [
    { role: 'system' as const, content: AGENT_SYSTEM_BASE + '\nYou are the ' + roleLabel + ' for ' + ticker + '.\n' + outputSpec },
    {
      role: 'user' as const,
      content:
        'QUANT TABLE:\n' + quantBlock + '\n\n' +
        'EVIDENCE CHUNKS:\n' + (chunksBlock || '(none provided)') + '\n\n' +
        'Produce your brief as strict JSON.',
    },
  ];

  try {
    if (isOffline) {
      const result = await callNim('debate', messages, { schema: FullAgentSchema, mode });
      mergeTelemetry(telemetry, result);
      const d = result.data;
      return {
        brief: {
          claims: (d.claims || []).map((c) => ({ ref_id: formatChunkId(c.ref_id) as any, quote: c.quote })),
          reasoning: d.reasoning,
          confidence: d.confidence,
        },
        telemetry,
      };
    }
    const result = await callNim('debate', messages, { schema: LiveAgentSchema, mode });
    mergeTelemetry(telemetry, result);
    return {
      brief: { claims: [], reasoning: result.data.reasoning, confidence: result.data.confidence ?? 0.5 },
      telemetry,
    };
  } catch (err: any) {
    console.error('[agents] ' + role + ' error: ' + String(err?.message ?? err));
    return { brief: null, telemetry };
  }
}

interface RebuttalResult {
  rebuttal: { reasoning: string; rebuttal_claims: AgentClaim[] } | null;
  telemetry: DebateTelemetry;
}

async function runRebuttal(
  role: 'bull' | 'bear',
  ticker: string,
  quantBlock: string,
  chunksBlock: string,
  opponentClaims: AgentClaim[],
  ownClaims: AgentClaim[],
  mode: NimMode
): Promise<RebuttalResult> {
  const telemetry = emptyTelemetry();
  const isOffline = mode === 'offline';
  const opponentSummary = opponentClaims.slice(0, 3).map((c) => formatChunkId(c.ref_id) + ' "' + c.quote + '"').join('\n') || '(none)';
  const ownSummary = ownClaims.slice(0, 3).map((c) => formatChunkId(c.ref_id) + ' "' + c.quote + '"').join('\n') || '(none)';

  const outputSpec = isOffline
    ? 'Output STRICT JSON: {"role":"' + role + '","target_ref_id":"[...]","rebuttal_claims":[{"ref_id":"[...]","quote":"<verbatim>"}],"reasoning":"<1-2 sentences>"}'
    : 'Output STRICT JSON: {"reasoning":"<1-3 sentences>"}';

  const messages = [
    {
      role: 'system' as const,
      content: AGENT_SYSTEM_BASE + '\nYou are the ' + (role === 'bull' ? 'Bull' : 'Bear') + ' Analyst for ' + ticker + '. Rebut opponent claims.\n' + outputSpec,
    },
    {
      role: 'user' as const,
      content:
        'QUANT:\n' + quantBlock + '\n\n' +
        'EVIDENCE:\n' + (chunksBlock || '(none)') + '\n\n' +
        'YOUR CLAIMS:\n' + ownSummary + '\n\n' +
        'OPPONENT CLAIMS:\n' + opponentSummary + '\n\n' +
        'Issue your rebuttal as strict JSON.',
    },
  ];

  try {
    if (isOffline) {
      const result = await callNim('debate', messages, { schema: FullRebuttalSchema, mode });
      mergeTelemetry(telemetry, result);
      return {
        rebuttal: {
          reasoning: result.data.reasoning,
          rebuttal_claims: (result.data.rebuttal_claims || []).map((c) => ({ ref_id: formatChunkId(c.ref_id) as any, quote: c.quote })),
        },
        telemetry,
      };
    }
    const result = await callNim('debate', messages, { schema: LiveRebuttalSchema, mode });
    mergeTelemetry(telemetry, result);
    return { rebuttal: { reasoning: result.data.reasoning, rebuttal_claims: [] }, telemetry };
  } catch (err: any) {
    console.error('[agents] ' + role + ' rebuttal error: ' + String(err?.message ?? err));
    return { rebuttal: null, telemetry };
  }
}

interface JudgeResult {
  verdict: LiveVerdict | FullVerdict | null;
  isFull: boolean;
  telemetry: DebateTelemetry;
}

async function runJudge(
  ticker: string,
  quantBlock: string,
  chunksBlock: string,
  bullClaims: AgentClaim[],
  bearClaims: AgentClaim[],
  auditorClaims: AgentClaim[],
  bullReasoning: string,
  bearReasoning: string,
  auditorReasoning: string,
  quantPrior: number,
  mode: NimMode,
  liveShock?: { baselineProbability: number; eventQuote: string }
): Promise<JudgeResult> {
  const telemetry = emptyTelemetry();
  const isOffline = mode === 'offline';

  const outputSpec = isOffline
    ? 'Output STRICT JSON: {"direction":"OUTPERFORM"|"UNDERPERFORM"|"NEUTRAL","qualitative_delta":<-0.20 to +0.20>,"evidence_status":"VERIFIED"|"INSUFFICIENT_VERIFIED_EVIDENCE","thesis_summary":"<2-3 sentences>","plain_language_summary":"<2-3 sentences, no jargon>","downside_risk":"<1 sentence>","citations":[{"ref_id":"[...]","quote":"<verbatim>"}]}'
    : 'Output STRICT JSON: {"direction":"OUTPERFORM"|"UNDERPERFORM"|"NEUTRAL","qualitative_delta":<-0.20 to +0.20>,"thesis_summary":"<2-3 sentences>","plain_language_summary":"<2-3 sentences, no jargon>","downside_risk":"<1 sentence>"}';

  const claimText = (arr: AgentClaim[]) =>
    arr.slice(0, 3).map((c) => formatChunkId(c.ref_id) + ' "' + c.quote + '"').join('\n') || '(none)';

  const messages = [
    {
      role: 'system' as const,
      content: liveShock
        ? 'You are the Chief Judge evaluating a NEW breaking event. You do NOT do arithmetic.\n' +
          'Prior filings and quant_prior are ALREADY priced into baseline_probability=' + liveShock.baselineProbability + '.\n' +
          'Emit qualitative_delta in [-0.15, +0.15] for ONLY the incremental shift caused by the BREAKING EVENT relative to baseline_probability.\n' +
          'Do NOT re-count older quarterly filings. Adverse news (margin decline, cost pressure, guidance cut, penalty) MUST get a negative delta (< 0). Favorable news MUST get a positive delta (> 0).\n' +
          'plain_language_summary must be jargon-free for first-time retail investor.\n' +
          'NEVER emit advisory phrases.\n\n' + outputSpec
        : 'You are the Chief Judge. You do NOT do arithmetic.\n' +
          'You emit qualitative_delta in [-0.20, +0.20] which the system applies to deterministic quant_prior.\n' +
          'Weigh Bull vs Bear vs Auditor evidence. Preserve genuine conflicts.\n' +
          'plain_language_summary must be jargon-free for first-time retail investor.\n' +
          'NEVER emit advisory phrases.\n\n' + outputSpec,
    },
    {
      role: 'user' as const,
      content:
        (liveShock ? 'BREAKING EVENT (score incremental delta vs baseline_probability=' + liveShock.baselineProbability + '):\n"' + liveShock.eventQuote + '"\n\n' : '') +
        'QUANT (quant_prior=' + quantPrior + '):\n' + quantBlock + '\n\n' +
        'EVIDENCE:\n' + (chunksBlock || '(none)') + '\n\n' +
        'BULL claims:\n' + claimText(bullClaims) + '\nBULL reasoning: ' + bullReasoning.slice(0, 300) + '\n\n' +
        'BEAR claims:\n' + claimText(bearClaims) + '\nBEAR reasoning: ' + bearReasoning.slice(0, 300) + '\n\n' +
        'AUDITOR claims:\n' + claimText(auditorClaims) + '\nAUDITOR reasoning: ' + auditorReasoning.slice(0, 300) + '\n\n' +
        'Render verdict for ' + ticker + ' as strict JSON.',
    },
  ];

  try {
    const role = isOffline ? 'offline_judge' : 'live_judge';
    if (isOffline) {
      const result = await callNim(role, messages, { schema: FullJudgeSchema, mode });
      mergeTelemetry(telemetry, result);
      return { verdict: result.data, isFull: true, telemetry };
    }
    const result = await callNim(role, messages, { schema: LiveJudgeSchema, mode });
    mergeTelemetry(telemetry, result);
    return { verdict: result.data, isFull: false, telemetry };
  } catch (err: any) {
    console.error('[agents] judge error: ' + String(err?.message ?? err));
    return { verdict: null, isFull: isOffline, telemetry };
  }
}

export interface DebateInput {
  ticker: string;
  chunks: Map<string, Chunk>;
  quant: QuantTable;
  benchmark: BenchmarkQuant;
  mode: NimMode;
  media_sentiment?: MediaSentiment;
  social_noise_flag?: SocialNoiseFlag;
  baseline_probability?: number;
  baseline_verified?: boolean;
  breaking_event?: string;
}

export interface DebateOutput {
  forecast: Forecast;
  removed_claims: RemovedClaim[];
  compliance_violations: string[];
  telemetry: DebateTelemetry;
  rounds: {
    bull: any;
    bear: any;
    auditor: any;
    bull_rebuttal: any;
    bear_rebuttal: any;
    verdict: any;
  };
}

export async function runDebate(input: DebateInput): Promise<DebateOutput> {
  const start = Date.now();
  const telemetry = emptyTelemetry();

  const entry = WATCHLIST_MAP.get(input.ticker);
  if (!entry) throw new Error('Unknown ticker: ' + input.ticker);

  const quantBlock = buildQuantBlock(input.quant, input.benchmark);
  const chunksBlock = buildChunksBlock(input.chunks);
  const judgeChunksBlock = buildChunksBlock(input.chunks, 8);

  const quantContext: QuantContext = {
    ticker: input.ticker,
    quant: input.quant,
    benchmark: {
      return_1y_pct: input.benchmark.return_1y_pct,
      volatility_annualized_pct: input.benchmark.volatility_annualized_pct,
      last_price: input.benchmark.last_price,
    },
    approved_small_integers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 25, 50, 100],
  };

  const [bullR1, bearR1, auditorR1] = await Promise.all([
    runAgent('bull', input.ticker, quantBlock, chunksBlock, input.mode),
    runAgent('bear', input.ticker, quantBlock, chunksBlock, input.mode),
    runAgent('auditor', input.ticker, quantBlock, chunksBlock, input.mode),
  ]);
  for (const r of [bullR1, bearR1, auditorR1]) {
    for (const m of r.telemetry.models_invoked) telemetry.models_invoked.push(m);
    telemetry.api_calls += r.telemetry.api_calls;
    telemetry.latency_ms += r.telemetry.latency_ms;
    if (r.telemetry.fallback_triggered) telemetry.fallback_triggered = true;
  }

  const bullStrip = stripInvalidClaims(bullR1.brief?.claims ?? [], input.chunks, quantContext);
  const bearStrip = stripInvalidClaims(bearR1.brief?.claims ?? [], input.chunks, quantContext);
  const auditorStrip = stripInvalidClaims(auditorR1.brief?.claims ?? [], input.chunks, quantContext);
  const allRemoved: RemovedClaim[] = [...bullStrip.removed, ...bearStrip.removed, ...auditorStrip.removed];

  const [bullR2, bearR2] = await Promise.all([
    runRebuttal('bull', input.ticker, quantBlock, chunksBlock, bearStrip.verified, bullStrip.verified, input.mode),
    runRebuttal('bear', input.ticker, quantBlock, chunksBlock, bullStrip.verified, bearStrip.verified, input.mode),
  ]);
  for (const r of [bullR2, bearR2]) {
    for (const m of r.telemetry.models_invoked) telemetry.models_invoked.push(m);
    telemetry.api_calls += r.telemetry.api_calls;
    telemetry.latency_ms += r.telemetry.latency_ms;
    if (r.telemetry.fallback_triggered) telemetry.fallback_triggered = true;
  }

  if (bullR2.rebuttal) {
    const s = stripInvalidClaims(bullR2.rebuttal.rebuttal_claims, input.chunks, quantContext);
    bullR2.rebuttal.rebuttal_claims = s.verified;
    allRemoved.push(...s.removed);
  }
  if (bearR2.rebuttal) {
    const s = stripInvalidClaims(bearR2.rebuttal.rebuttal_claims, input.chunks, quantContext);
    bearR2.rebuttal.rebuttal_claims = s.verified;
    allRemoved.push(...s.removed);
  }

  const judgeRun = await runJudge(
    input.ticker,
    quantBlock,
    judgeChunksBlock,
    bullStrip.verified,
    bearStrip.verified,
    auditorStrip.verified,
    bullR1.brief?.reasoning ?? '',
    bearR1.brief?.reasoning ?? '',
    auditorR1.brief?.reasoning ?? '',
    input.quant.quant_prior,
    input.mode,
    input.mode === 'live' && input.baseline_verified === true && typeof input.baseline_probability === 'number' && input.breaking_event
      ? { baselineProbability: input.baseline_probability, eventQuote: input.breaking_event }
      : undefined
  );
  for (const m of judgeRun.telemetry.models_invoked) telemetry.models_invoked.push(m);
  telemetry.api_calls += judgeRun.telemetry.api_calls;
  telemetry.latency_ms += judgeRun.telemetry.latency_ms;
  if (judgeRun.telemetry.fallback_triggered) telemetry.fallback_triggered = true;

  const judgeFailed = judgeRun.verdict === null;
  const isOffline = input.mode === 'offline';

  let verdict: LiveVerdict | FullVerdict;
  if (judgeRun.verdict) {
    verdict = judgeRun.verdict;
  } else {
    verdict = {
      direction: directionFromProb(input.quant.quant_prior),
      qualitative_delta: 0,
      thesis_summary: entry.companyName + ' quantitative outlook based on adjclose momentum, volatility, and Sharpe ratio. No qualitative synthesis available (judge inference failed).',
      plain_language_summary: entry.companyName + ' analysis based on recent price trends only. Detailed filing-based thesis is unavailable in this run.',
      downside_risk: 'Historical maximum drawdown of ' + input.quant.max_drawdown_1y_pct + '% observed over the past year.',
    } as LiveVerdict;
  }

  const isLiveVerifiedAnchor =
    !isOffline &&
    input.baseline_verified === true &&
    typeof input.baseline_probability === 'number';

  let probability: number;
  let finalQualitativeDelta: number;

  if (isLiveVerifiedAnchor) {
    const boundedLiveDelta = Math.max(-0.15, Math.min(0.15, verdict.qualitative_delta));
    const rawProb = input.baseline_probability! + boundedLiveDelta;
    const minFromPrior = Math.max(
      CONSTANTS.PROB_CLAMP_MIN,
      input.quant.quant_prior - CONSTANTS.QUALITATIVE_DELTA_BOUND
    );
    const maxFromPrior = Math.min(
      CONSTANTS.PROB_CLAMP_MAX,
      input.quant.quant_prior + CONSTANTS.QUALITATIVE_DELTA_BOUND
    );
    probability = Math.max(minFromPrior, Math.min(maxFromPrior, rawProb));
    finalQualitativeDelta = Math.max(
      -CONSTANTS.QUALITATIVE_DELTA_BOUND,
      Math.min(CONSTANTS.QUALITATIVE_DELTA_BOUND, probability - input.quant.quant_prior)
    );
  } else {
    probability = input.quant.quant_prior + verdict.qualitative_delta;
    probability = Math.max(CONSTANTS.PROB_CLAMP_MIN, Math.min(CONSTANTS.PROB_CLAMP_MAX, probability));
    finalQualitativeDelta = Math.max(
      -CONSTANTS.QUALITATIVE_DELTA_BOUND,
      Math.min(CONSTANTS.QUALITATIVE_DELTA_BOUND, verdict.qualitative_delta)
    );
  }

  const hydrated: Citation[] = [];
  const seenChunkIds = new Set<string>();
  if (isOffline && 'citations' in verdict && Array.isArray(verdict.citations)) {
    for (const cit of verdict.citations) {
      const normalized = formatChunkId(cit.ref_id);
      if (seenChunkIds.has(normalized)) continue;
      const chunk = input.chunks.get(normalized);
      if (!chunk) continue;
      seenChunkIds.add(normalized);
      let quote = chunk.quote;
      if (cit.quote && cit.quote.trim().length > 0 && collapseWs(chunk.quote).includes(collapseWs(cit.quote))) {
        quote = cit.quote.trim();
      }
      hydrated.push({
        ref_id: chunk.chunk_id as any,
        quote,
        source_tier: chunk.source_tier,
        as_of_ist: chunk.as_of_ist,
        url: chunk.url,
      });
    }
  }

  const totalVerifiedClaims =
    bullStrip.verified.length + bearStrip.verified.length + auditorStrip.verified.length;
  const isSparse = totalVerifiedClaims < CONSTANTS.MIN_VERIFIED_CLAIMS;

  let finalEvidenceStatus: 'VERIFIED' | 'LIMITED_FILING_PASSAGES' | 'INSUFFICIENT_VERIFIED_EVIDENCE' = 'VERIFIED';
  if (isLiveVerifiedAnchor) {
    finalEvidenceStatus = judgeFailed ? 'INSUFFICIENT_VERIFIED_EVIDENCE' : 'LIMITED_FILING_PASSAGES';
  } else if (judgeFailed || isSparse || hydrated.length === 0) {
    finalEvidenceStatus = 'INSUFFICIENT_VERIFIED_EVIDENCE';
    probability = Math.max(CONSTANTS.BASE_RATE_PULL_MIN, Math.min(CONSTANTS.BASE_RATE_PULL_MAX, probability));
  }

  const lintThesis = lintCompliance(verdict.thesis_summary);
  const lintPlain = lintCompliance(verdict.plain_language_summary);
  const lintRisk = lintCompliance(verdict.downside_risk);
  const allViolations = Array.from(new Set([
    ...lintThesis.violations,
    ...lintPlain.violations,
    ...lintRisk.violations,
  ]));

  const roundedProb = round3(probability);
  const forecast: Forecast = {
    ticker: input.ticker as any,
    sector: entry.sector,
    as_of_ist: nowIST(),
    market_status: input.quant.market_status as MarketStatus,
    horizon_weeks: 4,
    benchmark: '^NSEI',
    direction: directionFromProb(roundedProb),
    probability_beat_index: roundedProb,
    quant_prior: round3(input.quant.quant_prior),
    qualitative_delta: round3(finalQualitativeDelta),
    evidence_status: finalEvidenceStatus,
    media_sentiment: input.media_sentiment ?? 'NEUTRAL',
    social_noise_flag: input.social_noise_flag ?? 'CLEAN',
    thesis_summary: lintThesis.stripped_text,
    plain_language_summary: lintPlain.stripped_text,
    downside_risk: lintRisk.stripped_text,
    citations: hydrated,
  };

  telemetry.latency_ms = Date.now() - start;

  return {
    forecast,
    removed_claims: allRemoved,
    compliance_violations: allViolations,
    telemetry,
    rounds: {
      bull: bullR1.brief,
      bear: bearR1.brief,
      auditor: auditorR1.brief,
      bull_rebuttal: bullR2.rebuttal,
      bear_rebuttal: bearR2.rebuttal,
      verdict: judgeRun.verdict,
    },
  };
}

const MacroEventSchema = z.object({
  credible: z.boolean(),
  magnitude_bps: z.number(),
  direction: z.enum(['HIKE', 'CUT']),
  reason: z.string(),
});

export interface MacroShockInput {
  event_content: string;
  forecasts: Forecast[];
  quant: QuantTable[];
  mode: NimMode;
}

export interface MacroShockOutput {
  affected: { ticker: string; old_p: number; new_p: number; delta: number }[];
  telemetry: DebateTelemetry;
  credible: boolean;
  magnitude_bps: number;
  direction: 'HIKE' | 'CUT';
  reason: string;
}

export async function runMacroShock(input: MacroShockInput): Promise<MacroShockOutput> {
  const telemetry = emptyTelemetry();
  const start = Date.now();

  const messages = [
    {
      role: 'system' as const,
      content:
        'You verify macro events. STRICT JSON: {"credible": true|false, "magnitude_bps": <int>, "direction": "HIKE"|"CUT", "reason": "<short>"}.\n' +
        'credible=true ONLY if text cites RBI/SEBI/Fed/Finance Ministry or named wire (Reuters/PTI/Bloomberg).\n' +
        'Parse "50 bps" -> 50, "0.50%" -> 50, "1%" -> 100. If unclear, credible=false and magnitude_bps=0.',
    },
    { role: 'user' as const, content: '<event>\n' + input.event_content.slice(0, 2000) + '\n</event>' },
  ];

  let parsed: z.infer<typeof MacroEventSchema>;
  try {
    const r = await callNim('macro_verifier', messages, { schema: MacroEventSchema, mode: input.mode });
    mergeTelemetry(telemetry, r);
    parsed = r.data;
  } catch (err: any) {
    console.error('[agents] macro_verifier error: ' + String(err?.message ?? err));
    return {
      affected: [],
      telemetry: {
        ...telemetry,
        api_calls: telemetry.api_calls + 1,
        latency_ms: Date.now() - start,
        fallback_triggered: true,
      },
      credible: false,
      magnitude_bps: 0,
      direction: 'HIKE',
      reason: 'macro_verifier_unavailable_failclosed',
    };
  }

  if (!parsed.credible || parsed.magnitude_bps === 0) {
    return {
      affected: [],
      telemetry: { ...telemetry, latency_ms: Date.now() - start },
      credible: false,
      magnitude_bps: parsed.magnitude_bps,
      direction: parsed.direction,
      reason: parsed.reason,
    };
  }

  const units = parsed.magnitude_bps / 50;
  const sign = parsed.direction === 'HIKE' ? 1 : -1;
  const affected: MacroShockOutput['affected'] = [];

  for (const f of input.forecasts) {
    const sens = MACRO_SECTOR_SENSITIVITY[f.sector as SectorName];
    if (!sens) continue;
    const sectorDelta = sens.rateHike50BpsProbDelta * units * sign;
    const clampedDelta = Math.max(-0.20, Math.min(0.20, sectorDelta));
    const newP = Math.max(0.05, Math.min(0.95, f.probability_beat_index + clampedDelta));
    if (Math.abs(newP - f.probability_beat_index) > 0.005) {
      affected.push({
        ticker: f.ticker,
        old_p: f.probability_beat_index,
        new_p: round3(newP),
        delta: round3(newP - f.probability_beat_index),
      });
    }
  }

  return {
    affected,
    telemetry: { ...telemetry, latency_ms: Date.now() - start },
    credible: true,
    magnitude_bps: parsed.magnitude_bps,
    direction: parsed.direction,
    reason: parsed.reason,
  };
}

export interface SingleStockShockInput {
  ticker: string;
  injected_chunk: Chunk;
  base_chunks: Map<string, Chunk>;
  quant: QuantTable;
  benchmark: BenchmarkQuant;
  mode: NimMode;
  media_sentiment?: MediaSentiment;
  social_noise_flag?: SocialNoiseFlag;
  baseline_probability?: number;
  baseline_verified?: boolean;
}

export async function runSingleStockShock(input: SingleStockShockInput): Promise<DebateOutput> {
  const mergedChunks = new Map<string, Chunk>([[input.injected_chunk.chunk_id, input.injected_chunk]]);
  for (const [k, v] of input.base_chunks) mergedChunks.set(k, v);
  return runDebate({
    ticker: input.ticker,
    chunks: mergedChunks,
    quant: input.quant,
    benchmark: input.benchmark,
    mode: input.mode,
    media_sentiment: input.media_sentiment,
    social_noise_flag: input.social_noise_flag,
    baseline_probability: input.baseline_probability,
    baseline_verified: input.baseline_verified,
    breaking_event: input.injected_chunk.quote,
  });
}

function round3(x: number): number {
  return Math.round(x * 1000) / 1000;
}