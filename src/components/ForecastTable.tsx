'use client';

import { useState } from 'react';

interface Citation {
  ref_id: string; quote: string; url: string; as_of_ist: string;
}
interface Forecast {
  ticker: string; sector: string; direction: string;
  probability_beat_index: number; quant_prior: number;
  evidence_status: string; thesis_summary: string;
  plain_language_summary: string; citations: Citation[];
}

export default function ForecastTable({ forecasts }: { forecasts: Forecast[] }) {
  const [viewMode, setViewMode] = useState<'analyst' | 'retail'>('analyst');
  const [expandedTicker, setExpandedTicker] = useState<string | null>(null);

  function toggleRow(ticker: string) {
    setExpandedTicker(prev => prev === ticker ? null : ticker);
  }

  return (
    <section aria-labelledby="forecasts-heading">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 id="forecasts-heading">Forecasts (12 tickers)</h2>
        <div className="toggle-group" role="group" aria-label="View mode">
          <button 
            className={`toggle-btn ${viewMode === 'analyst' ? 'active' : ''}`}
            onClick={() => setViewMode('analyst')}
          >Analyst View</button>
          <button 
            className={`toggle-btn ${viewMode === 'retail' ? 'active' : ''}`}
            onClick={() => setViewMode('retail')}
          >Beginner View</button>
        </div>
      </div>

      <table>
        <caption className="sr-only">Baseline quantitative forecasts</caption>
        <thead>
          <tr>
            <th scope="col">Ticker</th>
            <th scope="col">Sector</th>
            <th scope="col" title="The probability that this stock will beat the NIFTY 50 index over the next 4 weeks.">P(beat NIFTY)</th>
            <th scope="col" title="VERIFIED means the thesis is backed by real, verbatim corporate filing excerpts. INSUFFICIENT means it was pulled to the base rate.">Evidence</th>
            <th scope="col">Thesis</th>
          </tr>
        </thead>
        <tbody>
          {forecasts.map((row) => (
            <>
              <tr 
                key={row.ticker} 
                onClick={() => toggleRow(row.ticker)}
                style={{ cursor: row.citations.length > 0 ? 'pointer' : 'default' }}
                className={row.citations.length > 0 ? 'expandable' : ''}
              >
                <td><strong>{row.ticker}</strong></td>
                <td>{row.sector}</td>
                <td>{row.probability_beat_index.toFixed(3)}</td>
                <td>
                  <span className={`pill ${row.evidence_status === 'VERIFIED' ? 'up' : 'neutral'}`}>
                    {row.evidence_status}
                  </span>
                </td>
                <td style={{ fontSize: '11px', maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {viewMode === 'analyst' ? row.thesis_summary : row.plain_language_summary}
                </td>
              </tr>
              {expandedTicker === row.ticker && row.citations.length > 0 && (
                <tr key={`${row.ticker}-drawer`}>
                  <td colSpan={5} className="citation-drawer">
                    <h4>Verified Citations ({row.citations.length})</h4>
                    {row.citations.map((c, i) => (
                      <div key={i} className="citation-item">
                        <a href={c.url} target="_blank" rel="noopener noreferrer">{c.ref_id}</a>
                        <span className="citation-date">({c.as_of_ist.split('T')[0]})</span>
                        <blockquote>"{c.quote}"</blockquote>
                      </div>
                    ))}
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </section>
  );
}