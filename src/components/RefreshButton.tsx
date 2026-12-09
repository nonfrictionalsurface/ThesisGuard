'use client';
import { useState } from 'react';
import { SignalSpinner } from './brand/Loaders';

export default function RefreshButton() {
  const [loading, setLoading] = useState(false);

  async function handleRefresh() {
    setLoading(true);
    const start = Date.now();
    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      // Ensure the spinner is visible for at least 1s
      const elapsed = Date.now() - start;
      if (elapsed < 1000) await new Promise(r => setTimeout(r, 1000 - elapsed));
      
      if (res.ok) window.location.reload();
      else alert('Failed to refresh live data');
    } catch {
      alert('Network error during refresh');
    } finally {
      setLoading(false);
    }
  }

  return (
    <button onClick={handleRefresh} disabled={loading} className="tg-btn" aria-busy={loading}>
      {loading && <SignalSpinner />} Refresh Live NSE Data
    </button>
  );
}