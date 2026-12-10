// ThesisGuard - src/lib/verifier.ts
// Deterministic citation verifier. Zero LLM. Zero framework imports.

import {
  AgentClaim,
  Citation,
  Chunk,
  QuantTable,
  JudgeVerdict,
  Forecast,
} from './schemas';

export interface QuantContext {
  ticker: string;
  quant?: QuantTable;
  benchmark?: { return_1y_pct: number; volatility_annualized_pct: number; last_price: number };
  approved_small_integers?: number[];
}

export function extractSignificantNumbers(text: string): number[] {
  const numbers = new Set<number>();

  const pctRe = /(\d{1,3}(?:,\d{2,3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?:%|percent|bps|basis\s+points?)/gi;
  let m: RegExpExecArray | null;
  while ((m = pctRe.exec(text)) !== null) {
    const n = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isNaN(n)) numbers.add(n);
  }

  const curRe = /(?:INR|Rs\.?|\u20B9)\s*(\d{1,3}(?:,\d{2,3})*(?:\.\d+)?|\d+(?:\.\d+)?)/gi;
  while ((m = curRe.exec(text)) !== null) {
    const n = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isNaN(n)) numbers.add(n);
  }

  const plainRe = /(?<![\d.])(\d{1,3}(?:,\d{2,3})*(?:\.\d+)?|\d+(?:\.\d+)?)(?![\d.])/g;
  while ((m = plainRe.exec(text)) !== null) {
    const n = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isNaN(n) && n >= 10) numbers.add(n);
  }

  return Array.from(numbers);
}

const NUMERIC_TOLERANCE = 0.15;

function numberMatches(a: number, b: number): boolean {
  if (a === b) return true;
  if (a === 0 || b === 0) return a === b;
  return Math.max(a, b) / Math.min(a, b) <= 1 + NUMERIC_TOLERANCE;
}

function numbersInText(text: string): number[] {
  const numbers = new Set<number>();
  const re = /(\d{1,3}(?:,\d{2,3})*(?:\.\d+)?|\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const n = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isNaN(n) && n !== 0) numbers.add(n);
  }
  return Array.from(numbers);
}

function collectQuantNumbers(ctx: QuantContext): number[] {
  const nums: number[] = [];
  if (ctx.quant) {
    nums.push(
      ctx.quant.last_price_inr,
      ctx.quant.return_1y_pct,
      ctx.quant.return_4w_pct,
      ctx.quant.return_12w_pct,
      ctx.quant.volatility_annualized_pct,
      ctx.quant.beta_vs_nsei,
      ctx.quant.sharpe_1y,
      ctx.quant.max_drawdown_1y_pct,
      ctx.quant.quant_prior
    );
  }
  if (ctx.benchmark) {
    nums.push(ctx.benchmark.return_1y_pct, ctx.benchmark.volatility_annualized_pct, ctx.benchmark.last_price);
  }
  if (ctx.approved_small_integers) {
    nums.push(...ctx.approved_small_integers);
  }
  return nums.filter((n) => Number.isFinite(n));
}

export interface ClaimVerification {
  ok: boolean;
  reason?: string;
}

function normalizeChunkId(id: string): string {
  let inner = id.trim();
  while (inner.startsWith('[')) inner = inner.slice(1);
  while (inner.endsWith(']')) inner = inner.slice(0, -1);
  return '[' + inner.trim() + ']';
}

function collapseWs(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export function verifyClaim(
  claim: AgentClaim,
  chunks: Map<string, Chunk>,
  quantContext: QuantContext
): ClaimVerification {
  const normalized = normalizeChunkId(claim.ref_id);
  const chunk = chunks.get(normalized);
  if (!chunk) {
    return { ok: false, reason: 'chunk_not_found' };
  }

  const quote = collapseWs(claim.quote);
  const sourceQuote = collapseWs(chunk.quote);
  if (!quote || !sourceQuote.includes(quote)) {
    return { ok: false, reason: 'quote_not_verbatim' };
  }

  const claimNums = extractSignificantNumbers(quote);
  if (claimNums.length > 0) {
    const chunkNums = numbersInText(sourceQuote);
    const quantNums = collectQuantNumbers(quantContext);

    for (const n of claimNums) {
      const inChunk = chunkNums.some((c) => numberMatches(n, c));
      const inQuant = quantNums.some((q) => numberMatches(n, q));
      if (!inChunk && !inQuant) {
        return { ok: false, reason: 'numeric_fidelity_' + n };
      }
    }
  }

  return { ok: true };
}

export interface RemovedClaim {
  claim: AgentClaim;
  reason: string;
}

export interface StripResult {
  verified: AgentClaim[];
  removed: RemovedClaim[];
}

export function stripInvalidClaims(
  claims: AgentClaim[],
  chunks: Map<string, Chunk>,
  quantContext: QuantContext
): StripResult {
  const verified: AgentClaim[] = [];
  const removed: RemovedClaim[] = [];
  for (const claim of claims) {
    const result = verifyClaim(claim, chunks, quantContext);
    if (result.ok) verified.push(claim);
    else removed.push({ claim, reason: result.reason ?? 'unknown' });
  }
  return { verified, removed };
}

export function hydrateCitations(
  claims: AgentClaim[],
  chunks: Map<string, Chunk>
): Citation[] {
  const out: Citation[] = [];
  for (const claim of claims) {
    const chunk = chunks.get(normalizeChunkId(claim.ref_id));
    if (!chunk) continue;
    out.push({
      ref_id: chunk.chunk_id,
      quote: claim.quote.trim(),
      source_tier: chunk.source_tier,
      as_of_ist: chunk.as_of_ist,
      url: chunk.url,
    });
  }
  return out;
}

const PROHIBITED_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bguaranteed?\s+(?:returns?|profits?|gains?|outcomes?)\b/gi, label: 'guaranteed_returns' },
  { pattern: /\bsure[- ]?shot\b/gi, label: 'sure_shot' },
  { pattern: /\brisk[- ]free\s+(?:returns?|profits?|investments?)\b/gi, label: 'risk_free_returns' },
  { pattern: /\bbuy\s+immediately\b/gi, label: 'buy_immediately' },
  { pattern: /\bsell\s+immediately\b/gi, label: 'sell_immediately' },
  { pattern: /\binvestment\s+advice\b/gi, label: 'investment_advice' },
  { pattern: /\b(?:you|investors?)\s+should\s+(?:definitely\s+)?(?:buy|sell)\b/gi, label: 'advisory_you_should' },
  { pattern: /\bassured\s+(?:returns?|profits?|gains?)\b/gi, label: 'assured_returns' },
  { pattern: /\bdouble\s+your\s+(?:money|investment)\b/gi, label: 'double_money' },
  { pattern: /\bmultibagger\s+guaranteed\b/gi, label: 'guaranteed_multibagger' },
  { pattern: /\b100\s*%\s*(?:guaranteed|safe|sure|profit)\b/gi, label: 'hundred_percent_guarantee' },
];

export interface LintResult {
  clean: boolean;
  violations: string[];
  stripped_text: string;
}

export function lintCompliance(text: string): LintResult {
  const violations: string[] = [];
  let stripped = text;
  for (const { pattern, label } of PROHIBITED_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      violations.push(label);
      pattern.lastIndex = 0;
      stripped = stripped.replace(pattern, '');
    }
  }
  stripped = stripped.replace(/\s{2,}/g, ' ').trim();
  return { clean: violations.length === 0, violations, stripped_text: stripped };
}

export interface VerifiedForecast {
  forecast: Forecast;
  removed_claims: RemovedClaim[];
  compliance_violations: string[];
  hydrated_citation_count: number;
  all_citations_valid: boolean;
}

export function verifyAndHydrate(
  verdict: JudgeVerdict,
  ticker: string,
  sector: string,
  chunks: Map<string, Chunk>,
  quantContext: QuantContext,
  asOfIst: string,
  marketStatus: Forecast['market_status'],
  mediaSentiment: Forecast['media_sentiment'],
  socialNoiseFlag: Forecast['social_noise_flag']
): VerifiedForecast {
  const { verified, removed } = stripInvalidClaims(verdict.citations, chunks, quantContext);
  const hydrated = hydrateCitations(verified, chunks);

  const lints: { violations: string[]; text: string }[] = [];
  const summary = applyLinter(verdict.thesis_summary, lints);
  const plain = applyLinter(verdict.plain_language_summary, lints);
  const downside = applyLinter(verdict.downside_risk, lints);
  const allViolations = Array.from(new Set(lints.flatMap((l) => l.violations)));

  const forecast: Forecast = {
    ticker: ticker as any,
    sector: sector as any,
    as_of_ist: asOfIst,
    market_status: marketStatus,
    horizon_weeks: 4,
    benchmark: '^NSEI',
    direction: verdict.direction,
    probability_beat_index: verdict.probability_beat_index,
    quant_prior: quantContext.quant?.quant_prior ?? 0.5,
    qualitative_delta: verdict.qualitative_delta,
    evidence_status: verdict.evidence_status,
    media_sentiment: mediaSentiment,
    social_noise_flag: socialNoiseFlag,
    thesis_summary: summary,
    plain_language_summary: plain,
    downside_risk: downside,
    citations: hydrated,
  };

  const allValid = hydrated.length > 0 || verdict.evidence_status !== 'VERIFIED';

  return {
    forecast,
    removed_claims: removed,
    compliance_violations: allViolations,
    hydrated_citation_count: hydrated.length,
    all_citations_valid: allValid,
  };
}

function applyLinter(text: string, log: { violations: string[]; text: string }[]): string {
  const result = lintCompliance(text);
  log.push({ violations: result.violations, text: result.stripped_text });
  return result.stripped_text;
}