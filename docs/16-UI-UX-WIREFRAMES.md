# 16 — UI / UX Wireframes & Design System

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Explainability & UX (15% Weight)

---

## 1. Core Philosophy: Objective & High-Contrast

Retail finance apps often use loud flashing colors to induce FOMO or panic. ThesisGuard is designed to be an objective, high-contrast research terminal.

The UI uses a restrained **Monochrome & Slate Design System** (`src/styles/thesisguard.css` with `--tg-*` CSS custom properties), reserving color strictly for semantic verification and risk states (emerald for verified/up, crimson for quarantined/breaker active, amber for educational and base-rate notices). This reduces cognitive load and keeps attention on verified citations and probability bounds.

## 2. The Design System (`src/styles/thesisguard.css`)

*   **Surfaces:** Deep obsidian canvas (`#090a0f`) with elevated charcoal cards (`#11131a` / `#161922`) for clear visual hierarchy.
*   **Text:** Crisp off-white (`#f3f4f6`) for primary content; muted slate (`#9ca3af`) for secondary metadata and labels.
*   **Borders:** Subtle structural hairlines (`#222634`) and active focus rings (`#3b4259`).
*   **Typography:**
    *   *Headings & Body:* System Sans-Serif (`Inter`, `-apple-system`, `Segoe UI`).
    *   *Data, Tickers & Probabilities:* Monospace (`JetBrains Mono`, `SF Mono`, `Consolas`) with tabular numerals (`tabular-nums`) for column alignment.
*   **Semantic Accents:**
    *   *Emerald:* `VERIFIED` evidence status and positive return deltas.
    *   *Crimson:* `QUARANTINED` firewall verdicts, active `-10%` drawdown circuit breaker, and downside risks.
    *   *Amber:* Persistent paper-trading educational disclaimer banner and `INSUFFICIENT_VERIFIED_EVIDENCE` base-rate notices.

## 3. Multi-Page Layout & Component Hierarchy

The application is structured as **5 dedicated Next.js 15 App Router pages** wrapped in a shared stateful `AppShell` provider (preserving shock overlays and reading-mode state across navigation, with responsive breakpoints for `360px–768px` mobile viewports):

### Global Shell (`src/components/AppShell.tsx`)
*   **Persistent Disclaimer Banner:** Top-level notice explicitly stating: *"PAPER TRADING ONLY — EDUCATIONAL RESEARCH, NOT INVESTMENT ADVICE."*
*   **Navigation Header:** Brand shield mark, route tabs (`Desk /`, `Portfolio /portfolio`, `Shock /shock`, `Quarantine /quarantine`, `Sandbox /sandbox`), IST freshness badge, and a **Refresh Live NSE Data** control (`POST /api/refresh`).
*   **Live Telemetry Footer:** Displays models invoked, API call count, server latency (`ms`), data mode (`LIVE_DELAYED` / `NSE_CLOSED_LAST_CLOSE`), and verified `$0.00` runtime cost.

### Route 1: Research Desk (`/`)
*   **KPI Strip:** 6 compact summary cards — Capital (`₹10,00,000`), Holdings (`12`), Cash Reserve (`41.99%`, breaker active `5–50%`), Max Stock (`6.80%` vs. `12%` cap), Circuit Breaker (`ACTIVE`), and 1Y Walk-Forward Sharpe (`-0.95`).
*   **Reading Mode & Audio Controls:** Toggle between **Analyst View** and **First-Time Investor Mode**, plus a zero-cost browser Web Speech API **"Read aloud"** (`en-IN`) button.
*   **Conviction Calibration Spectrum (`TelemetryCharts mode="calibration"`):** Interactive `[0.05 – 0.95]` spectrum plotting `VERIFIED TIER-1` stocks (`RELIANCE.NS`, `TCS.NS`) alongside unindexed tickers inside the `0.45–0.55` amber base-rate abstention band with clickable ticker chips.
*   **Interactive Forecast Card & Citation Drawer:** Selecting any ticker in the 12-stock watchlist updates the Forecast Card with probability literacy callouts, `"What Could Go Wrong"` downside risks, and clickable `T1` citation chips that fetch and hydrate verbatim passages via `GET /api/chunks/[ticker]`.

### Route 2: Paper Portfolio (`/portfolio`)
*   **Risk & Cap Telemetry (`TelemetryCharts mode="risk"`):** Interactive drawdown and stress-test threshold bars (`1Y walk-forward MDD`, `RBI +100 bps`, `Top sector -15%`) measured against the `-10.0%` circuit breaker line, paired with `25%` sector exposure bars and the `41.99%` defensive cash gauge.
*   **Holdings Table:** Whole-share integer quantities, live/last-close prices, rupee valuations, and portfolio weights (`<= 12%` stock cap, `<= 25%` sector cap).
*   **Risk & Stress Panel:** Visual cash-reserve band gauge (`5–35%` normal / `5–50%` breaker), 1Y walk-forward metrics, deterministic stress tests (`+100 bps` RBI hike, `-15%` top-sector crash), and the reconciled **Paper Trade Log**.

### Route 3: Live Market Shock Console (`/shock`)
*   **Preset & Custom Payload Injector:** Quick-load buttons (`RBI Rate Hike (+50 bps)`, `Fake Fraud Rumour`, `Poisoned Document`) plus a custom payload editor for macro or single-stock `.NS` shocks.
*   **Result & Diff View:** Renders a crimson quarantine alert (`0%` weight drift) or a Before/After probability and portfolio weight diff table with reconciled paper trade entries and a **1-Click Reset to Baseline** button.

### Route 4: Quarantine Ledger (`/quarantine`)
*   **Audit Ledger:** Displays pre-seeded adversarial interceptions alongside any live shock interceptions from the current session, proving threat category, triggered rule, and `0.00%` portfolio weight drift.

### Route 5: Isolated `.NS` Sandbox (`/sandbox`)
*   **Ad-Hoc Ticker Analyzer:** Accepts any valid NSE symbol (`^[A-Z0-9&-]{1,20}\.NS$`) outside the 12-stock core watchlist, computes 1-year Yahoo Finance `adjclose` metrics against `^NSEI` (`POST /api/ticker`, `0` LLM calls), and applies base-rate moderation (`0.45–0.55`) with `0%` portfolio mutation.

## 4. UI Navigation & Component Flow

```mermaid
flowchart TD
    subgraph SHELL["AppShell (Shared Layout, Sticky Disclaimer & Live Telemetry Footer)"]
        NAV["Top Navigation Bar + Refresh Live ^NSEI Button"]

        subgraph R1["/ — Research Desk"]
            KPI["KPI Strip: Rs 10,00,000 | Cash 41.99% (Breaker) | Sharpe -0.95"]
            MODE["Analyst / First-Time Investor Toggle + Read Aloud (en-IN)"]
            SPEC["Conviction & Abstention Spectrum (0.05 - 0.95)"]
            CARD["Forecast Card + Clickable T1 Citation Drawer (/api/chunks/[ticker])"]
            TABLE["12-Stock Watchlist Table"]
        end

        subgraph R2["/portfolio — Paper Portfolio"]
            RCHARTS["Drawdown vs -10% Breaker + 25% Sector Cap Bars"]
            HOLD["Whole-Share Holdings + Sector Caps + Stress Tests + Trade Log"]
        end

        subgraph R3["/shock — Live Market Shock"]
            PRESETS["Presets (RBI Hike, Fake Rumour, Poisoned Doc) + Custom Editor"]
            RESULT["Quarantine Verdict (0% Drift) OR Before/After Rebalance Diff + Reset"]
        end

        subgraph R4["/quarantine — Quarantine Ledger"]
            LEDGER["Seeded + Live Adversarial Interceptions (0.00% Weight Drift)"]
        end

        subgraph R5["/sandbox — Isolated .NS Sandbox"]
            SAND["Ad-Hoc .NS Quant Analysis (0 LLM Calls | Base-Rate Pull | 0% Mutation)"]
        end
    end

    NAV --> R1 & R2 & R3 & R4 & R5
    KPI --> MODE --> CARD --> TABLE
    PRESETS --> RESULT
```

## 5. Accessibility (A11y) Compliance

The Round 2 build specifically addressed the `45 / 100` Accessibility score from Round 1:
*   **Semantic HTML:** `<header>`, `<nav>`, `<main>`, `<section>`, `<table>`, and `<th scope="col">` are used throughout rather than generic `<div>` wrappers.
*   **ARIA Attributes:** Interactive controls (reading-mode toggle, citation drawer, preset buttons, and mobile navigation) include descriptive `aria-label`, `aria-expanded`, and `role` attributes.
*   **Screen-Reader Context:** Table `<caption>` elements and visually hidden helper labels describe data columns and status pills clearly.
*   **High Contrast & Responsive Viewports:** High-contrast foreground/background pairings exceed WCAG 2.1 AA thresholds, and tables adapt cleanly down to `360px` mobile viewports without horizontal page overflow.

---

**End of `docs/16-UI-UX-WIREFRAMES.md`**