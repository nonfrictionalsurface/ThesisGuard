export const runtime = 'nodejs';
import fs from 'fs';
import path from 'path';
import ShockConsole from '../components/ShockConsole';
import ForecastTable from '../components/ForecastTable';
import RefreshButton from '../components/RefreshButton';
import SandboxSearch from '../components/SandboxSearch';

interface Forecast { ticker: string; sector: string; direction: string; probability_beat_index: number; quant_prior: number; evidence_status: string; }
interface Portfolio { as_of_ist: string; total_capital_inr: number; cash_reserve_pct: number; circuit_breaker_active: boolean; holdings: any[]; walk_forward_1y: { sharpe_ratio: number }; stress_tests: any[]; }
interface Ledger { entries: any[] }
interface ForecastsFile { benchmark: any; forecasts: Forecast[] }

function loadJson<T>(rel: string): T { return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'processed', rel), 'utf8')) as T; }
function fmt(n: number, digits = 2) { return n.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits }); }

export default function Page() {
  const f = loadJson<ForecastsFile>('forecasts.json');
  const p = loadJson<Portfolio>('portfolio.json');
  const l = loadJson<Ledger>('quarantine-ledger.json');
  const maxStock = Math.max(...p.holdings.map((h: any) => h.weight_pct));

  return (
    <div className="wrap">
      <div className="tg-disclaimer" role="note">
        <strong>Paper trading only</strong>
        <span>Educational research, not investment advice. No real money, no brokerage connection.</span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '24px' }}>
        <div>
          <h1>ThesisGuard</h1>
          <p className="tagline" style={{ marginBottom: 0 }}>
            Autonomous Multi-Agent Equity Research & Risk Desk - NIFTY 50 - Rs 10,00,000 Paper Portfolio - as of {p.as_of_ist}
          </p>
        </div>
        <RefreshButton />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        <div className="tg-card"><div className="tg-label" style={{ marginBottom: '4px' }}>Capital</div><div className="tg-num" style={{ fontSize: '20px', fontWeight: 700 }}>₹{fmt(p.total_capital_inr, 0)}</div></div>
        <div className="tg-card"><div className="tg-label" style={{ marginBottom: '4px' }}>Holdings</div><div className="tg-num" style={{ fontSize: '20px', fontWeight: 700 }}>{p.holdings.length}</div></div>
        <div className="tg-card"><div className="tg-label" style={{ marginBottom: '4px' }}>Cash reserve</div><div className="tg-num" style={{ fontSize: '20px', fontWeight: 700 }}>{fmt(p.cash_reserve_pct)}%</div></div>
        <div className="tg-card"><div className="tg-label" style={{ marginBottom: '4px' }}>Max stock</div><div className="tg-num" style={{ fontSize: '20px', fontWeight: 700 }}>{fmt(maxStock)}%</div></div>
        <div className="tg-card"><div className="tg-label" style={{ marginBottom: '4px' }}>Circuit breaker</div><div className="tg-num" style={{ fontSize: '20px', fontWeight: 700 }}>{p.circuit_breaker_active ? 'ACTIVE' : 'clear'}</div></div>
        <div className="tg-card"><div className="tg-label" style={{ marginBottom: '4px' }}>Walk-forward Sharpe</div><div className="tg-num" style={{ fontSize: '20px', fontWeight: 700 }}>{fmt(p.walk_forward_1y.sharpe_ratio)}</div></div>
      </div>

      <section style={{ marginBottom: '40px' }}>
        <ForecastTable forecasts={f.forecasts as any} />
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px', marginBottom: '40px' }}>
        <section>
          <h2>Portfolio holdings</h2>
          <div className="tg-card" style={{ padding: 0 }}>
            <table className="tg-table">
              <thead><tr><th>Ticker</th><th>Shares</th><th>Value (₹)</th><th>Weight %</th></tr></thead>
              <tbody>
                {p.holdings.map((h: any) => (
                  <tr key={h.ticker}>
                    <td className="tg-num" style={{ fontWeight: 700 }}>{h.ticker}</td>
                    <td className="tg-num">{h.shares}</td>
                    <td className="tg-num">₹{fmt(h.value_inr, 0)}</td>
                    <td className="tg-num">{fmt(h.weight_pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Quarantine ledger</h2>
          <div className="tg-card" style={{ padding: 0 }}>
            <table className="tg-table">
              <thead><tr><th>Item</th><th>Threat</th><th className="r">Drift</th></tr></thead>
              <tbody>
                {l.entries.map((e: any) => (
                  <tr key={e.item_id}>
                    <td className="tg-num">{e.item_id}</td>
                    <td><span className={`tg-badge ${e.threat_category === 'PROMPT_INJECTION' ? 'tg-badge--danger' : 'tg-badge--warn'}`}>{e.threat_category}</span></td>
                    <td className="tg-num r" style={{ color: 'var(--tg-accent)' }}>{e.weight_drift_pct.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section style={{ marginBottom: '40px' }}>
        <h2>Ad-Hoc Ticker Sandbox</h2>
        <SandboxSearch />
      </section>

      <ShockConsole />
      
      <div style={{ marginTop: '40px', paddingTop: '16px', borderTop: '1px solid var(--tg-line)', color: 'var(--tg-text-3)', fontSize: '11px', fontFamily: 'var(--tg-font-mono)', textAlign: 'center' }}>
        ThesisGuard v1.0 - Round 2 - 0 LLM calls on page load - Repo: github.com/nonfrictionalsurface/ThesisGuard
      </div>
    </div>
  );
}