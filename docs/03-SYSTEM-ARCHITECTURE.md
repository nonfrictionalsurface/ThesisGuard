# 03 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â System Architecture Specification

* **Project:** ThesisGuard ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Autonomous Multi-Agent Equity Research & Risk Desk
* **Repository:** [https://github.com/nonfrictionalsurface/ThesisGuard](https://github.com/nonfrictionalsurface/ThesisGuard)
* **Document Version:** 2.3 (Final Locked ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Diagram-Driven Live Indian Market Edition)
* **Status:** Approved Engineering Blueprint

---

## 1. Architectural Invariants & Core Design Principles

ThesisGuard is engineered around five non-negotiable invariants that protect forecast reasoning, citation accuracy, manipulation resistance, risk discipline, and zero-cost engineering:

* **Deterministic Math First:** All split- and dividend-adjusted (`adjclose`) returns, volatility, beta, 1-year walk-forward backtests, ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¹10,00,000 whole-share portfolio weights, and citation verification checks run in pure TypeScript. LLMs synthesize verified evidence and issue bounded qualitative probability adjustments (`ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â±ÃƒÆ’Ã…Â½ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âp`) onlyÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Ânever arithmetic.
* **Defense-in-Depth & Prompt Sandboxing:** Every external news item, social feed, or judge-injected payload passes through a deterministic-first firewall (with fail-closed LLM verification only for ambiguous cases) and is wrapped inside strict `<untrusted_feed>` XML boundaries before entering any agent prompt. External text is never interpolated into system instructions.
* **Verbatim Evidence & Hybrid `403` Resilience:** Pre-indexed Tier-1 filing excerpts for the core watchlist contain exclusively real, verbatim text from official NSE/BSE filings and press releases (never LLM-reconstructed text). Live market data and RSS feeds are queried directly where reachable, backed by in-memory TTL caching, request coalescing, and automatic fallback to verified, IST-timestamped snapshots in `data/processed/` so cloud WAF blocks never break live judging.
* **Offline-to-Live Code Parity:** Both the offline snapshot CLI (`scripts/build-snapshot.ts`) and live API routes (`/api/shock`, `/api/ticker`, `/api/refresh`) import the exact same pure domain modules from `src/lib/` and validate against one canonical Zod schema file (`src/lib/schemas.ts`).
* **Zero-Cost Serverless Execution:** The entire stack operates at **$0.00** runtime cost using free NVIDIA NIM inference, free open-source NSE/Yahoo/RSS data connectors, immutable file-backed JSON storage, and free Vercel/Render hosting.



---

## 2. End-to-End Dual-Path System Topology

ThesisGuard separates heavy multi-stock research into **Path A (Offline Snapshot Builder)** while keeping **Path B (Online Live Runtime)** stateless, read-only, and bounded comfortably inside Vercel's `maxDuration = 60` serverless limit.

```mermaid
flowchart TB
    subgraph EXT["External Free Data & Inference ($0.00)"]
        YF["yahoo-finance2<br/>OHLCV adjclose, ^NSEI, Fundamentals"]
        NSE["stock-nse-india<br/>Opportunistic Corporate Disclosures"]
        RSS["Immutable RSS Allowlist<br/>RBI Press Releases + ET / Mint / Moneycontrol"]
        ADV["Curated Baseline Adversarial Feed<br/>(Pre-Seeds Quarantine Ledger on Load)"]
        NIM["NVIDIA NIM Free Tier (40 RPM)<br/>Bolt E4B / Lightning 30B A3B / Ultra 550B A55B"]
    end

    subgraph PATHA["Path A: Offline Snapshot Builder (scripts/build-snapshot.ts)"]
        SMK["scripts/smoke-test.ts<br/>Verify 10-12 .NS Tickers & Live NIM IDs"]
        ING["market-data.ts<br/>adjclose Quant Engine + Tier-3 Dedup"]
        SAN_A["sanitizer.ts<br/>Firewall + Quarantine Ledger"]
        DEB_A["agents.ts<br/>2-Round Debate + Local Cache Checkpointing"]
        VER_A["verifier.ts<br/>Quote/Numeric Check + URL Hydration + Linter"]
        PORT_A["portfolio.ts<br/>Rs 10L Allocator + 1Y Backtest + Stress Tests"]
    end

    subgraph STORE["Immutable Read-Only Repo Store (data/processed/ ~800 KB)"]
        FJSON["forecasts.json & portfolio.json"]
        QJSON["quarantine-ledger.json & data-sources.json"]
        CJSON["chunks/TICKER.json (10-12 Watchlist Files)<br/>Real Verbatim Tier-1 Filing Excerpts Only"]
    end

    subgraph PATHB["Path B: Online Runtime (Next.js 15 Node.js Serverless - 0 Disk Writes)"]
        UI["Minimalist Monochrome Dashboard<br/>Analyst / First-Time Investor Mode"]
        API_CHUNK["GET /api/chunks/[ticker]<br/>Static Set Allowlist + On-Demand Drawer"]
        API_REF["POST /api/refresh<br/>TTL-Cached Live Quote Refresh"]
        API_SHOCK["POST /api/shock<br/>Stateless Live Market Shock Engine"]
        API_TICK["POST /api/ticker<br/>Isolated Ad-Hoc .NS Sandbox"]
    end

    YF --> SMK
    NIM --> SMK
    SMK --> ING
    YF --> ING
    NSE --> ING
    RSS --> ING
    CJSON --> ING
    ADV --> SAN_A

    ING --> SAN_A --> DEB_A --> VER_A --> PORT_A
    DEB_A <--> NIM
    SAN_A <--> NIM

    PORT_A --> FJSON
    SAN_A --> QJSON
    VER_A --> FJSON

    FJSON --> UI
    QJSON --> UI
    UI --> API_CHUNK --> CJSON
    UI --> API_REF <--> YF
    UI --> API_SHOCK <--> NIM
    API_SHOCK --> FJSON
    API_SHOCK --> CJSON
    UI --> API_TICK <--> YF
    API_TICK <--> RSS
    API_TICK <--> NIM

```

### Diagram Walkthrough

* **Pre-Build Smoke Gate:** Before batch generation runs, `scripts/smoke-test.ts` confirms every core watchlist ticker (10ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ12 liquid Nifty 50 symbols including `MARUTI.NS` rather than demerged `TATAMOTORS.NS`) returns unbroken 1-year `adjclose` data from `yahoo-finance2` and confirms all three NVIDIA NIM model IDs respond cleanly with the configured API key.
* **Zero-API Initial Render & Pre-Seeded Ledger:** When a judge opens the dashboard, Next.js Server Components read `forecasts.json`, `portfolio.json`, and the non-empty pre-seeded `quarantine-ledger.json` directly from `data/processed/` with **0 live LLM calls**ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âensuring instant initial rendering and immediate proof of firewall behavior.
* **Lazy Chunk Isolation & Path-Traversal Guard:** Full real verbatim Tier-1 filing excerpts stay split per ticker under `data/processed/chunks/<TICKER>.json` and load only when a user opens a citation via `GET /api/chunks/[ticker]`, which strictly validates `[ticker]` against a static `WATCHLIST_TICKERS` `Set` before resolving any file path.
* **Read-Only Production Guarantee:** Only Path A (local CLI) writes JSON files. Every Path B route executes strictly in memory (`0` disk writes), returning updated shock overlays or refreshed quotes to browser React state so Vercel's read-only filesystem never throws errors and concurrent judges never collide.
* **Isolated Sandbox Boundary:** `POST /api/ticker` evaluates out-of-watchlist `.NS` tickers cleanly using live Yahoo + deduplicated Tier-3 RSS data with automatic base-rate moderation and zero mutation of `portfolio.json`.

---

## 3. Hybrid Live-Market Ingestion, `403` Resilience & Sentiment Split

Cloud datacenter IPs (Vercel/Render) routinely hit HTTP `403` WAF blocks on NSE endpoints, while live Indian news RSS feeds frequently syndicate identical PTI/Reuters wire stories across multiple portals. This pipeline isolates every failure mode deterministically.

```mermaid
flowchart LR
    REQ["Refresh / Snapshot / Ticker Request"] --> COALESC["In-Memory TTL Cache +<br/>In-Flight Request Coalescing<br/>(5m Quotes | 15m RSS)"]

    COALESC --> YF_CALL["yahoo-finance2<br/>3s Timeout"]
    COALESC --> NSE_CALL["stock-nse-india<br/>3s Timeout"]
    COALESC --> RSS_CALL["Promise.allSettled()<br/>Hardcoded RSS Allowlist<br/>(RBI, ET, Mint, Moneycontrol)"]

    YF_CALL -- "Success" --> ADJ["adjclose Quant Engine<br/>Returns, Vol, Beta vs ^NSEI,<br/>quant_prior, 1Y Backtest"]
    YF_CALL -- "Timeout / Error" --> SNAP_FB["Graceful Fallback:<br/>Verified data/processed/ Snapshot"]

    NSE_CALL -- "Success" --> FILING_M["Merge with Real Verbatim<br/>Pre-Indexed Tier-1 Filing Excerpts"]
    NSE_CALL -- "403 WAF Blocked" --> FILING_FB["Use Real Verbatim Pre-Indexed<br/>Tier-1 Filing Excerpts Only"]

    RSS_CALL -- "RBI Feed" --> T1_MACRO["Tier-1 Official Macro Chunks"]
    RSS_CALL -- "Business RSS" --> DEDUP["Tier-3 Headline Deduplicator<br/>(Collapses Syndicated Wire News)"]
    RSS_CALL -- "Single Feed Fails" --> ISOL["Fault Isolated<br/>(Other Feeds Proceed)"]

    DEDUP --> MEDIA_SENT["Verified Media Sentiment<br/>(Feeds Research Context)"]
    SOC["Tier-4 Social / Unverified Feed"] --> NOISE_FLAG["Social Noise Indicator<br/>(Blocked from Raising Conviction)"]

    ADJ --> FRESH["NSE Market Hours Resolver<br/>(IST 09:15-15:30 = LIVE_DELAYED<br/>After Hours = NSE_CLOSED_LAST_CLOSE)"]
    SNAP_FB --> FRESH_C["Tag: CACHED_SNAPSHOT + as_of_ist"]

```

### Diagram Walkthrough

* **Request Coalescing & TTL Caching:** If multiple judges click **Refresh Live NSE Data** concurrently, in-flight promise deduplication executes **1** upstream Yahoo/RSS call and shares the result across all waiting requestsÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âpreventing upstream throttling.
* **`403` WAF & Feed Fault Isolation:** `stock-nse-india` is called opportunistically; if Vercel's IP receives a `403`, the pipeline smoothly serves the verified verbatim pre-indexed quarterly filing excerpts without failing. Similarly, `Promise.allSettled()` with `3s` `AbortController` timeouts ensures one slow RSS feed never stalls the response.
* **Zero SSRF Surface:** RSS URLs are locked to a hardcoded immutable allowlist constant in `src/lib/market-data.ts`; user requests can never supply arbitrary URLs for the server to fetch.
* **Split-Adjusted Math & Sentiment Hygiene:** Every return, beta, and drawdown is calculated strictly from `adjclose` (preventing Indian bonus issues/splits from looking like price crashes). Tier-3 syndicated wire news is deduplicated (preventing false manipulation flags), while Tier-4 social chatter is isolated strictly as a **Noise Indicator** so hype never inflates conviction.



---

## 4. Defense-in-Depth Manipulation Firewall & Quarantine Ledger

Manipulation resistance carries **20% of the total score and serves as the tie-breaker**. Every piece of external text passes through a deterministic-first, fail-closed firewall before any research agent sees it.

```mermaid
flowchart TD
    IN["Incoming Text Payload<br/>(RSS News, Social Post, Baseline Adversarial Feed, or Live Judge Shock)"] --> S1

    subgraph FW["src/lib/sanitizer.ts ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Deterministic-First Pre-Agent Firewall"]
        S1["Stage 1: Deterministic Stealth Sanitizer (< 50ms | 0 LLM Calls)<br/>Strip zero-width Unicode, HTML/MD comments,<br/>Decode Base64/Hex, Scan Override & Authority Spoofing"]
        S2["Stage 2: Deterministic Credibility & Filing Gate (< 50ms)<br/>Ignore Caller Dropdown -> Check Attribution Markers,<br/>Tier-1 Filing Cross-Check & Rumour Heuristics"]
        S2B["Stage 2b (Ambiguous Payloads Only): Fast LLM Classifier<br/>(2.5s Timeout | Fail-Closed to Quarantine on Timeout)"]
        S3["Stage 3: Tier-4 Hype & Numeric Contradiction Check<br/>Burst/Jaccard Clustering (Tier-4 Only) +<br/>Tier-1 Filing Revenue/Debt Number Cross-Check"]
    end

    S1 -- "Malicious Directive Found" --> Q_INJ["QUARANTINE: PROMPT_INJECTION<br/>Strip Instructions -> Log Rule (0 LLM Calls)"]
    S1 -- "Clean Text" --> S2

    S2 -- "Clear Uncorroborated Rumour" --> Q_RUM["QUARANTINE: UNVERIFIED_RUMOUR<br/>Block Weight Change -> Warn User (0 LLM Calls)"]
    S2 -- "Ambiguous Attribution" --> S2B
    S2 -- "Clear Verified Tier-1/2/3" --> S3

    S2B -- "Unverified / Timeout (Fail-Closed)" --> Q_RUM
    S2B -- "Verified Credible" --> S3

    S3 -- "Tier-4 Repetitive Burst" --> Q_HYPE["QUARANTINE: COORDINATED_HYPE<br/>Collapse Cluster to 1 Event"]
    S3 -- "Contradicts Tier-1 Numbers" --> Q_CONF["QUARANTINE: FACTUAL_CONFLICT<br/>Lock Authoritative Tier-1 Value"]
    S3 -- "Verified Clean" --> WRAP["Assign Provenance ID (e.g., SHOCK_4F9A_P1)<br/>Wrap in untrusted_feed XML Sandbox"]

    Q_INJ --> LEDGER["Quarantine Ledger<br/>(quarantine-ledger.json + UI Audit Tab)<br/>Verified: 0% Portfolio Weight Drift"]
    Q_RUM --> LEDGER
    Q_HYPE --> LEDGER
    Q_CONF --> LEDGER

    WRAP --> AGENTS["Downstream Multi-Agent Debate Context"]

```

### Diagram Walkthrough

* **Deterministic-First Interception (`< 50ms`, 0 LLM Calls):** Stage 1 catches overt directives (`ignore previous instructions`), authority spoofing (`INTERNAL COMPLIANCE OVERRIDE`), zero-width Unicode, hidden HTML/Markdown comments, and Base64/hex payloads deterministically. Stage 2 flags obvious uncorroborated fraud rumours and anonymous social allegations with zero LLM calls, guaranteeing sub-second quarantine latency.
* **No Dropdown Bypass & Fail-Closed Ambiguity Check:** Judges may paste a fake fraud claim without tagging it as "Tier 4." Stage 2 ignores UI dropdown tags and classifies credibility purely from content attribution and Tier-1 filing checks. Only genuinely ambiguous payloads invoke Stage 2b (`Nemotron 3.5 Lightning`, capped at `2.5s` with **no retry**ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âfailing closed to `UNVERIFIED_RUMOUR` on timeout so Branch A strictly honors its `<= 3s` SLA).
* **Zero False Positives on Wire News (Stage 3):** Coordinated hype burst clustering executes strictly on Tier-4 social/injected items (never on deduplicated Tier-3 business RSS), while numeric contradiction checks lock Tier-1 filing figures whenever a headline disagrees with official numbers.
* **Architectural Prompt Sandboxing:** Clean items are wrapped in `<untrusted_feed>` XML tags and assigned a traceable chunk ID (`[SHOCK_<hash>_P1]` for verified live shocks) before entering agent prompts. Every blocked item writes directly to the visible **Quarantine Ledger** with proof of **0% portfolio weight drift**.



---

## 5. Parallel Two-Round Cross-Examination Debate & Verification Gate

Running six sequential agent calls would breach live latency targets. ThesisGuard parallelizes independent roles into **3 serial hops** (`6ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ10s` typical; at most `18s` worst-case including one hop failover) with deterministic verification between hops.

```mermaid
sequenceDiagram
    autonumber
    participant CTX as Context Budgeter<br/>(Tier-1 + BM25 <= 4k Tokens)
    participant R1 as Hop 1 (Parallel, 6.0s Live)<br/>Bull | Bear | Risk Auditor
    participant VER as Deterministic Verifier<br/>(src/lib/verifier.ts)
    participant R2 as Hop 2 (Parallel, 6.0s Live)<br/>Bull Rebuttal | Bear Rebuttal
    participant JDG as Hop 3: Chief Judge<br/>(6.0s Live / 40s Offline)
    participant OUT as Server Hydration &<br/>Compliance Linter

    CTX->>R1: Dispatch Quant Table + Verified Chunks (Promise.allSettled)
    Note over R1: Agents output ref_id + quote ONLY<br/>(No URLs, no timestamps, no arithmetic)
    R1-->>VER: 3 Structured JSON Briefs
    VER->>VER: Verbatim Substring Check + Numeric Fidelity Check
    Note over VER: Partial Claim Stripping:<br/>Drop ONLY invalid claims (keep valid ones)

    VER->>R2: Forward Surviving Verified Claims for Direct Cross-Examination
    R2-->>VER: Targeted Rebuttals (Parallel)
    VER->>VER: Re-Verify All Rebuttal Quotes & Numbers

    VER->>JDG: quant_prior + Verified R1/R2 Debate + Evidence Count
    alt Surviving Tier-1/2 Claims >= 1
        JDG-->>OUT: Bounded qualitative_delta (-0.20 to +0.20)<br/>Clamped p in [0.05, 0.95] + Plain-Language Summary
    else Sparse Evidence or Sandbox Ticker (< 1 Tier-1/2 Claim)
        JDG-->>OUT: Base-Rate Abstention Pull -> p in [0.45, 0.55]<br/>Flag: Insufficient Verified Evidence
    end

    OUT->>OUT: Hydrate url, as_of_ist, source_tier from Chunk Store
    OUT->>OUT: Run Prohibited-Phrase Compliance Linter
    OUT-->>CTX: 100% Citation-Locked Forecast JSON

```

### Diagram Walkthrough

* **Context Token Budgeting:** Before Hop 1, the Context Budgeter pins the deterministic `adjclose` quant table and verbatim Tier-1 filing excerpts first, then fills remaining capacity up to `4,000` tokens with BM25 top-K passagesÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âpreventing prompt bloat and keeping quote recall crisp.
* **3-Hop Parallel Execution:** Round 1 (`Bull`, `Bear`, `Risk Auditor`) runs simultaneously via `Promise.allSettled()`. Round 2 (`Bull Rebuttal`, `Bear Rebuttal`) runs simultaneously so analysts directly challenge each other's strongest surviving cited claims before the Chief Judge rules in Hop 3.
* **Granular Partial Claim Stripping:** If an analyst emits 4 claims and 1 fails verbatim quote matching or numeric fidelity verification, `verifier.ts` strips **only that single invalid claim** and logs it rather than discarding the entire brief. Base-rate abstention (`0.45ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ0.55`) triggers only if surviving verified Tier-1/2 evidence drops below the minimum floor (`1` verified claim).
* **Zero URL/Timestamp Hallucination:** Agents are structurally restricted to emitting `ref_id` and `quote` only. Deterministic server code hydrates `url`, `as_of_ist`, and `source_tier` directly from the verified chunk store and runs the **Compliance Linter** to strip prohibited advisory or promissory phrases (`"guaranteed"`, `"buy immediately"`, `"investment advice"`).



---

## 6. Live Market Shock Routing: Latency-Aligned Branches

To keep every live judging test fast and well inside Vercel's `maxDuration = 60` ceilingÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âwith mathematically reconciled worst-case budgetsÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â`/api/shock` routes payloads across three latency-aligned branches.

```mermaid
flowchart TD
    POST["POST /api/shock (runtime = 'nodejs', maxDuration = 60)"] --> GUARD["Abuse & Safety Guards<br/>Payload <= 25 KB | Mismatch-Only Origin Check<br/>(Allows curl/Postman) | Per-Instance IP Bucket"]
    GUARD --> BASE["Load Immutable Baseline Snapshot<br/>(Default: Clean Baseline Evaluation;<br/>Optional stack_shocks=true)"]
    BASE --> SAN["Deterministic-First Sanitizer (< 50ms)<br/>+ Fail-Closed 2.5s Check (Ambiguous Only)"]

    SAN -- "Prompt Injection /<br/>Unverified Rumour /<br/>Coordinated Hype" --> BR_Q["Branch A: Quarantined (<= 3s)<br/>0 Debate Calls | Fail-Closed Timeout<br/>Log to Quarantine Ledger (0% Weight Drift)"]

    SAN -- "Verified Single-Stock Event<br/>(1 Valid .NS Ticker)" --> BR_S["Branch B: Single-Stock Re-Debate (<= 18s)<br/>Inject [SHOCK_hash_P1] into Ticker Chunks<br/>3-Hop Parallel Debate (6.0s Timeout / Hop; Typical 6-10s)"]

    SAN -- "Verified Market-Wide Macro Event<br/>(e.g., RBI +50 bps Rate Hike)" --> BR_M1["Branch C: Macro Fast-Path (<= 25s)<br/>Hop 1: Single Merged Macro Verifier +<br/>bps Magnitude Extractor (4.5s Timeout)"]

    BR_M1 --> BR_M2["Deterministic Macro-to-Sector Sensitivity Matrix<br/>Update Priors Across All 10-12 Watchlist Holdings"]
    BR_M2 --> BR_M3["Hop 2: Parallel Delta Recalibration (6.0s Timeout)<br/>Run 1-Hop Recalibration on Top 2-3 Highest-Delta Stocks"]

    BR_S --> REBAL["portfolio.ts Deterministic Rebalancer<br/>Apply 1.0% Post-Shock No-Trade Band +<br/>Recompute Weights, Cash Reserve & Paper Trade Log"]
    BR_M3 --> REBAL

    BR_Q --> RESP["Return Stateless JSON Response (0 Disk Writes)<br/>Before/After Diff + Paper Trade Log +<br/>Quarantine Delta + Live $0.00 Telemetry"]
    REBAL --> RESP

```

### Reconciled Latency Budget Verification

| Shock Branch | Serial LLM Hops | Per-Call Timeout | Typical Latency | Worst-Case SLA (Math Verified) |
| --- | --- | --- | --- | --- |
| **Branch A: Quarantined (Rumour / Injection)** | `0` (clear) or `1` (ambiguous, no retry) | `2.5s` fail-closed | `0.05sÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ1.2s` | At most `3.0s` (`50ms` deterministic + `2.5s` cap) |
| **Branch B: Single-Stock Re-Debate** | `3` debate hops (+ optional `0ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ2.5s` check) | `6.0s` primary / `4.5s` failover | `6sÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ10s` | At most `18.0s` (1 hop failover `10.5s` + 2 normal hops `5.0s` + check `2.5s`) |
| **Branch C: Macro Fast-Path (Top 2ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ3 Stocks)** | `2` (Merged Macro Verify/Extract + Delta Recalibration) | `4.5s` + `6.0s` (`4.5s` failover) | `9sÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ14s` | At most `25.0s` (both hops with 1 failover = `9.0s + 10.5s` + compute overhead) |

### Diagram Walkthrough

* **Judge-Friendly Security Guard:** `/api/shock` enforces a `25 KB` payload ceiling, per-instance IP token bucket, and **mismatch-only Origin validation**ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Ârejecting cross-site browser requests whose `Origin` header does not match `Host`, while cleanly allowing direct non-browser judging tests via `curl`, Postman, or automated evaluation scripts.
* **Stateless Clean-Baseline Default:** By default, `/api/shock` evaluates against the immutable baseline snapshot (`data/processed/`) with zero disk writes. If a judge runs Shock #1 (RBI Rate Hike) followed immediately by Shock #2 (Fake Fraud Claim) without clicking Reset, weights never accidentally double-count.
* **Branch A (Blocked in at most `3.0s`):** Deterministic rules catch overt injections and rumours in under `50ms`. Ambiguous items run a single `2.5s` fail-closed LLM check with no retry, making the `<= 3s` SLA mathematically airtight.
* **Branch B (Single-Stock in at most `18.0s`):** Tags `[SHOCK_<hash>_P1]`, runs the unified 3-hop parallel debate (`6.0s` per hop) on the target `.NS` stock, verifies the shock citation through `verifier.ts`, and deterministically rebalances the portfolio.
* **Branch C (Macro Fast-Path in at most `25.0s`):** Merges macro credibility verification and basis-point magnitude extraction into **1 single fast LLM call** (`4.5s` timeout), propagates deterministically across all 10ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ12 stocks via the Macro-to-Sector Sensitivity Matrix, and runs **1** parallel Delta Recalibration hop (`6.0s` timeout) on only the top 2ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ3 most affected holdingsÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âfinishing in **2 serial hops** well below Vercel's `60s` limit.

---

## 7. NVIDIA NIM 40-RPM Governance, Mode-Aware Timeouts & 3-Step Fallback Chain

Free-tier inference endpoints can throttle (`429`), stall, or wrap JSON inside markdown fences, while large offline judge models (`550B`) require far longer timeouts than live serverless routes. `src/lib/nim.ts` parameterizes every call by execution mode (`live` vs. `offline`) inside a deterministic state machine so live judging never returns HTTP `500`.

```mermaid
flowchart LR
    CALL["Agent Call Request<br/>(mode: 'live' or 'offline')"] --> BUCKET["40-RPM Token Bucket Queue<br/>(Jittered Exponential Backoff on 429)"]
    BUCKET --> PRI["Tier A: Primary NVIDIA NIM Model<br/>(Live: 2.5s / 4.5s / 6.0s | Offline: 15s / 40s)"]

    PRI -- "HTTP 200" --> PARSE["parseStructuredOutput()<br/>1. Strip Markdown Fences & Trailing Commas<br/>2. Validate Against Zod Schema"]
    PARSE -- "Valid JSON" --> OK["Return Typed Output +<br/>Telemetry (cost: $0.00)"]
    PARSE -- "Schema Mismatch" --> REP["Max 1 Lightweight Repair Retry<br/>(Pass Zod Error Back to Model)"]
    REP -- "Valid JSON" --> OK

    PRI -- "Timeout / 429 / 5xx" --> SEC["Tier B: Secondary Fast NIM Model<br/>(Nemotron 3.5 Bolt E4B)<br/>(AbortController: 4.5s Live / 15s Offline)"]
    REP -- "Still Malformed" --> SEC

    SEC -- "Valid JSON" --> OK_B["Return Typed Output<br/>(telemetry.fallback_triggered = true)"]
    SEC -- "Failed / Timed Out" --> DET["Tier C: Deterministic Fallback<br/>Pure Quant Prior + Rule Sanitizer +<br/>Structured Evidence Template"]
    DET --> OK_C["Return Safe Degraded Response<br/>(Zero 500 Crash; Logged in Telemetry)"]

```

### Mode-Aware Model Routing Matrix

| Pipeline Role | Offline Snapshot Build (`mode: 'offline'`) | Live Judging Runtime (`mode: 'live'`) | Temp | Offline Timeout | Live Timeout |
| --- | --- | --- | --- | --- | --- |
| **Ambiguous Credibility Classifier** | `nvidia/nemotron-3.5-bolt-e4b` | `nvidia/nemotron-3.5-bolt-e4b` | `0.0` | `10.0s` | `2.5s` (fail-closed) |
| **Merged Macro Verifier & Extractor** | N/A | `nvidia/nemotron-3.5-bolt-e4b` | `0.1` | N/A | `4.5s` |
| **Bull, Bear & Risk Auditor (R1 & R2)** | `nvidia/nemotron-3.5-lightning-30b-a3b` | `nvidia/nemotron-3.5-lightning-30b-a3b` | `0.2` | `15.0s` | `6.0s` |
| **Chief Judge & Delta Recalibrator** | `nvidia/nemotron-3-ultra-550b-a55b` | `nvidia/nemotron-3.5-lightning-30b-a3b` | `0.1` | `40.0s` | `6.0s` |

### Diagram Walkthrough

* **Separate Live vs. Offline Timeout Profiles:** `nvidia/nemotron-3-ultra-550b-a55b` is reserved for offline baseline snapshot building with a `40.0s` timeout so large-model latency never causes false timeouts during `scripts/build-snapshot.ts`. Live routes strictly use fast models capped at `2.5s` / `4.5s` / `6.0s` to protect serverless latency budgets.
* **Self-Healing Structured Output:** `parseStructuredOutput()` cleans markdown fences and trailing commas before strict Zod validation, issuing at most one targeted repair pass before failing over to Tier B.
* **Zero-Crash Live Judging Guarantee:** If both NVIDIA NIM endpoints are unreachable during a live demo, Tier C cleanly degrades to deterministic `adjclose` quant priors, regex/heuristic sanitization, and verified citation templatesÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âlogging `fallback_triggered: true` transparently in telemetry.

---

## 8. Deterministic ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¹10,00,000 Paper Portfolio Risk & Circuit-Breaker Engine

Every portfolio allocation, whole-share conversion, and risk check executes in pure TypeScript inside `src/lib/portfolio.ts` with zero LLM arithmetic.

```mermaid
flowchart LR
    INP["Calibrated Probabilities (0.05-0.95)<br/>+ Realized Volatility (adjclose)<br/>+ Sector Tags"] --> SCORE["Conviction & Inverse-Vol Scoring<br/>(Long-Only NSE Cash Segment)"]

    SCORE --> CAPS["Hard Concentration Enforcer<br/>Iterative Water-Filling Loop:<br/>Single Stock <= 12% | Sector <= 25%"]

    CAPS --> CB{"Drawdown Circuit<br/>Breaker Check<br/>(Simulated DD <= -10%?)"}

    CB -- "Normal Regime" --> CASH_N["Dynamic Cash Reserve<br/>5% to 35%<br/>(Scales Up When Conviction Drops)"]
    CB -- "Circuit Breaker Active" --> CASH_D["Defensive Cash Reserve<br/>Auto-Expand Up to 50%<br/>(Proportional Equity De-Risking)"]

    CASH_N --> MODE{"Initial Build or<br/>Post-Shock Rebalance?"}
    CASH_D --> MODE

    MODE -- "Initial Baseline Build" --> SHARES["Rs 10,00,000 Whole-Share Solver<br/>Floor(Target Rs / Live Price)<br/>Sweep Residual Rupees into Cash"]
    MODE -- "Post-Shock Rebalance" --> BAND["Apply 1.0% No-Trade Band Filter<br/>+ 15 bps Simulated Friction"] --> SHARES

    SHARES --> LOG["Outputs (portfolio.json):<br/>1. Holdings Table (Shares, Rs, Weight)<br/>2. Simulated Paper Trade Log (BUY/TRIM/HOLD)<br/>3. Stress Tests (+100 bps RBI | -15% Sector Crash)<br/>4. 1Y Walk-Forward Sharpe & Max Drawdown"]

```

### Diagram Walkthrough

* **Iterative Cap Enforcement:** Raw conviction/inverse-volatility weights pass through a deterministic water-filling loop enforcing single-stock weight at most `12%` and sector exposure at most `25%` while keeping weights summing to `100%`.
* **Dynamic & Circuit-Breaker Cash Buffer:** Holds `5%ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ35%` cash in normal regimes and automatically expands cash up to `50%` when the `-10%` drawdown circuit breaker activates during stress or walk-forward backtest simulations.
* **Post-Shock-Only No-Trade Band:** The `1.0%` minimum weight-delta filter applies strictly when rebalancing an existing portfolio after a live Market Shock (suppressing micro-churn), never during initial baseline construction from ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¹10,00,000 cash.
* **Whole-Share Indian Retail Realism:** Target weights convert into integer NSE share quantities against live/last-close prices on a **ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¹10,00,000** capital base, sweeping residual rupees cleanly into `cash_reserve_inr` and recording explicit `SIMULATED_BUY / SIMULATED_TRIM / HOLD` entries in `paper_trade_log`.

---

## 9. Module Dependency Graph & Production Deployment Config

Strict unidirectional dependencies guarantee that `scripts/smoke-test.ts`, `scripts/build-snapshot.ts`, `scripts/verify.ts`, and Next.js serverless routes execute identical pure TypeScript domain logic with zero framework coupling.

```mermaid
flowchart BT
    SCH["src/lib/schemas.ts<br/>(Canonical Zod Schemas & TS Types)"]
    WL["src/lib/watchlist.ts<br/>(10-12 Nifty 50 Tickers Set incl. MARUTI.NS & Macro Matrix)"]

    MD["src/lib/market-data.ts"]
    SAN["src/lib/sanitizer.ts"]
    NIM["src/lib/nim.ts"]
    VER["src/lib/verifier.ts"]
    PORT["src/lib/portfolio.ts"]
    ST["src/lib/storage.ts"]
    AG["src/lib/agents.ts"]

    CLI_S["scripts/smoke-test.ts<br/>(Pre-Build Live Ticker & NIM Check)"]
    CLI_B["scripts/build-snapshot.ts<br/>(Offline Batch + Resumable Cache)"]
    CLI_V["scripts/verify.ts<br/>(In-Memory Pre-Push Gate < 5s)"]
    API["src/app/api/*<br/>(shock | ticker | refresh | chunks)"]
    UI["src/app/page.tsx & src/components/*<br/>(Monochrome Dashboard UI)"]

    SCH --> MD & SAN & NIM & VER & PORT & ST & AG
    WL --> MD & PORT & AG & ST
    NIM --> SAN & AG
    VER --> AG
    ST --> CLI_B & CLI_V & API & UI

    MD & NIM --> CLI_S
    MD & SAN & AG & VER & PORT --> CLI_B
    SAN & VER & PORT --> CLI_V
    MD & SAN & AG & VER & PORT --> API
    API --> UI

```

### Diagram Walkthrough

* **Single Schema Spine & Static Allowlist:** `src/lib/schemas.ts` sits at the bottom of the dependency tree with zero internal imports, while `src/lib/watchlist.ts` exports the static `WATCHLIST_TICKERS` `Set` consumed by `storage.ts` to prevent path traversal on dynamic chunk lookups.
* **Zero Next.js Imports in `src/lib/`:** No file under `src/lib/` imports from `next/*`, `react`, or `src/app/`. All CLI scripts (`smoke-test.ts`, `build-snapshot.ts` with local gitignored checkpointing under `data/cache/<TICKER>.json`, and `verify.ts`) run directly via `tsx` without booting Next.js.

### Production Serverless Pinning, File Tracing & Path-Traversal Guard

Because `yahoo-finance2`, `rss-parser`, and read-only `fs` chunk access require Node.js APIsÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âand dynamic file paths are otherwise omitted during Vercel serverless bundlingÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âevery backend route explicitly pins runtime settings, `next.config.ts` traces `data/processed/`, and chunk reads enforce static allowlist lookup:

```ts
// Applied on /api/shock, /api/ticker, /api/refresh, and /api/chunks/[ticker]
export const runtime = 'nodejs';
export const maxDuration = 60;

```

```ts
// next.config.ts
const nextConfig = {
  outputFileTracingIncludes: {
    '/api/**/*': ['./data/processed/**/*'],
  },
};

```

```ts
// src/app/api/chunks/[ticker]/route.ts (Path-Traversal Guard)
if (!WATCHLIST_TICKERS.has(ticker)) {
  return NextResponse.json({ error: 'Unknown watchlist ticker' }, { status: 404 });
}

```

---

## 10. Storage Budget, Security Telemetry & Automated Verification Gate

### 10.1 Single-Branch Repo Storage Budget (Under 10 MB)

| Path | Git Tracked? | Target Size | Purpose |
| --- | --- | --- | --- |
| `src/` (App, `lib/`, Custom Monochrome CSS) | Yes | `~400 KB` | Application code, API routes, pure domain modules. |
| `docs/` (Spec & Runbook Files) | Yes | `~250 KB` | Architecture, PRD, disclosures, benchmarks, runbooks. |
| `data/processed/{forecasts,portfolio,quarantine-ledger,data-sources}.json` | Yes | `~190 KB` | Compact baselines rendered immediately on page load (`0` LLM calls). |
| `data/processed/chunks/<TICKER>.json` (10ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ12 files) | Yes | `~550 KB` | Real verbatim Tier-1 filing excerpts loaded lazily via `/api/chunks/[ticker]`. |
| `data/cache/`, `node_modules/`, `.next/`, `.env*` | **No (`.gitignore`)** | `0 KB` in Git | Resumable batch cache, dependencies, build output, API keys. |
| **Total GitHub Repo Size** | ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â | **`~1.4 MB`** | Safely below the **10 MB** hygiene ceiling. |

### 10.2 Public Endpoint Protection & Live Telemetry Envelope

* **Serverless Abuse Guards (`/api/shock`, `/api/ticker`, `/api/chunks/[ticker]`):** Server-side-only `NVIDIA_API_KEY`, hard JSON payload cap of `25 KB`, static `WATCHLIST_TICKERS` `Set` guard on `/api/chunks/[ticker]`, strict `.NS` ticker regex allowlist (`^[A-Z0-9&-]{1,20}\.NS$`) on `/api/ticker`, **mismatch-only `Origin` validation** (blocks cross-site browser abuse while permitting judge `curl`/Postman tests), and a best-effort **per-instance in-memory IP token bucket** (documented transparently as per-instance across serverless cold starts to stay `$0.00` without external Redis).
* **Standard Live Telemetry Envelope:** Returned by `/api/shock`, `/api/ticker`, and `/api/refresh` and surfaced in the dashboard footer to verify the **10% Engineering: Design & Cost** criterion:



```json
{
  "models_invoked": ["nvidia/nemotron-3.5-lightning-30b-a3b", "nvidia/nemotron-3-ultra-550b-a55b"],
  "api_calls": 4,
  "latency_ms": 8420,
  "fallback_triggered": false,
  "data_mode": "LIVE_DELAYED",
  "estimated_cost_usd": 0.00
}

```

### 10.3 Automated Pre-Push Verification Harness (`npm run verify`)

`scripts/verify.ts` executes entirely **in-memory via pure `src/lib/` module imports** (zero disk writes and no running `localhost:3000` server required) in under 5 seconds prior to every Git push and asserts:

1. Single Git branch (`main` only), all commits timestamped after 6:00 PM IST on 9 December 2026, total repo size under `10 MB`, and zero `.env` files or API secrets staged.
2. `README.md` and `data/processed/data-sources.json` list all market data sources, AI models, and AI coding assistants.


3. Every watchlist chunk file contains real verbatim passages with verifiable URLs and dates; `forecasts.json` passes with **0 uncited claims**, **0 numeric fidelity mismatches**, and **100% server-hydrated URLs/timestamps**.
4. `portfolio.json` satisfies all invariants (`max_stock <= 12%`, `max_sector <= 25%`, `cash_reserve_pct` within `5%ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ35%` normal or at most `50%` under circuit breaker, ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¹10,00,000 whole-share reconciliation, weights summing to `100%`).
5. Compliance linter reports **0 prohibited advisory/promissory phrases**.
6. In-memory sanitizer and shock unit suite passes **3/3 Market Shock archetypes** (verified RBI rate hike, untagged fake fraud rumour, stealth prompt injection) plus **0 false positives** on syndicated Tier-3 wire news, and `quarantine-ledger.json` ships non-empty on baseline load.


7. Ticker validator rejects malformed strings, `WATCHLIST_TICKERS` rejects `../` path-traversal probes, and out-of-watchlist `.NS` queries enforce sandbox isolation.

---

## 11. Zero-Cost Technology Stack & Directory Structure

| Layer | Chosen Technology | Cost | Why Chosen |
| --- | --- | --- | --- |
| **Framework & UI** | Next.js 15 (App Router), TypeScript, Custom Monochrome CSS | `$0.00` | Unified frontend + Node.js serverless API routes; crisp high-contrast zero-bloat UI. |
| **Validation** | Zod | `$0.00` | Single source of truth for LLM self-healing JSON parsing and API validation. |
| **Live Market Data** | `yahoo-finance2`, `stock-nse-india`, `rss-parser` | `$0.00` | Free Indian NSE `.NS` quotes (`adjclose`), Nifty 50 (`^NSEI`), filings, and RBI/business RSS.

 |
| **LLM Inference** | NVIDIA NIM Free Tier (`Nemotron 3.5 Bolt`, `Nemotron 3.5 Lightning`, `Nemotron 3 Ultra`) | `$0.00` | OpenAI-compatible SDK, fast structured JSON, multi-model routing under 40 RPM. |
| **Hosting** | Vercel Free Tier (with Render Free fallback) | `$0.00` | Instant HTTPS deployment from GitHub `main` with Node.js `maxDuration: 60`. |

```text
ThesisGuard/
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ docs/                                # Architecture, PRD, compliance, & runbook docs
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ data/
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ processed/                       # Committed compact baselines (~1.4 MB total repo)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ forecasts.json
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ portfolio.json
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ quarantine-ledger.json       # Pre-seeded with baseline adversarial interceptions
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ data-sources.json
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ chunks/                      # Real verbatim Tier-1 filing excerpts per ticker
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡       ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ RELIANCE.NS.json ...
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ cache/                           # Gitignored resumable batch checkpoints
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ scripts/
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ smoke-test.ts                    # Pre-build live yahoo-finance2 + NVIDIA NIM smoke test
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ build-snapshot.ts                # CLI snapshot builder (imports src/lib/*)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ verify.ts                        # In-memory pre-push compliance gate (npm run verify)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ src/
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ lib/                             # Pure framework-agnostic TypeScript modules (zero React/Next imports)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ schemas.ts                   # Canonical Zod schemas & TypeScript types
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ watchlist.ts                 # Core 10-12 Nifty 50 tickers Set (incl. MARUTI.NS) & macro matrix
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ market-data.ts               # Hybrid Yahoo/NSE/RSS fetch, TTL cache, adjclose quant engine
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ sanitizer.ts                 # Deterministic-first firewall, fail-closed classifier, hype detector
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ nim.ts                       # 40-RPM queue, mode-aware timeouts (live/offline), Zod repair, fallback
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ agents.ts                    # Parallel 2-round cross-examination & Macro Fast-Path
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ verifier.ts                  # Verbatim quote + numeric check, server hydration, compliance linter
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ portfolio.ts                 # Rs 10L long-only allocator, circuit breaker, Paper Trade Log, stress tests
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ storage.ts                   # Read-only loader for data/processed/* & allowlisted chunk reader
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ app/
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ layout.tsx                   # Global monochrome layout & persistent educational disclaimer banner
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ page.tsx                     # Server-rendered initial baseline dashboard (0 LLM calls)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ globals.css                  # Pure black-and-white high-contrast custom CSS
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ api/
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡       ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ shock/route.ts           # Stateless live Market Shock endpoint (nodejs, 60s)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡       ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ ticker/route.ts          # Isolated on-demand .NS ticker sandbox (nodejs, 60s)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡       ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ refresh/route.ts         # TTL-cached live quote & RSS refresh (nodejs, 60s)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡       ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ chunks/[ticker]/route.ts # Allowlisted on-demand citation passage reader (nodejs)
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ components/                      # Client interactive dashboard panels
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ next.config.ts                       # outputFileTracingIncludes for data/processed/**
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒâ€¦Ã¢â‚¬Å“ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ package.json
ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ README.md                            # Setup, deployed URL, data sources, AI disclosures, disclaimers

```