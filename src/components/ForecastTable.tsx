'use client';
import { useState } from 'react';
import { ScanSkeleton } from './brand/Loaders';

interface Citation { ref_id: string; quote: string; url: string; as_of_ist: string; }
interface Forecast {
  ticker: string; sector: string; direction: string; probability_beat_index: number;
  quant_prior: number; evidence_status: string; thesis_summary: string;
  plain_language_summary: string; citations: Citation[];
}

export default function ForecastTable({ forecasts }: { forecasts: Forecast[] }) {
  const [viewMode, setViewMode] = useState<'analyst' | 'plain'>('analyst');
  const [expandedTicker, setExpandedTicker] = useState<string | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  function handleRowClick(ticker: string, citations: any[]) {
    if (citations.length === 0) return;
    if (expandedTicker === ticker) { setExpandedTicker(null); return; }
    setDrawerLoading(true);
    setTimeout(() => { setExpandedTicker(ticker); setDrawerLoading(false); }, 600);
  }

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ margin: 0 }}>Forecasts (12 tickers)</h2>
        <div className="tg-seg" role="group" aria-label="Reading mode">
          <button onClick={() => setViewMode('analyst')} aria-pressed={viewMode === 'analyst'}>Analyst</button>
          <button onClick={() => setViewMode('plain')} aria-pressed={viewMode === 'plain'}>First-Time Investor</button>
        </div>
      </div>

      <div className="tg-card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="tg-table">
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Sector</th>
              <th>P(beat NIFTY)</th>
              <th>Evidence</th>
              <th>Thesis</th>
            </tr>
          </thead>
          <tbody>
            {forecasts.map((row) => (
              <>
                <tr 
                  key={row.ticker} 
                  onClick={() => handleRowClick(row.ticker, row.citations)}
                  style={{ cursor: row.citations.length > 0 ? 'pointer' : 'default' }}
                >
                  <td className="tg-num" style={{ fontWeight: 700 }}>{row.ticker}</td>
                  <td>{row.sector}</td>
                  <td className="tg-num">{row.probability_beat_index.toFixed(3)}</td>
                  <td>
                    <span className={`tg-badge ${row.evidence_status === 'VERIFIED' ? 'tg-badge--live' : 'tg-badge--plain'}`}>
                      {row.evidence_status}
                    </span>
                  </td>
                  <td style={{ maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {viewMode === 'analyst' ? row.thesis_summary : row.plain_language_summary}
                  </td>
                </tr>
                {drawerLoading && expandedTicker === null && row.ticker === row.ticker && (
                  <tr><td colSpan={5}><ScanSkeleton lines={2} /></td></tr>
                )}
                {expandedTicker === row.ticker && row.citations.length > 0 && (
                  <tr key={`${row.ticker}-drawer`}>
                    <td colSpan={5} style={{ padding: '0 12px 12px' }}>
                      <div className="tg-drawer">
                        <h4 style={{ margin: '0 0 12px', fontSize: '11px', textTransform: 'uppercase', color: 'var(--tg-text-3)' }}>Verified Citations ({row.citations.length})</h4>
                        {row.citations.map((c, i) => (
                          <div key={i} style={{ marginBottom: '12px', fontFamily: 'var(--tg-font-mono)' }}>
                            <a href={c.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--tg-accent)', fontWeight: 600, textDecoration: 'none' }}>{c.ref_id}</a>
                            <span style={{ color: 'var(--tg-text-3)', fontSize: '11px', marginLeft: '8px' }}>({c.as_of_ist.split('T')[0]})</span>
                            <blockquote style={{ margin: '4px 0 0', padding: '0 0 0 12px', borderLeft: '1px solid var(--tg-line-strong)', color: 'var(--tg-signal)', fontSize: '13px' }}>"{c.quote}"</blockquote>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}