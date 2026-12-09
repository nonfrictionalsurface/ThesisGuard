'use client';
import { useState, type CSSProperties } from 'react';
import { formatINR, formatShort } from '@/lib/format';
import type { Portfolio } from '@/lib/schemas';

export default function PortfolioPanel({ portfolio }: { portfolio: Portfolio }) {
  const [tab, setTab] = useState<'holdings' | 'sectors' | 'trades'>('holdings');
  const sortedHoldings = [...portfolio.holdings].sort((a, b) => b.weight_pct - a.weight_pct);
  const sortedSectors = Object.entries(portfolio.sector_weights).sort((a, b) => b[1] - a[1]);
  const cashPinPct = Math.max(0, Math.min(100, portfolio.cash_reserve_pct));

  return (
    <section id="portfolio" className="tg-card tg-stack">
      <div className="tg-between">
        <div>
          <span className="tg-label">02 · Paper portfolio · {formatINR(portfolio.total_capital_inr)}</span>
          <h2 className="tg-section__title" style={{ fontSize: '18px' }}>
            Risk-bounded allocation
          </h2>
        </div>
        <span className={`tg-badge ${portfolio.circuit_breaker_active ? 'tg-badge--danger' : 'tg-badge--live'}`}>
          Circuit breaker: {portfolio.circuit_breaker_active ? 'active' : 'clear'}
        </span>
      </div>

      {/* Cash Reserve Band (Exact Brand Kit Section 07 visual) */}
      <div className="hold-row">
        <div className="top">
          <b>Cash reserve</b>
          <span className="tg-num">
            {portfolio.cash_reserve_pct.toFixed(2)}% · {formatINR(portfolio.cash_reserve_inr)} ({formatShort(portfolio.cash_reserve_inr)})
          </span>
        </div>
        <div>
          <div
            className="cash-band"
            role="img"
            aria-label="Cash reserve bands: 5 to 35 percent normal, up to 50 percent under circuit breaker"
          >
            <span title="Below 5% minimum" />
            <span>5–35 NORMAL</span>
            <span>BREAKER</span>
            <span>OUT OF RANGE</span>
          </div>
          <div className="cash-pin">
            <i style={{ '--at': `${cashPinPct}%` } as CSSProperties} />
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="tg-between">
        <div className="tg-seg" role="group" aria-label="Portfolio view">
          <button type="button" onClick={() => setTab('holdings')} aria-pressed={tab === 'holdings'}>
            Holdings ({sortedHoldings.length})
          </button>
          <button type="button" onClick={() => setTab('sectors')} aria-pressed={tab === 'sectors'}>
            Sectors ({sortedSectors.length})
          </button>
          <button type="button" onClick={() => setTab('trades')} aria-pressed={tab === 'trades'}>
            Paper Trade Log
          </button>
        </div>
        <span className="fc-legend">
          <span>
            <i style={{ '--c': 'var(--tg-warn)' } as CSSProperties} />
            {tab === 'sectors' ? '25% sector cap' : '12% single-stock cap'}
          </span>
        </span>
      </div>

      {tab === 'holdings' && (
        <div className="tg-stack" style={{ gap: '12px' }}>
          {sortedHoldings.map((h) => {
            const barPct = Math.min(100, (h.weight_pct / 15) * 100);
            return (
              <div className="hold-row" key={h.ticker}>
                <div className="top">
                  <b>
                    {h.ticker}{' '}
                    <span style={{ fontWeight: 400, color: 'var(--tg-text-3)', fontSize: '12px' }}>
                      · {h.shares} sh
                    </span>
                  </b>
                  <span className="tg-num">
                    {h.weight_pct.toFixed(2)}% · {formatINR(h.value_inr)}
                  </span>
                </div>
                <div className="tg-meter" role="img" aria-label={`${h.weight_pct.toFixed(2)} percent, cap 12 percent`}>
                  <div className="tg-meter__fill" style={{ '--v': `${barPct}%` } as CSSProperties} />
                  <div className="tg-meter__mark tg-meter__mark--cap" style={{ '--at': '80%' } as CSSProperties} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'sectors' && (
        <div className="tg-stack" style={{ gap: '12px' }}>
          {sortedSectors.map(([sector, weight]) => {
            const barPct = Math.min(100, (weight / 30) * 100);
            return (
              <div className="hold-row" key={sector}>
                <div className="top">
                  <b>{sector}</b>
                  <span className="tg-num">{weight.toFixed(2)}%</span>
                </div>
                <div className="tg-meter" role="img" aria-label={`${sector} ${weight.toFixed(2)} percent, cap 25 percent`}>
                  <div className="tg-meter__fill" style={{ '--v': `${barPct}%` } as CSSProperties} />
                  <div className="tg-meter__mark tg-meter__mark--cap" style={{ '--at': '83.3%' } as CSSProperties} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'trades' && (
        <div className="tg-stack" style={{ gap: '8px', maxHeight: '340px', overflowY: 'auto' }}>
          {portfolio.paper_trade_log.map((t, idx) => (
            <div className="trade" key={`${t.ticker}-${idx}`}>
              <span>
                <b className={t.action === 'SIMULATED_TRIM' ? 'trim' : ''}>
                  {t.action.replace('_', ' ')}
                </b>{' '}
                {t.ticker} ({t.shares} sh)
              </span>
              <span className="tg-num">
                {formatINR(t.shares * t.price_inr)} · {t.reason}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Stress Tests */}
      <div style={{ borderTop: '1px solid var(--tg-line)', paddingTop: '14px' }}>
        <span className="tg-label" style={{ display: 'block', marginBottom: '10px' }}>
          Deterministic Stress Tests
        </span>
        <div className="tg-grid-2" style={{ gap: '10px' }}>
          {portfolio.stress_tests.map((st) => (
            <div className="tg-card tg-card--raised" style={{ padding: '12px 14px' }} key={st.scenario}>
              <div className="tg-label" style={{ fontSize: '10px' }}>
                {st.scenario === 'RBI_RATE_HIKE_100BPS' ? 'RBI +100 bps Repo Hike' : 'Top Sector −15% Crash'}
              </div>
              <div className="tg-between" style={{ marginTop: '6px' }}>
                <span className="tg-num" style={{ fontWeight: 700, fontSize: '16px', color: 'var(--tg-warn)' }}>
                  {st.estimated_portfolio_impact_pct.toFixed(2)}%
                </span>
                <span className={`tg-badge ${st.circuit_breaker_triggered ? 'tg-badge--danger' : 'tg-badge--live'}`}>
                  {st.circuit_breaker_triggered ? 'Breaker hit' : 'Within −10%'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}