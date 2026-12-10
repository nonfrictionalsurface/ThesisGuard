# 13 — Dataset & Ingestion Specification

**Project:** ThesisGuard — Autonomous Multi-Agent Equity Research & Risk Desk
**Repository:** https://github.com/nonfrictionalsurface/ThesisGuard
**Event:** PromptWaves x jsmyn.labs (9–10 December 2026)
**Document Version:** 1.1 (Live Indian Market Edition — supersedes anonymised-dataset v0.9)
**Status:** Approved Evidence Substrate Blueprint

---

## 1. Scope & Non-Goals

This document locks the **evidence substrate** of ThesisGuard: what data enters the pipeline, from where, with what provenance, under what anti-leakage rule, and how it is stored under the `< 10 MB` repository ceiling. It is the authoritative spec cited by the citation verifier (`05`), the manipulation firewall (`07`), and the final report exporter (`11`).

### 1.1 Retirement Notice (Live Edition Supersedes Anonymised Draft)

The earlier anonymised-dataset framing — in which tickers and dates were masked and "zero external market data" was enforced — is **retired**. It is inconsistent with `01-PRD-AND-SCOPE.md` v2.5, which explicitly operates on **live Indian market data** (real NSE `.NS` symbols, real corporate filing URLs, real IST timestamps) benchmarked against `^NSEI`.

The original *intent* behind the anonymisation rule — no fabricated sources, no hallucinated numbers, no fabricated URLs or dates — is preserved in strengthened form by §7 (Verbatim-Filing-Only Mandate) and `05` (Deterministic Citation Verifier). "Zero external market data" is replaced by **"zero synthetic or LLM-reconstructed filing text."**

### 1.2 What This Document Is NOT

- **Not** the forecast schema — see `06-FORECAST-CALIBRATION.md` and `11-FORECAST-AND-PORTFOLIO-REPORT.md`.
- **Not** the portfolio schema — see `08-PORTFOLIO-RISK-ENGINE.md`.
- **Not** the manipulation logic — see `07-MANIPULATION-DEFENSE.md`. This doc defines what gets *classified*; `07` defines *how*.
- **Not** the agent prompts — see `04-MULTI-AGENT-DEBATE.md`.
- **Not** the API surface — see `14-API-AND-DEPLOYMENT.md`.

---

## 2. Four-Tier Source Trust Hierarchy

Every external item entering the pipeline is assigned exactly one tier. Tiers are labels; **weight authority is defined per tier and enforced by `07` and `08`**, not by caller-supplied tags.

| Tier | Class | Sources (allowlist-locked) | Fetch Method | Weight Authority |
|:---:|:---|:---|:---|:---|
| **1** | Authoritative market, filing & macro | `yahoo-finance2` (OHLCV `adjclose`, `^NSEI`, live delayed quotes); RBI press RSS (`IMMUTABLE_RSS_FEEDS`); verbatim NSE/BSE quarterly filings + company press releases | Live fetch with retry/TTL cache + immutable snapshot fallback | Full weight authority; sole source for numeric fidelity checks |
| **2** | Primary corporate disclosures | Exchange announcements, earnings highlights, official management commentary | Pre-indexed Tier-1/2 verbatim chunks or verified live shock disclosures | Full weight authority |
| **3** | Secondary financial media | Economic Times, LiveMint, Moneycontrol business RSS (headline-deduplicated; syndicated PTI/Reuters collapsed) | Hardcoded allowlist in `src/lib/watchlist.ts` | Context-only; may raise media sentiment but **cannot** move weights alone |
| **4** | Untrusted social & injected feed | User social posts, live judge shock payloads, curated baseline adversarial feed | Passes `07` firewall only | **Zero** weight authority; surfaced strictly as Noise Indicator / Quarantine Ledger |

**Routing through tiers:**

```mermaid
flowchart LR
    IN["Incoming payload<br/>(RSS, social, judge shock, adversarial feed)"] --> CLS{"07 firewall<br/>content-based classifier<br/>(ignores caller dropdown)"}

    CLS -- "Tier 1<br/>Yahoo, RBI, verbatim filings" --> W1["Full weight authority<br/>numeric fidelity source"]
    CLS -- "Tier 2<br/>Exchange disclosures" --> W2["Full weight authority"]
    CLS -- "Tier 3<br/>ET / Mint / MC RSS<br/>(deduped)" --> W3["Sentiment context only<br/>cannot move weights alone"]
    CLS -- "Tier 4<br/>Social, injected feed" --> W4["Zero weight authority<br/>Noise Indicator only"]

    W1 --> PORT["08 portfolio risk engine"]
    W2 --> PORT
    W3 --> DEBATE["04 debate context"]
    W4 --> LEDGER["07 Quarantine Ledger"]
```

**Watchlist vs. sandbox boundary:**

- **Core watchlist** (§3.1) carries pre-indexed Tier-1 filing chunks (`RELIANCE.NS`, `TCS.NS`) and live/snapshot quant tables across all 12 symbols.
- **Ad-hoc `.NS` sandbox tickers** run on live 1-year Yahoo Finance `adjclose` data benchmarked against `^NSEI` (`0` LLM calls, `0` RSS calls). Tagged `"Limited Filing Passages - Base-Rate Pull Applied (0% portfolio mutation)"`; **not** permitted to mutate portfolio weights (per `01 §FR-01`).

**Provider terms guard:** Personal-use-only redistribution feeds (e.g. Upstox Personal API) are excluded from the hosted deployment per `01 §3.2`.

---

## 3. Watchlist Universe & Sandbox Isolation

### 3.1 Canonical Watchlist

Authoritative list is `src/lib/watchlist.ts::WATCHLIST`: `readonly` array of 12 entries `{ ticker, nseSymbol, companyName, sector }`. `WATCHLIST_TICKERS` is a `ReadonlySet<string>` derived from it and is the **only** allowlist consulted by `/api/chunks/[ticker]` (per `03 §9`).

**Benchmark:** `^NSEI` (`BENCHMARK_TICKER`) — never a portfolio member.

**Locked tickers (12):** `RELIANCE.NS`, `TCS.NS`, `HDFCBANK.NS`, `INFY.NS`, `ICICIBANK.NS`, `SBIN.NS`, `BHARTIARTL.NS`, `ITC.NS`, `LT.NS`, `SUNPHARMA.NS`, `MARUTI.NS`, `HINDUNILVR.NS`.

`MARUTI.NS` is the Auto representative (chosen over demerged `TATAMOTORS.NS` and URL-encoded `M&M.NS` per `01 §3.1`).

**Sector distribution:** 8 sectors × 12 tickers — Banking & Financials (×3), IT Services (×2), FMCG (×2), and one each of Energy & Conglomerate, Telecom, Infrastructure, Pharma, Automobile. Enforces the `25%` single-sector cap in `08` with genuine diversity headroom.

### 3.2 On-Demand Sandbox Tickers

```mermaid
flowchart TD
    IN["User / judge enters .NS symbol"] --> RX{"NSE_TICKER_REGEX<br/>^[A-Z0-9&-]{1,20}\\.NS$"}
    RX -- "No" --> REJ["400 Bad Request"]
    RX -- "Yes" --> WL{"In WATCHLIST_TICKERS?"}
    WL -- "Yes" --> CORE["Core path<br/>pre-indexed baseline + live shock debate"]
    WL -- "No" --> SAND["Sandbox path<br/>live 1Y Yahoo adjclose vs ^NSEI (0 LLM calls)"]
    SAND --> TAG["Message: Limited Filing Passages -<br/>Base-Rate Pull Applied (0% portfolio mutation)"]
    SAND --> ISO["Isolated:<br/>status INSUFFICIENT_VERIFIED_EVIDENCE<br/>base-rate p in 0.45–0.55"]
```

Sandbox tickers must:

- Compute deterministic `adjclose` quant metrics (`return_1y_pct`, `return_4w_pct`, `return_12w_pct`, `volatility_annualized_pct`, `beta_vs_nsei`, `sharpe_1y`, `max_drawdown_1y_pct`) against `^NSEI` with `0` LLM calls.
- Never mutate `portfolio.json`.
- Return `status: "INSUFFICIENT_VERIFIED_EVIDENCE"` with message `"Limited Filing Passages - Base-Rate Pull Applied (0% portfolio mutation)"`.
- Pull `quant_prior` into `[0.45, 0.55]` per `06`.

---

## 4. Filing Excerpt Chunk Schema

A *chunk* is a verbatim passage from a Tier-1 or Tier-2 source. Chunks are the atomic unit cited by agents and verified by `05`.

### 4.1 Field Contract

| Field | Type | Required | Notes |
|:---|:---|:---:|:---|
| `chunk_id` | string | Yes | See §5 for the ID convention |
| `ticker` | string | Yes | `.NS` symbol; must be in `WATCHLIST_TICKERS` |
| `source_tier` | `1 \| 2` | Yes | Numeric only (`3` also permitted in schema for transient items) |
| `doc_type` | enum | Yes | `QUARTERLY_RESULTS` \| `PRESS_RELEASE` \| `EXCHANGE_FILING` \| `RBI_PRESS` \| `SHOCK` |
| `doc_id` | string | Yes | Short-form identifier used in `chunk_id`, e.g. `Q3FY24`, `LIVE`. Must match `[A-Za-z0-9-]+` (no underscores — those are structural) |
| `quote` | string | Yes | Verbatim source text; ≤ **800 chars** |
| `url` | string | Yes | Real, resolvable, verbatim source URL |
| `as_of_ist` | string | Yes | ISO 8601 with `+05:30` suffix (e.g. `2024-01-19T16:00:00+05:30`) |
| `filing_date` | string | Optional | Required for filings (`doc_type ∈ {QUARTERLY_RESULTS, EXCHANGE_FILING, PRESS_RELEASE}`); optional for RSS/shock |
| `page` | integer | Optional | Required for page-bearing sources (PDF filings) |
| `para` | integer | Yes | Paragraph index within page (or item index for RSS/shock) |
| `hash_sha256` | string | Yes | 64-char hex SHA-256 digest of UTF-8 `quote` for tamper detection |

### 4.2 Uniqueness & Size Constraints

- **Uniqueness:** `(ticker, doc_id, passage_index)` where `passage_index` is the `n` in the `P<n>` suffix of `chunk_id` (§5).
- **Per-quote cap:** `quote.length <= 800` chars. Longer passages split at sentence boundaries.
- **Per-chunk overhead:** ≤ 1 KB serialized JSON.
- **Per-ticker chunk file:** ≤ 80 KB.

### 4.3 Ephemeral Shock Chunks (Never Persisted)

Live shock items (`[SHOCK_<4-hex>_P1]`) are created inside `/api/shock` during single-stock re-debates, passed in memory to `runSingleStockShock()`, and returned in the JSON response. They are **never written to `data/processed/chunks/`**. If a judge reloads the page or clicks **1-Click Reset**, ephemeral chunks disappear and the frozen `data/processed/` baseline remains untouched.

### 4.4 Adjusted-Close Mandate (`adjclose`)

All Tier-1 price series MUST use split- and dividend-adjusted close (`adjclose`) — never raw `close`. This is mandated by `01 §FR-01` "Adjusted Close Mandate" and enforced by `06` (returns, momentum, volatility) and `08` (Sharpe, MDD, walk-forward).

Indian corporates frequently issue stock splits (e.g. `INFY`, `WIPRO`) and bonus shares. Raw `close` misreads these as ~50% price crashes, poisoning any downstream return or drawdown calculation. `yahoo-finance2` returns `adjclose` natively; the pipeline never substitutes `close`.

---

## 5. Chunk ID Convention

**Canonical format (matches `01 §FR-04` examples exactly):**

```
[NSE_<TICKER>_<doc_id>_P<n>]         example: [NSE_RELIANCE_Q3_P2]
[RBI_RSS_<MMDD>_P<n>]                example: [RBI_RSS_1209_P1]
[SHOCK_<4-hex>_P1]                   example: [SHOCK_4F9A_P1]   (session-only)
```

Where `n` is a **passage index** — a sequential number unique within `(ticker, doc_id)`. Page and para are separate metadata fields (§4.1) that provide finer source attribution but do not appear in `chunk_id` (matching the abbreviated examples in `01 §FR-04`).

**Canonical regex (`ChunkIdSchema` in `src/lib/schemas.ts`):**

```
^\[(?:NSE_[A-Z0-9&-]+_[A-Za-z0-9-]+_P\d+|RBI_RSS_\d{4}_P\d+|SHOCK_[0-9a-f]{4}_P1)\]$
```

**Notes:**

- SHOCK hash is **4 hex chars**, matching `01 §FR-04`'s `[SHOCK_4F9A_P1]` example and `03 §4`'s diagram caption.
- `RBI_RSS_<MMDD>` is month-day only (year disambiguation deferred; project lifetime is days not years).
- `doc_id` uses hyphens, never underscores, so structural separators stay unambiguous.

Agents may emit **only** `chunk_id` (`ref_id`) and `quote`. All hydration of `url`, `as_of_ist`, and `source_tier` is deterministic server code per `05 §FR-04`.

---

## 6. `T`-Cutoff Anti-Leakage (Live-Era Definition)

**`T` is the `as_of_ist` / `generated_at_ist` of the frozen baseline snapshot in `data/processed/`.** It is not a fixed calendar date — it is the IST timestamp written when the committed baseline was generated.

```mermaid
flowchart LR
    PRE["Pre-T<br/>as_of_ist < T<br/><br/>Allowed: 1Y walk-forward backtest<br/>Forbidden: informs live forecast"]
    T["T<br/>as_of_ist == T<br/><br/>Baseline snapshot sources<br/>T = generated_at_ist in data/processed/"]
    POST["Post-T<br/>as_of_ist > T<br/><br/>Allowed: live quotes, live shocks,<br/>live judge injections"]

    PRE --> T --> POST

    subgraph ENF["Enforcement"]
        E1["06 rejects pre-T as forecast input"]
        E2["08 uses pre-T strictly for backtest"]
        E3["05 verifies verbatim quote + source URL"]
    end
```

| Window | Definition | Allowed Use |
|:---|:---|:---|
| **Pre-`T`** | `as_of_ist < T` | Walk-forward backtests only (`06`, `08`). Cannot inform current forecasts. |
| **At `T`** | `as_of_ist == T` | Baseline snapshot sources. |
| **Post-`T`** | `as_of_ist > T` | Live shocks, live quotes, live judge injections. Must carry shock provenance per §4.3 when consumed by `/api/shock`. |

**Live quotes are always post-`T` by construction.** `/api/refresh` fetches post-`T` `^NSEI` data and marks it `LIVE_DELAYED` or `NSE_CLOSED_LAST_CLOSE` per `01 §3.3`. Both tags are post-`T` by definition.

**Enforcement:**

- `06` rejects any pre-`T` observation as an input to a live forecast.
- `08` uses pre-`T` strictly for walk-forward Sharpe/MDD validation.
- `05` verifies every cited quote verbatim against the chunk store and hydrates `url` and `as_of_ist` on the server.

---

## 7. Verbatim-Filing-Only Mandate

Tier-1 filing excerpts for the core watchlist must consist **exclusively** of real, verbatim text sourced directly from official NSE/BSE corporate disclosures or company press releases, paired with real, verifiable URLs and filing dates.

**Prohibited:**

- LLM-generated or "reconstructed" filing text.
- Paraphrased, summarised, or translated filing text presented as a quote.
- Filing excerpts with unverifiable or fabricated URLs.
- Excerpts with placeholder tickers or masked dates.
- Quote strings altered by even one character from source (beyond `trim()`).

**Required for every indexed chunk:**

1. `hash_sha256` equals the lowercase SHA-256 hex digest of the UTF-8 `quote`.
2. `url` resolves to the actual NSE/BSE/company release.
3. `filing_date` matches the source document's stated date.

**Current baseline coverage:** `RELIANCE.NS` (3 Q3FY24 chunks) and `TCS.NS` (3 Q3FY24 chunks) carry verified verbatim passages with SHA-256 digests; the remaining 10 watchlist files hold empty `chunks: []` arrays so unindexed tickers remain honestly marked `INSUFFICIENT_VERIFIED_EVIDENCE` rather than using synthetic quotes.

**Verification hooks:**

- `05` rejects any agent claim whose `quote` is not a verbatim substring of the referenced chunk.
- `04` receives only chunks loaded from `data/processed/chunks/<TICKER>.json` — no raw HTML, no unverified text.

---

## 8. Tier-3 Dedup vs. Tier-4 Hype Isolation

Two different problems require two different solutions. Confusing them causes either (a) false-positive manipulation flags on legitimate wire news, or (b) coordinated hype slipping through.

| Concern | Tier-3 Financial RSS | Tier-4 Social / Injected Feed |
|:---|:---|:---|
| **Problem** | Same PTI/Reuters wire story syndicated on ET + LiveMint + Moneycontrol | Coordinated pumping by many accounts on the same claim |
| **Treatment** | **Headline deduplication** — collapse N syndicated items into one canonical item with N `source_refs` | **Burst + Jaccard clustering** — flag as `COORDINATED_HYPE` |
| **Owner** | This doc (§8) | `07 §FR-05` |
| **Effect** | Reduces noise; item retains Tier-3 sentiment weight | Collapses cluster to one quarantined event; zero weight |

**Boundary definition:** A deduped Tier-3 item is one *canonical* item with `source_refs: [ET, LiveMint, Moneycontrol]`. It is **never** treated as three independent confirmations. Deduplication runs *before* the `07` firewall so the burst detector in `07` never sees Tier-3 repeats.

**Tier-4 items are never deduplicated across tiers.** A Tier-4 social post repeating a Tier-3 headline is still Tier-4 and still passes through `07`. Tier does not "upgrade" by repetition.

---

## 9. `data/processed/` and `data/cache/` Layout + Ownership

### 9.1 Directory Tree

```
ThesisGuard/
├── data/
│   ├── processed/                        ← committed to git, read-only at runtime (~28 KB total)
│   │   ├── forecasts.json                (owned by 06 + 11; includes persisted quant[] table)
│   │   ├── portfolio.json                (owned by 08 + 11)
│   │   ├── quarantine-ledger.json        (owned by 07)
│   │   ├── data-sources.json             (owned by 13 — this doc)
│   │   └── chunks/
│   │       ├── RELIANCE.NS.json          (owned by 13 — 3 indexed chunks)
│   │       ├── TCS.NS.json               (owned by 13 — 3 indexed chunks)
│   │       └── ... (12 files total; 10 empty placeholders)
│   └── cache/                            ← gitignored local cache directory (never read at runtime)
├── scripts/
│   ├── smoke-test.ts                     pre-build gate (Yahoo + RSS + NIM)
│   ├── generate-baseline.ts              initializes data/processed/* + empty chunk placeholders
│   ├── build-snapshot.ts                 rebuilds forecasts.json + portfolio.json with live data & debate
│   └── verify.ts                         pre-push gate (< 5s, in-memory)
└── src/lib/
    ├── storage.ts                        read-only loader for data/processed/*
    └── watchlist.ts                      WATCHLIST, WATCHLIST_TICKERS, IMMUTABLE_RSS_FEEDS
```

### 9.2 Ownership Boundary

| File | Owner | 13's Role |
|:---|:---|:---|
| `chunks/<TICKER>.json` | **13** | Full schema (§4), ID convention (§5), verbatim mandate (§7) |
| `data-sources.json` | **13** | Full schema (§11) |
| `forecasts.json` | 06 + 11 | Reference only — numeric fields trace to chunk IDs or persisted quant series |
| `portfolio.json` | 08 + 11 | Reference only — reconciled against whole-share solver |
| `quarantine-ledger.json` | 07 | Reference only — `07` owns entry schema |

**Rule:** any file not listed here does **not** belong in `data/processed/`. New files require a version bump of this doc.

### 9.3 Serialization Rule

- Generated JSON written by `scripts/build-snapshot.ts` and `scripts/generate-baseline.ts` uses compact `JSON.stringify(x, null, 0)` to keep `data/processed/` well below the repository budget (`~28 KB` total).

---

## 10. `< 10 MB` Indexing Budget

| Path | Git Tracked? | Target Size | Purpose |
|:---|:---:|:---|:---|
| `src/` (App, `lib/`, CSS) | Yes | ~400 KB | Application code, API routes, pure domain modules |
| `docs/` | Yes | ~250 KB | Architecture, PRD, compliance, benchmarks, runbooks |
| `data/processed/{forecasts,portfolio,quarantine-ledger,data-sources}.json` | Yes | ~28 KB total | Compact baselines (including persisted `quant[]`) rendered on page load (`0` LLM calls) |
| `data/processed/chunks/<TICKER>.json` (12 files) | Yes | (included above) | 2 indexed tickers (6 SHA-256 Tier-1 excerpts) + 10 empty placeholders loaded via `/api/chunks/[ticker]` |
| `data/cache/`, `node_modules/`, `.next/`, `.env*` | **No** (`.gitignore`) | `0 KB` in Git | Local cache, dependencies, build output, API keys |
| **Total tracked repo** | — | **~0.7 MB** | Safely below `10 MB` hygiene ceiling (mirrors `03 §10.1`) |

**Size checks enforced by `scripts/verify.ts`:**

- `data/processed/` total size `< 2 MB` (target budget; currently `~28 KB`).
- Full repository footprint `< 10 MB`.

---

## 11. `data-sources.json` Manifest Schema

Machine-readable manifest satisfying `01 §FR-10` ("Machine-readable manifest of every live API, RSS feed, and filing source used, mirrored in `README.md`") and `03 §10.3` check 2. Consumed by `15` (cost/latency audit) and validated by `scripts/verify.ts` against `DataSourcesSchema`.

**Top-level fields:**

| Field | Type | Notes |
|:---|:---|:---|
| `version` | string | Semver of this manifest (`1.0.1`) |
| `generated_at_ist` | string | ISO 8601 with `+05:30` |
| `market_data[]` | array | One entry per provider (Yahoo Finance and each RSS feed in `IMMUTABLE_RSS_FEEDS`) |
| `ai_models[]` | array | One entry per role (`sanitizer`, `macro_verifier`, `debate`, `live_judge`, `offline_judge`) |
| `ai_coding_assistants[]` | array | Per hackathon disclosure rule — Google Antigravity, Gemini |
| `excluded_sources[]` | array | Explicit list of sources considered and rejected, with one-line reason |

**`market_data[]` entry:**

| Field | Type | Notes |
|:---|:---|:---|
| `id` | string | Stable slug, e.g. `YAHOO_FINANCE`, `RBI_PRESS` |
| `name` | string | Human-readable |
| `url` | string | Provider homepage or feed URL |
| `tier` | integer | 1–4 |
| `usage` | string | What data is pulled |
| `provider_terms_note` | string | Short terms-of-use summary |

**`ai_models[]` entry:**

| Field | Type | Notes |
|:---|:---|:---|
| `id` | string | Exact NIM model ID (`nvidia/nemotron-3.5-bolt-e4b`) |
| `role` | string | `sanitizer` \| `macro_verifier` \| `debate` \| `live_judge` \| `offline_judge` |
| `provider` | string | `NVIDIA NIM` |

**Invariants (checked by `scripts/verify.ts`):**

1. `data-sources.json` passes `DataSourcesSchema.safeParse()`.
2. `excluded_sources[]` documents `Upstox Personal API` (terms guard per `01 §3.2`).
3. `ai_coding_assistants[]` declares both `Google Antigravity` and `Gemini` (matching `README.md` `AI Model and Data Disclosures` and `docs/02-AI-DISCLOSURES.md`).

---

## 12. Reproducibility & Snapshot Regeneration

`data/processed/` is a **frozen, deterministic artifact**. Regeneration follows this sequence:

```mermaid
sequenceDiagram
    autonumber
    participant SMK as scripts/smoke-test.ts
    participant YF as yahoo-finance2 + NIM
    participant BS as scripts/build-snapshot.ts
    participant FS as data/processed/*.json
    participant VER as scripts/verify.ts + npm test
    participant GIT as git

    SMK->>YF: reachability probe (Yahoo ^NSEI + NIM)
    YF-->>SMK: pass / fail
    alt any source fail
        SMK-->>SMK: exit 1 (block snapshot)
    else all pass
        SMK->>BS: proceed
        BS->>YF: fetch 1Y adjclose for ^NSEI + 12 watchlist tickers
        YF-->>BS: quant tables + historicalDailyReturns
        BS->>YF: run 2-round offline debate on indexed chunks
        YF-->>BS: verified forecasts
        BS->>FS: write forecasts.json (incl. quant[]) & portfolio.json
        BS->>VER: run pre-push audit + unit tests
        VER-->>GIT: pass -> git commit "baseline <T>"
    end
```

**Determinism sources:**

- `yahoo-finance2` `adjclose` history is computed deterministically via `computeAllQuantTables()` (`scripts/build-snapshot.ts` aborts before writing if any of the 12 tickers fails to fetch).
- NIM inference is non-deterministic by temperature — `build-snapshot.ts` writes the *verified* output, not the raw response. Randomness is confined to the `build-snapshot` step and never re-rolled per judge.

**Smoke-test contract:** `scripts/smoke-test.ts` exits `0` when live Yahoo Finance and NVIDIA NIM respond cleanly, and is documented in `README.md` Quickstart as the pre-build check.

---

## 13. Why / Why Not — Key Decisions

| Decision | Why | Why Not |
|:---|:---|:---|
| Live market data over anonymised dataset | Matches PRD v2.5; lets judges click through verbatim URLs; preserves anti-hallucination intent via §7 | Anonymised dataset cannot be verified by judges; masks whether quotes are real |
| `T` as snapshot `as_of_ist`, not fixed calendar date | Single source of truth; regenerates cleanly; live quotes are always post-`T` by construction | Fixed `T` breaks whenever snapshot regenerates |
| `chunk_id` format `[NSE_<TICKER>_<doc_id>_P<n>]` | Matches `01 §FR-04` examples exactly; keeps ID short and human-readable | Including `doc_type` in ID makes IDs long (`[NSE_RELIANCE_QUARTERLY_RESULTS_P2_1]`) |
| Per-quote 800-char cap | Prevents prompt-budget explosion in `04`; forces genuinely verbatim excerpts, not disguised summaries | Uncapped quotes blow past 4k-token context window |
| Minified JSON in `data/processed/` | Keeps total `data/processed/` footprint at `~28 KB`, well below `< 10 MB` budget (§10) | Pretty-printed JSON across large corpora inflates repository size |
| Tier-3 dedup separate from Tier-4 burst | Protects legitimate syndicated Reuters/PTI from false manipulation flags; keeps Tier-4 detection sharp | Unified dedup flags real wire news as coordinated hype |
| `[SHOCK_*]` session-scoped, never persisted | Preserves baseline immutability; prevents concurrent judges colliding | Persisting shock chunks mutates `data/processed/` and breaks stateless serverless contract |
| `data/cache/` gitignored | Keeps any local scratch cache out of Git so the repository stays well under `10 MB` | Committing cache files inflates repo and drifts from actual snapshot |
| `hash_sha256` per chunk | Stores a cryptographic digest of every verbatim quote for tamper verification | Without hash, quote integrity cannot be verified offline |
| Ownership boundary in §9.2 | Prevents schema drift across 13/05/06/07/08/11 | Overlapping ownership leads to contradictory fields in `verify.ts` |
| `doc_id` uses hyphens, never underscores | Underscore is a structural separator in `chunk_id`; hyphens avoid regex ambiguity | Underscores in `doc_id` would make the `chunk_id` regex back-track |

---

## 14. Downstream / Upstream Doc Links

**Upstream (sources this doc depends on):**

- `00-doc-tracker.md` — Master documentation index
- `01-PRD-AND-SCOPE.md` §3.1, §3.2, §3.3, §FR-01, §FR-04, §FR-10
- `03-SYSTEM-ARCHITECTURE.md` §3, §10.1, §10.3, §11

**Downstream (docs that consume this spec):**

- `04-MULTI-AGENT-DEBATE.md` — consumes chunk schema (§4) and ID convention (§5)
- `05-CITATION-VERIFIER.md` — enforces verbatim + numeric fidelity against chunks
- `06-FORECAST-CALIBRATION.md` — consumes pre-`T` backtest data (§6)
- `07-MANIPULATION-DEFENSE.md` — owns Tier-4 logic; §8 defines the boundary
- `08-PORTFOLIO-RISK-ENGINE.md` — consumes watchlist (§3) and pre-`T` (§6)
- `11-FORECAST-AND-PORTFOLIO-REPORT.md` — exports from `data/processed/`
- `14-API-AND-DEPLOYMENT.md` — implements `/api/chunks/[ticker]` allowlist (§3.1)
- `15-EVALUATION-AND-COST-BENCHMARKS.md` — audits `data-sources.json` (§11)
- `README.md` & `docs/02-AI-DISCLOSURES.md` — mirror `data-sources.json` invariants (§11)

---

**End of `13-DATASET-AND-INGESTION.md` v1.1**