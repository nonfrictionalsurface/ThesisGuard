'use client';
import Link from 'next/link';
import ForecastTable from '@/components/ForecastTable';
import { TelemetryCharts } from '@/components/TelemetryCharts';
import { useThesisGuard } from '@/components/AppShell';
import { formatINR, formatShort } from '@/lib/format';

export default function HomePage() {
  const { baseline, readingMode, setReadingMode, ledgerEntries } = useThesisGuard();
  const { forecasts, benchmark, portfolio } = baseline;

  const maxStock = Math.max(...portfolio.holdings.map((h) => h.weight_pct), 0);
  const verifiedCount = forecasts.filter((f) => f.evidence_status === 'VERIFIED').length;

  return (
    <>
      <section className="tg-kpi-grid" aria-label="Portfolio overview">
        <Link href="/portfolio" className="tg-kpi tg-kpi--link">
          <span className="tg-label">Paper portfolio</span>
          <span className="tg-kpi__val">{formatINR(portfolio.total_capital_inr)}</span>
          <span className="tg-kpi__sub">
            {formatShort(portfolio.total_capital_inr)} &middot; {portfolio.holdings.length} holdings
          </span>
        </Link>

        <Link href="/portfolio" className="tg-kpi tg-kpi--link">
          <span className="tg-label">Cash reserve</span>
          <span className="tg-kpi__val">{portfolio.cash_reserve_pct.toFixed(2)}%</span>
          <span className="tg-kpi__sub">
            {portfolio.circuit_breaker_active ? 'Breaker active (5\u201350%)' : '5\u201335% normal'} &middot;{' '}
            {formatINR(portfolio.cash_reserve_inr)}
          </span>
        </Link>

        <Link href="/portfolio" className="tg-kpi tg-kpi--link">
          <span className="tg-label">Max single stock</span>
          <span className="tg-kpi__val">{maxStock.toFixed(2)}%</span>
          <span className="tg-kpi__sub">Hard cap 12.00% &middot; Sector 25%</span>
        </Link>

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
            Max drawdown {portfolio.walk_forward_1y.max_drawdown_pct.toFixed(1)}%
          </span>
        </div>

        <div className="tg-kpi">
          <span className="tg-label">Nifty 50 (^NSEI)</span>
          <span className="tg-kpi__val">{benchmark.last_price.toLocaleString('en-IN')}</span>
          <span className="tg-kpi__sub">
            1Y {benchmark.return_1y_pct >= 0 ? '+' : ''}
            {benchmark.return_1y_pct.toFixed(2)}%
          </span>
        </div>

        <Link href="/quarantine" className="tg-kpi tg-kpi--link">
          <span className="tg-label">Evidence &amp; defense</span>
          <span className="tg-kpi__val" style={{ color: 'var(--tg-accent)' }}>
            {verifiedCount}/{forecasts.length}
          </span>
          <span className="tg-kpi__sub">0 uncited claims &middot; {ledgerEntries.length} quarantined</span>
        </Link>
      </section>

      <TelemetryCharts portfolio={portfolio} forecasts={forecasts} mode="calibration" />

      <ForecastTable
        forecasts={forecasts}
        readingMode={readingMode}
        onModeChange={setReadingMode}
      />

      <section className="tg-grid-2" aria-label="Workspace shortcuts">
        <div className="tg-card tg-between">
          <div>
            <span className="tg-label">Live judging console</span>
            <p className="fc-note" style={{ marginTop: '4px' }}>
              Inject an RBI hike, fake fraud rumour, or prompt injection and verify Before-vs-After diffs.
            </p>
          </div>
          <Link href="/shock" className="tg-btn tg-btn--primary tg-btn--sm">
            Open Market Shock
          </Link>
        </div>

        <div className="tg-card tg-between">
          <div>
            <span className="tg-label">Isolated ticker analysis</span>
            <p className="fc-note" style={{ marginTop: '4px' }}>
              Evaluate any valid .NS symbol outside the core watchlist without mutating the portfolio.
            </p>
          </div>
          <Link href="/sandbox" className="tg-btn tg-btn--sm">
            Open Sandbox
          </Link>
        </div>
      </section>
    </>
  );
}