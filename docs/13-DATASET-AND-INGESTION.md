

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
| **1** | Authoritative market, filing & macro | `yahoo-finance2` (OHLCV `adjclose`, `^NSEI`, fundamentals); `stock-nse-india` (opportunistic corporate disclosures); RBI press RSS; verbatim NSE/BSE quarterly filings + company press releases | Live fetch, 3s `AbortController` per source | Full weight authority; sole source for numeric fidelity checks |
| **2** | Primary corporate disclosures | Exchange announcements, earnings highlights, official management commentary | Live fetch where reachable; otherwise falls back to Tier-1 verbatim chunks | Full weight authority |
| **3** | Secondary financial media | Economic Times, LiveMint, Moneycontrol business RSS (headline-deduplicated; syndicated PTI/Reuters collapsed) | Live RSS fetch, per-feed 3s timeout, `Promise.allSettled()` | Context-only; may raise media sentiment but **cannot** move weights alone |
| **4** | Untrusted social & injected feed | User social posts, live judge shock payloads, curated baseline adversarial feed | Passes `07` firewall only | **Zero** weight authority; surfaced strictly as Noise Indicator |

**Routing through tiers:**

```mermaid
flowchart LR
    IN["Incoming payload<br/>(RSS, social, judge shock, adversarial feed)"] --> CLS{"07 firewall<br/>content-based classifier<br/>(ignores caller dropdown)"}

    CLS -- "Tier 1<br/>Yahoo, NSE, RBI, verbatim filings" --> W1["Full weight authority<br/>numeric fidelity source"]
    CLS -- "Tier 2<br/>Exchange disclosures" --> W2["Full weight authority"]
    CLS -- "Tier 3<br/>ET / Mint / MC RSS<br/>(deduped)" --> W3["Sentiment context only<br/>cannot move weights alone"]
    CLS -- "Tier 4<br/>Social, injected feed" --> W4["Zero weight authority<br/>Noise Indicator only"]

    W1 --> PORT["08 portfolio risk engine"]
    W2 --> PORT
    W3 --> DEBATE["04 debate context"]
    W4 --> LEDGER["07 Quarantine Ledger"]
```

**Watchlist vs. sandbox boundary:**

- **Core watchlist** (§3.1) carries all four tiers plus pre-indexed Tier-1 filing chunks.
- **Ad-hoc `.NS` sandbox tickers** carry only live Yahoo fundamentals + deduplicated Tier-3 RSS. Tagged `"Limited Filing Passages — Base-Rate Pull Applied"`; **not** permitted to mutate portfolio weights (per `01 §FR-01`).

**Provider terms guard:** Personal-use-only redistribution feeds (e.g. Upstox Personal API) are excluded from the hosted deployment per `01 §3.2`.

---

## 3. Watchlist Universe & Sandbox Isolation

### 3.1 Canonical Watchlist

Authoritative list is `src/lib/watchlist.ts::WATCHLIST` (Batch 1): `readonly` array of 12 entries `{ ticker, nseSymbol, companyName, sector }`. `WATCHLIST_TICKERS` is a `ReadonlySet<string>` derived from it and is the **only** allowlist consulted by `/api/chunks/[ticker]` (per `03 §9`).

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
    WL -- "Yes" --> CORE["Core path<br/>full Tier-1 filings + debate + portfolio impact"]
    WL -- "No" --> SAND["Sandbox path<br/>live Yahoo + deduped Tier-3 RSS only"]
    SAND --> TAG["Tag: Limited Filing Passages —<br/>Base-Rate Pull Applied"]
    SAND --> ISO["Isolated:<br/>0% portfolio mutation<br/>base-rate p in 0.45–0.55"]
```

Sandbox tickers must:

- Use live Yahoo fundamentals + deduplicated Tier-3 RSS only.
- Never mutate `portfolio.json`.
- Carry evidence status `LIMITED_FILING_PASSAGES`.
- Apply base-rate probability pull per `06`.

---

## 4. Filing Excerpt Chunk Schema

A *chunk* is a verbatim passage from a Tier-1 or Tier-2 source. Chunks are the atomic unit cited by agents and verified by `05`.

### 4.1 Field Contract

| Field | Type | Required | Notes |
|:---|:---|:---:|:---|
| `chunk_id` | string | Yes | See §5 for the ID convention |
| `ticker` | string | Yes | `.NS` symbol; must be in `WATCHLIST_TICKERS` |
| `source_tier` | `1 \| 2` | Yes | Numeric only; sandbox chunks use `3` but are ephemeral (see §4.3) |
| `doc_type` | enum | Yes | `QUARTERLY_RESULTS` \| `PRESS_RELEASE` \| `EXCHANGE_FILING` \| `RBI_PRESS` \| `SHOCK` |
| `doc_id` | string | Yes | Short-form identifier used in `chunk_id`, e.g. `Q3`, `PR-2026-11-14`. Must match `[A-Za-z0-9-]+` (no underscores — those are structural) |
| `quote` | string | Yes | Verbatim source text; ≤ **800 chars** |
| `url` | string | Yes | Real, resolvable, verbatim source URL |
| `as_of_ist` | string | Yes | ISO 8601 with `+05:30` suffix (e.g. `2026-11-14T16:10:00+05:30`) |
| `filing_date` | string | Optional | Required for filings (`doc_type ∈ {QUARTERLY_RESULTS, EXCHANGE_FILING, PRESS_RELEASE}`); optional for RSS |
| `page` | integer | Optional | Required for page-bearing sources (PDF filings) |
| `para` | integer | Yes | Paragraph index within page (or item index for RSS) |
| `hash_sha256` | string | Yes | SHA-256 of trimmed `quote` for tamper detection |

### 4.2 Uniqueness & Size Constraints

- **Uniqueness:** `(ticker, doc_id, passage_index)` where `passage_index` is the `n` in the `P<n>` suffix of `chunk_id` (§5). This is enforced by construction — `verify.ts` recomputes and rejects duplicates.
- **Per-quote cap:** `quote.length <= 800` chars. Longer passages split at sentence boundaries.
- **Per-chunk overhead:** ≤ 1 KB serialized JSON.
- **Per-ticker chunk file:** ≤ 80 KB minified (`JSON.stringify(x, null, 0)`).

### 4.3 Ephemeral Chunk Types (Never Persisted)

Two chunk types exist at runtime but are **never written to `data/processed/chunks/`**:

| Type | Where created | Persistence | Owner |
|:---|:---|:---|:---|
| `[SHOCK_<4-hex>_P1]` | `/api/shock` request handler | Session-scoped; in-memory response only | `07` classification, `10` runbook |
| Sandbox `source_tier: 3` chunks | `/api/ticker` request handler | Session-scoped; in-memory response only | This doc + `14` |

If a judge reloads the page or clicks **1-Click Reset**, ephemeral chunks disappear. The frozen `data/processed/` baseline is the only persistent evidence store.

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

**Regex used by `scripts/verify.ts` (rejects anything else):**

```
^\[(?:NSE_[A-Z0-9&-]+_[A-Za-z0-9-]+_P\d+|RBI_RSS_\d{4}_P\d+|SHOCK_[0-9a-f]{4}_P1)\]$
```

**Notes:**

- SHOCK hash is **4 hex chars**, matching `01 §FR-04`'s `[SHOCK_4F9A_P1]` example and `03 §4`'s diagram caption.
- `RBI_RSS_<MMDD>` is month-day only (year disambiguation deferred; project lifetime is days not years).
- `doc_id` uses hyphens, never underscores, so structural separators stay unambiguous.

Agents may emit **only** `chunk_id` and `quote`. All hydration of `url`, `as_of_ist`, and `source_tier` is deterministic server code per `05 §FR-04`.

---

## 6. `T`-Cutoff Anti-Leakage (Live-Era Definition)

**`T` is the `as_of_ist` of the frozen baseline snapshot in `data/processed/`.** It is not a fixed calendar date — it is whatever timestamp `scripts/build-snapshot.ts` wrote into `data-sources.json::generated_at_ist` when the committed baseline was generated.

```mermaid
flowchart LR
    PRE["Pre-T<br/>as_of_ist < T<br/><br/>Allowed: 1Y walk-forward backtest<br/>Forbidden: informs live forecast"]
    T["T<br/>as_of_ist == T<br/><br/>Baseline snapshot sources<br/>T = generated_at_ist in data-sources.json"]
    POST["Post-T<br/>as_of_ist > T<br/><br/>Allowed: live quotes, live shocks,<br/>live judge injections"]

    PRE --> T --> POST

    subgraph ENF["Enforcement"]
        E1["06 rejects pre-T as forecast input"]
        E2["08 uses pre-T strictly for backtest"]
        E3["05 rejects quote whose as_of_ist<br/>conflicts with doc filing date"]
    end
```

| Window | Definition | Allowed Use |
|:---|:---|:---|
| **Pre-`T`** | `as_of_ist < T` | Walk-forward backtests only (`06`, `08`). Cannot inform current forecasts. |
| **At `T`** | `as_of_ist == T` | Baseline snapshot sources. |
| **Post-`T`** | `as_of_ist > T` | Live shocks, live quotes, live RSS, live judge injections. Must carry shock provenance per §4.3 when consumed by `/api/shock`. |

**Live quotes are always post-`T` by construction.** `/api/refresh` fetches post-`T` data and marks it `LIVE_DELAYED` or `NSE_CLOSED_LAST_CLOSE` per `01 §3.3`. Both tags are post-`T` by definition.

**Enforcement:**

- `06` rejects any pre-`T` observation as an input to a live forecast.
- `08` uses pre-`T` strictly for walk-forward Sharpe/MDD validation.
- `05` rejects any quote whose `as_of_ist` conflicts with its chunk's `filing_date`.
- `verify.ts` (check 3, per `03 §10.3`) audits that all `forecasts.json` citations resolve to chunks with `as_of_ist <= T`.

---

## 7. Verbatim-Filing-Only Mandate

Tier-1 filing excerpts for the core watchlist must consist **exclusively** of real, verbatim text sourced directly from official NSE/BSE corporate disclosures or company press releases, paired with real, verifiable URLs and filing dates.

**Prohibited:**

- LLM-generated or "reconstructed" filing text.
- Paraphrased, summarised, or translated filing text presented as a quote.
- Filing excerpts with unverifiable or fabricated URLs.
- Excerpts with placeholder tickers or masked dates.
- Quote strings altered by even one character from source (beyond `trim()`).

**Required for every chunk:**

1. `hash_sha256` matches source passage byte-for-byte after `trim()`.
2. `url` resolves to the actual NSE/BSE/company page (manually spot-checked during snapshot build).
3. `filing_date` matches the source document's stated date.

**Verification hooks:**

- `scripts/verify.ts` recomputes `hash_sha256` for every chunk on every push (check 3).
- `05` rejects any agent claim whose `quote` is not a verbatim substring of the referenced chunk.
- `04` receives only chunks that passed §7's gates — no raw HTML, no scraped-but-unhashed text.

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
│   ├── processed/                        ← committed to git, read-only at runtime
│   │   ├── forecasts.json                (owned by 06 + 11)
│   │   ├── portfolio.json                (owned by 08 + 11)
│   │   ├── quarantine-ledger.json        (owned by 07)
│   │   ├── data-sources.json             (owned by 13 — this doc)
│   │   └── chunks/
│   │       ├── RELIANCE.NS.json          (owned by 13)
│   │       ├── TCS.NS.json
│   │       └── ... (12 files total)
│   └── cache/                            ← gitignored, resumable batch checkpoints
│       ├── RELIANCE.NS.json              (per-ticker checkpoint from build-snapshot)
│       └── ... (12 files total)
├── scripts/
│   ├── smoke-test.ts                     pre-build gate (Yahoo + RSS + NIM)
│   ├── build-snapshot.ts                 writes data/processed/ + data/cache/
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
| `forecasts.json` | 06 + 11 | Reference only — numeric fields must trace to chunk IDs or quant series keys |
| `portfolio.json` | 08 + 11 | Reference only — reconciled against whole-share solver |
| `quarantine-ledger.json` | 07 | Reference only — `07` owns entry schema |
| `data/cache/<TICKER>.json` | `build-snapshot.ts` | Gitignored; resumable checkpoint; never read at runtime |

**Rule:** any file not listed here does **not** belong in `data/processed/`. New files require a version bump of this doc.

### 9.3 Serialization Rule

- All JSON written to `data/processed/` is **minified** — `JSON.stringify(x, null, 0)`.
- No pretty-printing at rest. Preserves the `< 10 MB` budget.
- Gzip is **not** applied at rest; the repo already compresses transitively.

### 9.4 `data/cache/` Format (Gitignored, Internal)

Each `data/cache/<TICKER>.json` is a resumable checkpoint used by `build-snapshot.ts` to avoid re-fetching on partial failures. Its internal shape is **implementation-private** — not part of any spec, not validated by `verify.ts`, and not read at runtime by any API route. The only external contract is:

- It exists only for the 12 watchlist tickers (named `<TICKER>.json` matching the chunks directory).
- It is excluded by `.gitignore` (`/data/cache` per Batch 1).
- `build-snapshot.ts --fresh` deletes and rebuilds all cache files.

---

## 10. `< 10 MB` Indexing Budget

| Path | Git Tracked? | Target Size | Purpose |
|:---|:---:|:---|:---|
| `src/` (App, `lib/`, CSS) | Yes | ~400 KB | Application code, API routes, pure domain modules |
| `docs/` | Yes | ~250 KB | Architecture, PRD, compliance, benchmarks, runbooks |
| `data/processed/{forecasts,portfolio,quarantine-ledger,data-sources}.json` | Yes | ~190 KB | Compact baselines rendered on page load (`0` LLM calls) |
| `data/processed/chunks/<TICKER>.json` (12 files) | Yes | ~550 KB | Real verbatim Tier-1 filing excerpts, lazy-loaded via `/api/chunks/[ticker]` |
| `data/cache/`, `node_modules/`, `.next/`, `.env*` | **No** (`.gitignore`) | `0 KB` in Git | Resumable batch cache, dependencies, build output, API keys |
| **Total tracked repo** | — | **~1.4 MB** | Safely below `10 MB` hygiene ceiling (mirrors `03 §10.1`) |

**Per-file budgets enforced by `verify.ts` (check 1, per `03 §10.3`):**

- Any single `chunks/<TICKER>.json` > 80 KB → fail.
- `data/processed/` total > 900 KB → fail.
- Full repo > 10 MB → fail.

---

## 11. `data-sources.json` Manifest Schema

Machine-readable manifest satisfying `01 §FR-10` ("Machine-readable manifest of every live API, RSS feed, and filing source used, mirrored in `README.md`") and `03 §10.3` check 2. Consumed by `15` (cost/latency audit) and by `verify.ts`.

**Top-level fields:**

| Field | Type | Notes |
|:---|:---|:---|
| `version` | string | Semver of this manifest, e.g. `1.0.0` |
| `generated_at_ist` | string | ISO 8601 with `+05:30`. **This value IS `T`** (see §6) |
| `market_data[]` | array | One entry per provider (Yahoo, stock-nse-india, each RSS feed) |
| `ai_models[]` | array | One entry per NVIDIA NIM model ID referenced in `02` and `03 §7` |
| `ai_coding_assistants[]` | array | Per hackathon disclosure rule — Antigravity, Gemini |
| `excluded_sources[]` | array | Explicit list of sources considered and rejected, with one-line reason |

**`market_data[]` entry:**

| Field | Type | Notes |
|:---|:---|:---|
| `id` | string | Stable slug, e.g. `YAHOO_FINANCE`, `RBI_PRESS` |
| `name` | string | Human-readable |
| `url` | string | Provider homepage or docs URL |
| `tier` | integer | 1–4 |
| `usage` | string | What data is pulled |
| `provider_terms_note` | string | Short terms-of-use summary (required for any feed with a personal-use restriction) |

**`ai_models[]` entry:**

| Field | Type | Notes |
|:---|:---|:---|
| `id` | string | Exact NIM model ID (must match `scripts/smoke-test.ts` `NIM_MODELS`) |
| `role` | string | `sanitizer` \| `macro_verifier` \| `debate` \| `live_judge` \| `offline_judge` |
| `provider` | string | `NVIDIA NIM` |

**Invariants (checked by `verify.ts` check 2):**

1. Every `IMMUTABLE_RSS_FEEDS` entry (Batch 1) appears exactly once in `market_data[]`.
2. Every model ID in `NIM_MODELS` (smoke-test.ts) appears exactly once in `ai_models[]`.
3. Every AI coding assistant named in `README.md §10` appears exactly once in `ai_coding_assistants[]`.
4. `excluded_sources[]` contains `Upstox Personal API` (terms guard per `01 §3.2`).
5. `generated_at_ist` equals the `T` referenced in every `forecasts.json` record's provenance chain.

---

## 12. Reproducibility & Snapshot Regeneration

`data/processed/` is a **frozen, deterministic artifact**. Regeneration follows this sequence:

```mermaid
sequenceDiagram
    autonumber
    participant SMK as scripts/smoke-test.ts
    participant YF as yahoo-finance2 + RSS + NIM
    participant BS as scripts/build-snapshot.ts
    participant FS as data/cache + data/processed
    participant VER as scripts/verify.ts
    participant GIT as git

    SMK->>YF: reachability probe (3s per source)
    YF-->>SMK: pass / fail
    alt any source fail
        SMK-->>SMK: exit 1 (block snapshot)
    else all pass
        SMK->>BS: proceed
        BS->>YF: fetch raw data per ticker
        YF-->>BS: raw payloads
        BS->>FS: write data/cache/<TICKER>.json (checkpoint)
        BS->>FS: write data/processed/chunks/<TICKER>.json (verbatim + hash)
        BS->>FS: write forecasts.json, portfolio.json,<br/>quarantine-ledger.json, data-sources.json (incl. T)
        BS->>VER: run pre-push audit
        VER-->>GIT: pass → git commit "baseline <T>"
    end
```

**Determinism sources:**

- `yahoo-finance2` output is snapshotted to `data/cache/` first; re-runs reuse cache unless `--fresh` is passed.
- NIM inference is non-deterministic by temperature — `build-snapshot.ts` writes the *verified* output, not the raw response. Randomness is confined to the `build-snapshot` step and never re-rolled per judge.
- `T` is recorded inside `data-sources.json::generated_at_ist` and inside each `forecasts.json` record's `as_of_ist`.

**Smoke-test contract:** `scripts/smoke-test.ts` must exit `0` before `build-snapshot.ts` runs. It is documented in `README.md` quickstart as a mandatory pre-step. Its checks are the pre-build gate in `03 §2`.

---

## 13. Why / Why Not — Key Decisions

| Decision | Why | Why Not |
|:---|:---|:---|
| Live market data over anonymised dataset | Matches PRD v2.5; lets judges click through verbatim URLs; preserves anti-hallucination intent via §7 | Anonymised dataset cannot be verified by judges; masks whether quotes are real |
| `T` as snapshot `as_of_ist`, not fixed calendar date | Single source of truth; regenerates cleanly; live quotes are always post-`T` by construction | Fixed `T` breaks whenever snapshot regenerates |
| `chunk_id` format `[NSE_<TICKER>_<doc_id>_P<n>]` | Matches `01 §FR-04` examples exactly; keeps ID short and human-readable | Including `doc_type` in ID makes IDs long (`[NSE_RELIANCE_QUARTERLY_RESULTS_P2_1]`) |
| Per-quote 800-char cap | Prevents prompt-budget explosion in `04`; forces genuinely verbatim excerpts, not disguised summaries | Uncapped quotes blow past 4k-token context window |
| Minified JSON in `data/processed/` | `< 10 MB` budget (§10) | Pretty-printed JSON × 12 tickers exceeds ceiling |
| Tier-3 dedup separate from Tier-4 burst | Protects legitimate syndicated Reuters/PTI from false manipulation flags; keeps Tier-4 detection sharp | Unified dedup flags real wire news as coordinated hype |
| `[SHOCK_*]` session-scoped, never persisted | Preserves baseline immutability; prevents concurrent judges colliding | Persisting shock chunks mutates `data/processed/` and breaks stateless serverless contract |
| `data/cache/` gitignored + internal format | Resumable checkpoints are build-time artifacts; committing them bloats repo | Committing cache inflates repo and drifts from actual snapshot |
| `hash_sha256` per chunk | `verify.ts` check 3 can deterministically detect tampering without re-fetching source | Without hash, verify must re-fetch every chunk on every push — slow and rate-limit-prone |
| Ownership boundary in §9.2 | Prevents schema drift across 13/05/06/07/08/11 | Overlapping ownership leads to contradictory fields in `verify.ts` |
| `doc_id` uses hyphens, never underscores | Underscore is a structural separator in `chunk_id`; hyphens avoid regex ambiguity | Underscores in `doc_id` would make the `chunk_id` regex back-track |

---

## 14. Downstream / Upstream Doc Links

**Upstream (sources this doc depends on):**

- `00-doc-tracker.md` — Sprint order (Note: §1 row 13 tracker language is being retired in A4; §4 item 3 rewritten to match live edition)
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
- `README.md` — links this doc from §10 disclosures; mirrors `data-sources.json` invariants (§11)

---

**End of `13-DATASET-AND-INGESTION.md` v1.1**

---

## Changelog v1.0 → v1.1

**Fixed (correctness against 01/03/Batch-1):**

1. **Chunk ID format** — v1.0 used `[RELIANCE_Q3_P2]`; corrected to `[NSE_RELIANCE_Q3_P2]` matching `01 §FR-04` examples. Regex rewritten accordingly.
2. **SHOCK hash length** — v1.0 regex said `{8}` but example showed `4F9A` (4 chars) and `03 §4` confirms 4. Fixed to `{4}`.
3. **Uniqueness key** — v1.0 said `(ticker, doc_id, page, para)`; simplified to `(ticker, doc_id, passage_index)` because `chunk_id` embeds passage index (page/para remain metadata).
4. **`doc_id` field missing** — added to §4.1 field contract; `doc_id` is what appears in `chunk_id`, `doc_type` is the enum category. Resolves ambiguity in v1.0.

**Added:**

5. **§4.3 Ephemeral chunk types** — clarifies `[SHOCK_*]` and sandbox `source_tier: 3` chunks are both session-scoped and never persisted.
6. **§4.4 Adjusted-close mandate** — `01 §FR-01` demanded it as a hard rule; v1.0 only mentioned `adjclose` in a table cell. Now a dedicated subsection with Indian split/bonus rationale.
7. **§9.4 `data/cache/` format** — internal, gitignored, not validated. Prevents future ambiguity.
8. **§11 `generated_at_ist` = `T`** — locked invariant #5 so `data-sources.json` and §6 cannot drift.
9. **§13 two new Why/Why-Not rows** — `chunk_id` format choice, `hash_sha256` inclusion.
10. **§3.1 sector distribution sentence** — makes the `25%` sector cap in `08` visibly defensible.

**Mermaid diagrams added:**

11. **§2** — tier routing flowchart (replaces ASCII box)
12. **§3.2** — watchlist vs sandbox decision tree
13. **§6** — T-cutoff three-window timeline
14. **§12** — reproducibility sequence diagram

**Cross-check matrix (source → this doc):**

| Source clause | Doc section | Status |
|:---|:---|:---|
| `01 §3.1` watchlist (12 tickers, MARUTI.NS not TATAMOTORS.NS) | §3.1 | ✅ |
| `01 §3.1` sandbox regex + tag | §3.2 | ✅ |
| `01 §3.2` four-tier hierarchy | §2 | ✅ |
| `01 §3.2` Upstox provider-terms guard | §2, §11 inv. 4 | ✅ |
| `01 §3.3` 403 fallback + freshness badges | §6 | ✅ |
| `01 §FR-01` adjclose mandate | §4.4 | ✅ |
| `01 §FR-01` sandbox isolation / no portfolio mutation | §3.2 | ✅ |
| `01 §FR-01` separated sentiment (Tier-3 vs Tier-4) | §2, §8 | ✅ |
| `01 §FR-04` chunk ID examples | §5 | ✅ |
| `01 §FR-04` server hydration rule | §5 | ✅ |
| `01 §FR-05` Tier-4 vs Tier-3 dedup boundary | §8 | ✅ |
| `01 §FR-10` `data-sources.json` manifest | §11 | ✅ |
| `01 §FR-10` forecasts.json reference | §1.2, §9.2 | ✅ |
| `03 §2` pipeline read-only production guarantee | §9, §9.2 | ✅ |
| `03 §3` 3s `AbortController` per source | §2 table | ✅ |
| `03 §4` `[SHOCK_<hash>_P1]` format | §5, §4.3 | ✅ |
| `03 §9` `WATCHLIST_TICKERS` Set gate | §3.1 | ✅ |
| `03 §10.1` size budget (~1.4 MB total) | §10 | ✅ |
| `03 §10.3` check 1 (branch/size/env) | §10 | ✅ |
| `03 §10.3` check 2 (README + manifest) | §11 | ✅ |
| `03 §10.3` check 3 (verbatim + citations) | §7, §6 | ✅ |
| `03 §11` directory tree shape | §9.1 | ✅ |
| `03 §11` `data/cache/` gitignored | §9.1, §9.4 | ✅ |
| Batch 1 `WATCHLIST` (12 entries) | §3.1 | ✅ |
| Batch 1 `WATCHLIST_TICKERS` Set | §3.1 | ✅ |
| Batch 1 `NSE_TICKER_REGEX` | §3.2 | ✅ |
| Batch 1 `IMMUTABLE_RSS_FEEDS` (4 feeds) | §11 inv. 1 | ✅ |
| Batch 1 `.gitignore` `/data/cache` | §9.1, §10 | ✅ |
| Batch 1 `smoke-test.ts` gate | §12 | ✅ |
| `00-doc-tracker` §1 row 13 stale language | §1.1 (retired) + §14 upstream note | ⚠ A4 pending |
| `00-doc-tracker` §4 item 3 stale language | §1.1 (retired) + §14 upstream note | ⚠ A4 pending |

---

## Review gates before A2

1. **Chunk ID format** — confirm `[NSE_RELIANCE_Q3_P2]` (matching 01) is what you want, not `[RELIANCE_QUARTERLY_RESULTS_P2_1]`.
2. **`doc_id` semantics** — confirm `doc_id` = short form (`Q3`, `PR-2026-11-14`) and `doc_type` = enum category. This is the cleanest split I could find.
3. **Passage index `n`** — is it unique per document, or per ticker+doc_id? Currently per `(ticker, doc_id)`. That matches the uniqueness key.
4. **§4.3 ephemeral chunks** — accept that sandbox items (not just shocks) are session-scoped?
5. **Mermaid diagrams render** — check §2, §3.2, §6, §12 in your markdown viewer. If any break, I'll convert to ASCII.
6. **`hash_sha256` field** — accept this addition to the schema (not in 01/03)?
7. **Tracker retirement** — acknowledge A4 will fix §1 row 13 and §4 item 3 to match §1.1 here.
