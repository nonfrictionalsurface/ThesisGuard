

# 16 — UI / UX Wireframes & Design System

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Explainability & UX (15% Weight)

---

## 1. Core Philosophy: Objective & High-Contrast

Retail finance apps often use loud colors (green/red flashing) to induce FOMO or panic. ThesisGuard is designed to be an objective research terminal. 

The UI uses a strict **Monochrome Design System** (pure black backgrounds, white text, gray borders) with color reserved *only* for critical semantic signals (green for verified/up, red for quarantined/down). This reduces cognitive load and forces the user to focus on the underlying thesis and citations.

## 2. The Design System

*   **Background:** `#000000` (True Black) for OLED efficiency and high contrast.
*   **Text:** `#e6e6e6` (Off-white) for primary text; `#888888` (Gray) for secondary labels.
*   **Borders:** `#222222` (Subtle Gray) and `#444444` (Highlight Gray).
*   **Typography:** 
    *   *Headings & Body:* System Sans-Serif (Apple/Segoe).
    *   *Data & Numbers:* Monospace (`SF Mono`, `Consolas`) for perfect column alignment.
*   **Semantic Colors:**
    *   `#6e9` (Muted Green): Verified status, positive returns.
    *   `#f88` (Muted Red): Quarantined status, negative risks.
    *   `#ffb84d` (Amber): Educational disclaimer banner.

## 3. Layout & Component Hierarchy

The dashboard is a single-page vertical scroll, divided into five distinct functional zones:

### Zone 1: The Persistent Header
*   **Educational Banner:** A top-level sticky banner (Amber text, dark background) explicitly stating: *"PAPER TRADING ONLY - EDUCATIONAL RESEARCH, NOT INVESTMENT ADVICE."*
*   **Metadata:** Title, live IST timestamp, and a "Refresh Live NSE Data" button.

### Zone 2: The KPI Row
*   Six high-level metrics displayed as flex-box cards with a left-border accent:
    *   Capital (Rs 10,00,000)
    *   Holdings count
    *   Cash Reserve %
    *   Max Stock % (12% cap check)
    *   Circuit Breaker (On/Off)
    *   Walk-Forward Sharpe

### Zone 3: The Forecast Table (Interactive)
*   **The Toggle:** A button group in the top-right of the table switches between **"Analyst View"** and **"Beginner View"**.
*   **The Rows:** Displays Ticker, Sector, P(Beat NIFTY), Evidence Status (colored pill), and the Thesis summary.
*   **The Drawer:** Clicking a row with `VERIFIED` status smoothly expands a nested `<tr>` below it (the Citation Drawer), displaying the verbatim filing quote and a clickable source URL.

### Zone 4: The Portfolio & Ledger
*   **Holdings Table:** Shows whole-share integer quantities, live price, rupee value, and weight %. 
*   **Quarantine Ledger:** A red-accented table proving the manipulation firewall works. It lists the intercepted threat category, the triggered rule, and hard proof of `0%` weight drift.

### Zone 5: The Live Market Shock Console
*   A dark gray terminal-style box at the bottom.
*   **Preset Buttons:** Three clickable pills for fast testing: `RBI Rate Hike`, `Fake Fraud Rumour`, `Poisoned Document`.
*   **Payload Editor:** A monospace textarea for custom judge injections.
*   **Result Box:** When triggered, it renders a red quarantine box or a green Before/After diff table (including the Paper Trade Log and Telemetry footer).

## 4. UI Wireframe Flow

```mermaid
flowchart TD
    subgraph UI["ThesisGuard Dashboard (Single Page Scroll)"]
        BANNER["Persistent Disclaimer Banner<br/>PAPER TRADING ONLY"]
        
        subgraph HEADER["Header Zone"]
            TITLE["Title & Timestamp"]
            REFRESH["Refresh Live NSE Data Button"]
        end
        
        subgraph KPI["KPI Metrics Row"]
            K1["Capital: Rs 10,00,000"]
            K2["Cash: 26.6%"]
            K3["Sharpe: 0.85"]
        end
        
        subgraph FORECASTS["Forecast Table"]
            TOGGLE["Analyst / Beginner Toggle"]
            ROWS["12 Ticker Rows"]
            DRAWER["Citation Drawer (Expandable)<br/>Verbatim Quote + URL"]
        end
        
        subgraph PORTFOLIO["Risk & Security"]
            HOLD["Holdings Table<br/>Whole Shares, Weights"]
            LEDGER["Quarantine Ledger<br/>0% Weight Drift Proof"]
        end
        
        subgraph SHOCK["Live Market Shock Engine"]
            PRESETS["Preset Buttons<br/>(RBI, Fraud, Injection)"]
            INPUT["Textarea Payload Editor"]
            RESULT["Diff View / Quarantine Verdict<br/>+ Paper Trade Log + Telemetry"]
        end
    end

    BANNER --> HEADER
    HEADER --> KPI
    KPI --> FORECASTS
    TOGGLE --> ROWS
    ROWS --> DRAWER
    FORECASTS --> PORTFOLIO
    PORTFOLIO --> SHOCK
```

## 5. Accessibility (A11y) Compliance

The Round 2 build specifically targeted the 45/100 Accessibility score from Round 1:
*   **Semantic HTML:** `<header>`, `<main>`, `<section>`, `<table>`, `<th scope="col">` are strictly used. No `<div>` soup.
*   **ARIA Labels:** Interactive elements (like the mode toggle and citation drawer) have descriptive `aria-label` and `role` attributes.
*   **Screen-Reader Text:** Hidden `<caption>` tags and `sr-only` spans provide context to screen readers (e.g., explaining what the data table represents).
*   **Contrast:** The monochrome theme ensures a contrast ratio well above the WCAG 2.1 AA standard (white text on true black).

---

**End of `docs/16-UI-UX-WIREFRAMES.md`**

