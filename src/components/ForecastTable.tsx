'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ScanSkeleton } from './brand/Loaders';
import { formatISTString } from '@/lib/format';
import type { Chunk, Forecast } from '@/lib/schemas';

export default function ForecastTable({
  forecasts,
  readingMode,
  onModeChange,
}: {
  forecasts: Forecast[];
  readingMode: 'analyst' | 'plain';
  onModeChange: (m: 'analyst' | 'plain') => void;
}) {
  const defaultTicker =
    forecasts.find((f) => f.evidence_status === 'VERIFIED' && f.citations.length > 0)?.ticker ??
    forecasts[0]?.ticker ??
    '';

  const [selectedTicker, setSelectedTicker] = useState<string>(defaultTicker);
  const [activeRefId, setActiveRefId] = useState<string | null>(null);
  const [chunkCache, setChunkCache] = useState<Record<string, Chunk[]>>({});
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);

  const selected = forecasts.find((f) => f.ticker === selectedTicker) ?? forecasts[0];

  useEffect(() => {
    setActiveRefId(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [selectedTicker]);

  function handleSelectTicker(ticker: string) {
    setSelectedTicker(ticker);
    if (typeof window !== 'undefined' && window.innerWidth <= 980) {
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function openCitation(refId: string) {
    if (!selected) return;
    if (activeRefId === refId) {
      setActiveRefId(null);
      return;
    }
    setActiveRefId(refId);

    if (!chunkCache[selected.ticker]) {
      setDrawerLoading(true);
      const start = Date.now();
      try {
        const res = await fetch('/api/chunks/' + encodeURIComponent(selected.ticker));
        if (res.ok) {
          const data = await res.json();
          const elapsed = Date.now() - start;
          if (elapsed < 400) await new Promise((r) => setTimeout(r, 400 - elapsed));
          setChunkCache((prev) => ({ ...prev, [selected.ticker]: data.chunks ?? [] }));
        }
      } finally {
        setDrawerLoading(false);
      }
    }
  }

  function handleVoiceToggle() {
    if (!selected || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const pct = Math.round(selected.probability_beat_index * 100);
    const trail = 100 - pct;
    const text =
      selected.ticker +
      '. ' +
      pct +
      ' percent probability of beating the Nifty 50 in 4 weeks, which also means a ' +
      trail +
      ' percent chance it does not. ' +
      selected.plain_language_summary +
      ' What could go wrong: ' +
      selected.downside_risk;
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'en-IN';
    utt.rate = 0.98;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    setSpeaking(true);
    window.speechSynthesis.speak(utt);
  }

  if (!selected) return null;

  const pct = Math.round(selected.probability_beat_index * 100);
  const trailPct = 100 - pct;
  const priorPct = Math.round(selected.quant_prior * 100);
  const deltaStr =
    (selected.qualitative_delta >= 0 ? '+' : '') + selected.qualitative_delta.toFixed(2);
  const isVerified = selected.evidence_status === 'VERIFIED';

  const activeCitation = selected.citations.find((c) => c.ref_id === activeRefId);
  const storeChunk = (chunkCache[selected.ticker] ?? []).find((c) => c.chunk_id === activeRefId);
  const drawerQuote = storeChunk?.quote ?? activeCitation?.quote ?? '';
  const drawerTier = storeChunk?.source_tier ?? activeCitation?.source_tier ?? 1;
  const drawerIst = storeChunk?.as_of_ist ?? activeCitation?.as_of_ist ?? selected.as_of_ist;
  const drawerUrl = storeChunk?.url ?? activeCitation?.url ?? '';

  return (
    <section id="forecasts" className="tg-section">
      <div className="tg-section__head">
        <div>
          <span className="tg-label">01 · Research Desk</span>
          <h2 className="tg-section__title">Nifty 50 forecasts ({forecasts.length} core tickers)</h2>
        </div>
        <div className="tg-seg" role="group" aria-label="Reading mode">
          <button
            type="button"
            onClick={() => onModeChange('analyst')}
            aria-pressed={readingMode === 'analyst'}
          >
            Analyst
          </button>
          <button
            type="button"
            onClick={() => onModeChange('plain')}
            aria-pressed={readingMode === 'plain'}
          >
            First-Time Investor
          </button>
        </div>
      </div>

      <div className="tg-grid-desk">
        <article
          ref={cardRef}
          className="tg-card tg-stack"
          style={{ scrollMarginTop: '16px' }}
          aria-label={'Forecast details for ' + selected.ticker}
        >
          <div className="tg-between">
            <span className={'tg-badge ' + (isVerified ? 'tg-badge--live' : 'tg-badge--warn')}>
              {isVerified ? 'Verified evidence' : 'Limited evidence · base-rate pull'}
            </span>
            <button type="button" className="tg-btn tg-btn--sm tg-btn--ghost" onClick={handleVoiceToggle}>
              {speaking ? 'Stop audio' : 'Read aloud'}
            </button>
          </div>

          <div className="fc-top">
            <div>
              <div className="fc-tick">{selected.ticker}</div>
              <div className="fc-sector">
                {selected.sector} · 4-week horizon vs{' '}
                <span
                  className="tg-term"
                  tabIndex={0}
                  data-tip="The Nifty 50 is an index of 50 large Indian companies. We compare each stock to it."
                >
                  Nifty 50 benchmark
                </span>
              </div>
            </div>
            <span
              className={
                'fc-dir ' +
                (selected.direction === 'NEUTRAL'
                  ? 'fc-dir--neutral'
                  : selected.direction === 'UNDERPERFORM'
                    ? 'fc-dir--under'
                    : '')
              }
            >
              {selected.direction}
            </span>
          </div>

          <div className="fc-p">
            <strong className="tg-num">{pct}%</strong>
            <span>probability of beating the index</span>
          </div>

          <div
            className="tg-meter"
            role="img"
            aria-label={pct + ' percent probability, quant prior ' + priorPct + ' percent'}
          >
            <div
              className={'tg-meter__fill ' + (isVerified ? '' : 'tg-meter__fill--muted')}
              style={{ '--v': pct + '%' } as CSSProperties}
            />
            <div className="tg-meter__mark" style={{ '--at': priorPct + '%' } as CSSProperties} />
          </div>

          <div className="fc-legend">
            <span>
              <i style={{ '--c': isVerified ? 'var(--tg-accent)' : 'var(--tg-text-3)' } as CSSProperties} />
              final p {selected.probability_beat_index.toFixed(2)}
            </span>
            <span>
              <i style={{ '--c': 'var(--tg-signal)' } as CSSProperties} />
              quant prior {selected.quant_prior.toFixed(2)}
            </span>
            <span>judge Δ {deltaStr} (max ±0.20)</span>
          </div>

          {readingMode === 'analyst' ? (
            <div className="tg-stack" style={{ gap: '8px' }}>
              <p className="fc-note">{selected.thesis_summary}</p>
              <p className="fc-subnote tg-num">
                media_sentiment {selected.media_sentiment} · social_noise {selected.social_noise_flag} · citations{' '}
                {selected.citations.length}
              </p>
            </div>
          ) : (
            <div className="tg-stack" style={{ gap: '8px' }}>
              <p className="fc-note">
                {pct} out of 100 times in a setup like this, {selected.ticker} beats the Nifty 50 over the next 4
                weeks. That also means a {trailPct}% chance it does not.
              </p>
              <p className="fc-subnote">{selected.plain_language_summary}</p>
              {!isVerified && (
                <p className="fc-subnote" style={{ color: 'var(--tg-warn)' }}>
                  Limited filing passages were verified, so the estimate is pulled toward 50%.
                </p>
              )}
            </div>
          )}

          <div className="tg-row" style={{ gap: '8px' }}>
            {selected.citations.map((c) => {
              const cleanRef = c.ref_id.replace(/^\[|\]$/g, '');
              return (
                <button
                  key={c.ref_id}
                  type="button"
                  className="tg-chip"
                  aria-expanded={activeRefId === c.ref_id}
                  onClick={() => openCitation(c.ref_id)}
                >
                  <b>T{c.source_tier}</b>
                  {cleanRef}
                </button>
              );
            })}
            <span className="tg-chip tg-chip--quant">
              <b>Q</b>YF_{selected.ticker.replace('.NS', '')}_ADJ_1Y
            </span>
          </div>

          {activeRefId && (
            <div className="tg-drawer" aria-live="polite">
              {drawerLoading ? (
                <ScanSkeleton lines={3} />
              ) : (
                <>
                  <blockquote>“{drawerQuote}”</blockquote>
                  <dl>
                    <dt>ref_id</dt>
                    <dd>{activeRefId}</dd>
                    <dt>source_tier</dt>
                    <dd>{drawerTier} · Authoritative</dd>
                    <dt>as_of_ist</dt>
                    <dd>{formatISTString(drawerIst)}</dd>
                    <dt>url</dt>
                    <dd>
                      {drawerUrl ? (
                        <a href={drawerUrl} target="_blank" rel="noopener noreferrer">
                          {drawerUrl}
                        </a>
                      ) : (
                        'Hydrated from verified chunk store'
                      )}
                    </dd>
                  </dl>
                </>
              )}
            </div>
          )}

          <div className="fc-risk">
            <span className="tg-label">What could go wrong</span>
            {selected.downside_risk}
          </div>
        </article>

        <div className="tg-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="tg-scroll">
            <table className="tg-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th className="tg-hide-sm">Sector</th>
                  <th className="r">P(beat)</th>
                  <th className="r tg-hide-sm">Prior</th>
                  <th>Evidence</th>
                  <th className="r">Cites</th>
                </tr>
              </thead>
              <tbody>
                {forecasts.map((row) => {
                  const isSel = row.ticker === selected.ticker;
                  const rowVerified = row.evidence_status === 'VERIFIED';
                  return (
                    <tr
                      key={row.ticker}
                      className={'is-selectable ' + (isSel ? 'is-selected' : '')}
                      onClick={() => handleSelectTicker(row.ticker)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectTicker(row.ticker);
                        }
                      }}
                    >
                      <td className="tg-num" style={{ fontWeight: 700 }}>
                        {row.ticker}
                      </td>
                      <td className="tg-hide-sm" style={{ color: 'var(--tg-text-2)' }}>
                        {row.sector}
                      </td>
                      <td className="tg-num r" style={{ fontWeight: 600 }}>
                        {Math.round(row.probability_beat_index * 100)}%
                      </td>
                      <td className="tg-num r tg-hide-sm" style={{ color: 'var(--tg-text-2)' }}>
                        {Math.round(row.quant_prior * 100)}%
                      </td>
                      <td>
                        <span className={'tg-badge ' + (rowVerified ? 'tg-badge--live' : 'tg-badge--warn')}>
                          {rowVerified ? 'Verified' : 'Base-rate'}
                        </span>
                      </td>
                      <td
                        className="tg-num r"
                        style={{ color: row.citations.length > 0 ? 'var(--tg-accent)' : 'var(--tg-text-3)' }}
                      >
                        {row.citations.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}