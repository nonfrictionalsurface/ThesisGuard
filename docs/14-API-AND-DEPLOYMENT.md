

# 14 — API & Deployment Specification

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Engineering: Design & Cost (10% Weight)

---

## 1. Serverless Architecture

ThesisGuard is deployed on **Vercel's Free Tier** using Next.js 15 App Router. It utilizes pure Node.js serverless functions for the API routes to access `fs` (read-only) for chunk retrieval. The entire system operates at **$0.00** runtime cost.

All API routes enforce:
    export const runtime = 'nodejs';
    export const maxDuration = 60;

## 2. Endpoint Contracts

### POST /api/shock (Live Market Shock Engine)
* **Purpose:** Stateless live-judging endpoint. Processes injected news, runs the manipulation firewall, recalculates probabilities (Macro or Single-Stock), rebalances the paper portfolio, and returns a Before/After diff.
* **Guards:** 25 KB payload limit, mismatch-only Origin validation (allows curl/Postman), per-instance IP rate limiting.
* **Latency Bounds:** ≤ 3s (Quarantined), ≤ 18s (Single-Stock), ≤ 25s (Macro).
* **State:** **0 disk writes.** Operates entirely in memory.

### GET /api/chunks/[ticker] (Citation Drawer)
* **Purpose:** Serves the verbatim Tier-1 filing text to the UI citation drawer.
* **Guards:** Strict static allowlist check against WATCHLIST_TICKERS.
* **Path Traversal:** if (!WATCHLIST_TICKERS.has(ticker)) throw 404;. It is impossible to read ../.env.

### POST /api/refresh (Live Quote Fetcher)
* **Purpose:** TTL-cached (5 mins) live Yahoo Finance quote refresh to update the UI price cards.
* **Resilience:** If Yahoo returns 429 or times out, it serves the cached baseline snapshot from data/processed/ with a "Cached" badge.

### POST /api/ticker (Ad-Hoc Sandbox)
* **Purpose:** Evaluates out-of-watchlist .NS tickers on demand.
* **Isolation:** Uses only live Yahoo fundamentals + deduplicated Tier-3 RSS. It **cannot** mutate the core ₹10L portfolio. Applies base-rate pull (0.45 - 0.55) due to lack of deep filing chunks.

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
    API->>API: Guard payload (< 25KB, valid JSON)
    API->>San: Scan content
    
    alt is Malicious (Prompt Injection / Rumour)
        San-->>API: { clean: false, threat: "UNVERIFIED_RUMOUR" }
        API-->>UI: 200 OK { verdict: "QUARANTINED", weight_drift: 0 }
    else is Clean (Macro or Single-Stock)
        San-->>API: { clean: true, tier: 1 }
        API->>NIM: Verify & Extract (Macro) OR Debate (Single-Stock)
        NIM-->>API: { credible: true, magnitude_bps: 50 }
        API->>Port: Rebalance portfolio with new probabilities
        Port-->>API: New Holdings & Trade Log
        API-->>UI: 200 OK { verdict: "ACCEPTED_REBALANCED", diffs: [...] }
    end
```

## 4. Vercel Deployment Setup

1. **Repository:** Public GitHub repo connected to Vercel.
2. **Environment Variables:**
   * NVIDIA_API_KEY: Required. Server-side only; strictly never exposed to the client bundle.
3. **Build Settings:** Framework preset: Next.js. Build command: npm run build.
4. **File Tracing:** next.config.ts includes outputFileTracingIncludes: { '/api/**/*': ['./data/processed/**/*'] } to ensure the JSON chunk store is bundled into the serverless functions.

## 5. Live Telemetry Envelope

To prove the $0.00 cost constraint, every API response includes a telemetry envelope surfaced in the dashboard footer:

    {
      "models_invoked": ["nvidia/nemotron-3.5-bolt-e4b"],
      "api_calls": 4,
      "latency_ms": 8420,
      "fallback_triggered": false,
      "data_mode": "LIVE_DELAYED",
      "estimated_cost_usd": 0.00
    }

