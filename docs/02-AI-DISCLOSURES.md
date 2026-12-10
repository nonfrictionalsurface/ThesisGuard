# 02 — AI Model, Assistant & Data Source Disclosures

* **Project:** ThesisGuard — Autonomous Multi-Agent Equity Research & Risk Desk
* **Repository:** [https://github.com/nonfrictionalsurface/ThesisGuard](https://github.com/nonfrictionalsurface/ThesisGuard)
* **Live Deployment:** [https://thesis-guard-gamma.vercel.app/](https://thesis-guard-gamma.vercel.app/)
* **Event:** PromptWaves x jsmyn.labs (9–10 December 2026)
* **Document Version:** 1.0 (Synced with `src/lib/nim.ts`, `data/processed/data-sources.json`, and `README.md`)
* **Status:** Mandatory Compliance Disclosure

---

## 1. Disclosure Policy & Single Source of Truth

Hackathon compliance requires transparent disclosure of every AI model, AI coding assistant, and external data source used during development and runtime. ThesisGuard keeps these disclosures synchronized across three locations:

* **`data/processed/data-sources.json`** — Machine-readable manifest validated automatically by `scripts/verify.ts` against `DataSourcesSchema`.
* **`README.md` (`AI Model and Data Disclosures`)** — Public summary visible directly on the GitHub repository landing page.
* **`docs/02-AI-DISCLOSURES.md` (this file)** — Full routing matrix, fallback behavior, excluded sources, and *Why / Why Not* rationale.

* **Why:** Separating the compact manifest (for automated verification and runtime attribution) from full rationale prose prevents bloating JSON baselines while keeping every judge-facing claim auditable.
* **Why Not (Hardcoded Prompt Claims or Undisclosed Models):** Hardcoding static model strings in API routes hides actual Tier-B failovers and creates discrepancies when routing tables change; ThesisGuard records the actual `model_used` returned by `callNim()` in every live response telemetry envelope.

---

## 2. Runtime LLM Models (NVIDIA NIM Free Tier)

All inference executes via the OpenAI-compatible NVIDIA NIM endpoint (`https://integrate.api.nvidia.com/v1/chat/completions`) using a server-side-only `NVIDIA_API_KEY` environment variable at **`$0.00`** runtime cost.

### 2.1 Mode-Aware Routing Matrix (`src/lib/nim.ts`)

| Pipeline Role | Primary Model (`live` & `offline`) | Tier-B Fallback (`live` & `offline`) | Temp | Live Timeout | Offline Timeout | Max Tokens |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **`sanitizer`** (Stage 2b ambiguous check) | `nvidia/nemotron-3.5-bolt-e4b` | None (retries not used; fails closed to `UNVERIFIED_RUMOUR`) | `0.0` | `2.5s` | `10.0s` | `200` |
| **`macro_verifier`** (Macro credibility & bps extraction) | `nvidia/nemotron-3.5-bolt-e4b` | `nvidia/nemotron-3.5-lightning-30b-a3b` | `0.1` | `4.5s` | `12.0s` | `300` |
| **`debate`** (Bull, Bear, Risk Auditor & Rebuttals) | `nvidia/nemotron-3.5-bolt-e4b` | `nvidia/nemotron-3.5-lightning-30b-a3b` | `0.2` | `6.0s` | `15.0s` | `500` |
| **`live_judge`** (Live single-stock shock verdict) | `nvidia/nemotron-3.5-bolt-e4b` | `nvidia/nemotron-3.5-lightning-30b-a3b` | `0.1` | `6.0s` | `15.0s` | `600` |
| **`offline_judge`** (Offline baseline snapshot verdict) | `nvidia/nemotron-3.5-bolt-e4b` | `nvidia/nemotron-3.5-lightning-30b-a3b` | `0.1` | `15.0s` | `20.0s` | `1000` |

### 2.2 Unrouted & Retired Model Identifiers

| Model ID | Status | Explanation |
| :--- | :--- | :--- |
| `nvidia/nemotron-3-ultra-550b-a55b` | Defined in `NIM_MODELS`, **unrouted** | Retained as a reference constant in `src/lib/nim.ts` but not assigned to any active role in `NIM_ROUTING` because ~12s+ per-call latency exceeded live-hop budgets. |
| `deepseek-ai/deepseek-v4.1-flash` | **Not used** | Referenced in early Round 1 draft specs before standardizing exclusively on NVIDIA Nemotron models; absent from `src/lib/nim.ts` and never invoked at runtime. |

### 2.3 Governance, Repair & Fallback Chain

```mermaid
flowchart LR
    REQ["callNim(role, messages, mode)"] --> TB["Process-Wide Token Bucket<br/>(40 RPM / 60,000 ms)"]
    TB --> A["Tier A: bolt-e4b<br/>(Role Timeout via AbortController)"]
    A -- "Valid Zod JSON" --> OUTA["Return Data<br/>fallback_triggered: false"]
    A -- "Schema Mismatch" --> REP["Max 1 Repair Pass<br/>(temp = 0.0, Zod error fed back)"]
    REP -- "Valid Zod JSON" --> OUTA
    A -- "Timeout / HTTP Error" --> B["Tier B: lightning-30b-a3b<br/>(When fallback !== primary)"]
    REP -- "Still Invalid" --> B
    B -- "Valid Zod JSON" --> OUTB["Return Data<br/>fallback_triggered: true"]
    B -- "Failed / Timed Out" --> C["Tier C: Deterministic Fallback<br/>(Sanitizer & Macro Fail Closed;<br/>Judge Defaults to Quant Prior)"]
```

* **Why (`bolt-e4b` as Primary Across All 5 Roles):** Empirical testing showed `nvidia/nemotron-3.5-bolt-e4b` returns structured responses in ~1–2 seconds, keeping live `/api/shock` macro checks around ~0.5–2s and 3-hop single-stock re-debates well inside Vercel's `maxDuration = 60` ceiling without hitting serverless timeouts.
* **Why Not (Reasoning Models on the Primary Live Path):** `lightning-30b-a3b` (~7s per 1,500 tokens) and `ultra-550b-a55b` (~12s+ per 1,500 tokens) routinely tripped the `6.0s` live-hop abort ceiling on multi-agent debate prompts. Keeping `lightning-30b-a3b` strictly as Tier-B fallback protects availability without sacrificing responsiveness.
* **Why Not (Retrying `sanitizer` Stage 2b):** Ambiguous credibility checks must stay bounded so quarantined shocks finish within the `<= 3.0s` SLA. When `bolt-e4b` times out or returns invalid JSON at `2.5s`, Stage 2b fails closed immediately to `UNVERIFIED_RUMOUR` with `0%` weight drift.

---

## 3. What AI Is Prohibited From Doing

Strict architectural boundaries limit LLMs to evidence synthesis, credibility triage of ambiguous text, and qualitative reasoning:

* **Zero Arithmetic:** Returns, volatilities, betas, Sharpe ratios, max drawdowns, `quant_prior`, final clamped probabilities, portfolio weights, whole-share counts, and stress-test impacts are computed strictly in deterministic TypeScript (`src/lib/market-data.ts` and `src/lib/portfolio.ts`).
* **Zero URL, Timestamp, or Tier Generation:** Debate agents emit `ref_id` and verbatim `quote` strings only. URLs, IST timestamps (`as_of_ist`), and source tiers are hydrated exclusively on the server from `data/processed/chunks/`.
* **Zero Synthetic Filings:** LLMs are never used to reconstruct, paraphrase-as-verbatim, or invent corporate filings, filing dates, or exchange PDFs.
* **Zero Direct Weight Mutation:** Uncorroborated or adversarial payloads are blocked before agents execute, and qualitative probability shifts are strictly bounded to `[-0.20, +0.20]` offline (`[-0.15, +0.15]` on live verified-baseline single-stock anchors).
* **Zero Real-Money Execution or Advisory Authority:** ThesisGuard connects to no brokerage, executes no live orders, and runs a post-generation compliance linter (`src/lib/verifier.ts`) to strip prohibited advisory/promissory phrases.

---

## 4. AI Coding Assistants Used During Development

All architecture decisions, verification gates, and final code reviews were performed by the author with assistance from:

| Tool | Role Description |
| :--- | :--- |
| **Google Antigravity** | IDE-level agentic coding assistance during scaffolding and iteration. |
| **Gemini** | Code generation, debugging assistance, edge-case auditing, and documentation alignment. |

All commits were produced on the single `main` branch after hackathon kickoff (9 December 2026, 6:00 PM IST) and validated locally via TypeScript type-checking (`tsc --noEmit`), production builds (`next build`), unit tests (`npm test`), and the compliance gate (`npm run verify`).

---

## 5. Market Data, RSS & Corporate Filing Sources

### 5.1 Live Market Data & Immutable RSS Allowlist

RSS feed URLs are hardcoded in `IMMUTABLE_RSS_FEEDS` (`src/lib/watchlist.ts`) so user input can never supply arbitrary URLs for server-side fetching.

| ID | Source | Tier | URL | Usage & Terms Note |
| :--- | :--- | :---: | :--- | :--- |
| `YAHOO_FINANCE` | Yahoo Finance (`yahoo-finance2` v3) | 1 | `https://finance.yahoo.com` | OHLCV `adjclose`, `^NSEI` benchmark, live delayed quotes. Unofficial wrapper; personal/non-commercial educational use. |
| `RBI_PRESS` | Reserve Bank of India Press Releases | 1 | `https://rbi.org.in/pressreleases_rss.xml` | Official RBI public press release feed via RSS. |
| `ET_MARKETS` | Economic Times Markets | 3 | `https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms` | Market headlines via RSS; syndicated wire content deduplicated. |
| `LIVEMINT_MARKETS` | LiveMint Markets | 3 | `https://www.livemint.com/rss/markets` | Market headlines via RSS; syndicated wire content deduplicated. |
| `MC_MARKETS` | Moneycontrol Market Reports | 3 | `https://www.moneycontrol.com/rss/marketreports.xml` | Market headlines via RSS; syndicated wire content deduplicated. |

### 5.2 Pre-Indexed Tier-1 Corporate Filing Excerpts (`data/processed/chunks/`)

| Ticker | Document | Filing Date | Chunks | Official Source URL | Integrity |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `RELIANCE.NS` | Q3FY24 Financial & Operational Highlights | `2024-01-19` | 3 (`[NSE_RELIANCE_Q3_P1]`–`P3`) | `https://www.ril.com/InvestorRelations/Downloads/FinancialAndOperationalHighlights/Q3FY24.pdf` | SHA-256 hex digest of quote |
| `TCS.NS` | Q3FY24 Press Release | `2024-01-11` | 3 (`[NSE_TCS_Q3_P1]`–`P3`) | `https://www.tcs.com/content/dam/tcs/investor-relations/financial-statements/2023-24/q3/TCS-Q3-FY24-Press-Release.pdf` | SHA-256 hex digest of quote |
| Remaining 10 watchlist tickers | None indexed in current baseline | — | 0 (`chunks: []`) | — | Marked `INSUFFICIENT_VERIFIED_EVIDENCE`; pulled to `[0.45, 0.55]` |

* **Why (2/12 Indexed, 10/12 Empty Placeholders):** `BHARTIARTL.NS`, `HDFCBANK.NS`, `HINDUNILVR.NS`, `ICICIBANK.NS`, `INFY.NS`, `ITC.NS`, `LT.NS`, `MARUTI.NS`, `SBIN.NS`, and `SUNPHARMA.NS` remain empty rather than populated from memory so every cited quote is strictly verbatim from an official release.
* **Why Not (Backfilling via LLM Summary):** Generating pseudo-filing excerpts for the remaining 10 stocks would violate the zero-synthetic-filing mandate and undermine honest base-rate abstention.

### 5.3 Explicitly Excluded Data Sources

| Source | Reason for Exclusion |
| :--- | :--- |
| **Upstox Personal API** | Personal-use-only redistribution terms prohibit exposing personal tokens inside a hosted multi-user web deployment (per `docs/01-PRD-AND-SCOPE.md` §3.2). |

---

## 6. Runtime Telemetry Transparency & Cost

Every live API route (`/api/shock`, `/api/ticker`, `/api/refresh`) returns a standard telemetry envelope rendered in the global footer (`src/components/AppShell.tsx`):

* `models_invoked` — Actual model identifier(s) executed for the request (`[]` for deterministic quarantines, `/api/ticker`, and `/api/refresh`).
* `api_calls` — Total NIM inference calls executed (including Stage 2b when invoked on ambiguous payloads).
* `latency_ms` — End-to-end server execution time in milliseconds.
* `fallback_triggered` — Boolean indicating whether Tier-B or Tier-C fallback activated.
* `data_mode` — Current NSE session state (`LIVE_DELAYED` during market hours or `NSE_CLOSED_LAST_CLOSE` after hours).
* `estimated_cost_usd` — Locked at `0` (`$0.00` free-tier stack).

---

## 7. Core Open-Source Stack

ThesisGuard is built on open-source software and free hosting tiers: Next.js 15 (App Router, Node.js serverless runtime), React, TypeScript, Zod (schema validation and structured LLM parsing), `yahoo-finance2` v3 (market data client), `tsx` (TypeScript CLI execution), custom CSS, and Vercel free-tier hosting.

---

## 8. Educational & Paper-Trading Disclaimer

**ThesisGuard is an educational research prototype, not investment advice.** It operates exclusively on a virtual ₹10,00,000 paper portfolio with **zero real-money execution and zero live brokerage connectivity**. Consult a SEBI-registered investment advisor before making any real investment decisions. Past performance and paper-portfolio simulations do not guarantee future results.