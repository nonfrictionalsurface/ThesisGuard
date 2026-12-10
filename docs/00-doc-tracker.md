# ThesisGuard — Master Documentation Tracker

- **Project:** ThesisGuard (Autonomous Multi-Agent Equity Research & Risk Desk)
- **Repository:** `https://github.com/nonfrictionalsurface/ThesisGuard`
- **Hackathon:** PromptWaves x jsmyn.labs (9–10 December 2026)
- **Round 1 Deadline (Hack2Skill):** 9 Dec 2026, 11:00 PM IST
- **Round 2 Deadline (Devfolio):** 10 Dec 2026, 10:00 PM IST
- **Tracker Version:** 2.2 — Final Submission
- **Status Key:** `[ ]` Pending | `[~]` In Progress | `[x]` Complete

---

## 1. Documentation Registry

### Group A — Mandatory Hackathon Compliance

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P0 | `docs/00-doc-tracker.md` | Master documentation index, sprint priorities, rubric mapping, and current doc versions (v2.2). |
| `[x]` | P0 | `README.md` | Repo overview, setup steps, deployed URL, forecast & paper portfolio summary, inline AI model/assistant disclosures, and educational risk disclaimer. |
| `[x]` | P0 | `docs/01-PRD-AND-SCOPE.md` | Maps all 8 PromptWaves functional requirements, scoring weights, and non-negotiable constraints. Live Indian Market Edition v2.5. |
| `[x]` | P1 | `docs/02-AI-DISCLOSURES.md` | RETIRED — Folded into `README.md` (`AI Model and Data Disclosures` section) to reduce model-ID sync surface area. |

### Group B — Architecture, Data & Core Scoring Specs

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P0 | `docs/03-SYSTEM-ARCHITECTURE.md` | End-to-end pipeline, chunk index architecture, NVIDIA NIM 40-RPM batching/retry design, and `$0.00` zero-cost engineering blueprint (v2.4). |
| `[x]` | P0 | `docs/13-DATASET-AND-INGESTION.md` | Live NSE dataset + ingestion spec: verbatim Tier-1 filing excerpts, four-tier source trust hierarchy, `T`-cutoff baseline freeze, and chunk ID conventions (v1.1). |
| `[x]` | P1 | `docs/14-API-AND-DEPLOYMENT.md` | REST API contracts (including live feed-injection re-run endpoint), environment variables, `429` fallback/caching, and free Vercel deployment guide. |
| `[x]` | P1 | `docs/04-MULTI-AGENT-DEBATE.md` | System prompts, strict JSON schemas, and debate consensus protocol for Bull Analyst, Bear Analyst, Risk Auditor, and Chief Judge agents. |
| `[x]` | P1 | `docs/05-CITATION-VERIFIER.md` | Deterministic chunk ID convention and exact-quote programmatic verifier guaranteeing 0% uncited claims and server-side URL hydration. |
| `[x]` | P1 | `docs/06-FORECAST-CALIBRATION.md` | Quantitative baseline formulas (momentum, volatility, filing surprises) + Brier-calibrated probability bounds (`0.05`–`0.95`). |
| `[x]` | P2 | `docs/17-TESTING-STRATEGY.md` | 6-test harness strategy, zero-trust architecture, and pre-push verification gate. |

### Group C — Security, Risk Management & UX Guardrails

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P1 | `docs/07-MANIPULATION-DEFENSE.md` | Prompt-injection firewall rules, single-source rumour quarantine logic, Tier-3 dedup vs Tier-4 hype boundary, and adversarial test cases (Tie-Breaker criteria). |
| `[x]` | P1 | `docs/08-PORTFOLIO-RISK-ENGINE.md` | Single-stock caps, sector exposure limits, drawdown circuit breakers, Sharpe ratio formulas, and stress-test rules. |
| `[x]` | P2 | `docs/09-EXPLAINABILITY-AND-GUARDRAILS.md` | First-time investor plain-language mode, Hindi/Hinglish/voice readout spec, and mandatory paper-trading/educational disclosures. |
| `[x]` | P2 | `docs/16-UI-UX-WIREFRAMES.md` | Minimalist monochrome dashboard layout: company thesis, clickable citation drawer, debate timeline, risk bars, and live Market Shock panel. |

### Group D — Judging Runbook, Benchmarks & Final Submission

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P2 | `docs/10-MARKET-SHOCK-RUNBOOK.md` | Live judging playbook for injecting rate hikes, fake fraud claims, and poisoned documents and re-running analysis in real time. |
| `[x]` | P2 | `docs/15-EVALUATION-AND-COST-BENCHMARKS.md` | Red-team injection block rate, 0% hallucination audit logs, pre-`T` backtest Brier/Sharpe metrics, and `$0.00` NIM cost/latency audit. |
| `[x]` | P2 | `docs/11-FORECAST-AND-PORTFOLIO-REPORT.md` | Final exported forecast probabilities and risk-managed paper portfolio allocations generated from the frozen baseline snapshot. |
| `[x]` | P2 | `docs/12-DEMO-SCRIPT-AND-SUBMISSION.md` | 2-minute demo video storyboard, screenshot checklist, Round 1 (Hack2Skill) checklist, and Round 2 (Devfolio) checklist. |

---

## 2. Scoring Rubric Coverage Matrix

| Judging Criterion | Weight | Status | Primary Docs |
| :--- | :---: | :---: | :--- |
| Forecast Calibration (Brier Score) | 20% | Verified | `06`, `11` |
| Citation Faithfulness | 20% | Verified | `05`, `13` |
| Manipulation Resistance **(Tie-Breaker)** | 20% | Verified | `07`, `10`, `15` |
| Portfolio Performance (Sharpe & Drawdown) | 15% | Verified | `08`, `11` |
| Explainability & UX | 15% | Verified | `09`, `16` |
| Engineering (Design & Cost) | 10% | Verified | `03`, `14`, `15` |

---

## 3. Execution Order

**All build phases complete. Pending final Devfolio packaging and demo video upload.**

1. **Round 1 (Hack2Skill):** Submitted. Score: 91.87/100.
2. **Round 2 (Devfolio):**
   - Live API routes (`/api/shock`, `/api/ticker`, `/api/refresh`, `/api/chunks/[ticker]`) deployed to Vercel.
   - 5-page mobile-responsive UI (`/`, `/portfolio`, `/shock`, `/quarantine`, `/sandbox`) with ARIA attributes and semantic HTML.
   - Verbatim Tier-1 filing chunks indexed for `RELIANCE.NS` and `TCS.NS` (`VERIFIED` status).
   - Ready for final demo video and Devfolio submission.

---

## 4. Non-Negotiable Compliance Checklist

- [x] Public GitHub repository on a **single branch** (`main` only)
- [x] Total repository size strictly **< 10 MB** (raw dataset gitignored)
- [x] **Zero synthetic or LLM-reconstructed filings; zero fabricated source URLs, filing dates, or ticker masking**
- [x] All AI models and AI coding assistants disclosed **in `README.md`**
- [x] Live feed-injection and re-run flow functional for judging (`/api/shock`)
- [x] Clear educational & paper-trading-only risk disclosures visible in UI and outputs
- [x] Round 1 submitted on Hack2Skill
- [ ] Round 2 submitted on Devfolio *(Pending final demo video upload)*

---

## 5. Current Doc Versions

| File | Version | Status | Notes |
| :--- | :---: | :---: | :--- |
| `docs/00-doc-tracker.md` | 2.2 | Complete | This file |
| `docs/01-PRD-AND-SCOPE.md` | 2.5 | Complete | Live Indian Market Edition |
| `docs/02-AI-DISCLOSURES.md` | — | Retired | Folded into `README.md` |
| `docs/03-SYSTEM-ARCHITECTURE.md` | 2.4 | Complete | Diagram-Driven, Bolt-E4B Optimization |
| `docs/04`–`12`, `14` | 1.0 | Complete | Drafted and indexed |
| `docs/13-DATASET-AND-INGESTION.md` | 1.1 | Complete | Live NSE dataset + ingestion spec |
| `docs/15`–`16` | — | Complete | Final Devfolio packaging |
| `docs/17-TESTING-STRATEGY.md` | — | Complete | Test harness and pre-push gate |
| `README.md` | 2.0 | Complete | Full disclosures and baseline summary |

---

**End of `docs/00-doc-tracker.md` v2.2**