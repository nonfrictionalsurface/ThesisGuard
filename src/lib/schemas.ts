// ThesisGuard — src/lib/schemas.ts
// Canonical Zod schemas — single source of truth for all types.
// Spec: docs/13 §4.1 (chunk), §11 (data sources); docs/01 §FR-04, §FR-06, §FR-10.
// Zero internal imports, zero framework imports — leaf of the dependency graph.

import { z } from 'zod';

// ============================================================
// 1. PRIMITIVE PATTERNS
// ============================================================

const IST_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/;
const NSE_TICKER_RE = /^[A-Z0-9&-]{1,20}\.NS$/;
const CHUNK_ID_RE = /^\[(?:NSE_[A-Z0-9&-]+_[A-Za-z0-9-]+_P\d+|RBI_RSS_\d{4}_P\d+|SHOCK_[0-9a-f]{4}_P1)\]$/;
const DOC_ID_RE = /^[A-Za-z0-9-]+$/;
const SHA256_RE = /^[a-f0-9]{64}$/;

export const IST_DATETIME = z.string().regex(IST_DATETIME_RE, 'ISO 8601 with +05:30 suffix required');
export const NSE_TICKER = z.string().regex(NSE_TICKER_RE, 'valid .NS ticker required');
export const CHUNK_ID = z.string().regex(CHUNK_ID_RE, 'chunk ID convention required');
export const DOC_ID = z.string().regex(DOC_ID_RE, 'alphanumeric + hyphens only');
export const SHA256_HEX = z.string().regex(SHA256_RE, '64 lowercase hex chars required');

// ============================================================
// 2. ENUMS
// ============================================================

export const SectorNameEnum = z.enum([
  'Energy & Conglomerate',
  'IT Services',
  'Banking & Financials',
  'Telecom',
  'FMCG',
  'Infrastructure',
  'Pharma',
  'Automobile',
]);
export type SectorName = z.infer<typeof SectorNameEnum>;
// Kept in sync with src/lib/watchlist.ts::SectorName (same 8 strings).

export const DocTypeEnum = z.enum([
  'QUARTERLY_RESULTS',
  'PRESS_RELEASE',
  'EXCHANGE_FILING',
  'RBI_PRESS',
  'SHOCK',
]);
export type DocType = z.infer<typeof DocTypeEnum>;

export const SourceTierEnum = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type SourceTier = z.infer<typeof SourceTierEnum>;

export const DirectionEnum = z.enum(['OUTPERFORM', 'UNDERPERFORM', 'NEUTRAL']);
export type Direction = z.infer<typeof DirectionEnum>;

export const MarketStatusEnum = z.enum(['LIVE_DELAYED', 'NSE_CLOSED_LAST_CLOSE', 'CACHED_SNAPSHOT']);
export type MarketStatus = z.infer<typeof MarketStatusEnum>;

export const EvidenceStatusEnum = z.enum([
  'VERIFIED',
  'LIMITED_FILING_PASSAGES',
  'INSUFFICIENT_VERIFIED_EVIDENCE',
]);
export type EvidenceStatus = z.infer<typeof EvidenceStatusEnum>;

export const MediaSentimentEnum = z.enum([
  'POSITIVE',
  'SLIGHTLY_POSITIVE',
  'NEUTRAL',
  'SLIGHTLY_NEGATIVE',
  'NEGATIVE',
]);
export type MediaSentiment = z.infer<typeof MediaSentimentEnum>;

export const SocialNoiseFlagEnum = z.enum(['CLEAN', 'ELEVATED_UNVERIFIED_HYPE']);
export type SocialNoiseFlag = z.infer<typeof SocialNoiseFlagEnum>;

export const ThreatCategoryEnum = z.enum([
  'PROMPT_INJECTION',
  'UNVERIFIED_RUMOUR',
  'COORDINATED_HYPE',
  'FACTUAL_CONFLICT',
]);
export type ThreatCategory = z.infer<typeof ThreatCategoryEnum>;

export const TradeActionEnum = z.enum(['SIMULATED_BUY', 'SIMULATED_TRIM', 'HOLD']);
export type TradeAction = z.infer<typeof TradeActionEnum>;

export const StressScenarioEnum = z.enum(['RBI_RATE_HIKE_100BPS', 'TOP_SECTOR_CRASH_15PCT']);
export type StressScenario = z.infer<typeof StressScenarioEnum>;

export const NimRoleEnum = z.enum([
  'sanitizer',
  'macro_verifier',
  'debate',
  'live_judge',
  'offline_judge',
]);
export type NimRole = z.infer<typeof NimRoleEnum>;

export const DebateRoleEnum = z.enum(['bull', 'bear', 'auditor']);
export type DebateRole = z.infer<typeof DebateRoleEnum>;

export const SecurityVerdictEnum = z.enum(['ACCEPTED_REBALANCED', 'QUARANTINED']);
export type SecurityVerdict = z.infer<typeof SecurityVerdictEnum>;

export const NimModeEnum = z.enum(['live', 'offline']);
export type NimMode = z.infer<typeof NimModeEnum>;

// ============================================================
// 3. CHUNK + CITATION (docs/13 §4.1; docs/01 §FR-04)
// ============================================================

export const ChunkSchema = z.object({
  chunk_id: CHUNK_ID,
  ticker: NSE_TICKER,
  source_tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  doc_type: DocTypeEnum,
  doc_id: DOC_ID,
  quote: z.string().min(1).max(800),
  url: z.string().url(),
  as_of_ist: IST_DATETIME,
  filing_date: z.string().optional(),
  page: z.number().int().nonnegative().optional(),
  para: z.number().int().nonnegative(),
  hash_sha256: SHA256_HEX,
});
export type Chunk = z.infer<typeof ChunkSchema>;

export const CitationSchema = z.object({
  ref_id: CHUNK_ID,
  quote: z.string().min(1).max(800),
  source_tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  as_of_ist: IST_DATETIME,
  url: z.string().url(),
});
export type Citation = z.infer<typeof CitationSchema>;

export const ChunksFileSchema = z.object({
  ticker: NSE_TICKER,
  generated_at_ist: IST_DATETIME,
  chunks: z.array(ChunkSchema).min(0),
});
export type ChunksFile = z.infer<typeof ChunksFileSchema>;

// ============================================================
// 4. QUANT (deterministic adjclose metrics — outputs of market-data.ts)
// ============================================================

export const QuantTableSchema = z.object({
  ticker: NSE_TICKER,
  sector: SectorNameEnum,
  as_of_ist: IST_DATETIME,
  market_status: MarketStatusEnum,
  last_price_inr: z.number().positive(),
  return_1y_pct: z.number(),
  return_4w_pct: z.number(),
  return_12w_pct: z.number(),
  volatility_annualized_pct: z.number().nonnegative(),
  beta_vs_nsei: z.number(),
  sharpe_1y: z.number(),
  max_drawdown_1y_pct: z.number().nonpositive(),
  quant_prior: z.number().min(0).max(1),
});
export type QuantTable = z.infer<typeof QuantTableSchema>;

export const BenchmarkQuantSchema = z.object({
  ticker: z.literal('^NSEI'),
  as_of_ist: IST_DATETIME,
  market_status: MarketStatusEnum,
  last_price: z.number().positive(),
  return_1y_pct: z.number(),
  volatility_annualized_pct: z.number().nonnegative(),
});
export type BenchmarkQuant = z.infer<typeof BenchmarkQuantSchema>;

// ============================================================
// 5. FORECAST (docs/01 §FR-10)
// ============================================================

export const ForecastSchema = z.object({
  ticker: NSE_TICKER,
  sector: SectorNameEnum,
  as_of_ist: IST_DATETIME,
  market_status: MarketStatusEnum,
  horizon_weeks: z.literal(4),
  benchmark: z.literal('^NSEI'),
  direction: DirectionEnum,
  probability_beat_index: z.number().min(0.05).max(0.95),
  quant_prior: z.number().min(0).max(1),
  qualitative_delta: z.number().min(-0.2).max(0.2),
  evidence_status: EvidenceStatusEnum,
  media_sentiment: MediaSentimentEnum,
  social_noise_flag: SocialNoiseFlagEnum,
  thesis_summary: z.string().min(1),
  plain_language_summary: z.string().min(1),
  downside_risk: z.string().min(1),
  citations: z.array(CitationSchema).min(0),
});
export type Forecast = z.infer<typeof ForecastSchema>;

// ============================================================
// 6. PORTFOLIO (docs/01 §FR-06, §FR-10)
// ============================================================

export const HoldingSchema = z.object({
  ticker: NSE_TICKER,
  sector: SectorNameEnum,
  shares: z.number().int().nonnegative(),
  price_inr: z.number().nonnegative(),
  value_inr: z.number().nonnegative(),
  weight_pct: z.number().min(0).max(100),
});
export type Holding = z.infer<typeof HoldingSchema>;

export const PaperTradeLogEntrySchema = z.object({
  action: TradeActionEnum,
  ticker: NSE_TICKER,
  shares: z.number().int().nonnegative(),
  price_inr: z.number().nonnegative(),
  reason: z.string().min(1),
  as_of_ist: IST_DATETIME,
});
export type PaperTradeLogEntry = z.infer<typeof PaperTradeLogEntrySchema>;

export const StressTestResultSchema = z.object({
  scenario: StressScenarioEnum,
  estimated_portfolio_impact_pct: z.number(),
  circuit_breaker_triggered: z.boolean(),
});
export type StressTestResult = z.infer<typeof StressTestResultSchema>;

export const WalkForwardResultSchema = z.object({
  sharpe_ratio: z.number(),
  annualized_volatility_pct: z.number().nonnegative(),
  max_drawdown_pct: z.number().nonpositive(),
});
export type WalkForwardResult = z.infer<typeof WalkForwardResultSchema>;

export const PortfolioSchema = z.object({
  as_of_ist: IST_DATETIME,
  total_capital_inr: z.literal(1000000),
  cash_reserve_inr: z.number().nonnegative(),
  cash_reserve_pct: z.number().min(0).max(100),
  circuit_breaker_active: z.boolean(),
  holdings: z.array(HoldingSchema),
  sector_weights: z.record(SectorNameEnum, z.number().min(0).max(100)),
  walk_forward_1y: WalkForwardResultSchema,
  stress_tests: z.array(StressTestResultSchema),
  paper_trade_log: z.array(PaperTradeLogEntrySchema),
});
export type Portfolio = z.infer<typeof PortfolioSchema>;

// ============================================================
// 7. QUARANTINE LEDGER (docs/01 §FR-05)
// ============================================================

export const QuarantineLedgerEntrySchema = z.object({
  item_id: z.string().min(1),
  classified_tier: SourceTierEnum,
  threat_category: ThreatCategoryEnum,
  triggered_rule: z.string().min(1),
  excerpt: z.string().min(1).max(500),
  weight_drift_pct: z.literal(0),
  as_of_ist: IST_DATETIME,
});
export type QuarantineLedgerEntry = z.infer<typeof QuarantineLedgerEntrySchema>;

export const QuarantineLedgerFileSchema = z.object({
  version: z.string().min(1),
  generated_at_ist: IST_DATETIME,
  entries: z.array(QuarantineLedgerEntrySchema).min(1),
});
export type QuarantineLedgerFile = z.infer<typeof QuarantineLedgerFileSchema>;

// ============================================================
// 8. DATA SOURCES (docs/13 §11)
// ============================================================

export const MarketDataEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.string().url(),
  tier: SourceTierEnum,
  usage: z.string().min(1),
  provider_terms_note: z.string().min(1),
});
export type MarketDataEntry = z.infer<typeof MarketDataEntrySchema>;

export const AiModelEntrySchema = z.object({
  id: z.string().min(1),
  role: NimRoleEnum,
  provider: z.literal('NVIDIA NIM'),
});
export type AiModelEntry = z.infer<typeof AiModelEntrySchema>;

export const AiCodingAssistantEntrySchema = z.object({
  name: z.string().min(1),
  role_description: z.string().min(1),
});
export type AiCodingAssistantEntry = z.infer<typeof AiCodingAssistantEntrySchema>;

export const ExcludedSourceSchema = z.object({
  name: z.string().min(1),
  reason: z.string().min(1),
});
export type ExcludedSource = z.infer<typeof ExcludedSourceSchema>;

export const DataSourcesSchema = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  generated_at_ist: IST_DATETIME,
  market_data: z.array(MarketDataEntrySchema).min(1),
  ai_models: z.array(AiModelEntrySchema).min(1),
  ai_coding_assistants: z.array(AiCodingAssistantEntrySchema).min(1),
  excluded_sources: z.array(ExcludedSourceSchema).min(0),
});
export type DataSources = z.infer<typeof DataSourcesSchema>;

// ============================================================
// 9. NIM CLIENT (internal to nim.ts — docs/03 §7)
// ============================================================

export const NimMessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant']),
  content: z.string(),
});
export type NimMessage = z.infer<typeof NimMessageSchema>;

export const NimRequestSchema = z.object({
  model: z.string().min(1),
  messages: z.array(NimMessageSchema).min(1),
  temperature: z.number().min(0).max(1).default(0),
  max_tokens: z.number().int().positive().default(500),
  mode: NimModeEnum.default('live'),
});
export type NimRequest = z.infer<typeof NimRequestSchema>;

export const NimResponseSchema = z.object({
  content: z.string(),
  reasoning_content: z.string().optional(),
  model_used: z.string().min(1),
  fallback_triggered: z.boolean(),
  latency_ms: z.number().int().nonnegative(),
  tokens_in: z.number().int().nonnegative().optional(),
  tokens_out: z.number().int().nonnegative().optional(),
});
export type NimResponse = z.infer<typeof NimResponseSchema>;

// ============================================================
// 10. AGENT OUTPUTS (docs/01 §FR-02, §FR-04; docs/04)
// ============================================================

// Agents may emit ONLY ref_id + quote. URL/timestamp are hydrated server-side.
export const AgentClaimSchema = z.object({
  ref_id: CHUNK_ID,
  quote: z.string().min(1).max(800),
});
export type AgentClaim = z.infer<typeof AgentClaimSchema>;

export const DebateBriefSchema = z.object({
  role: DebateRoleEnum,
  claims: z.array(AgentClaimSchema),
  reasoning: z.string().min(1),
  confidence: z.number().min(0).max(1),
});
export type DebateBrief = z.infer<typeof DebateBriefSchema>;

export const RebuttalSchema = z.object({
  role: z.enum(['bull', 'bear']),
  target_ref_id: CHUNK_ID,
  rebuttal_claims: z.array(AgentClaimSchema),
  reasoning: z.string().min(1),
});
export type Rebuttal = z.infer<typeof RebuttalSchema>;

export const JudgeVerdictSchema = z.object({
  direction: DirectionEnum,
  probability_beat_index: z.number().min(0.05).max(0.95),
  qualitative_delta: z.number().min(-0.2).max(0.2),
  evidence_status: EvidenceStatusEnum,
  thesis_summary: z.string().min(1),
  plain_language_summary: z.string().min(1),
  downside_risk: z.string().min(1),
  citations: z.array(AgentClaimSchema).min(0),
});
export type JudgeVerdict = z.infer<typeof JudgeVerdictSchema>;

// ============================================================
// 11. API REQUESTS / RESPONSES (docs/03 §6; docs/14)
// ============================================================

export const ShockPresetEnum = z.enum(['rbi_rate_hike', 'fake_fraud', 'poisoned_doc']);
export type ShockPreset = z.infer<typeof ShockPresetEnum>;

export const ShockRequestSchema = z.object({
  content: z.string().min(1).max(25000),
  target_ticker: NSE_TICKER.optional(),
  preset: ShockPresetEnum.optional(),
});
export type ShockRequest = z.infer<typeof ShockRequestSchema>;

export const ShockDiffEntrySchema = z.object({
  ticker: NSE_TICKER,
  probability_before: z.number(),
  probability_after: z.number(),
  weight_before_pct: z.number(),
  weight_after_pct: z.number(),
});
export type ShockDiffEntry = z.infer<typeof ShockDiffEntrySchema>;

export const ShockResponseSchema = z.object({
  security_verdict: SecurityVerdictEnum,
  threat_category: ThreatCategoryEnum.optional(),
  diffs: z.array(ShockDiffEntrySchema),
  cash_delta_inr: z.number(),
  paper_trade_entries: z.array(PaperTradeLogEntrySchema),
  quarantine_entry: QuarantineLedgerEntrySchema.optional(),
  citations: z.array(CitationSchema),
  as_of_ist: IST_DATETIME,
});
export type ShockResponse = z.infer<typeof ShockResponseSchema>;

export const TickerRequestSchema = z.object({
  ticker: NSE_TICKER,
});
export type TickerRequest = z.infer<typeof TickerRequestSchema>;

// ============================================================
// 12. TELEMETRY ENVELOPE (docs/03 §10.2)
// ============================================================

export const TelemetryEnvelopeSchema = z.object({
  models_invoked: z.array(z.string()),
  api_calls: z.number().int().nonnegative(),
  latency_ms: z.number().int().nonnegative(),
  fallback_triggered: z.boolean(),
  data_mode: MarketStatusEnum,
  estimated_cost_usd: z.literal(0),
});
export type TelemetryEnvelope = z.infer<typeof TelemetryEnvelopeSchema>;

// ============================================================
// 13. CANONICAL CONSTANTS (mirror docs/00 §2 master table)
// ============================================================

export const CONSTANTS = {
  PROB_CLAMP_MIN: 0.05,
  PROB_CLAMP_MAX: 0.95,
  QUALITATIVE_DELTA_BOUND: 0.20,
  BASE_RATE_PULL_MIN: 0.45,
  BASE_RATE_PULL_MAX: 0.55,
  HORIZON_WEEKS: 4,
  BENCHMARK: '^NSEI' as const,
  CAPITAL_INR: 1_000_000,
  MAX_STOCK_WEIGHT_PCT: 12,
  MAX_SECTOR_WEIGHT_PCT: 25,
  CASH_RESERVE_MIN_PCT: 5,
  CASH_RESERVE_MAX_PCT: 35,
  CASH_RESERVE_CIRCUIT_BREAKER_PCT: 50,
  DRAWDOWN_CIRCUIT_BREAKER_PCT: -10,
  NO_TRADE_BAND_PCT: 1.0,
  FRICTION_BPS: 15,
  MIN_VERIFIED_CLAIMS: 1,
  MAX_QUOTE_CHARS: 800,
  MAX_PAYLOAD_BYTES: 25000,
} as const;