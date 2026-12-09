'use client';

import { useState } from 'react';

export default function RefreshButton() {
  const [loading, setLoading] = useState(false);

  async function handleRefresh() {
    setLoading(true);
    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      if (res.ok) {
        window.location.reload(); // Reload to fetch fresh data
      } else {
        alert('Failed to refresh live data');
      }
    } catch {
      alert('Network error during refresh');
    } finally {
      setLoading(false);
    }
  }

  return (
    <button 
      onClick={handleRefresh} 
      disabled={loading}
      className="refresh-btn"
      aria-label="Refresh live NSE data"
    >
      {loading ? 'Refreshing...' : 'Refresh Live NSE Data'}
    </button>
  );
}