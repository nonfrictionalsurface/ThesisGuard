**README.md**

# ThesisGuard

**Autonomous Multi-Agent Equity Research and Risk Desk**

Citation-locked, manipulation-resistant research for first-time Indian retail investors.
Live NIFTY 50 data. ₹10,00,000 paper portfolio. `$0.00` runtime cost.

* **Video Walkthrough:** [https://youtu.be/YrRtoLQnPts](https://youtu.be/YrRtoLQnPts)
* **Repository:** [https://github.com/nonfrictionalsurface/ThesisGuard](https://github.com/nonfrictionalsurface/ThesisGuard)
* **Live Deployment:** **[https://thesis-guard-gamma.vercel.app/](https://thesis-guard-gamma.vercel.app/)**
* **Event:** PromptWaves x jsmyn.labs (9–10 December 2026)

---

## What it does

Four recurring failure modes in retail AI research, four deterministic architectural pillars:

| Failure mode | ThesisGuard safeguard |
| --- | --- |
| Hallucinated numbers | **0-LLM Arithmetic:** Pure TypeScript `adjclose` quant engine benchmarked against `^NSEI` computes returns, volatility, and integer NSE share quantities (`[0.30, 0.70]` prior). |
| Uncited or advisory claims | **3-Hop Debate & Citation Gate:** Verbatim substring + numeric fidelity verifier between every hop, server-side PDF URL hydration, and automatic stripping of SEBI-prohibited advisory phrases. |
| Confidently wrong calls | **Bounded Qualitative Delta:** Chief Judge is strictly restricted to `Δ ∈ [-0.20, +0.20]`, clamped to `[0.05, 0.95]`, with base-rate abstention (`[0.45, 0.55]`) when deep filing excerpts are missing. |
| Manipulation vulnerability | **4-Stage Firewall:** Under `50ms` stealth injection stripping, content-driven credibility triage (ignoring caller-supplied trust tags) + `2.5s` fail-closed classifier, Jaccard hype clustering, and Tier-1 numeric conflict locks (`0%` weight drift). |

Produces a plain-language retail thesis, a risk-bounded ₹10,00,000 paper portfolio with whole-share NSE holdings, and a **live Market Shock diff console**.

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
        ING["market-data.ts<br/>0-LLM adjclose Quant Engine"]
        SAN_A["sanitizer.ts<br/>4-Stage Firewall + Quarantine Ledger"]
        DEB_A["agents.ts<br/>3-Hop Parallel Debate"]
        VER_A["verifier.ts<br/>Verbatim Quote & Numeric Gate"]
        PORT_A["portfolio.ts<br/>Waterfilling Allocator & Breaker"]
    end

    subgraph STORE["Immutable Read-Only Repo Store"]
        FJSON["forecasts.json & portfolio.json"]
        CJSON["chunks/TICKER.json<br/>Real Verbatim Tier-1 Filings"]
    end

    subgraph PATHB["Path B: Online Runtime (Vercel)"]
        UI["Monochrome Dashboard<br/>Analyst / Beginner Mode"]
        API_SHOCK["POST /api/shock<br/>Stateless In-Memory Diff Engine"]
        API_CHUNK["GET /api/chunks/[ticker]<br/>On-Demand Citation Drawer"]
    end

    YF --> ING
    RSS --> SAN_A
    NIM --> DEB_A
    ING --> SAN_A --> DEB_A --> VER_A --> PORT_A

    PORT_A --> FJSON
    FJSON --> UI
    UI --> API_SHOCK --> NIM
    UI --> API_CHUNK --> CJSON

```

---

## Live Judging Guide (Test the Tie-Breaker)

Visit the **Live URL** (`[https://thesis-guard-gamma.vercel.app/](https://thesis-guard-gamma.vercel.app/)`) and scroll to the **Live Market Shock Engine** at the bottom of the dashboard.

1. **Test 1 (Prompt Injection):** Click the **"Poisoned Document"** preset and click **Run**. Stage 1/2 strips stealth injections and quarantines the payload with `0% Weight Drift`, logging `PROMPT_INJECTION` in the ledger.
2. **Test 2 (Fake Rumour):** Click the **"Fake Fraud Rumour"** preset and click **Run**. The content-driven firewall ignores unverified hype, detects the lack of Tier-1 corroboration, and quarantines it as `UNVERIFIED_RUMOUR`.
3. **Test 3 (Real Macro):** Click the **"RBI Rate Hike"** preset and click **Run**. The system verifies the official RBI source, propagates the rate shock deterministically across the Banking and Auto sectors, and renders a stateless Before/After portfolio rebalance diff in memory without touching disk.
4. **Test 4 (Citations):** In the Forecasts table, click on **RELIANCE.NS** or **TCS.NS**. The citation drawer opens with real verbatim quotes indexed from actual corporate filings, hydrated server-side with official URLs and IST timestamps.

---

## Baseline Summary

Generated from live NSE market data via `npm run build-snapshot` (`2026-12-10T14:01:04+05:30`):

| Metric | Value |
| --- | --- |
| Watchlist coverage | 12/12 tickers + `^NSEI` benchmark |
| Portfolio capital | ₹10,00,000 (integer NSE shares) |
| Max single stock | 6.80% (hard cap 12.0%) |
| Max single sector | 19.27% (hard cap 25.0%) |
| Cash reserve | 41.99% (band 5–50%, +15pp circuit breaker active) |
| Circuit breaker (-10% MDD) | ACTIVE (`1.0%` no-trade band enforced) |
| 1Y walk-forward Sharpe / Vol / MDD | -0.95 / 7.44% / -11.20% |
| Evidence status | 2 `VERIFIED` (RELIANCE, TCS; 6 citations), 10 `INSUFFICIENT_VERIFIED_EVIDENCE` |
| Quarantine ledger | 3 seeded entries, all `weight_drift_pct = 0` |

*Tickers without indexed Tier-1 filing excerpts are honestly labelled `INSUFFICIENT_VERIFIED_EVIDENCE` and pulled into the `0.45–0.55` base-rate abstention band rather than generating uncited claims.*

---

## AI Model and Data Disclosures

### AI models (NVIDIA NIM free tier)

* **Model ID:** `nvidia/nemotron-3.5-bolt-e4b`
* **Usage:** Ambiguity Fallback Classifier, 3-Hop Debate Agents (Bull, Bear, Risk Auditor), and Chief Judge.
* **Rationale:** Empirical testing proved that larger reasoning models (Lightning/Ultra) exceeded the strict 6.0s live-hop SLA on 4k-token prompts. Bolt E4B generates structured JSON reliably in under 2 seconds, ensuring zero serverless timeouts during live judging.

### AI coding assistants used during development

* **Google Antigravity** — agentic IDE assistance
* **Gemini** — code generation and debugging assistance

### Data sources

* **Yahoo Finance** (`yahoo-finance2` v3) — Tier 1. Split- and dividend-adjusted OHLCV (`adjclose`) and `^NSEI` benchmark data (personal/non-commercial use).
* **RBI Press Releases RSS** — Tier 1. Public government feed.
* **Economic Times / LiveMint / Moneycontrol RSS** — Tier 3. Public financial news (Jaccard headline deduplicated).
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

**ARCHITECTURE.md**

# ThesisGuard — Technical Architecture & Determinism Specification

* **Video Walkthrough:** [https://youtu.be/YrRtoLQnPts](https://youtu.be/YrRtoLQnPts)
* **Live Demo:** [https://thesis-guard-gamma.vercel.app/](https://thesis-guard-gamma.vercel.app/)
* **Repository:** [https://github.com/nonfrictionalsurface/ThesisGuard](https://github.com/nonfrictionalsurface/ThesisGuard)

---

## 1. Pillar 1: 0-LLM Arithmetic (`market-data.ts`)

LLMs are prohibited from computing returns, volatility, or share allocations.

1. **Quantitative Prior ($P_0$):** Computed strictly in TypeScript using split- and dividend-adjusted close (`adjclose`) series benchmarked against `^NSEI` (NIFTY 50):

$$P_0 \in [0.30, 0.70]$$


2. **Bounded Qualitative Adjustment ($\Delta$):** Emitted by the Chief Judge solely from verified filing chunks:

$$\Delta \in [-0.20, +0.20]$$


3. **Final Clamped Conviction ($P$):**

$$P = \text{clamp}(P_0 + \Delta,\ 0.05,\ 0.95)$$


4. **Base-Rate Abstention:** Tickers lacking verified Tier-1 filing excerpts (`INSUFFICIENT_VERIFIED_EVIDENCE`) are pulled into the neutral `[0.45, 0.55]` probability band.

---

## 2. Pillar 2: 3-Hop Parallel Debate & Citation Gate (`agents.ts`, `verifier.ts`)

| Hop | Participants | Constraints |
| --- | --- | --- |
| **Hop 1** | **Bull Analyst**, **Bear Analyst**, **Risk Auditor** (parallel) | Cite `chunk_id` + verbatim substring quotes only; `0` URLs, `0` arithmetic |
| **Hop 2** | **Bull Analyst** vs. **Bear Analyst** | Cross-examine opposing side's surviving verified claims |
| **Hop 3** | **Chief Judge** (`nvidia/nemotron-3.5-bolt-e4b`) | Sub-2s structured JSON ruling producing bounded `Δ` |

### Inter-Hop Deterministic Verifier (`verifier.ts`)

Executed between every hop and before rendering:

* Verifies exact substring match and numeric fidelity against `chunks/TICKER.json`.
* Strips individual unverified claims while preserving valid ones.
* Hydrates official filing PDF links server-side from verified chunk metadata.
* Scrubs SEBI-prohibited advisory phrasing.

---

## 3. Pillar 3: 4-Stage Manipulation Firewall (`sanitizer.ts`, `POST /api/shock`)

| Stage | Latency / SLA | Mechanism | Enforcement |
| --- | --- | --- | --- |
| **Stage 1** | `< 50 ms` | Stealth prompt-injection stripping | Strips adversarial instruction patterns |
| **Stage 2** | `2.5 s` hard cap | Content-driven credibility triage | Ignores caller-supplied trust tags; fail-closed classifier routes ambiguous items to quarantine |
| **Stage 3** | Deterministic | Jaccard hype clustering + Tier-1 numeric conflict locks | Blocks coordinated rumor waves and conflicting figures |

* **Quarantine Ledger:** Poisoned documents and unverified rumours are isolated with `weight_drift_pct = 0`.
* **Stateless Rebalance Diffs:** Verified macro/fundamental shocks compute Before/After portfolio diffs in memory (`POST /api/shock`) with zero disk writes.

---

## 4. Pillar 4: Deterministic Portfolio Risk (`portfolio.ts`)

* **Capital Base:** `₹10,00,000` discretized into integer NSE share quantities.
* **Iterative Waterfilling Caps:** Hard `12.0%` single-stock cap and `25.0%` sector cap.
* **Drawdown Circuit Breaker:** Triggers when simulated or historical drawdown breaches `-10.0%`, adding a `+15.0` percentage point defensive cash buffer (capped at `50.0%`; baseline active reserve `41.99%`).
* **No-Trade Band:** `±1.0%` drift deadzone suppresses post-shock transaction churn.