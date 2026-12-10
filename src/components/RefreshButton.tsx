'use client';
import { useState } from 'react';
import { SignalSpinner } from './brand/Loaders';
import type { BenchmarkSnapshot } from '@/lib/baseline-loader';
import type { TelemetryEnvelope } from '@/lib/schemas';

export default function RefreshButton({
  onRefreshed,
}: {
  onRefreshed?: (payload: {
    as_of_ist: string;
    benchmark?: BenchmarkSnapshot;
    telemetry?: TelemetryEnvelope;
  }) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRefresh() {
    if (loading) return;
    setLoading(true);
    setError(null);
    const start = Date.now();
    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      const data = await res.json();
      const elapsed = Date.now() - start;
      if (elapsed < 450) await new Promise((r) => setTimeout(r, 450 - elapsed));
      if (!res.ok) {
        setError(data?.error || 'Refresh failed');
      } else if (onRefreshed) {
        onRefreshed({
          as_of_ist: data.as_of_ist,
          benchmark: data.benchmark,
          telemetry: data.telemetry,
        });
      }
    } catch {
      setError('Network error during refresh');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="tg-row" style={{ gap: '8px' }}>
      <button
        type="button"
        onClick={handleRefresh}
        disabled={loading}
        className="tg-btn tg-btn--sm"
        aria-busy={loading}
      >
        {loading && <SignalSpinner />}
        <span>{loading ? 'Refreshing…' : 'Refresh Live NSE Data'}</span>
      </button>
      {error && (
        <span className="tg-badge tg-badge--danger" role="status">
          {error}
        </span>
      )}
    </div>
  );
}