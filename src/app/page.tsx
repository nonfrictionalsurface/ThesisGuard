import ShockConsole from '../components/ShockConsole';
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
      <ShockConsole />
      <div className="banner" role="alert">
        <strong>PAPER TRADING ONLY - EDUCATIONAL RESEARCH, NOT INVESTMENT ADVICE.</strong> No real money. No brokerage. Consult a SEBI-registered advisor before any real trades.
      </div>

      <h1>ThesisGuard</h1>
      <p className="tagline">
        Autonomous Multi-Agent Equity Research & Risk Desk - NIFTY 50 - Rs 10,00,000 Paper Portfolio - as of {p.as_of_ist}
      </p>

      <section aria-label="Key Portfolio Metrics" className="kpi-row">
        <div className="kpi"><div className="label">Capital</div><div className="value">Rs {fmt(p.total_capital_inr, 0)}</div></div>
        <div className="kpi"><div className="label">Holdings</div><div className="value">{p.holdings.length}</div></div>
        <div className="kpi"><div className="label">Cash reserve</div><div className="value">{fmt(p.cash_reserve_pct)}%</div></div>
        <div className="kpi"><div className="label">Max stock</div><div className="value">{fmt(maxStock)}%</div></div>
        <div className="kpi"><div className="label">Circuit breaker</div><div className="value">{p.circuit_breaker_active ? 'ACTIVE' : 'off'}</div></div>
        <div className="kpi"><div className="label">Walk-forward Sharpe</div><div className="value">{fmt(p.walk_forward_1y.sharpe_ratio)}</div></div>
      </section>

      <section aria-labelledby="forecasts-heading">
        <h2 id="forecasts-heading">Forecasts (12 tickers)</h2>
        <table>
          <caption className="sr-only">Baseline quantitative forecasts for 12 NIFTY 50 equities</caption>
          <thead>
            <tr>
              <th scope="col">Ticker</th>
              <th scope="col">Sector</th>
              <th scope="col">Direction</th>
              <th scope="col">P(beat NIFTY)</th>
              <th scope="col">Quant prior</th>
              <th scope="col">Evidence</th>
            </tr>
          </thead>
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
      </section>

      <section aria-labelledby="holdings-heading">
        <h2 id="holdings-heading">Portfolio holdings (whole shares)</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Ticker</th>
              <th scope="col">Sector</th>
              <th scope="col">Shares</th>
              <th scope="col">Price (Rs)</th>
              <th scope="col">Value (Rs)</th>
              <th scope="col">Weight %</th>
            </tr>
          </thead>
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
      </section>

      <section aria-labelledby="ledger-heading">
        <h2 id="ledger-heading">Quarantine ledger ({l.entries.length} interceptions)</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Item ID</th>
              <th scope="col">Threat category</th>
              <th scope="col">Triggered rule</th>
              <th scope="col">Weight drift</th>
            </tr>
          </thead>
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
      </section>
    </div>
  );
}