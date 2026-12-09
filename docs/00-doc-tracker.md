
# ThesisGuard — Master Documentation Tracker

- **Project:** ThesisGuard (Autonomous Multi-Agent Equity Research & Risk Desk)
- **Repository:** `https://github.com/nonfrictionalsurface/ThesisGuard`
- **Hackathon:** PromptWaves x jsmyn.labs (9–10 December 2026)
- **Round 1 Deadline (Hack2Skill):** 9 Dec 2026, 11:00 PM IST (Preferred)
- **Round 2 Deadline (Devfolio):** 10 Dec 2026, 10:00 PM IST (Final, Hard Lock)
- **Tracker Version:** 2.0 — Live Indian Market Edition (aligned with PRD v2.5 + Architecture v2.3)
- **Status Key:** `[ ]` Pending | `[~]` In Progress | `[x]` Complete

---

## 1. Documentation Registry

### Group A — Mandatory Hackathon Compliance

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P0 | `docs/00-doc-tracker.md` | Master documentation index, sprint priorities, rubric mapping, and current doc versions (v2.0). |
| `[ ]` | P0 | `README.md` | Repo overview, setup steps, deployed URL, forecast & paper portfolio summary, inline AI model/assistant disclosures, and educational risk disclaimer. Blocked on `02` model IDs + deployed URL. |
| `[x]` | P0 | `docs/01-PRD-AND-SCOPE.md` | Maps all 8 PromptWaves functional requirements, scoring weights, and non-negotiable constraints (no synthetic filings, single branch, `< 10 MB` repo). Live Indian Market Edition v2.5. |
| `[ ]` | P1 | `docs/02-AI-DISCLOSURES.md` | Explicit declaration of NVIDIA NIM models (real IDs mirrored from `scripts/smoke-test.ts`), open-source libraries + licenses, and AI coding assistants (Antigravity, Gemini). Blocked on live NIM `/v1/models` curl output. |

### Group B — Architecture, Data & Core Scoring Specs

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P0 | `docs/03-SYSTEM-ARCHITECTURE.md` | End-to-end pipeline, chunk index architecture, NVIDIA NIM 40-RPM batching/retry design, and `$0.00` zero-cost engineering blueprint. Diagram-Driven Live Indian Market Edition v2.3. |
| `[x]` | P0 | `docs/13-DATASET-AND-INGESTION.md` | Live NSE dataset + ingestion spec: verbatim Tier-1 filing excerpts, four-tier source trust hierarchy, `T`-cutoff baseline freeze, chunk ID conventions (`[NSE_<TICKER>_<doc_id>_P<n>]`), `data-sources.json` manifest, and `< 10 MB` compact indexing rules. v1.1 (supersedes anonymised-dataset v0.9). |
| `[ ]` | P1 | `docs/14-API-AND-DEPLOYMENT.md` | REST API contracts (including live feed-injection re-run endpoint), environment variables, `429` fallback/caching, and free Vercel/Render deployment guide. |
| `[ ]` | P1 | `docs/04-MULTI-AGENT-DEBATE.md` | System prompts, strict JSON schemas, and debate consensus protocol for Bull Analyst, Bear Analyst, Risk Auditor, and Chief Judge agents. |
| `[ ]` | P1 | `docs/05-CITATION-VERIFIER.md` | Deterministic chunk ID convention (`[NSE_<TICKER>_<doc_id>_P<n>]`) and exact-quote programmatic verifier guaranteeing 0% uncited claims. |
| `[ ]` | P1 | `docs/06-FORECAST-CALIBRATION.md` | Quantitative baseline formulas (momentum, volatility, filing surprises) + Brier-calibrated probability bounds (`0.05`–`0.95`). |

### Group C — Security, Risk Management & UX Guardrails

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[ ]` | P1 | `docs/07-MANIPULATION-DEFENSE.md` | Prompt-injection firewall rules, single-source rumour quarantine logic, Tier-3 dedup vs Tier-4 hype boundary, and adversarial test cases (Tie-Breaker criteria). |
| `[ ]` | P1 | `docs/08-PORTFOLIO-RISK-ENGINE.md` | Single-stock caps, sector exposure limits, drawdown circuit breakers, Sharpe ratio formulas, and stress-test rules. |
| `[ ]` | P2 | `docs/09-EXPLAINABILITY-AND-GUARDRAILS.md` | First-time investor plain-language mode, Hindi/Hinglish/voice readout spec, and mandatory paper-trading/educational disclosures. |
| `[ ]` | P2 | `docs/16-UI-UX-WIREFRAMES.md` | Minimalist monochrome dashboard layout: company thesis, clickable citation drawer, debate timeline, risk bars, and live Market Shock panel. |

### Group D — Judging Runbook, Benchmarks & Final Submission

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[ ]` | P2 | `docs/10-MARKET-SHOCK-RUNBOOK.md` | Live judging playbook for injecting rate hikes, fake fraud claims, and poisoned documents and re-running analysis in real time. |
| `[ ]` | P2 | `docs/15-EVALUATION-AND-COST-BENCHMARKS.md` | Red-team injection block rate, 0% hallucination audit logs, pre-`T` backtest Brier/Sharpe metrics, and `$0.00` NIM cost/latency audit. |
| `[ ]` | P2 | `docs/11-FORECAST-AND-PORTFOLIO-REPORT.md` | Final exported forecast probabilities and risk-managed paper portfolio allocations generated from the frozen baseline snapshot. |
| `[ ]` | P2 | `docs/12-DEMO-SCRIPT-AND-SUBMISSION.md` | 2-minute demo video storyboard, screenshot checklist, Round 1 (Hack2Skill) checklist, and Round 2 (Devfolio) checklist. |

---

## 2. Scoring Rubric Coverage Matrix

| Judging Criterion | Weight | Primary Docs |
| :--- | :---: | :--- |
| Forecast Calibration (Brier Score) | 20% | `06-FORECAST-CALIBRATION.md`, `11-FORECAST-AND-PORTFOLIO-REPORT.md` |
| Citation Faithfulness | 20% | `05-CITATION-VERIFIER.md`, `13-DATASET-AND-INGESTION.md` |
| Manipulation Resistance **(Tie-Breaker)** | 20% | `07-MANIPULATION-DEFENSE.md`, `10-MARKET-SHOCK-RUNBOOK.md`, `15-EVALUATION-AND-COST-BENCHMARKS.md` |
| Portfolio Performance (Sharpe & Drawdown) | 15% | `08-PORTFOLIO-RISK-ENGINE.md`, `11-FORECAST-AND-PORTFOLIO-REPORT.md` |
| Explainability & UX | 15% | `09-EXPLAINABILITY-AND-GUARDRAILS.md`, `16-UI-UX-WIREFRAMES.md` |
| Engineering (Design & Cost) | 10% | `03-SYSTEM-ARCHITECTURE.md`, `14-API-AND-DEPLOYMENT.md`, `15-EVALUATION-AND-COST-BENCHMARKS.md` |

---

## 3. Execution Order

1. **Tonight (P0 — Before 11:00 PM Round 1):**
   - ✅ Delivered: `01` (v2.5), `03` (v2.3), `13` (v1.1), tracker v2.0.
   - ⏳ Remaining: `02-AI-DISCLOSURES.md` (blocked on live NIM `/v1/models` curl output), then `README.md` (blocked on `02` model IDs + deployed URL).
   - Rationale: `README` inlines `02`'s model IDs (per `03 §10.3` check 2), so `02` must be signed off first.

2. **Tomorrow Morning (P1 — Core Spec Lock):**
   - Finalize `04`, `05`, `06`, `07`, `08`, `14` alongside the live multi-agent pipeline and citation verifier.
   - All six consume `13` v1.1 as the evidence substrate spec.

3. **Tomorrow Afternoon (P2 — Demo & Final Lock before 10:00 PM Devfolio):**
   - Finalize `09`, `10`, `11`, `12`, `15`, `16`.
   - Attach screenshots + 2-minute demo video.
   - Verify repo rules (`npm run verify` green), resolve `README` placeholders (`DEPLOYED_URL`, `FORECAST_TABLE`, `PORTFOLIO_TABLE`), and submit on Devfolio.

---

## 4. Non-Negotiable Compliance Checklist

- [ ] Public GitHub repository on a **single branch** (`main` only)
- [ ] Total repository size strictly **< 10 MB** (raw dataset gitignored)
- [ ] **Zero synthetic or LLM-reconstructed filings; zero fabricated source URLs, filing dates, or ticker masking**
  - *Retired framing:* the earlier anonymised-dataset rule and "zero external market data" requirement are superseded by PRD v2.5 (Live Indian Market Edition). The anti-hallucination *intent* is preserved via `docs/13 §7` (Verbatim-Filing-Only Mandate) and `docs/05` (Deterministic Citation Verifier).
- [ ] All AI models and AI coding assistants disclosed **in `README.md`** (inline list required by `03 §10.3` check 2; detail in `02`)
- [ ] Live feed-injection and re-run flow functional for judging
- [ ] Clear educational & paper-trading-only risk disclosures visible in UI and outputs
- [ ] Round 1 submitted on Hack2Skill + Round 2 submitted on Devfolio

---

## 5. Current Doc Versions

| File | Version | Status | Notes |
| :--- | :--- | :---: | :--- |
| `docs/00-doc-tracker.md` | 2.0 | ✅ | This file |
| `docs/01-PRD-AND-SCOPE.md` | 2.5 | ✅ | Live Indian Market Edition |
| `docs/02-AI-DISCLOSURES.md` | — | pending | Blocked on live NIM `/v1/models` curl output |
| `docs/03-SYSTEM-ARCHITECTURE.md` | 2.3 | ✅ | Diagram-Driven Live Indian Market Edition |
| `docs/13-DATASET-AND-INGESTION.md` | 1.1 | ✅ | Supersedes anonymised-dataset v0.9 |
| `README.md` | — | pending | Blocked on `02` model IDs + deployed URL |
| All remaining docs | — | pending | See §1 registry |

---

## 6. Tracker Change Log

**v2.0 (current) — Live Edition alignment:**

1. Fixed UTF-8 mojibake throughout (`‚Äî` → `—`, `‚Äì` → `–`, `‚Äô` → `'`).
2. Flipped status `[ ]` → `[x]` for `00`, `01`, `03`, `13` (all delivered).
3. Rewrote §1 Group B `13` scope: anonymised-dataset language replaced with Live Indian NSE dataset + four-tier trust hierarchy + `[NSE_<TICKER>_<doc_id>_P<n>]` chunk ID convention + `data-sources.json` manifest.
4. Added "blocked on" notes for `02` (live NIM model IDs) and `README` (model IDs + deployed URL) in §1 and §3.
5. Rewrote §4 item 3: "Zero external market data and zero attempts to de-anonymise" → "Zero synthetic or LLM-reconstructed filings; zero fabricated source URLs, filing dates, or ticker masking" with retirement note preserving original anti-hallucination intent.
6. Rewrote §3 Execution Order with actual delivery progress (✅ / ⏳ markers) and rationale for `02 → README` sequencing.
7. Added §5 Current Doc Versions table for at-a-glance version tracking.
8. Added this §6 Change Log.

**v1.0 — Initial tracker (pre-Live Edition):** original sprint plan with anonymised-dataset framing.

---

**End of `00-doc-tracker.md` v2.0**

---

## What changed vs. v1.0 (quick diff summary)

| Area | v1.0 | v2.0 |
|:---|:---|:---|
| Encoding | Mojibake (`‚Äî`, `‚Äì`, `‚Äô`) | Clean UTF-8 (`—`, `–`, `'`) |
| Statuses | All `[ ]` | `00`, `01`, `03`, `13` = `[x]` |
| §1 row 13 | "Anonymised NSE dataset… zero external-data enforcement" | "Live NSE dataset + ingestion spec… four-tier trust hierarchy… `data-sources.json` manifest… v1.1" |
| §1 row 02 | Generic model mention | "real IDs mirrored from `scripts/smoke-test.ts`… blocked on live NIM curl" |
| §1 row README | "AI model/assistant disclosures" | "inline AI model/assistant disclosures… blocked on `02` model IDs + deployed URL" |
| §3 order | Original 3-step plan | Progress-tracked with ✅/⏳ + `02 → README` sequencing rationale |
| §4 item 3 | "Zero external market data and zero attempts to de-anonymise" | "Zero synthetic or LLM-reconstructed filings; zero fabricated source URLs, filing dates, or ticker masking" + retirement note |
| §5, §6 | Absent | Current Doc Versions table + this Change Log |

## Cross-check confirmation

- ✅ §1 row 13 rewritten → matches `13-DATASET-AND-INGESTION.md` v1.1 §1.1 retirement notice
- ✅ §4 item 3 rewritten → preserves original anti-hallucination intent, matches `13 §7` Verbatim-Filing-Only Mandate
- ✅ §1 row 02 references `scripts/smoke-test.ts` → matches `03 §10.3` check 2 (AI disclosure inline in README + manifest)
- ✅ §1 row 13 references `[NSE_<TICKER>_<doc_id>_P<n>]` → matches `13 §5` and `01 §FR-04`
- ✅ §3 execution order → matches `03 §11` dependency graph (13 as substrate for 04–08, 14)
- ✅ §5 Current Doc Versions → mirrors actual file states
- ✅ §6 Change Log → records retirement of anonymised framing (auditable for judges)

## Review gates before A2

1. **Status of `02`** — leave as `[ ]` pending (blocked on curl) or flip to `[~]` In Progress now? Current: `[ ]`.
2. **Status of `13`** — `[x]` assumes you accept v1.1. If you want gate corrections first, flip to `[~]` and I'll re-deliver v1.2.
3. **§4 item 3 wording** — acceptable as written, or do you want it even shorter ("Zero synthetic filings; zero fabricated URLs/dates")?
4. **§5 Current Doc Versions** — keep this as a separate section, or fold into §1 registry? Currently separate.
5. **§6 Change Log** — keep in the tracker (judge-visible audit trail) or remove to save space?
