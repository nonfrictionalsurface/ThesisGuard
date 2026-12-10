
# 17 — Testing Strategy & Quality Assurance

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Engineering: Design & Cost (10% Weight)

---

## 1. Core Philosophy: Zero-Trust Architecture

In a financial AI system, "it looks like it works" is not acceptable. LLMs are non-deterministic, external APIs fail, and floating-point math is prone to silent errors. 

ThesisGuard operates on a **Zero-Trust Testing Philosophy**. Every module in `src/lib/` is built with a corresponding, deterministic test harness in `scripts/`. We do not trust the LLM to do math, and we do not trust the UI to reflect the true state of the portfolio without rigorous validation.

## 2. The 6 Local Test Harnesses

We use `tsx` to run direct TypeScript test files without needing a heavy testing framework like Jest, keeping the repo `< 10 MB` and the feedback loop instant.

### A. `test-schemas.ts` (Schema & Type Safety)
*   **Goal:** Ensure the Zod validation spine is bulletproof.
*   **Tests:** Validates 11 core schemas, ensures invalid objects (like a probability of `0.99` or a negative stock weight) are rejected, and verifies the `weight_drift_pct` is locked to `0`.
*   **Result:** 9/9 tests pass.

### B. `test-market-data.ts` (Deterministic Quant Engine)
*   **Goal:** Prove the `adjclose` math is accurate and handles Indian market splits/bonuses.
*   **Tests:** Fetches 1 year of data for all 12 NIFTY 50 tickers + ^NSEI. Asserts that every `quant_prior` is strictly between `0.30` and `0.70`, all drawdowns are `<= 0`, and Beta is positive.
*   **Result:** 10/10 tests pass.

### C. `test-sanitizer.ts` (Manipulation Firewall)
*   **Goal:** Red-team the firewall to prove it blocks injection and rumours without false positives.
*   **Tests:** Simulates the 3 Live Judging Archetypes (Poisoned Doc, Fake Rumour, Real Macro). Asserts `0%` false positives on legitimate Reuters/PTI wire news. Tests the Jaccard similarity clustering for coordinated hype.
*   **Result:** 15/15 tests pass.

### D. `test-verifier.ts` (Citation & Numeric Fidelity)
*   **Goal:** Guarantee `0%` hallucinated URLs and numbers.
*   **Tests:** Feeds fabricated quotes to the verifier and asserts they are stripped. Tests the numeric fidelity parser against Indian currency formats (e.g., `18,540 crore`). Asserts the compliance linter blocks prohibited SEBI phrases.
*   **Result:** 23/23 tests pass.

### E. `test-portfolio.ts` (Risk & Allocation Engine)
*   **Goal:** Prove the portfolio can never breach the hard caps.
*   **Tests:** Injects extreme conviction scores and asserts that the water-filling algorithm strictly enforces the `12%` single-stock cap and `25%` sector cap. Asserts the whole-share solver never leaves fractional shares. Tests the `-10%` circuit breaker.
*   **Result:** 14/14 tests pass.

### F. `test-nim.ts` (Inference & Latency)
*   **Goal:** Verify the NVIDIA NIM routing and fallback chain.
*   **Tests:** Sends a 1,500-token realistic prompt to the models to ensure they stay within the `6.0s` live SLA. Tests the JSON parser against markdown-fenced outputs and broken JSON.
*   **Result:** 21/21 tests pass.

## 3. The Pre-Push Gate (`verify.ts`)

Before any code is allowed to be pushed to GitHub (and deployed to Vercel), it must pass `npm run verify`. This script runs in-memory in `< 5s` and acts as the final guardian.

It asserts:
1.  **Branch & Repo:** Only `main` branch exists, no `.env` files are staged.
2.  **Disclosures:** `data-sources.json` correctly lists all AI models and data sources.
3.  **Citations:** `forecasts.json` has `0` uncited claims and `100%` hydrated URLs.
4.  **Portfolio:** `portfolio.json` passes all Zod caps and reconciles to exactly `₹10,00,000`.
5.  **Security:** `quarantine-ledger.json` is non-empty and all entries have `weight_drift_pct = 0`.

## 4. Continuous Integration (Vercel)

When code is pushed to `main`, Vercel runs `npm run build`. The Next.js compiler acts as our final TypeScript gate. If any type mismatch exists in the API routes or UI components, the Vercel deployment fails automatically, preventing broken code from reaching the live judging URL.

## 5. Testing Strategy Flow

```mermaid
flowchart TD
    DEV["Developer writes module<br/>(e.g., sanitizer.ts)"] --> TEST["Developer runs specific test<br/>(e.g., test-sanitizer.ts)"]
    
    TEST -- "Fail" --> FIX["Fix code"]
    FIX --> TEST
    
    TEST -- "Pass" --> LOCAL["Run npm test<br/>(Runs all 6 harnesses)"]
    
    LOCAL -- "Fail" --> FIX
    LOCAL -- "Pass" --> PUSH["git push origin main"]
    
    PUSH --> VERIFY["npm run verify<br/>(Pre-push gate)"]
    
    VERIFY -- "Fail (e.g., uncited claim)" --> FIX
    VERIFY -- "Pass" --> VERCEL["Vercel Build (CI)<br/>TypeScript Compilation"]
    
    VERCEL -- "Fail" --> FIX
    VERCEL -- "Pass" --> LIVE["Live on Vercel"]
```
