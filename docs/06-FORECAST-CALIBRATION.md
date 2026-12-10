# 06 — Forecast Calibration & Brier Score Methodology

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Forecast Calibration (20% Weight)

---

## 1. Core Philosophy: Deterministic Math + Bounded AI

The biggest failure mode in AI finance is the "confidently wrong" phenomenon. LLMs are excellent at synthesizing narratives, but they are terrible at calculating probabilities. If you ask an LLM for a probability, it will often output 85% or 95% without any mathematical basis.

ThesisGuard solves this by strictly separating the math from the reasoning.

1. **The Math (`quant_prior`)**: Calculated entirely in pure TypeScript using live `adjclose` data. Zero LLM involvement.
2. **The Reasoning (`qualitative_delta`)**: The AI agents evaluate the filing evidence and output a bounded adjustment between **-0.20 and +0.20**.
3. **The Final Probability**: `p = clamp(quant_prior + qualitative_delta, 0.05, 0.95)`.

## 2. The Quant Prior Formula

Before the AI is even called, the `market-data.ts` engine computes a baseline probability of the stock beating the NIFTY 50 (`^NSEI`) over a 4-week horizon.

The `quant_prior` is calculated using three deterministic tilts applied to a neutral 0.50 base:

### A. Momentum Tilt (Max ±0.10)
Compares the stock's 12-week percentage return against the benchmark's 12-week percentage return. If the stock is outperforming the index, the prior increases.
`momentum_tilt = clamp(((stock_12w_ret - bench_12w_ret) / 100) * 1.5, -0.10, 0.10)`

### B. Volatility Tilt (Max ±0.05)
Favors lower volatility. If a stock is highly volatile compared to the benchmark, its probability of a stable 4-week outperformance is penalized (defaulting `vol_ratio` to `1.0` if `bench_vol` is `0`).
`vol_tilt = clamp((1 - (stock_vol / bench_vol)) * 0.05, -0.05, 0.05)`

### C. Sharpe Tilt (Max ±0.05)
Rewards risk-adjusted returns. Uses the 1-year Sharpe ratio.
`sharpe_tilt = clamp(stock_sharpe_1y * 0.03, -0.05, 0.05)`

**Total:** `quant_prior = clamp(0.50 + momentum_tilt + vol_tilt + sharpe_tilt, 0.30, 0.70)`

## 3. The LLM Bounded Delta

The debate agents (Bull, Bear, Auditor) and the Chief Judge review the verified filing chunks. The Judge does not output a final probability; it only outputs a `qualitative_delta`.

* If the Bull case is overwhelming and verified by Tier-1 filings, the Judge can output `+0.15`.
* If the Bear case is devastating, the Judge can output `-0.20`.
* **The 0.05 – 0.95 Clamp:** The final probability can never reach 0% or 100%. Overconfidence is a mathematical failure.

## 4. Base-Rate Abstention (The Honest AI)

If a stock has sparse evidence (fewer verified claims than `MIN_VERIFIED_CLAIMS`, zero hydrated citations, or a failed judge call), the system does not rely on the model to self-police. Instead, `runDebate()` in `src/lib/agents.ts` deterministically sets `evidence_status = INSUFFICIENT_VERIFIED_EVIDENCE` and clamps the computed probability (`quant_prior + qualitative_delta`) strictly into the neutral base rate: **0.45 to 0.55**.

For isolated ad-hoc `.NS` tickers queried through `/api/ticker` (sandbox mode, 0 LLM calls), `quant_prior` itself is clamped directly into **0.45 to 0.55**.

## 5. Brier Score Evaluation

The prompt asks for calibrated probabilities, not just directional accuracy. The system is evaluated using the Brier Score, which measures the mean squared difference between predicted probabilities and actual outcomes (0 for a perfect prediction, 1 for the worst).

`Brier Score = (1/N) * Σ (forecast_probability - actual_outcome)^2`

By keeping probabilities bounded between `0.05` and `0.95`, and pulling low-evidence stocks to `0.50`, ThesisGuard avoids the massive Brier Score penalties that occur when an LLM confidently predicts `99%` and is wrong.

## 6. Calibration Flow

```mermaid
flowchart TD
    DATA["Live adjclose Data<br/>(Yahoo Finance)"] --> QUANT["Deterministic Quant Engine<br/>Momentum + Vol + Sharpe Tilt"]
    
    QUANT --> PRIOR["quant_prior (0.30 - 0.70)"]
    
    FILINGS["Verbatim Filing Chunks"] --> DEBATE["Multi-Agent Debate"]
    DEBATE --> JUDGE["Chief Judge"]
    
    JUDGE --> DELTA["qualitative_delta (-0.20 to +0.20)"]
    
    PRIOR --> FINAL["Final Probability<br/>p = clamp(prior + delta, 0.05, 0.95)"]
    DELTA --> FINAL
    
    FINAL --> BRIER["Brier Score Evaluation<br/>(Post-4-weeks)"]
    
    FINAL -. "Sparse Evidence /<br/>0 Hydrated Citations?" .-> ABSTAIN["Deterministic Base-Rate Pull<br/>p = clamp(p, 0.45, 0.55)<br/>Evidence: INSUFFICIENT"]
```