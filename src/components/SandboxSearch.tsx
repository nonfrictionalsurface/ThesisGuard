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
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker: ticker.toUpperCase() })
      });
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ error: 'Network error' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sandbox-box">
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
        <input
          type="text"
          value={ticker}
          onChange={(e) => setTicker(e.target.value)}
          placeholder="e.g. WIPRO.NS"
          className="sandbox-input"
        />
        <button type="submit" className="run-btn" disabled={loading}>
          {loading ? '...' : 'Analyze'}
        </button>
      </form>

      {result && (
        <div className={`result-box ${result.error ? 'quarantine-result' : ''}`}>
          {result.error ? (
            <p>{result.error}</p>
          ) : (
            <div>
              <p><strong>{result.ticker}</strong> — {result.status}</p>
              <p style={{ color: '#888', fontSize: '11px' }}>{result.message}</p>
              <p>Prior: {result.quant?.quant_prior} | Prob: {result.probability_beat_index}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}