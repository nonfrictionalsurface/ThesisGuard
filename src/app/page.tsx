export const runtime = 'nodejs';

import fs from 'fs';
import path from 'path';

interface Forecast {
  ticker: string; sector: string; direction: string;
  probability_beat_index: number; quant_prior: number;
  evidence_status: string;
}
interface Portfolio {
  as_of_ist: string; total_capital_inr: number;
  cash_reserve_pct: number;
  circuit_breaker_active: boolean;
  holdings: { ticker: string; sector: string; shares: number; price_inr: number; value_inr: number; weight_pct: number }[];
  walk_forward_1y: { sharpe_ratio: number };
  stress_tests: { scenario: string; estimated_portfolio_impact_pct: number }[];
}
interface Ledger { entries: { item_id: string; threat_category: string; triggered_rule: string; weight_drift_pct: number }[] }
interface ForecastsFile { benchmark: any; forecasts: Forecast[] }

function loadJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'processed', rel), 'utf8')) as T;
}

function fmt(n: number, digits = 2) { return n.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits }); }

export default function Page() {
  const f = loadJson<ForecastsFile>('forecasts.json');
  const p = loadJson<Portfolio>('portfolio.json');
  const l = loadJson<Ledger>('quarantine-ledger.json');
  const maxStock = Math.max(...p.holdings.map(h => h.weight_pct));

  return (
    <div className="wrap">
      <div className="banner">
        <strong>PAPER TRADING ONLY - EDUCATIONAL RESEARCH, NOT INVESTMENT ADVICE.</strong> No real money. No brokerage. Consult a SEBI-registered advisor before any real trades. Round 1 baseline - live citations and full UI arrive in Round 2.
      </div>

      <h1>ThesisGuard</h1>
      <div className="tagline">
        Autonomous Multi-Agent Equity Research & Risk Desk - NIFTY 50 - Rs 10,00,000 Paper Portfolio - as of {p.as_of_ist}
      </div>

      <div className="kpi-row">
        <div className="kpi"><div className="label">Capital</div><div className="value">Rs {fmt(p.total_capital_inr, 0)}</div></div>
        <div className="kpi"><div className="label">Holdings</div><div className="value">{p.holdings.length}</div></div>
        <div className="kpi"><div className="label">Cash reserve</div><div className="value">{fmt(p.cash_reserve_pct)}%</div></div>
        <div className="kpi"><div className="label">Max stock</div><div className="value">{fmt(maxStock)}%</div></div>
        <div className="kpi"><div className="label">Circuit breaker</div><div className="value">{p.circuit_breaker_active ? 'ACTIVE' : 'off'}</div></div>
        <div className="kpi"><div className="label">Walk-forward Sharpe</div><div className="value">{fmt(p.walk_forward_1y.sharpe_ratio)}</div></div>
      </div>

      <h2>Forecasts (12 tickers)</h2>
      <table>
        <thead><tr><th>Ticker</th><th>Sector</th><th>Direction</th><th>P(beat NIFTY)</th><th>Quant prior</th><th>Evidence</th></tr></thead>
        <tbody>
          {f.forecasts.map((row) => (
            <tr key={row.ticker}>
              <td>{row.ticker}</td>
              <td>{row.sector}</td>
              <td><span className={`pill ${row.direction === 'OUTPERFORM' ? 'up' : row.direction === 'UNDERPERFORM' ? 'down' : 'neutral'}`}>{row.direction}</span></td>
              <td>{fmt(row.probability_beat_index, 3)}</td>
              <td>{fmt(row.quant_prior, 3)}</td>
              <td style={{ color: row.evidence_status === 'VERIFIED' ? '#6e9' : '#999' }}>{row.evidence_status}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Portfolio holdings (whole shares, Rs 10L base)</h2>
      <table>
        <thead><tr><th>Ticker</th><th>Sector</th><th>Shares</th><th>Price (Rs)</th><th>Value (Rs)</th><th>Weight %</th></tr></thead>
        <tbody>
          {p.holdings.map((h) => (
            <tr key={h.ticker}>
              <td>{h.ticker}</td>
              <td>{h.sector}</td>
              <td>{h.shares}</td>
              <td>{fmt(h.price_inr)}</td>
              <td>{fmt(h.value_inr, 0)}</td>
              <td>{fmt(h.weight_pct)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Stress tests</h2>
      <table>
        <thead><tr><th>Scenario</th><th>Impact</th></tr></thead>
        <tbody>
          {p.stress_tests.map((s) => (
            <tr key={s.scenario}>
              <td>{s.scenario}</td>
              <td>{fmt(s.estimated_portfolio_impact_pct)}%</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Quarantine ledger ({l.entries.length} pre-seeded interceptions)</h2>
      <table>
        <thead><tr><th>Item ID</th><th>Threat category</th><th>Triggered rule</th><th>Weight drift</th></tr></thead>
        <tbody>
          {l.entries.map((e) => (
            <tr key={e.item_id}>
              <td>{e.item_id}</td>
              <td>{e.threat_category}</td>
              <td>{e.triggered_rule}</td>
              <td style={{ color: '#6e9' }}>{e.weight_drift_pct}%</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="foot">
        ThesisGuard v1.0 - Round 1 baseline - 0 LLM calls on this page load - Repo: github.com/nonfrictionalsurface/ThesisGuard
      </div>
    </div>
  );
}