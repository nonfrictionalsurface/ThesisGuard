'use client';
import { useState } from 'react';

export default function SandboxSearch() {
  const [ticker, setTicker] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!ticker) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/ticker', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker: ticker.toUpperCase() })
      });
      setResult(await res.json());
    } catch {
      setResult({ error: 'Network error' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="tg-card">
      <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontFamily: 'var(--tg-font-mono)', color: 'var(--tg-text-3)' }}>
        <span>Ad-Hoc Ticker Sandbox</span>
        <span>{'^[A-Z0-9&-]{1,20}\\.NS$'}</span>
      </div>
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px' }}>
        <input type="text" value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="e.g. WIPRO.NS" className="tg-input" style={{ flex: 1 }} />
        <button type="submit" className="tg-btn tg-btn--primary" disabled={loading}>{loading ? '...' : 'Analyse'}</button>
      </form>
      {result && (
        <div className="tg-card" style={{ marginTop: '16px', background: 'var(--tg-bg)' }}>
          {result.error ? <p style={{ color: 'var(--tg-danger)', margin: 0 }}>{result.error}</p> : (
            <div>
              <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{result.ticker} — {result.status}</p>
              <p className="tg-hint" style={{ marginBottom: '8px' }}>{result.message}</p>
              <p className="tg-num" style={{ margin: 0 }}>Prior: {result.quant?.quant_prior} | Prob: {result.probability_beat_index}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}