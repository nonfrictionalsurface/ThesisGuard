# 12 — Demo Script & Devfolio Submission Checklist

* **Project:** ThesisGuard
* **Document Version:** 1.1
* **Status:** Ready for Submission
* **Video Status:** Published on YouTube (`[https://youtu.be/YrRtoLQnPts](https://youtu.be/YrRtoLQnPts)`)



---

## 1. Devfolio Submission Checklist

Submit on **[https://promptwaves.devfolio.co](https://promptwaves.devfolio.co)** (hard lock: 10 December 2026, 10:00 PM IST) with the following details:

### Project Details

* **Title:** ThesisGuard
* **Tagline:** Autonomous, citation-locked, manipulation-resistant multi-agent equity research desk for NIFTY 50.
* **Elevator Pitch:**
ThesisGuard is an autonomous multi-agent equity research and risk governance desk built for live Indian market data at `$0.00` runtime cost. It enforces 0-LLM arithmetic via a deterministic TypeScript `adjclose` quant engine, a 3-hop parallel adversarial debate (Bull, Bear, Risk Auditor, and Chief Judge on `nvidia/nemotron-3.5-bolt-e4b`), and an inter-hop verbatim + numeric citation verifier with server-side PDF hydration. It manages a ₹10,00,000 paper portfolio (with 12% single-stock caps, 25% sector caps, a 1.0% no-trade band, and an active -10% drawdown circuit breaker) alongside a 4-stage manipulation firewall that quarantines prompt injections and unverified rumours with 0.00% weight drift.
* **GitHub Repo:** `[https://github.com/nonfrictionalsurface/ThesisGuard](https://github.com/nonfrictionalsurface/ThesisGuard)`
* **Live URL:** `[https://thesis-guard-gamma.vercel.app/](https://thesis-guard-gamma.vercel.app/)`
* **Video Link:** `[https://youtu.be/YrRtoLQnPts](https://youtu.be/YrRtoLQnPts)`
* **Tech Stack:** Next.js 15, TypeScript, Zod, NVIDIA NIM (`nvidia/nemotron-3.5-bolt-e4b`), Yahoo Finance (`yahoo-finance2`), Vercel.



### Media to Upload

1. **Screenshot 1 (`/`):** Research Desk showing the KPI strip (`₹10,00,000` capital, `41.99%` cash with circuit breaker active, `-0.95` 1Y Sharpe) and the 12-stock watchlist.
2. **Screenshot 2 (`/`):** `RELIANCE.NS` or `TCS.NS` selected with the Forecast Card and Citation Drawer open, showing the verbatim Tier-1 quote, official PDF URL, and IST timestamp.
3. **Screenshot 3 (`/shock`):** Live Market Shock console showing `QUARANTINED` (`PROMPT_INJECTION` or `UNVERIFIED_RUMOUR`) with `0.00%` weight drift alongside a Before/After `ACCEPTED_REBALANCED` macro diff.



---

## 2. Demo Walkthrough & Submission Flow

```mermaid
flowchart TD
    PREP["Prep: Open https://thesis-guard-gamma.vercel.app/<br/>& Reference Video https://youtu.be/YrRtoLQnPts"] --> S1
    
    S1["Scene 1: The Hook (0:00 - 0:20)<br/>Research Desk (/) & Paper Portfolio (/portfolio)<br/>Show Live Data, Risk Caps & Breaker Status"] --> S2
    
    S2["Scene 2: Explainability & Citations (0:20 - 0:50)<br/>Toggle First-Time Investor Mode<br/>Click RELIANCE.NS T1 Chip -> Open Citation Drawer"] --> S3
    
    S3["Scene 3: Real Macro Shock (0:50 - 1:20)<br/>Open /shock -> Run RBI Rate Hike (+50 bps)<br/>Show Reconciled Before/After Diff & Trade Log"] --> S4
    
    S4["Scene 4: Manipulation Tie-Breaker (1:20 - 1:50)<br/>Run Poisoned Doc & Fake Fraud Rumour<br/>Show QUARANTINED (0.00% Drift) + /quarantine & /sandbox"] --> S5
    
    S5["Scene 5: Outro (1:50 - 2:00)<br/>Footer Telemetry ($0.00 Runtime Cost)"] --> UPLOAD["Video Published: https://youtu.be/YrRtoLQnPts"]
    
    UPLOAD --> SUBMIT["Submit on Devfolio<br/>with Video Link & 3 Screenshots"]

```

### Scene-by-Scene Walkthrough

* **0:00 – 0:20 | Research Desk (`/`) & Portfolio (`/portfolio`):** Introduce ThesisGuard on the live Vercel URL. Point out the sticky paper-trading disclaimer, live/last-close NSE freshness badge, ₹10,00,000 capital caps (`12%` stock / `25%` sector), and active `-10%` drawdown circuit breaker on `/portfolio`.
* **0:20 – 0:50 | Explainability & Verbatim Citations (`/`):** Switch to **First-Time Investor Mode** to show plain-English probability literacy and `"What Could Go Wrong"` downside risks. Select **RELIANCE.NS** (or **TCS.NS**) and click a `T1` citation chip to open the live Citation Drawer hydrated from `GET /api/chunks/[ticker]`.
* **0:50 – 1:20 | Live Macro Shock (`/shock`):** Navigate to **Shock (`/shock`)**, select **RBI Rate Hike (+50 bps)**, and click **Run Shock Analysis**. Highlight the Tier-1 `[SHOCK_*]` citation, sector propagation, 1.0% no-trade band lock, and stateless Before/After rebalance diff.
* **1:20 – 1:50 | Manipulation Firewall (`/shock`, `/quarantine`, `/sandbox`):** Click **Reset to Baseline**, then run **Poisoned Document** and **Fake Fraud Rumour** — both quarantine deterministically in milliseconds with **0.00% weight drift** and appear in **Quarantine (`/quarantine`)**. Briefly show **Sandbox (`/sandbox`)** analyzing an out-of-watchlist `.NS` ticker (e.g., `WIPRO.NS`) with base-rate moderation and `0%` portfolio mutation.
* **1:50 – 2:00 | Zero-Cost Engineering Close:** Point to the persistent telemetry footer confirming `$0.00` runtime cost (`nvidia/nemotron-3.5-bolt-e4b`) and open-source stack.