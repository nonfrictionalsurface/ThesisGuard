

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
4. **Test 4 (Citations):** In the Forecasts table, click on **RELIANCE.NS** or **TCS.NS**. The citation drawer will open, displaying real verbatim quotes fetched from actual corporate filings, hydrated with valid URLs and IST timestamps.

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

    git clone https://github.com/nonfrictionalsurface/ThesisGuard.git
    cd ThesisGuard
    npm install
    Copy-Item .env.example .env.local    # Paste your NVIDIA_API_KEY inside
    npm run smoke-test                   # Yahoo + RSS + NIM live check
    npm run build-snapshot               # Generates real citations & portfolio
    npm run verify                       # Pre-push gate (16 PASS / 3 WARN / 0 FAIL)
    npm run dev                          # http://localhost:3000

---

## Educational and paper-trading disclaimer

**This is educational research, not investment advice.** ThesisGuard operates on a virtual ₹10,00,000 paper portfolio with **zero real-money execution and zero live brokerage integration**. Every output carries an educational disclaimer in the UI header, on each company card, and in every exported report. **Consult a SEBI-registered investment advisor before making any real trades.** Past paper performance does not predict future returns.

---

## License

MIT License.