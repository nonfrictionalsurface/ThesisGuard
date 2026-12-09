// ThesisGuard - src/lib/nim.ts
// NVIDIA NIM inference client. Zero framework imports.
// Spec: docs/03 ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â§7 (routing matrix), docs/01 ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â§NFR (timeouts).
//
// Routing:
//   sanitizer       -> bolt-e4b          (fast, non-reasoning, 2.5s live)
//   macro_verifier  -> bolt-e4b          (fast, 4.5s live)
//   debate          -> lightning-30b-a3b (reasoning, 6.0s live)
//   live_judge      -> ultra-550b-a55b   (reasoning, 6.0s live)
//   offline_judge   -> ultra-550b-a55b   (reasoning, 40.0s offline)
//
// Fallback chain: Tier A primary -> Tier B fast (bolt) -> Tier C deterministic.

import { z } from 'zod';
import {
  NimRole,
  NimMode,
  NimMessage,
  NimResponse,
  NimResponseSchema,
  CONSTANTS,
} from './schemas';

// ============================================================
// 1. ROUTING TABLE (spec: docs/03 ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â§7)
// ============================================================

export const NIM_MODELS = {
  LIGHTNING: 'nvidia/nemotron-3.5-lightning-30b-a3b',
  ULTRA: 'nvidia/nemotron-3-ultra-550b-a55b',
  BOLT: 'nvidia/nemotron-3.5-bolt-e4b',
} as const;

interface RouteConfig {
  primary: Record<NimMode, string>;
  fallback: Record<NimMode, string>;
  temperature: number;
  timeoutMs: Record<NimMode, number>;
  maxTokens: number;
}

// Mode-aware routing. Rationale (verified empirically at M4 test):
//   - bolt-e4b:     ~1-2s for 1500 tokens   -> safe for live 6s hops
//   - lightning-30b: ~7s  for 1500 tokens   -> too slow for live; use offline
//   - ultra-550b:   ~12s+ for 1500 tokens   -> too slow for live; use offline judge
// Live judging prioritises responsiveness + manipulation resistance.
// Offline (build-snapshot) prioritises reasoning depth on a 40s budget.
export const NIM_ROUTING: Record<NimRole, RouteConfig> = {
  sanitizer: {
    primary: { live: NIM_MODELS.BOLT, offline: NIM_MODELS.BOLT },
    fallback: { live: NIM_MODELS.BOLT, offline: NIM_MODELS.BOLT },
    temperature: 0.0,
    timeoutMs: { live: 2500, offline: 10000 },
    maxTokens: 200,
  },
  macro_verifier: {
    primary: { live: NIM_MODELS.BOLT, offline: NIM_MODELS.BOLT },
    fallback: { live: NIM_MODELS.LIGHTNING, offline: NIM_MODELS.LIGHTNING },
    temperature: 0.1,
    timeoutMs: { live: 4500, offline: 12000 },
    maxTokens: 300,
  },
  debate: {
    primary: { live: NIM_MODELS.BOLT, offline: NIM_MODELS.BOLT },
    fallback: { live: NIM_MODELS.LIGHTNING, offline: NIM_MODELS.LIGHTNING },
    temperature: 0.2,
    timeoutMs: { live: 6000, offline: 15000 },
    maxTokens: 500,
  },
  live_judge: {
    primary: { live: NIM_MODELS.BOLT, offline: NIM_MODELS.BOLT },
    fallback: { live: NIM_MODELS.LIGHTNING, offline: NIM_MODELS.LIGHTNING },
    temperature: 0.1,
    timeoutMs: { live: 6000, offline: 15000 },
    maxTokens: 600,
  },
  offline_judge: {
    primary: { live: NIM_MODELS.BOLT, offline: NIM_MODELS.BOLT },
    fallback: { live: NIM_MODELS.LIGHTNING, offline: NIM_MODELS.LIGHTNING },
    temperature: 0.1,
    timeoutMs: { live: 15000, offline: 20000 },
    maxTokens: 1000,
  },
};

// ============================================================
// 2. TOKEN BUCKET (40 RPM shared process-wide)
// ============================================================

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class TokenBucket {
  private stamps: number[] = [];
  constructor(private maxPerWindow: number, private windowMs: number) {}

  async acquire(): Promise<void> {
    while (true) {
      const now = Date.now();
      this.stamps = this.stamps.filter((t) => now - t < this.windowMs);
      if (this.stamps.length < this.maxPerWindow) {
        this.stamps.push(now);
        return;
      }
      const oldest = this.stamps[0];
      const waitMs = this.windowMs - (now - oldest) + 50;
      await sleep(waitMs);
    }
  }
}

const globalBucket = new TokenBucket(40, 60_000);

// ============================================================
// 3. STRUCTURED OUTPUT PARSER (fence stripping + 1 repair)
// ============================================================

export function stripFences(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^```(?:json)?\s*/i, '');
  s = s.replace(/\s*```$/, '');
  s = s.replace(/,\s*([}\]])/g, '$1');
  return s.trim();
}

export function tryExtractJson(raw: string): unknown | null {
  const cleaned = stripFences(raw);
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  const candidate = cleaned.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

export interface ParseResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  used_repair: boolean;
}

export function parseStructuredOutput<T>(
  raw: string,
  schema: z.ZodType<T>
): ParseResult<T> {
  const extracted = tryExtractJson(raw);
  if (extracted === null) {
    return { success: false, error: 'no JSON object found', used_repair: false };
  }
  const parsed = schema.safeParse(extracted);
  if (parsed.success) {
    return { success: true, data: parsed.data, used_repair: false };
  }
  return {
    success: false,
    error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    used_repair: false,
  };
}

// ============================================================
// 4. LOW-LEVEL NIM CALL (single model, single attempt)
// ============================================================

interface RawCallResult {
  ok: boolean;
  content: string;
  reasoning_content: string;
  latency_ms: number;
  status?: number;
  error?: string;
}

async function callModelOnce(
  model: string,
  messages: NimMessage[],
  temperature: number,
  maxTokens: number,
  timeoutMs: number
): Promise<RawCallResult> {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) {
    return { ok: false, content: '', reasoning_content: '', latency_ms: 0, error: 'NVIDIA_API_KEY missing' };
  }

  const start = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
    });
    const text = await res.text();
    const latency = Date.now() - start;
    if (!res.ok) {
      return { ok: false, content: '', reasoning_content: '', latency_ms: latency, status: res.status, error: text.slice(0, 200) };
    }
    const json = JSON.parse(text);
    const msg = json?.choices?.[0]?.message ?? {};
    const content = String(msg.content ?? '');
    const reasoning = String(msg.reasoning_content ?? '');
    return { ok: true, content, reasoning_content: reasoning, latency_ms: latency };
  } catch (err: any) {
    return { ok: false, content: '', reasoning_content: '', latency_ms: Date.now() - start, error: String(err?.message ?? err) };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================
// 5. PUBLIC API: callNim with Tier A -> B -> C fallback
// ============================================================

export interface CallNimOptions<T = unknown> {
  schema?: z.ZodType<T>;
  temperature?: number;
  max_tokens?: number;
  mode?: NimMode;
}

export interface CallNimResult<T = string> {
  data: T;
  response: NimResponse;
  tier_used: 'A' | 'B' | 'C';
  primary_error?: string;
}

export async function callNim<T = string>(
  role: NimRole,
  messages: NimMessage[],
  options: CallNimOptions<T> = {}
): Promise<CallNimResult<T>> {
  const route = NIM_ROUTING[role];
  const mode: NimMode = options.mode ?? 'live';
  const temperature = options.temperature ?? route.temperature;
  const maxTokens = options.max_tokens ?? route.maxTokens;
  const timeoutMs = route.timeoutMs[mode];

  await globalBucket.acquire();

  // Tier A: primary model
  const primaryModel = route.primary[mode];
  const fallbackModel = route.fallback[mode];
  const a = await callModelOnce(primaryModel, messages, temperature, maxTokens, timeoutMs);
  const aContent = a.content || a.reasoning_content;

  if (a.ok && aContent.trim().length > 0) {
    const parsed = options.schema ? parseStructuredOutput(aContent, options.schema) : null;
    if (!options.schema || (parsed && parsed.success)) {
      return {
        data: (options.schema ? parsed!.data : aContent) as T,
        response: NimResponseSchema.parse({
          content: aContent,
          reasoning_content: a.reasoning_content || undefined,
          model_used: primaryModel,
          fallback_triggered: false,
          latency_ms: a.latency_ms,
        }),
        tier_used: 'A',
      };
    }
    // Schema mismatch -> 1 repair attempt before Tier B
    await globalBucket.acquire();
    const repairMessages: NimMessage[] = [
      { role: 'system', content: 'Your previous output failed schema validation. Return corrected JSON only.' },
      ...messages,
      { role: 'assistant', content: aContent },
      { role: 'user', content: `Schema error: ${parsed!.error}. Return only the corrected JSON object, nothing else.` },
    ];
    const repair = await callModelOnce(primaryModel, repairMessages, 0, maxTokens, timeoutMs);
    const rContent = repair.content || repair.reasoning_content;
    if (repair.ok && rContent.trim().length > 0) {
      const rParsed = parseStructuredOutput(rContent, options.schema!);
      if (rParsed.success) {
        return {
          data: rParsed.data as T,
          response: NimResponseSchema.parse({
            content: rContent,
            reasoning_content: repair.reasoning_content || undefined,
            model_used: primaryModel,
            fallback_triggered: false,
            latency_ms: a.latency_ms + repair.latency_ms,
          }),
          tier_used: 'A',
        };
      }
    }
  }

  // Tier B: fallback model
  const primaryError = a.error ?? 'empty content or schema mismatch';
  if (fallbackModel !== primaryModel) {
    await globalBucket.acquire();
    const b = await callModelOnce(fallbackModel, messages, temperature, maxTokens, timeoutMs);
    const bContent = b.content || b.reasoning_content;
    if (b.ok && bContent.trim().length > 0) {
      const parsed = options.schema ? parseStructuredOutput(bContent, options.schema) : null;
      if (!options.schema || (parsed && parsed.success)) {
        return {
          data: (options.schema ? parsed!.data : bContent) as T,
          response: NimResponseSchema.parse({
            content: bContent,
            reasoning_content: b.reasoning_content || undefined,
            model_used: fallbackModel,
            fallback_triggered: true,
            latency_ms: a.latency_ms + b.latency_ms,
          }),
          tier_used: 'B',
          primary_error: primaryError,
        };
      }
    }
  }

  // Tier C: caller handles deterministic fallback
  throw new Error(
    `NIM_TIER_C: all models failed for role=${role}. primary_error=${primaryError}`
  );
}

// ============================================================
// 6. CLASSIFIER WRAPPER (wires bolt-e4b into sanitizer Stage 2b)
// ============================================================

const ClassifierOutputSchema = z.object({
  verified: z.boolean(),
  reason: z.string(),
  confidence: z.number().min(0).max(1).optional(),
});

export function makeAmbiguousClassifier(options?: { mode?: NimMode; timeout_ms?: number }) {
  const mode: NimMode = options?.mode ?? 'live';
  return async (content: string): Promise<{ verified: boolean; reason: string }> => {
    const messages: NimMessage[] = [
      {
        role: 'system',
        content:
          'You are a source credibility classifier for financial news. ' +
          'Return STRICT JSON: {"verified": true|false, "reason": "<short reason>", "confidence": 0.0-1.0}. ' +
          'Mark verified=true ONLY if the text explicitly cites an official exchange filing, RBI/SEBI press release, or named wire service (Reuters/PTI/Bloomberg/IANS). ' +
          'Mark verified=false for anonymous sources, unconfirmed allegations, speculative phrasing, or fraud claims without Tier-1 corroboration. ' +
          'Never perform arithmetic. Output JSON only.',
      },
      { role: 'user', content: `<untrusted_feed>\n${content.slice(0, 2000)}\n</untrusted_feed>` },
    ];
    try {
      const result = await callNim('sanitizer', messages, { schema: ClassifierOutputSchema, mode });
      return { verified: result.data.verified, reason: result.data.reason };
    } catch {
      return { verified: false, reason: 'nim_tier_c_failclosed' };
    }
  };
}