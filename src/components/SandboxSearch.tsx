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
      <div className="tg-sample" style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between' }}>
        <span>Ad-Hoc Ticker Sandbox</span>
        <span>{'^[A-Z0-9&-]{1,20}\\.NS$'}</span>
      </div>
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px' }}>
        <input type="text" value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="e.g. WIPRO.NS" className="tg-input" style={{ flex: 1 }} />
        <button type="submit" className="tg-btn tg-btn--primary" disabled={loading}>{loading ? '...' : 'Analyse'}</button>
      </form>
      {result && (
        <div className="result-box" style={{ marginTop: '16px' }}>
          {result.error ? <p className="quarantine-result">{result.error}</p> : (
            <div>
              <p><strong>{result.ticker}</strong> — {result.status}</p>
              <p className="tg-hint">{result.message}</p>
              <p className="tg-num">Prior: {result.quant?.quant_prior} | Prob: {result.probability_beat_index}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}