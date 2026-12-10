# 05 — Deterministic Citation Verifier & Compliance Linter

* **Project:** ThesisGuard — Autonomous Multi-Agent Equity Research & Risk Desk
* **Module:** `src/lib/verifier.ts` (zero LLM calls, zero framework imports)
* **Document Version:** 1.0 (Synced with `src/lib/verifier.ts` and `src/lib/agents.ts`)
* **Status:** Approved Blueprint
* **Rubric Target:** Citation Accuracy / Faithfulness (20% Weight)
* **Spec References:** `docs/01-PRD-AND-SCOPE.md` §FR-04, §FR-08; `docs/03-SYSTEM-ARCHITECTURE.md` §5, §9

---

## 1. Core Philosophy: Trust Nothing the Model Cites

Asking an LLM to "only cite real sources and include URLs" fails predictably: models paraphrase numbers slightly, invent plausible-looking NSE PDF links, or cite paragraphs that do not exist. ThesisGuard removes citation authority from the LLM entirely through four deterministic invariants:

1. **Restricted LLM Output Surface:** Debate agents emit `ref_id` and `quote` strings only—never URLs, filing dates, IST timestamps, or source tiers.
2. **Exact Verbatim + Numeric Verification:** Every claim is checked programmatically against the indexed chunk store and deterministic `QuantContext` before advancing to the next round.
3. **Granular Partial Claim Stripping:** Invalid claims are dropped individually and logged in `removed_claims` rather than discarding an entire analyst brief.
4. **Server-Side Metadata Hydration & Compliance Linting:** Authoritative `url`, `as_of_ist`, and `source_tier` fields are attached exclusively from `data/processed/chunks/`, and agent-authored prose is stripped of prohibited advisory phrases while leaving verbatim source quotes untouched.

---

## 2. Chunk ID Convention & Store Schema

Per-ticker filing excerpts live in `data/processed/chunks/<TICKER>.json` (12 watchlist files total) and are loaded lazily so initial page rendering carries minimal payload weight.

### 2.1 Identifier Formats

| Source Type | Pattern | Example |
| :--- | :--- | :--- |
| Pre-indexed corporate filing | `[NSE_<SYMBOL>_<PERIOD>_P<NUM>]` | `[NSE_RELIANCE_Q3_P1]`, `[NSE_TCS_Q3_P2]` |
| Verified live shock payload | `[SHOCK_<4-HEX>_P1]` | `[SHOCK_6ee8_P1]` |

### 2.2 Canonical Chunk Record

```json
{
  "chunk_id": "[NSE_RELIANCE_Q3_P1]",
  "ticker": "RELIANCE.NS",
  "source_tier": 1,
  "doc_type": "QUARTERLY_RESULTS",
  "doc_id": "Q3FY24",
  "quote": "Reliance Retail delivered a strong performance with Revenue of 83,063 crore, up 23.8% Y-o-Y, led by grocery and fashion & lifestyle businesses.",
  "url": "[https://www.ril.com/InvestorRelations/Downloads/FinancialAndOperationalHighlights/Q3FY24.pdf](https://www.ril.com/InvestorRelations/Downloads/FinancialAndOperationalHighlights/Q3FY24.pdf)",
  "as_of_ist": "2024-01-19T16:00:00+05:30",
  "filing_date": "2024-01-19",
  "page": 1,
  "para": 1,
  "hash_sha256": "<64-character lowercase SHA-256 hex digest of UTF-8 quote>"
}
```

### 2.3 Bracket Normalization (`normalizeChunkId`)

Small fast models occasionally drop brackets (`NSE_RELIANCE_Q3_P1`) or double-wrap them (`[[NSE_RELIANCE_Q3_P1]]`). Both `src/lib/verifier.ts` (`normalizeChunkId`) and `src/lib/agents.ts` (`formatChunkId`) trim whitespace, strip all leading `[` and trailing `]` characters, and re-wrap the inner identifier in a single pair `[...]`. The same normalizer is used during both verification and server-side hydration so verified unbracketed claims are never silently dropped.

---

## 3. Verification & Hydration Flow

```mermaid
flowchart TD
    CLM["LLM Claim Input<br/>{ ref_id, quote } ONLY"] --> NORM["normalizeChunkId(ref_id)<br/>Strip extra/missing brackets -> [ID]"]
    NORM --> C1{"1. Chunk exists in<br/>Map<string, Chunk>?"}
    C1 -- "No" --> R1["Reject: chunk_not_found"]
    C1 -- "Yes" --> C2{"2. Non-empty & case-sensitive<br/>substring after collapseWs()?"}
    C2 -- "No" --> R2["Reject: quote_not_verbatim"]
    C2 -- "Yes" --> NUM["extractSignificantNumbers(quote)<br/>(%, bps, INR/Rs/₹, plain >= 10)"]
    NUM --> C3{"3. Every number within +/-15%<br/>of cited chunk OR QuantContext?"}
    C3 -- "No" --> R3["Reject: numeric_fidelity_<n>"]
    C3 -- "Yes" --> KEEP["Keep in verified[]"]

    R1 --> REM["Log in removed_claims[]<br/>(Partial Claim Stripping)"]
    R2 --> REM
    R3 --> REM

    KEEP --> HYD["hydrateCitations()<br/>Attach canonical chunk_id, url,<br/>as_of_ist, source_tier from store"]
    PROSE["Agent-Authored Prose<br/>(thesis, plain_language, downside_risk)"] --> LINT["lintCompliance()<br/>Scan original text against 11 regexes;<br/>strip matches & collapse spaces"]
    HYD --> INV{"evidence_status == VERIFIED<br/>AND hydrated.length == 0?"}
    LINT --> INV
    INV -- "Yes" --> FLAG["Invalid / Force Base-Rate Pull<br/>INSUFFICIENT_VERIFIED_EVIDENCE<br/>p clamped to [0.45, 0.55]"]
    INV -- "No" --> OUT["Citation-Locked Forecast Output"]
```

---

## 4. The 4-Stage Pipeline (`src/lib/verifier.ts`)

### Stage 1 — Single-Claim Verification (`verifyClaim`)

Accepts `(claim, chunks, quantContext)` and returns `{ ok: boolean; reason?: string }`:

1. **Chunk Existence (`chunk_not_found`):** Looks up `normalizeChunkId(claim.ref_id)` in `chunks: Map<string, Chunk>`.
2. **Verbatim Substring Match (`quote_not_verbatim`):** Collapses internal runs of whitespace and trims both ends on `claim.quote` and `chunk.quote` via `collapseWs()`, rejects empty quotes, and verifies `sourceQuote.includes(quote)` (case-sensitive).
3. **Numeric Fidelity (`numeric_fidelity_<n>`):** Runs `extractSignificantNumbers(quote)` to pull three categories of figures with Indian comma-group support (e.g., `2,42,000`, `18,540`):
   * Percentages and basis points (`%`, `percent`, `bps`, `basis point(s)`).
   * Currency amounts prefixed with `INR`, `Rs`, `Rs.`, or `₹` (`\u20B9`).
   * Plain numbers `>= 10` (small bare integers below `10`, such as `Q3`, are ignored to avoid ordinal false positives).

Each extracted number must match at least one number parsed from the cited chunk (`numbersInText`) or from `QuantContext` (the stock's 9 deterministic quant fields, the benchmark's `return_1y_pct` / `volatility_annualized_pct` / `last_price`, and `approved_small_integers`—supplied by `agents.ts` as `[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 25, 50, 100]`). Numeric comparison uses exact equality for `0` and `NUMERIC_TOLERANCE = 0.15` (`max(a, b) / min(a, b) <= 1.15`) to allow legitimate rounding representations.

### Stage 2 — Partial Claim Stripping (`stripInvalidClaims`)

Evaluates an array of claims sequentially with `verifyClaim()`, partitioning outputs into `verified: AgentClaim[]` and `removed: { claim, reason }[]`. `runDebate()` calls `stripInvalidClaims()` after Round 1 (for Bull, Bear, and Risk Auditor) and again after Round 2 (for Bull and Bear rebuttals) so Round 2 cross-examination only argues over claims that survived verification.

### Stage 3 — Server-Side Citation Hydration (`hydrateCitations`)

Maps each surviving claim through `chunks.get(normalizeChunkId(claim.ref_id))` and constructs a `Citation` containing the canonical `chunk.chunk_id`, trimmed `claim.quote`, `chunk.source_tier`, `chunk.as_of_ist`, and `chunk.url`. In offline `runDebate()`, `src/lib/agents.ts` applies the same lookup while additionally deduplicating repeated `chunk_id` references and falling back to the full `chunk.quote` whenever the judge cites a valid `ref_id` without repeating an exact substring.

### Stage 4 — Prohibited-Phrase Compliance Linter (`lintCompliance`)

Scans agent-authored text (`thesis_summary`, `plain_language_summary`, `downside_risk`) prior to output. Verbatim cited source quotes are **never** passed to the linter so official filing language remains unaltered.

| Label | Pattern Summary (Case-Insensitive, Word-Bounded) |
| :--- | :--- |
| `guaranteed_returns` | `guarantee(d) return(s) / profit(s) / gain(s) / outcome(s)` |
| `sure_shot` | `sure-shot` / `sure shot` / `sureshot` |
| `risk_free_returns` | `risk-free return(s) / profit(s) / investment(s)` |
| `buy_immediately` | `buy immediately` |
| `sell_immediately` | `sell immediately` |
| `investment_advice` | `investment advice` |
| `advisory_you_should` | `(you / investor(s)) should (definitely) (buy / sell)` |
| `assured_returns` | `assured return(s) / profit(s) / gain(s)` |
| `double_money` | `double your (money / investment)` |
| `guaranteed_multibagger` | `multibagger guaranteed` |
| `hundred_percent_guarantee` | `100% (guaranteed / safe / sure / profit)` |

* **Original-Text Matching:** Every pattern is tested against the **original** unmutated input string so overlapping violations (such as `"100% guaranteed profit"`, which hits both `hundred_percent_guarantee` and `guaranteed_returns`) are all reported. Matched phrases are then stripped and consecutive whitespace is collapsed to a single space.
* **False-Positive Protection:** Word-bounded multi-word phrases allow neutral occurrences like `"buy"` on its own to pass unflagged.

### High-Level Wrapper (`verifyAndHydrate`)

`src/lib/verifier.ts` also exports `verifyAndHydrate()`, combining `stripInvalidClaims()`, `hydrateCitations()`, and `lintCompliance()` into a single `VerifiedForecast` envelope with the invariant flag:

```ts
const allValid = hydrated.length > 0 || verdict.evidence_status !== 'VERIFIED';
```

---

## 5. Offline vs. Live Mode & On-Demand Chunk API

| Execution Path | Citation Schema | Evidence Status Rule |
| :--- | :--- | :--- |
| **Offline snapshot (`scripts/build-snapshot.ts`)** | Full schema (`claims` in R1/R2, `citations` in Judge). | `VERIFIED` only if judge succeeds, surviving verified claims meet `MIN_VERIFIED_CLAIMS`, and `hydrated.length > 0`. Otherwise forced to `INSUFFICIENT_VERIFIED_EVIDENCE` with `p` clamped to `[0.45, 0.55]`. |
| **Live single-stock shock (`POST /api/shock`)** | Simplified reasoning schema (no nested citations) for low latency on `bolt-e4b`. | The injected event itself is server-hydrated as `[SHOCK_<4-hex>_P1]`. Verified core baselines anchored to `baseline_probability` emit `LIMITED_FILING_PASSAGES` (or `INSUFFICIENT_VERIFIED_EVIDENCE` on judge failure); unindexed tickers clamp to `[0.45, 0.55]`. |
| **Live sandbox (`POST /api/ticker`)** | None (`0` LLM calls; quant-only). | Always `INSUFFICIENT_VERIFIED_EVIDENCE` with `quant_prior` pulled into `[0.45, 0.55]`. |

When a user clicks a citation chip (`T1`) in the Forecast Card, the browser requests `GET /api/chunks/[ticker]`. The route validates `ticker` strictly against the static `WATCHLIST_TICKERS` `Set` before reading from disk, returning `HTTP 200` with the ticker's chunk array for valid core symbols and `HTTP 404` for unknown tickers or path-traversal probes (such as `..%2Fportfolio`).

---

## 6. Design Trade-Offs (Why & Why Not)

| Decision | Chosen Approach (**Why**) | Rejected Alternative (**Why Not**) |
| :--- | :--- | :--- |
| **Quote Matching** | **Case-sensitive verbatim substring check (after whitespace normalization).** Deterministic, sub-millisecond, zero extra model calls, and guarantees exact passage traceability. | **LLM-as-a-judge or embedding similarity:** Adds inference latency/cost and allows subtle sign flips or altered figures to score as "semantically similar." |
| **Failure Handling** | **Partial claim stripping.** Keeps valid verified arguments alive while removing only hallucinated claims, improving recall on smaller fast models. | **Whole-brief rejection:** One misplaced punctuation mark in a 4-claim brief would discard three valid Tier-1 citations and collapse legitimate theses to neutral. |
| **Metadata Provenance** | **Server-side hydration from `Map<string, Chunk>`.** Makes fabricated URLs, altered filing dates, and spoofed source tiers structurally impossible. | **Allowing LLMs to output `url` and `as_of_ist`:** Models routinely hallucinate broken investor-relations links or confuse fiscal quarters. |
| **Compliance Enforcement** | **Deterministic regex stripping against the original text.** Zero latency, reproducible audit logs, and guaranteed detection of overlapping advisory phrases. | **Second LLM rewriting pass:** Doubles judge-hop latency, risks introducing unverified numbers, and can still re-emit soft promissory phrasing. |

---

## 7. Automated Test Coverage (`scripts/test-verifier.ts`)

The verifier suite runs offline via `npm test` with **23 passing checks (0 failures)** across 10 test groups:

* Significant number extraction: percentages + Indian currency grouping, mixed figures, skipping small ordinals (`Q3`), and basis points (`4` checks).
* Single-claim verification: valid verbatim claim, fabricated quote (`quote_not_verbatim`), missing chunk (`chunk_not_found`), and numeric fidelity inside a verbatim quote (`4` checks).
* Partial claim stripping: preserves `3/4` valid claims and logs the stripped reason (`1` check).
* Citation hydration: verifies HTTPS URLs, IST `+05:30` timestamps, and `source_tier = 1` (`3` checks).
* Compliance linter: clean baseline text, multi-violation detection, overlapping `"100% guaranteed profit"` detection, and zero false positive on standalone `"buy"` (`5` checks).
* End-to-end `verifyAndHydrate()` pipeline and the `VERIFIED`-with-zero-citations invariant check (`6` checks).

---

## 8. Current Baseline Coverage & Known Limitations

* **Baseline Filing Depth:** 2 of 12 core watchlist tickers (`RELIANCE.NS` and `TCS.NS`) carry indexed Q3FY24 verbatim Tier-1 excerpts (6 chunks total, each with a SHA-256 quote digest). The remaining 10 tickers contain empty chunk arrays and are honestly flagged `INSUFFICIENT_VERIFIED_EVIDENCE` inside `[0.45, 0.55]`.
* **Strict Substring Sensitivity:** Because `verifyClaim()` is case-sensitive after collapsing whitespace, a minor capitalization or punctuation edit by an agent drops that claim as `quote_not_verbatim`—an intentional bias toward precision over recall.
* **Numeric Tolerance Margin:** `NUMERIC_TOLERANCE = 0.15` is deliberately permissive to tolerate rounding variants; in practice, fabrication inside that band is blocked because the verbatim substring check runs first against the source quote.