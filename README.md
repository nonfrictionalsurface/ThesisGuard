

# ThesisGuard

**Autonomous Multi-Agent Equity Research and Risk Desk**

Citation-locked, manipulation-resistant research for first-time Indian retail investors.
Live NIFTY 50 data. Rs 10,00,000 paper portfolio. $0.00 runtime cost.

- **Repository:** https://github.com/nonfrictionalsurface/ThesisGuard
- **Event:** PromptWaves x jsmyn.labs (9-10 December 2026)
- **Round 1 status:** Hack2Skill submission locked, 16/16 pipeline checks passing
- **Round 2 status:** Devfolio final polish in progress (API routes, live citations, UI)

---

## What it does

Four recurring failure modes in retail AI research, four deterministic safeguards:

| Failure mode | ThesisGuard safeguard |
|---|---|
| Hallucinated numbers | Deterministic `adjclose` quant engine, zero LLM arithmetic |
| Uncited claims | Verbatim quote + numeric fidelity verifier + server-side URL hydration |
| Confidently wrong calls | Bounded LLM delta (+/-0.20) on calibrated quant prior, clamped to [0.05, 0.95] |
| Manipulation vulnerability | Content-driven firewall: prompt injection, rumour quarantine, coordinated hype, factual conflict |

Produces a plain-language retail thesis, a risk-bounded Rs 10,00,000 paper portfolio with whole-share holdings, and a live Market Shock diff console.

---

## Architecture

```
                External Free Data ($0.00)
    Yahoo Finance | NSE | RBI/ET/Mint/MC RSS | NVIDIA NIM
                          |
    +---------------------+---------------------+
    |                                           |
  Path A (offline)                          Path B (live, stateless)
  scripts/build-snapshot.ts                 Next.js API routes
    |                                           |
    +-- market-data.ts      adjclose quant     +-- /api/refresh  TTL-cached quotes
    +-- sanitizer.ts        4-stage firewall   +-- /api/shock    market shock engine
    +-- agents.ts           3-hop debate       +-- /api/ticker   isolated sandbox
    +-- verifier.ts         verbatim+numeric   +-- /api/chunks   allowlisted citation
    +-- portfolio.ts        Rs 10L risk engine
    |
    v
  data/processed/   Immutable JSON baselines (0 LLM calls on load)
```

---

## Watchlist (12 NIFTY 50 stocks + ^NSEI benchmark)

`RELIANCE.NS` `TCS.NS` `HDFCBANK.NS` `INFY.NS` `ICICIBANK.NS` `SBIN.NS`
`BHARTIARTL.NS` `ITC.NS` `LT.NS` `SUNPHARMA.NS` `MARUTI.NS` `HINDUNILVR.NS`

`MARUTI.NS` chosen as Auto representative (avoids demerged `TATAMOTORS.NS` / URL-encoded `M&M.NS`).

---

## Quickstart

```powershell
git clone https://github.com/nonfrictionalsurface/ThesisGuard.git
cd ThesisGuard
npm install
Copy-Item .env.example .env.local    # then paste NVIDIA_API_KEY inside
npm run smoke-test                   # Yahoo + RSS + NIM live check
npm run generate-baseline            # writes data/processed/*.json from real market data
npm run verify                       # pre-push gate
npm run dev                          # http://localhost:3000
```

---

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NVIDIA_API_KEY` | Yes | NIM inference (server-side only, never exposed to client) |

Set in `.env.local` (gitignored). Free tier from https://build.nvidia.com/settings.

---

## Live deployment

- **Round 1 (Hack2Skill):** Repository link used as deployed link per PRD Section 10 (Phase 1 allows this).
- **Round 2 (Devfolio):** Vercel production URL to be added after Phase 2 deploy.

---

## Baseline summary (Round 1)

Generated from real live market data via `scripts/generate-baseline.ts`:

| Metric | Value |
|---|---|
| Watchlist coverage | 12/12 tickers + ^NSEI benchmark |
| Portfolio capital | Rs 10,00,000 |
| Holdings | 12 stocks (whole shares) |
| Max single stock | 8.66% (cap 12%) |
| Max single sector | 23.29% (cap 25%) |
| Cash reserve | 26.68% (band 5-35%) |
| Evidence status | All 12 = INSUFFICIENT_VERIFIED_EVIDENCE (honest, live citations populate in Round 2) |
| Quarantine ledger | 3 seeded entries, all weight_drift_pct = 0 |

Full data: `data/processed/forecasts.json`, `data/processed/portfolio.json`, `data/processed/quarantine-ledger.json`.

---

## AI Model and Data Disclosures

### AI models (NVIDIA NIM free tier)

| Role | Model ID | Temperature | Live timeout | Offline timeout |
|---|---|---|---|---|
| Sanitizer / Fast Macro | `nvidia/nemotron-3.5-bolt-e4b` | 0.0 | 2.5s | 10.0s |
| Debate (Bull / Bear / Auditor) | `nvidia/nemotron-3.5-bolt-e4b` | 0.2 | 6.0s | 15.0s |
| Live Chief Judge | `nvidia/nemotron-3.5-bolt-e4b` | 0.1 | 6.0s | 20.0s |
| Offline Judge (Round 2 snapshot) | `nvidia/nemotron-3.5-bolt-e4b` | 0.1 | 15.0s | 30.0s |

**Amendment (empirical):** The hackathon documentation named DeepSeek V4.1 Flash and Nemotron 3.5 Lightning for these slots. Live catalog testing (`accessible-models.txt`) confirmed DeepSeek is not entitled on this account, and Lightning-30B / Ultra-550B both exceed the 6.0s live-hop SLA (7s and 12s at 1500-token prompts). Routing uses `bolt-e4b` uniformly in both live and offline modes for reliability. Detailed rationale: `docs/01-PRD-AND-SCOPE.md` Section 7 amendment, `docs/03-SYSTEM-ARCHITECTURE.md` Section 7.

### AI coding assistants used during development

- **Google Antigravity** — agentic IDE assistance
- **Gemini** — code generation and debugging assistance

No AI assistant contributed runtime logic. All runtime AI usage is the NIM models above.

### Data sources (see also `data/processed/data-sources.json`)

| Source | Tier | Usage | Terms note |
|---|---|---|---|
| Yahoo Finance (`yahoo-finance2` v3) | 1 | OHLCV adjclose, ^NSEI benchmark, live quotes | Unofficial wrapper; personal/non-commercial |
| RBI Press Releases RSS | 1 | Official macro press releases | Public government feed |
| Economic Times Markets RSS | 3 | Headlines (deduplicated) | Public financial news RSS |
| LiveMint Markets RSS | 3 | Headlines (deduplicated) | Public financial news RSS |
| Moneycontrol Market Reports RSS | 3 | Headlines (deduplicated) | Public financial news RSS |
| NVIDIA NIM | — | LLM inference | Free tier, 40 RPM |

**Excluded (terms of use):** Upstox Personal API and similar personal-use-only brokerage tokens.

**Not used:** paid market terminals, paid cloud databases, real-money order execution.

---

## Repository hygiene

- Single branch (`main` only)
- Total repo size well under 10 MB (excluding `node_modules`, `.next`, `data/cache`, `.env*`)
- Zero `.env` files staged; `NVIDIA_API_KEY` server-side only
- No live brokerage, no real-money execution

`npm run verify` output (Round 1 gate):

```
16 PASS / 3 WARN / 0 FAIL
```

WARN items are Round 2 targets (real filing chunks, live citations, real API routes).

---

## Documentation index

| File | Version | Status |
|---|---|---|
| `docs/00-doc-tracker.md` | 2.1 | Complete |
| `docs/01-PRD-AND-SCOPE.md` | 2.5.1 | Complete (S7 model amendment) |
| `docs/02-AI-DISCLOSURES.md` | — | Retired, folded into this README Section 10 |
| `docs/03-SYSTEM-ARCHITECTURE.md` | 2.3.1 | Complete (S7 mode-aware routing) |
| `docs/13-DATASET-AND-INGESTION.md` | 1.1 | Complete |
| `docs/04` – `12`, `14` – `16` | — | Round 2 (in progress) |

---

## Educational and paper-trading disclaimer

**This is educational research, not investment advice.** ThesisGuard operates on a virtual Rs 10,00,000 paper portfolio with **zero real-money execution and zero live brokerage integration**. Every output carries an educational disclaimer in the UI header, on each company card, and in every exported report. **Consult a SEBI-registered investment advisor before making any real trades.** Past paper performance does not predict future returns. All AI-generated analysis is citation-locked and programmatically verified but should not be relied on as the sole basis for any financial decision.

---

## License

MIT (see `LICENSE`).

---

## Acknowledgements

Built for PromptWaves x jsmyn.labs, 9-10 December 2026. Thanks to NVIDIA NIM for free-tier inference, Yahoo Finance for market data, and the RBI / ET / LiveMint / Moneycontrol public RSS feeds for news.
