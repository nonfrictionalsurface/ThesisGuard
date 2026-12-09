

# 04 — Multi-Agent Debate & Reasoning Topology

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Rubric Target:** Forecast & Reasoning Quality (20% Weight)

---

## 1. Core Philosophy: Adversarial Cross-Examination

Standard AI financial summaries are dangerous because they suffer from **confirmation bias**. An LLM given a stock ticker will typically invent a plausible-sounding bullish or bearish narrative and stick to it. 

ThesisGuard eliminates single-pass summarization. It forces the LLM to argue against itself via a structured, multi-agent debate. The system is designed around three rules:
1. **Never single-pass.** Four distinct personas must speak.
2. **Latency-bounded.** To fit Vercel's serverless limits, the debate runs in parallel hops, not serial loops.
3. **Math is separated.** Agents do not calculate probabilities; they only provide qualitative reasoning.

## 2. The Four Agent Personas

Each agent runs with strict system prompts and outputs a structured JSON schema.

* **Bull Analyst:** Builds the strongest verified upside case. Must cite catalysts, earnings momentum, and positive filing excerpts.
* **Bear Analyst:** Builds the strongest verified downside case. Must cite margin pressures, regulatory risks, and valuation headwinds.
* **Risk & Macro Auditor:** Evaluates RBI/macro sensitivity, volatility regimes, and cross-source conflicts. (Does not take a directional side).
* **Chief Judge:** Weighs the Bull, Bear, and Auditor arguments against the deterministic `quant_prior`. It does not perform math; it only outputs a qualitative adjustment.

## 3. The 3-Hop Parallel Topology

Running six sequential LLM calls would breach the 18-second live shock SLA. The engine parallelizes the independent roles into three serial hops.

### Hop 1: Independent Briefs (Parallel)
Bull, Bear, and Auditor run simultaneously via `Promise.allSettled()`. They receive the quant table and the verified filing chunks. They output `ref_id` and `quote` for their claims.

### Verification Gate 1
Before Round 2, the deterministic verifier checks every claim. If an agent hallucinates a number or a quote, that specific claim is stripped. The valid claims survive.

### Hop 2: Cross-Examination (Parallel)
Bull and Bear receive each other's surviving claims. They run simultaneously, issuing targeted rebuttals and attempting to dismantle the opponent's strongest evidence.

### Verification Gate 2
The verifier re-checks the rebuttals. Any hallucinated counter-claim is stripped.

### Hop 3: The Judge
The Chief Judge receives the verified briefs and the rebuttals. It renders the final verdict, thesis, and `qualitative_delta`.

## 4. The Bounded Delta Rule (Zero LLM Arithmetic)

The Judge is mathematically forbidden from outputting a final probability (e.g., `p = 0.65`). 

Instead, the Judge outputs a `qualitative_delta` bounded between **-0.20 and +0.20**. The deterministic engine applies this delta to the `quant_prior` calculated by the market-data engine:
`final_probability = clamp(quant_prior + qualitative_delta, 0.05, 0.95)`

If the AI evidence is sparse or conflicting, the Judge is instructed to output `0.0` for the delta, causing the probability to pull toward the neutral base rate (0.45 - 0.55).

## 5. Debate & Verification Sequence

```mermaid
sequenceDiagram
    autonumber
    participant CTX as Context Budgeter<br/>(Tier-1 Chunks + Quant Table)
    participant R1 as Hop 1 (Parallel, 6.0s)<br/>Bull | Bear | Auditor
    participant VER as Deterministic Verifier<br/>(src/lib/verifier.ts)
    participant R2 as Hop 2 (Parallel, 6.0s)<br/>Bull Rebuttal | Bear Rebuttal
    participant JDG as Hop 3: Chief Judge<br/>(6.0s Live / 30s Offline)
    participant OUT as Server Hydration &<br/>Compliance Linter

    CTX->>R1: Dispatch Quant Table + Verified Chunks
    Note over R1: Agents output ref_id + quote ONLY<br/>(No URLs, no timestamps, no arithmetic)
    R1-->>VER: 3 Structured JSON Briefs
    VER->>VER: Verbatim Substring Check<br/>Numeric Fidelity Check
    Note over VER: Partial Claim Stripping:<br/>Drop invalid claims, keep valid ones

    VER->>R2: Forward Surviving Verified Claims
    R2-->>VER: Targeted Rebuttals (Parallel)
    VER->>VER: Re-Verify Rebuttal Quotes

    VER->>JDG: quant_prior + Verified R1/R2 Debate
    alt Surviving Tier-1 Claims >= 1
        JDG-->>OUT: qualitative_delta (-0.20 to +0.20)<br/>Clamped p in [0.05, 0.95]
    else Sparse Evidence (< 1 Claim)
        JDG-->>OUT: Base-Rate Abstention (delta = 0.0)<br/>Flag: INSUFFICIENT_VERIFIED_EVIDENCE
    end

    OUT->>OUT: Hydrate url, as_of_ist, source_tier from chunks
    OUT->>OUT: Run Prohibited-Phrase Compliance Linter
    OUT-->>CTX: Final Citation-Locked Forecast JSON
```

