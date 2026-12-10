# 09 — Explainability & Regulatory Guardrails

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Explainability & UX (15% Weight)

---

## 1. Core Philosophy: Dual-Audience Design

A major flaw in fintech tools is that they serve only one master. A dense quant dashboard alienates first-time retail investors, while a simplistic "Buy/Sell" interface fails technical and regulatory scrutiny.

ThesisGuard solves this via **Dual Reading Mode**. The underlying data is identical, but the presentation shifts seamlessly between a professional Analyst View and a jargon-free Beginner View.

## 2. The Dual Reading Mode

A toggle in the dashboard UI switches the `thesis_summary` and `plain_language_summary` fields rendered in the Forecast Card and watchlist view.

### Analyst View (Default)
*   **Target Audience:** Hackathon judges, quantitative analysts.
*   **Content:** Technical `thesis_summary`, deterministic `quant_prior`, bounded `qualitative_delta`, media sentiment and social noise flags, and clickable citation chips (`T1`) that open the live Citation Drawer.
*   **Why:** Proves to the technical judges that the system is doing rigorous, verifiable math backed by hydrated passages.

### First-Time Investor Mode
*   **Target Audience:** Retail investors in India.
*   **Content:** Plain English, zero jargon. Formats currency in Indian conventions (`₹`, Lakhs, Crores) and timestamps in IST.
*   **Example:** Instead of *"p=0.62, quant_prior=0.57, delta=+0.05"*, it renders: *"There is a 62% chance this stock will beat the Nifty 50 over the next 4 weeks. It is slightly more likely to go up than down, based on recent earnings."*

## 3. Mandatory Clarity Components

The PRD mandates several explainability features to ensure users do not misinterpret probabilities:

### A. Probability Literacy Callout
Humans naturally over-index on positive numbers. The UI explicitly translates the winning probability into a losing risk. 
*   *UI Text:* "A 62% chance of beating the Nifty 50 also means a **38% chance of underperforming it**."

### B. The "What Could Go Wrong" Block
For every stock, the Chief Judge agent must surface the top verified downside risk from the Bear Analyst or Risk Auditor. The UI displays this prominently in a warning box below the thesis, ensuring retail investors do not only see the bull case.

### C. Inline Zero-Jargon Glossary
Tooltips are added for technical metrics:
*   **Sharpe Ratio:** "A measure of return adjusted for risk. Higher is better."
*   **Max Drawdown:** "The worst peak-to-trough drop in the last year."
*   **Basis Points (bps):** "One hundredth of a percent (0.01%)."

## 4. Regulatory Guardrails (The Compliance Linter)

SEBI regulations strictly prohibit unregistered entities from providing "investment advice" or promising guaranteed returns. Because LLMs are prone to enthusiastic language, a deterministic Compliance Linter (`src/lib/verifier.ts`) scans all agent-authored text (leaving verbatim cited source quotes untouched) before it reaches the UI.

### Prohibited Phrase Blocklist:
*   `guaranteed returns` / `assured profits`
*   `sure-shot` / `risk-free`
*   `buy immediately` / `sell immediately`
*   `investment advice`
*   `100% safe`
*   `double your money`

If the Linter detects any of these phrases against the original text (ensuring overlapping matches are all reported), it logs every triggered violation label, deterministically strips the matched phrases from the output, and collapses extra whitespace.

## 5. UI Explainability Flow

```mermaid
flowchart TD
    LLM["Chief Judge Agent"] --> TEXT["Generated Thesis & Risks"]
    
    TEXT --> LINT{"Compliance Linter<br/>(src/lib/verifier.ts)"}
    
    LINT -- "Violation Found" --> STRIP["Strip matched phrase,<br/>collapse whitespace, log violation"]
    LINT -- "Clean" --> PASS["Pass unmodified"]
    
    STRIP --> DB["Save to forecasts.json"]
    PASS --> DB
    
    DB --> UI{"User Toggles View"}
    
    UI -- "Analyst View" --> TECH["Show Thesis Summary,<br/>Quant Prior/Delta, Citation Drawer"]
    UI -- "Beginner View" --> PLAIN["Show Plain English,<br/>Probability Literacy,<br/>What Could Go Wrong"]
    
    TECH --> DISCLAIMER["Render Mandatory Disclaimer:<br/>EDUCATIONAL ONLY. NOT INVESTMENT ADVICE."]
    PLAIN --> DISCLAIMER
```

## 6. Accessibility Features

1.  **Browser Web Speech API (Shipped):** A zero-cost "Read aloud" control (`en-IN`) using the browser's native text-to-speech engine.
2.  **Hindi / Hinglish Toggle (Deferred P2 Stretch):** A secondary plain-language mode using Devanagari script and Hinglish phrasing for Tier-2 and Tier-3 Indian retail investors.