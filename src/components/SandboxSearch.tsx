'use client';
import { useState } from 'react';
import { SignalSpinner } from './brand/Loaders';
import { NSE_TICKER_REGEX, WATCHLIST_TICKERS } from '@/lib/watchlist';
import { formatINRPrecise } from '@/lib/format';

export default function SandboxSearch() {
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
    hintText = 'Core watchlist stock. Full filing passages are already loaded above.';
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
      setResult(await res.json());
    } catch {
      setResult({ error: 'Network error during sandbox lookup.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="sandbox" className="tg-card tg-stack">
      <div className="tg-between">
        <span className="tg-label">04 · Ticker sandbox input</span>
        <span className="tg-num" style={{ fontSize: '11px', color: 'var(--tg-text-3)' }}>
          {'^[A-Z0-9&-]{1,20}\\.NS$'}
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
        <div className="tg-card tg-card--raised tg-stack" style={{ padding: '14px', gap: '8px' }}>
          {result.error ? (
            <span className="tg-badge tg-badge--danger">{result.error}</span>
          ) : (
            <>
              <div className="tg-between">
                <strong className="tg-num" style={{ fontSize: '16px' }}>
                  {result.ticker}
                </strong>
                <span className="tg-badge tg-badge--warn">Sandbox · 0% Portfolio Change</span>
              </div>
              <p className="fc-subnote">{result.message}</p>
              <div className="tg-row tg-num" style={{ fontSize: '13px', gap: '16px' }}>
                <span>
                  Last: <strong>{result.quant?.last_price_inr ? formatINRPrecise(result.quant.last_price_inr) : '—'}</strong>
                </span>
                <span>
                  Prior: <strong>{Math.round((result.quant?.quant_prior ?? 0.5) * 100)}%</strong>
                </span>
                <span>
                  Calibrated P(beat):{' '}
                  <strong style={{ color: 'var(--tg-accent)' }}>
                    {Math.round((result.probability_beat_index ?? 0.5) * 100)}%
                  </strong>
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}