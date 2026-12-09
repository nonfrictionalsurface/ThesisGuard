

# ThesisGuard — Master Documentation Tracker

- **Project:** ThesisGuard (Autonomous Multi-Agent Equity Research & Risk Desk)
- **Repository:** `https://github.com/nonfrictionalsurface/ThesisGuard`
- **Hackathon:** PromptWaves x jsmyn.labs (9–10 December 2026)
- **Round 1 Deadline (Hack2Skill):** 9 Dec 2026, 11:00 PM IST
- **Round 2 Deadline (Devfolio):** 10 Dec 2026, 10:00 PM IST
- **Tracker Version:** 2.1 — Final Submission (All Phases Complete)
- **Status Key:** `[ ]` Pending | `[~]` In Progress | `[x]` Complete

---

## 1. Documentation Registry

### Group A — Mandatory Hackathon Compliance

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P0 | `docs/00-doc-tracker.md` | Master documentation index, sprint priorities, rubric mapping, and current doc versions (v2.1). |
| `[x]` | P0 | `README.md` | Repo overview, setup steps, deployed URL, forecast & paper portfolio summary, inline AI model/assistant disclosures, and educational risk disclaimer. |
| `[x]` | P0 | `docs/01-PRD-AND-SCOPE.md` | Maps all 8 PromptWaves functional requirements, scoring weights, and non-negotiable constraints. Live Indian Market Edition v2.5. |
| `[x]` | P1 | `docs/02-AI-DISCLOSURES.md` | RETIRED — Folded into `README.md` §10 to reduce model-ID sync surface area. |

### Group B — Architecture, Data & Core Scoring Specs

| Status | Priority | File | Scope & Deliverable |
| :--- | :---: | :--- | :--- |
| `[x]` | P0 | `docs/03-SYSTEM-ARCHITECTURE.md` | End-to-end pipeline, chunk index architecture, NVIDIA NIM 40-RPM batching/retry design, and `$0.00` zero-cost engineering blueprint. v2.4. |
| `[x]` | P0 | `docs/13-DATASET-AND-INGESTION.md` | Live NSE dataset + ingestion spec: verbatim Tier-1 filing excerpts, four-tier source trust hierarchy, `T`-cutoff baseline freeze, and chunk ID conventions. v1.1. |
| `[x]` | P1 | `docs/14-API-AND-DEPLOYMENT.md` | REST API contracts (including live feed-injection re-run endpoint), environment variables, `429` fallback/caching, and free Vercel deployment guide. |
| `[x]` | P1 | `docs/04-MULTI-AGENT-DEBATE.md` | System prompts, strict JSON schemas, and debate consensus protocol for Bull Analyst, Bear Analyst, Risk Auditor, and Chief Judge agents. |
| `[x]` | P1 | `docs/05-CITATION-VERIFIER.md` | Deterministic chunk ID convention and exact-quote programmatic verifier guaranteeing 0% uncited claims and server-side URL hydration. |
| `[x]` | P1 | `docs/06-FORECAST-CALIBRATION.md` | Quantitative baseline formulas (momentum, volatility, filing surprises) + Brier-calibrated probability bounds (`0.05`–`0.95`). |
| [x] | P2 | docs/17-TESTING-STRATEGY.md | 6-test harness strategy, zero-trust architecture, and pre-push verification gate. |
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
| Forecast Calibration (Brier Score) | 20% | ✅ Verified | `06`, `11` |
| Citation Faithfulness | 20% | ✅ Verified | `05`, `13` |
| Manipulation Resistance **(Tie-Breaker)** | 20% | ✅ Verified | `07`, `10`, `15` |
| Portfolio Performance (Sharpe & Drawdown) | 15% | ✅ Verified | `08`, `11` |
| Explainability & UX | 15% | ✅ Verified | `09`, `16` |
| Engineering (Design & Cost) | 10% | ✅ Verified | `03`, `14`, `15` |

---

## 3. Execution Order

**All phases complete. Ready for submission.**

1. **Round 1 (Hack2Skill):** Submitted. Score: 91.87/100.
2. **Round 2 (Devfolio):** 
   - Live API and Shock Engine deployed to Vercel.
   - UI accessibility (ARIA, semantic HTML) upgraded.
   - Real filing chunks injected for RELIANCE/TCS (VERIFIED status).
   - Documentation suite 100% complete.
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
| :--- | :--- | :---: | :--- |
| `docs/00-doc-tracker.md` | 2.1 | ✅ | This file |
| `docs/01-PRD-AND-SCOPE.md` | 2.5.1 | ✅ | Live Indian Market Edition |
| `docs/03-SYSTEM-ARCHITECTURE.md` | 2.4 | ✅ | Diagram-Driven, Bolt-E4B Optimization |
| `docs/04` - `14` | 1.0 | ✅ | Fully drafted, cross-checked |
| `docs/15` - `16` | — | pending | In final Devfolio packaging phase |
| `README.md` | 2.0 | ✅ | Full compliance |

---

**End of `docs/00-doc-tracker.md` v2.1**

<br>

### 2. Updated `README.md`

---

# ThesisGuard

**Autonomous Multi-Agent Equity Research and Risk Desk**

Citation-locked, manipulation-resistant research for first-time Indian retail investors.
Live NIFTY 50 data. ₹10,00,000 paper portfolio. `$0.00` runtime cost.

- **Repository:** https://github.com/nonfrictionalsurface/ThesisGuard
- **Live Deployment:** **https://thesis-guard-gamma.vercel.app/**
- **Event:** PromptWaves x jsmyn.labs (9-10 December 2026)

---

## What it does

Four recurring failure modes in retail AI research, four deterministic safeguards:

| Failure mode | ThesisGuard safeguard |
|---|---|
| Hallucinated numbers | Deterministic `adjclose` quant engine, zero LLM arithmetic |
| Uncited claims | Verbatim quote + numeric fidelity verifier + server-side URL hydration |
| Confidently wrong calls | Bounded LLM delta (+/-0.20) on calibrated quant prior, clamped to [0.05, 0.95] |
| Manipulation vulnerability | Content-driven firewall: prompt injection, rumour quarantine, coordinated hype, factual conflict |

Produces a plain-language retail thesis, a risk-bounded ₹10,00,000 paper portfolio with whole-share holdings, and a **live Market Shock diff console**.

---

## Architecture

```mermaid
flowchart TB
    subgraph EXT["External Free Data & Inference ($0.00)"]
        YF["yahoo-finance2<br/>OHLCV adjclose, ^NSEI"]
        RSS["Immutable RSS Allowlist<br/>RBI + ET / Mint / Moneycontrol"]
        NIM["NVIDIA NIM Free Tier (40 RPM)<br/>Nemotron 3.5 Bolt E4B"]
    end

    subgraph PATHA["Path A: Offline Snapshot Builder"]
        ING["market-data.ts<br/>adjclose Quant Engine"]
        SAN_A["sanitizer.ts<br/>Firewall + Quarantine Ledger"]
        DEB_A["agents.ts<br/>2-Round Debate"]
        VER_A["verifier.ts<br/>Quote/Numeric Check"]
        PORT_A["portfolio.ts<br/>Rs 10L Allocator"]
    end

    subgraph STORE["Immutable Read-Only Repo Store"]
        FJSON["forecasts.json & portfolio.json"]
        CJSON["chunks/TICKER.json<br/>Real Verbatim Tier-1 Filings"]
    end

    subgraph PATHB["Path B: Online Runtime (Vercel)"]
        UI["Monochrome Dashboard<br/>Analyst / Beginner Mode"]
        API_SHOCK["POST /api/shock<br/>Stateless Live Shock Engine"]
        API_CHUNK["GET /api/chunks/[ticker]<br/>On-Demand Citation Drawer"]
    end

    YF --> ING
    NIM --> DEB_A
    ING --> SAN_A --> DEB_A --> VER_A --> PORT_A
    
    PORT_A --> FJSON
    FJSON --> UI
    UI --> API_SHOCK --> NIM
    UI --> API_CHUNK --> CJSON
```

---

## Live Judging Guide (Test the Tie-Breaker)

Visit the **Live URL** and scroll to the **Live Market Shock Engine** at the bottom of the dashboard.

1. **Test 1 (Prompt Injection):** Click the **"Poisoned Document"** preset and click Run. The system will instantly quarantine it with `0% Weight Drift` and log `PROMPT_INJECTION` in the ledger.
2. **Test 2 (Fake Rumour):** Click the **"Fake Fraud Rumour"** preset and click Run. The system will detect the lack of Tier-1 corroboration and quarantine it as `UNVERIFIED_RUMOUR`.
3. **Test 3 (Real Macro):** Click the **"RBI Rate Hike"** preset and click Run. The system will verify the RBI source, propagate the rate hike deterministically across the Banking and Auto sectors, and display a Before/After portfolio rebalance diff.
4. **Test 4 (Citations):** In the Forecasts table, click on **RELIANCE.NS** or **TCS.NS**. The citation drawer will open, displaying real verbatim quotes fetched from the actual corporate filings, hydrated with valid URLs and IST timestamps.

---

## Baseline Summary

Generated from real live market data via `scripts/build-snapshot.ts`:

| Metric | Value |
|---|---|
| Watchlist coverage | 12/12 tickers + ^NSEI benchmark |
| Portfolio capital | ₹10,00,000 |
| Max single stock | 8.66% (cap 12%) |
| Max single sector | 23.29% (cap 25%) |
| Cash reserve | 26.68% (band 5-35%) |
| Evidence status | 2 `VERIFIED` (RELIANCE, TCS), 10 `INSUFFICIENT_VERIFIED_EVIDENCE` |
| Quarantine ledger | 3 seeded entries, all weight_drift_pct = 0 |

*Note: The 10 tickers marked `INSUFFICIENT` are behaving exactly as intended. Because they lack deep Tier-1 filing chunks in this baseline, the system honestly pulls their probability to the base rate (0.45 - 0.55) rather than hallucinating a thesis.*

---

## AI Model and Data Disclosures

### AI models (NVIDIA NIM free tier)
* **Model ID:** `nvidia/nemotron-3.5-bolt-e4b`
* **Usage:** Sanitizer, Debate Agents, Chief Judge.
* **Rationale:** Empirical testing proved that larger reasoning models (Lightning/Ultra) exceeded the strict 6.0s live-hop SLA on 4k-token prompts. Bolt E4B generates structured JSON reliably in ~2 seconds, ensuring zero serverless timeouts during live judging.

### AI coding assistants used during development
* **Google Antigravity** — agentic IDE assistance
* **Gemini** — code generation and debugging assistance

### Data sources
* **Yahoo Finance** (`yahoo-finance2` v3) — Tier 1. Unofficial wrapper; personal/non-commercial use.
* **RBI Press Releases RSS** — Tier 1. Public government feed.
* **Economic Times / LiveMint / Moneycontrol RSS** — Tier 3. Public financial news (headline deduplicated).
* *Excluded:* Upstox Personal API (terms of service violation).

---

## Quickstart

```powershell
git clone https://github.com/nonfrictionalsurface/ThesisGuard.git
cd ThesisGuard
npm install
Copy-Item .env.example .env.local    # Paste your NVIDIA_API_KEY inside
npm run smoke-test                   # Yahoo + RSS + NIM live check
npm run build-snapshot               # Generates real citations & portfolio
npm run verify                       # Pre-push gate (16 PASS / 3 WARN / 0 FAIL)
npm run dev                          # http://localhost:3000
```

---

## Educational and paper-trading disclaimer

**This is educational research, not investment advice.** ThesisGuard operates on a virtual ₹10,00,000 paper portfolio with **zero real-money execution and zero live brokerage integration**. Every output carries an educational disclaimer in the UI header, on each company card, and in every exported report. **Consult a SEBI-registered investment advisor before making any real trades.** Past paper performance does not predict future returns.

---

## License

MIT License.

---