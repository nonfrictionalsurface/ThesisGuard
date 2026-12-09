

# 12 — Demo Script & Devfolio Submission Checklist

* **Project:** ThesisGuard
* **Document Version:** 1.0
* **Status:** Approved Blueprint
* **Video Status:** ⏳ PENDING (Scheduled to be recorded on the morning of Dec 10)

---

---

## 1. Devfolio Submission Checklist

Submit on **https://promptwaves.devfolio.co** with the following details:

### Project Details
* **Title:** ThesisGuard
* **Tagline:** Autonomous, citation-locked, manipulation-resistant multi-agent equity research desk for NIFTY 50.
* **Elevator Pitch:** 
  ThesisGuard is an autonomous multi-agent equity research desk built for live Indian market data. It uses a deterministic quant engine, a 2-round adversarial AI debate, and a strict citation verifier to ensure 0% hallucinated numbers. It features a ₹10,00,000 risk-managed paper portfolio and a live Market Shock console that proves its manipulation firewall blocks prompt injections and unverified rumours with 0% weight drift.
* **GitHub Repo:** `https://github.com/nonfrictionalsurface/ThesisGuard`
* **Live URL:** `https://thesis-guard-gamma.vercel.app/`
* **Video Link:** [Paste your Loom/YouTube link here]
* **Tech Stack:** Next.js 15, TypeScript, Zod, NVIDIA NIM, Yahoo Finance, Vercel.

### Media to Upload
1. **Screenshot 1:** The main dashboard (KPIs + Forecast Table).
2. **Screenshot 2:** The RELIANCE.NS citation drawer open (showing the verified quote).
3. **Screenshot 3:** The Shock Console showing `QUARANTINED` and `0% Weight Drift`.

---

## 2. Demo & Submission Flow

```mermaid
flowchart TD
    PREP["Prep: Open Live URL<br/>& Start Screen Recorder"] --> S1
    
    S1["Scene 1: The Hook<br/>(0:00 - 0:20)<br/>Intro & Live Dashboard"] --> S2
    
    S2["Scene 2: Explainability<br/>(0:20 - 0:50)<br/>Toggle Beginner Mode<br/>Open Citation Drawer"] --> S3
    
    S3["Scene 3: Macro Shock<br/>(0:50 - 1:20)<br/>Click RBI Rate Hike<br/>Show Rebalance Diff"] --> S4
    
    S4["Scene 4: Manipulation<br/>(1:20 - 1:50)<br/>Click Poisoned Doc<br/>Show 0% Quarantine"] --> S5
    
    S5["Scene 5: Outro<br/>(1:50 - 2:00)<br/>$0.00 Runtime Cost"] --> UPLOAD["Upload Video to Loom/YouTube"]
    
    UPLOAD --> SUBMIT["Submit on Devfolio<br/>with 3 Screenshots"]
```
