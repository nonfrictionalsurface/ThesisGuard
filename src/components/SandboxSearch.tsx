'use client';
import { useState } from 'react';
import { SignalSpinner } from './brand/Loaders';
import { useThesisGuard } from './AppShell';
import { NSE_TICKER_REGEX, WATCHLIST_TICKERS } from '@/lib/watchlist';
import { formatINRPrecise, formatISTString } from '@/lib/format';

export default function SandboxSearch() {
  const { setTelemetry } = useThesisGuard();
  const [ticker, setTicker] = useState('WIPRO.NS');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const normalized = ticker.toUpperCase().trim();
  const isValid = NSE_TICKER_REGEX.test(normalized);
  const isCore = WATCHLIST_TICKERS.has(normalized);
  const isSandboxEligible = isValid && !isCore;

  let hintText = 'Enter an NSE symbol, for example WIPRO.NS.';
  let hintTone: '' | 'ok' | 'bad' = '';
  if (normalized && !isValid) {
    hintText = 'Use letters, numbers, & or - followed by .NS, for example WIPRO.NS.';
    hintTone = 'bad';
  } else if (isCore) {
    hintText = 'Core watchlist stock. View its full verified filing passages on the Research Desk.';
    hintTone = 'ok';
  } else if (isSandboxEligible) {
    hintText = 'Valid symbol. Runs in an isolated sandbox; your paper portfolio is not changed.';
    hintTone = 'ok';
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!isSandboxEligible || loading) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/ticker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker: normalized }),
      });
      const data = await res.json();
      setResult(data);
      if (data?.telemetry) setTelemetry(data.telemetry);
    } catch {
      setResult({ error: 'Network error during sandbox lookup.' });
    } finally {
      setLoading(false);
    }
  }

  const q = result?.quant;

  return (
    <section id="sandbox" className="tg-card tg-stack">
      <div className="tg-between">
        <span className="tg-label">04 · Ticker sandbox input</span>
        <span className="tg-num" style={{ fontSize: '11px', color: 'var(--tg-text-3)' }}>
          {NSE_TICKER_REGEX.source}
        </span>
      </div>

      <form onSubmit={handleSearch} className="tg-stack" style={{ gap: '10px' }}>
        <label className="tg-label" htmlFor="sandbox-ticker">
          NSE symbol
        </label>
        <input
          id="sandbox-ticker"
          type="text"
          value={ticker}
          onChange={(e) => setTicker(e.target.value.toUpperCase())}
          placeholder="WIPRO.NS"
          className="tg-input"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(normalized && !isValid)}
          data-valid={isValid ? 'true' : 'false'}
          aria-describedby="sandbox-hint"
        />
        <div className="tg-hint" id="sandbox-hint" data-tone={hintTone} aria-live="polite">
          {hintText}
        </div>
        <div className="tg-row">
          <button
            type="submit"
            className="tg-btn tg-btn--primary tg-btn--sm"
            disabled={!isSandboxEligible || loading}
            aria-busy={loading}
          >
            {loading && <SignalSpinner />}
            <span>{loading ? 'Analysing…' : 'Analyse'}</span>
          </button>
          {isSandboxEligible && (
            <span className="tg-badge tg-badge--warn">
              Limited filing passages · base-rate pull applied
            </span>
          )}
        </div>
      </form>

      {result && (
        <div className="tg-card tg-card--raised tg-stack" style={{ padding: '14px', gap: '10px' }}>
          {result.error ? (
            <div className="tg-stack" style={{ gap: '6px' }}>
              <span className="tg-badge tg-badge--danger">{result.error}</span>
              {result.details && <p className="fc-subnote tg-num">{String(result.details)}</p>}
            </div>
          ) : (
            <>
              <div className="tg-between">
                <strong className="tg-num" style={{ fontSize: '17px' }}>
                  {result.ticker}
                </strong>
                <span className="tg-badge tg-badge--warn">Sandbox · 0% Portfolio Change</span>
              </div>
              <p className="fc-subnote">{result.message}</p>
              <div className="tg-kpi-grid">
                <div className="tg-kpi">
                  <span className="tg-label">Last close</span>
                  <span className="tg-kpi__val">
                    {q?.last_price_inr ? formatINRPrecise(q.last_price_inr) : '—'}
                  </span>
                  <span className="tg-kpi__sub">{q?.bars_used ?? 0} adjclose bars</span>
                </div>
                <div className="tg-kpi">
                  <span className="tg-label">Calibrated P(beat)</span>
                  <span className="tg-kpi__val" style={{ color: 'var(--tg-accent)' }}>
                    {Math.round((result.probability_beat_index ?? 0.5) * 100)}%
                  </span>
                  <span className="tg-kpi__sub">
                    Quant prior {Math.round((q?.quant_prior ?? 0.5) * 100)}% → base-rate pull
                  </span>
                </div>
                <div className="tg-kpi">
                  <span className="tg-label">Returns (1Y / 12W / 4W)</span>
                  <span className="tg-kpi__val" style={{ fontSize: '15px' }}>
                    {q?.return_1y_pct}% / {q?.return_12w_pct}% / {q?.return_4w_pct}%
                  </span>
                  <span className="tg-kpi__sub">Beta vs ^NSEI {q?.beta_vs_nsei}</span>
                </div>
                <div className="tg-kpi">
                  <span className="tg-label">Risk (Vol / Sharpe / MDD)</span>
                  <span className="tg-kpi__val" style={{ fontSize: '15px' }}>
                    {q?.volatility_annualized_pct}% · {q?.sharpe_1y}
                  </span>
                  <span className="tg-kpi__sub">Max DD {q?.max_drawdown_1y_pct}%</span>
                </div>
              </div>
              {result.as_of_ist && (
                <span className="tg-num" style={{ fontSize: '11.5px', color: 'var(--tg-text-3)' }}>
                  as_of_ist {formatISTString(result.as_of_ist)}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}