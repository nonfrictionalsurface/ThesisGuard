'use client';
import { useEffect, useState } from 'react';
import { LogoLockup } from './brand/LogoReveal';
import ForecastTable from './ForecastTable';
import PortfolioPanel from './PortfolioPanel';
import QuarantineLedger from './QuarantineLedger';
import SandboxSearch from './SandboxSearch';
import ShockConsole, { type ShockResultPayload } from './ShockConsole';
import RefreshButton from './RefreshButton';
import { formatINR, formatISTString, formatShort, getLiveClockNSEState } from '@/lib/format';
import type {
  DataSources,
  Forecast,
  Portfolio,
  QuarantineLedgerEntry,
  TelemetryEnvelope,
} from '@/lib/schemas';

export default function DashboardClient({
  forecasts,
  benchmark,
  portfolio,
  initialLedger,
  dataSources,
}: {
  forecasts: Forecast[];
  benchmark: { ticker: string; last_price: number; return_1y_pct: number; market_status: 'LIVE_DELAYED' | 'NSE_CLOSED_LAST_CLOSE' | 'CACHED_SNAPSHOT'; as_of_ist: string };
  portfolio: Portfolio;
  initialLedger: QuarantineLedgerEntry[];
  dataSources: DataSources;
}) {
  const [readingMode, setReadingMode] = useState<'analyst' | 'plain'>('analyst');
  const [liveClock, setLiveClock] = useState(() => getLiveClockNSEState());
  const [asOfIst, setAsOfIst] = useState(portfolio.as_of_ist);
  const [ledgerEntries, setLedgerEntries] = useState<QuarantineLedgerEntry[]>(initialLedger);
  const [hasActiveShock, setHasActiveShock] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetryEnvelope>({
    models_invoked: [],
    api_calls: 0,
    latency_ms: 0,
    fallback_triggered: false,
    data_mode: benchmark.market_status,
    estimated_cost_usd: 0,
  });

  useEffect(() => {
    const id = setInterval(() => setLiveClock(getLiveClockNSEState()), 30000);
    return () => clearInterval(id);
  }, []);

  const maxStock = Math.max(...portfolio.holdings.map((h) => h.weight_pct), 0);
  const verifiedCount = forecasts.filter((f) => f.evidence_status === 'VERIFIED').length;

  function handleShockComplete(res: ShockResultPayload) {
    setHasActiveShock(true);
    if (res.telemetry) setTelemetry(res.telemetry);
    if (res.quarantine_entry) {
      setLedgerEntries((prev) => [res.quarantine_entry!, ...prev]);
    }
  }

  function handleResetBaseline() {
    setHasActiveShock(false);
    setLedgerEntries(initialLedger);
    setTelemetry({
      models_invoked: [],
      api_calls: 0,
      latency_ms: 0,
      fallback_triggered: false,
      data_mode: benchmark.market_status,
      estimated_cost_usd: 0,
    });
  }

  return (
    <>
      <header className="tg-topbar">
        <div className="tg-topbar__inner">
          <a href="#top" className="tg-topbar__brand" aria-label="ThesisGuard home">
            <LogoLockup />
          </a>

          <nav className="tg-topbar__nav" aria-label="Dashboard sections">
            <a href="#forecasts">Forecasts</a>
            <a href="#portfolio">Portfolio</a>
            <a href="#quarantine">Quarantine</a>
            <a href="#sandbox">Sandbox</a>
            <a href="#shock">Market Shock</a>
          </nav>

          <div className="tg-row">
            <span className={`tg-badge ${liveClock.isOpen ? 'tg-badge--live' : 'tg-badge--plain'}`}>
              {liveClock.label}
            </span>
            <RefreshButton
              onRefreshed={({ as_of_ist, telemetry: nextTel }) => {
                setAsOfIst(as_of_ist);
                if (nextTel) setTelemetry(nextTel);
              }}
            />
          </div>
        </div>
      </header>

      <main id="main-content" className="tg-wrap">
        {/* Standing Regulatory Disclaimer */}
        <div id="top" className="tg-disclaimer" role="note">
          <strong>Paper trading only</strong>
          <span>Educational research, not investment advice. No real money, no brokerage connection.</span>
          <span className="tg-num" style={{ marginLeft: 'auto', color: 'var(--tg-text-3)', fontSize: '12px' }}>
            as_of_ist {formatISTString(asOfIst)}
          </span>
        </div>

        {/* KPI Overview Strip with Brand Kit Plain-Language Glossary Terms */}
        <section className="tg-kpi-grid" aria-label="Portfolio overview">
          <div className="tg-kpi">
            <span className="tg-label">
              <span
                className="tg-term"
                tabIndex={0}
                data-tip="A practice portfolio with pretend money. Nothing here is a real trade."
              >
                Paper portfolio
              </span>
            </span>
            <span className="tg-kpi__val">{formatINR(portfolio.total_capital_inr)}</span>
            <span className="tg-kpi__sub">{formatShort(portfolio.total_capital_inr)} · {portfolio.holdings.length} holdings</span>
          </div>

          <div className="tg-kpi">
            <span className="tg-label">Cash reserve</span>
            <span className="tg-kpi__val">{portfolio.cash_reserve_pct.toFixed(2)}%</span>
            <span className="tg-kpi__sub">5–35% normal · {formatINR(portfolio.cash_reserve_inr)}</span>
          </div>

          <div className="tg-kpi">
            <span className="tg-label">Max single stock</span>
            <span className="tg-kpi__val">{maxStock.toFixed(2)}%</span>
            <span className="tg-kpi__sub">Hard cap 12.00% · Sector 25%</span>
          </div>

          <div className="tg-kpi">
            <span className="tg-label">
              <span
                className="tg-term"
                tabIndex={0}
                data-tip="Return earned per unit of risk taken. Higher is better; below 1 is usually modest."
              >
                Sharpe ratio
              </span>{' '}
              (1Y)
            </span>
            <span className="tg-kpi__val">{portfolio.walk_forward_1y.sharpe_ratio.toFixed(2)}</span>
            <span className="tg-kpi__sub">
              <span
                className="tg-term"
                tabIndex={0}
                data-tip="The largest fall from a peak to a low before a new peak. It shows how bad the worst stretch felt."
              >
                Max drawdown
              </span>{' '}
              {portfolio.walk_forward_1y.max_drawdown_pct.toFixed(1)}%
            </span>
          </div>

          <div className="tg-kpi">
            <span className="tg-label">
              <span
                className="tg-term"
                tabIndex={0}
                data-tip="The Nifty 50 is an index of 50 large Indian companies. We compare each stock to it."
              >
                Nifty 50
              </span>{' '}
              (^NSEI)
            </span>
            <span className="tg-kpi__val">{benchmark.last_price.toLocaleString('en-IN')}</span>
            <span className="tg-kpi__sub">1Y {benchmark.return_1y_pct >= 0 ? '+' : ''}{benchmark.return_1y_pct.toFixed(2)}%</span>
          </div>

          <div className="tg-kpi">
            <span className="tg-label">Evidence audit</span>
            <span className="tg-kpi__val" style={{ color: 'var(--tg-accent)' }}>
              {verifiedCount}/{forecasts.length}
            </span>
            <span className="tg-kpi__sub">0 uncited claims · {ledgerEntries.length} quarantined</span>
          </div>
        </section>

        {/* 01 · Research Desk & Forecasts */}
        <ForecastTable
          forecasts={forecasts}
          readingMode={readingMode}
          onModeChange={setReadingMode}
        />

        {/* 02 · Portfolio Risk + 03 · Quarantine Ledger + 04 · Ticker Sandbox */}
        <div className="tg-grid-2">
          <PortfolioPanel portfolio={portfolio} />
          <div className="tg-stack" style={{ gap: '20px' }}>
            <QuarantineLedger entries={ledgerEntries} />
            <SandboxSearch />
          </div>
        </div>

        {/* 05 · Live Market Shock Console */}
        <ShockConsole
          onShockComplete={handleShockComplete}
          onResetBaseline={handleResetBaseline}
          hasActiveShock={hasActiveShock}
        />

        {/* Data Sources Attribution & Standing Telemetry Bar */}
        <footer className="tg-footer">
          <div className="tg-telemetry" role="status" aria-label="Runtime telemetry">
            <span>
              models <em>{telemetry.models_invoked.length}</em>
            </span>
            <span>
              calls <em>{telemetry.api_calls}</em>
            </span>
            <span>
              latency <em>{telemetry.latency_ms.toLocaleString('en-IN')} ms</em>
            </span>
            <span className={telemetry.fallback_triggered ? 'warn' : ''}>
              fallback <em>{String(telemetry.fallback_triggered)}</em>
            </span>
            <span>
              mode <em>{telemetry.data_mode}</em>
            </span>
            <span className="ok">cost $0.00</span>
          </div>

          <div className="tg-between" style={{ fontSize: '12px', color: 'var(--tg-text-3)', fontFamily: 'var(--tg-font-mono)' }}>
            <span>
              Sources: {dataSources.market_data.map((s) => s.name).join(' · ')}
            </span>
            <span>
              Educational research · Paper trading only · Not investment advice ·{' '}
              <span
                className="tg-term"
                tabIndex={0}
                data-tip="One basis point is 0.01%. 100 basis points is 1%."
              >
                15 bps
              </span>{' '}
              simulated friction
            </span>
          </div>
        </footer>
      </main>
    </>
  );
}