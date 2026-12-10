'use client';
import PortfolioPanel from '@/components/PortfolioPanel';
import { TelemetryCharts } from '@/components/TelemetryCharts';
import { useThesisGuard } from '@/components/AppShell';
import { formatINR } from '@/lib/format';

export default function PortfolioPage() {
  const { baseline } = useThesisGuard();
  const { portfolio, forecasts } = baseline;
  const invested = portfolio.total_capital_inr - portfolio.cash_reserve_inr;

  return (
    <div className="tg-stack" style={{ gap: '20px' }}>
      <section className="tg-kpi-grid" aria-label="Portfolio risk summary">
        <div className="tg-kpi">
          <span className="tg-label">Virtual capital</span>
          <span className="tg-kpi__val">{formatINR(portfolio.total_capital_inr)}</span>
          <span className="tg-kpi__sub">Long-only NSE cash segment</span>
        </div>
        <div className="tg-kpi">
          <span className="tg-label">Deployed equity</span>
          <span className="tg-kpi__val">{formatINR(invested)}</span>
          <span className="tg-kpi__sub">{portfolio.holdings.length} whole-share positions</span>
        </div>
        <div className="tg-kpi">
          <span className="tg-label">1Y walk-forward Sharpe</span>
          <span className="tg-kpi__val">{portfolio.walk_forward_1y.sharpe_ratio.toFixed(2)}</span>
          <span className="tg-kpi__sub">
            Vol {portfolio.walk_forward_1y.annualized_volatility_pct.toFixed(2)}%
          </span>
        </div>
        <div className="tg-kpi">
          <span className="tg-label">Max drawdown (1Y)</span>
          <span className="tg-kpi__val">{portfolio.walk_forward_1y.max_drawdown_pct.toFixed(2)}%</span>
          <span className="tg-kpi__sub">Circuit breaker threshold &minus;10.0%</span>
        </div>
      </section>

      <TelemetryCharts portfolio={portfolio} forecasts={forecasts} mode="risk" />

      <PortfolioPanel portfolio={portfolio} />
    </div>
  );
}