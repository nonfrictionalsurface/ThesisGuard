# 14 — API & Deployment Specification

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Engineering: Design & Cost (10% Weight)

---

## 1. Serverless Architecture

ThesisGuard is deployed on **Vercel's Free Tier** using Next.js 15 App Router. It utilizes pure Node.js serverless functions for the API routes to access `fs` (read-only) for chunk retrieval. The entire system operates at **$0.00** runtime cost.

All API routes enforce:

```ts
export const runtime = 'nodejs';
export const maxDuration = 60;
```

## 2. Endpoint Contracts

### `POST /api/shock` (Live Market Shock Engine)
* **Purpose:** Stateless live-judging endpoint. Processes injected news, runs the manipulation firewall, recalculates probabilities (1-hop Macro Fast-Path or 3-hop Single-Stock re-debate), rebalances the paper portfolio against persisted `quant[]` volatilities and the `1.0%` no-trade band lock, and returns a Before/After diff.
* **Guards:** `25 KB` payload limit, mismatch-only `Origin` validation (allows `curl`/Postman), and a process-wide 40-RPM NVIDIA NIM token bucket (`src/lib/nim.ts`). Out-of-watchlist `.NS` symbols are rejected with HTTP `400` and routed to `/sandbox`.
* **Latency Bounds:** `≤ 3s` (Quarantined), `≤ 18s` (Single-Stock), `≤ 10s` (1-hop Macro Fast-Path).
* **State:** **0 disk writes.** Operates entirely in memory against the immutable `data/processed/` baseline.

### `GET /api/chunks/[ticker]` (Citation Drawer)
* **Purpose:** Serves the verbatim Tier-1 filing text (`data/processed/chunks/<TICKER>.json`) to the UI citation drawer on demand.
* **Guards:** Strict static allowlist check against `WATCHLIST_TICKERS`.
* **Path Traversal:** `if (!WATCHLIST_TICKERS.has(ticker)) return NextResponse.json({ error: 'Unknown watchlist ticker' }, { status: 404 });`. Path-traversal probes (such as `..%2Fportfolio`) return HTTP `404`.

### `POST /api/refresh` (Live `^NSEI` Benchmark Refresh)
* **Purpose:** Fetches live/last-close `^NSEI` benchmark metrics via `computeBenchmarkQuant()` using a 5-minute bucketed in-memory TTL cache and request coalescing (`api_calls: 0`, dynamic `data_mode` reflecting NSE market hours).
* **Resilience:** Retries transient Yahoo errors (`429`, timeouts, socket resets) up to 5 attempts with jittered backoff before returning HTTP `500` if upstream remains unreachable.

### `POST /api/ticker` (Ad-Hoc `.NS` Sandbox)
* **Purpose:** Evaluates out-of-watchlist `.NS` tickers on demand (`NSE_TICKER_REGEX` validated).
* **Isolation:** Computes deterministic 1-year Yahoo Finance `adjclose` metrics benchmarked against `^NSEI` (`0` LLM calls, `0` RSS calls). It **cannot** mutate the core ₹10,00,000 portfolio and returns `status: "INSUFFICIENT_VERIFIED_EVIDENCE"` with base-rate pull (`0.45 - 0.55`).

## 3. Live Market Shock Request Flow

```mermaid
sequenceDiagram
    autonumber
    participant UI as Browser (Shock Console)
    participant API as POST /api/shock
    participant San as Sanitizer (Stage 1-3)
    participant NIM as NVIDIA NIM (Live Mode)
    participant Port as Portfolio Engine
    
    UI->>API: { content: "RBI hikes rates 50bps" }
    API->>API: Guard payload (<= 25KB, valid JSON, Origin)
    API->>San: Scan content
    
    alt is Malicious (Prompt Injection / Rumour)
        San-->>API: { clean: false, threat_category: "UNVERIFIED_RUMOUR" }
        API-->>UI: 200 OK { security_verdict: "QUARANTINED", weight_drift_pct: 0 }
    else is Clean (Macro or Single-Stock)
        San-->>API: { clean: true, classified_tier: 1 }
        API->>NIM: Verify & Extract (Macro) OR Debate (Single-Stock)
        NIM-->>API: { credible: true, magnitude_bps: 50 }
        API->>Port: Rebalance portfolio with new probabilities
        Port-->>API: New Holdings & Reconciled Trade Log
        API-->>UI: 200 OK { security_verdict: "ACCEPTED_REBALANCED", diffs: [...] }
    end
```

## 4. Vercel Deployment Setup

1. **Repository:** Public GitHub repo connected to Vercel (`main` branch).
2. **Environment Variables:**
   * `NVIDIA_API_KEY`: Required. Server-side only; strictly never exposed to the client bundle.
3. **Build Settings:** Framework preset: `Next.js`. Build command: `npm run build`.
4. **File Tracing:** `next.config.ts` includes `outputFileTracingIncludes: { '/**/*': ['./data/processed/**/*'] }` to ensure the JSON baseline and chunk store are bundled into serverless functions.

## 5. Live Telemetry Envelope

To prove the `$0.00` cost constraint, every API response includes a telemetry envelope surfaced in the dashboard footer:

```json
{
  "models_invoked": ["nvidia/nemotron-3.5-bolt-e4b"],
  "api_calls": 1,
  "latency_ms": 530,
  "fallback_triggered": false,
  "data_mode": "LIVE_DELAYED",
  "estimated_cost_usd": 0
}
```