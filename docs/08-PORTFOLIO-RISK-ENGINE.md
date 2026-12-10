

# 08 — Portfolio Risk Engine & Allocation

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Risk Management (15% Weight)

---

## 1. Core Philosophy: Deterministic Math Only

The portfolio risk engine (`src/lib/portfolio.ts`) is built on the PRD's non-negotiable rule: **Zero LLM Arithmetic**. 

LLMs are never asked to calculate position sizes, allocate capital, or compute risk metrics. The engine takes the calibrated probabilities (`p`) from the multi-agent debate and realized volatilities computed deterministically from `adjclose` data in `src/lib/market-data.ts`, and processes them through a deterministic pipeline in pure TypeScript.

The virtual capital base is **₹10,00,000**, operating strictly as a **Long-Only NSE cash-segment portfolio** (no leverage, no shorting, no derivatives).

## 2. Hard Risk Limits (The Non-Negotiables)

The engine enforces hard limits on every rebalance cycle. These limits cannot be overridden by the AI:
*   **Max Single-Stock Weight:** 12.0%
*   **Max Single-Sector Weight:** 25.0%
*   **Dynamic Cash Reserve:** 5.0% to 35.0% in normal regimes.
*   **Circuit Breaker Cash:** Auto-expands up to 50.0% if triggered.
*   **Drawdown Circuit Breaker Threshold:** -10.0%.
*   **Post-Shock No-Trade Band:** 1.0% (prevents micro-churn after a live shock).
*   **Simulated Friction:** 15 bps per rebalance leg.

## 3. The Allocation Algorithm

The engine calculates target weights using a three-step deterministic process:

### Step 1: Conviction & Inverse-Vol Scoring
For each stock, the engine calculates a raw score that favors high conviction (high probability of beating the market) and low volatility.
score = max(0.01, probability_beat_index - 0.30) / volatility_annualized_pct

### Step 2: Cash Determination
The engine calculates the total equity exposure based on the average conviction of the portfolio. If the AI agents are cautious (average probability near 0.45), the engine holds more cash (35%). If the agents are highly confident (average probability near 0.60), the engine deploys more capital (5% cash).

### Step 3: Water-Filling Cap Enforcement
Raw scores are converted to percentages. If any single stock exceeds 12% or any sector exceeds 25%, the engine iteratively "water-fills":
1. Identify the most over-allocated stock or sector.
2. Cap it at the hard limit.
3. Redistribute the excess proportionally to all *uncapped* stocks.
4. Repeat until all weights sum to the target equity exposure without violating caps.

## 4. The -10% Circuit Breaker

Before finalizing the portfolio, the engine runs two mandatory stress tests and a 1-year historical backtest:
1.  **Macro Shock:** RBI unexpected +100 bps rate hike.
2.  **Sector Shock:** -15% crash in the portfolio's top-weighted sector.
3.  **Historical MDD:** Max drawdown over the past 1 year of `adjclose` data.

If *any* of these simulations result in a portfolio drawdown of **-10% or worse**, the Circuit Breaker activates:
*   The target cash reserve increases by **+15 percentage points**, capped at **50.0%** (`min(50, base_cash + 15)`).
*   Equity exposure shrinks accordingly (`100% - target_cash`) and re-runs through conviction scoring, water-filling caps, and the whole-share solver.
*   The portfolio is marked as `circuit_breaker_active: true` in the JSON.

## 5. The Whole-Share Solver

Target weights are meaningless to a retail investor if they translate to fractional shares. The engine uses integer math:
*   `shares = Math.floor(target_value_inr / live_price_inr)`
*   Residual rupees are swept into `cash_reserve_inr`.
*   If the total cash reserve exceeds the allowed maximum (35% normal, or 50% when the circuit breaker is active), a top-up loop runs: it buys 1 additional whole share of the lowest-priced eligible stock with single-stock and sector cap headroom until cash falls back under the limit (up to 500 iterations).

## 6. Risk Engine Flow

```mermaid
flowchart TD
    INP["Inputs: Calibrated P (0.05-0.95)<br/>+ Realized Volatility (adjclose)<br/>+ Sector Tags"] --> SCORE["1. Conviction & Inverse-Vol Scoring<br/>(Long-Only NSE Cash)"]

    SCORE --> CAPS["2. Water-Filling Cap Enforcer<br/>Single Stock <= 12%<br/>Single Sector <= 25%"]

    CAPS --> CB{"3. Drawdown Check<br/>Stress Tests or<br/>Historical MDD <= -10%?"}

    CB -- "No (Normal Regime)" --> CASH_N["Dynamic Cash Reserve<br/>5% to 35%"]
    CB -- "Yes (Breaker Active)" --> CASH_D["Defensive Cash Reserve<br/>+15% Buffer (Capped at 50%)"]

    CASH_N --> SHARES["4. Whole-Share Solver<br/>Floor(Target Rs / Price)<br/>Sweep Residual to Cash"]
    CASH_D --> SHARES

    SHARES --> MODE{"5. Rebalance Mode?"}
    MODE -- "Initial Build" --> LOG["6. Outputs (portfolio.json):<br/>- Holdings Table (Shares, Rs, Weight)<br/>- Simulated Trade Log (BUY/TRIM/HOLD)<br/>- Stress Tests (+100bps | -15% Sector)<br/>- 1Y Walk-Forward Sharpe & MDD"]
    MODE -- "Post-Shock" --> BAND["Apply 1.0% No-Trade Band Lock<br/>(If Caps & Cash Hold) + 15 bps Friction"] --> LOG
```
