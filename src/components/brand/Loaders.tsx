'use client';
import type { CSSProperties } from 'react';

export function ShieldLoader({
  size = 64,
  state = 'loading',
  label,
}: {
  size?: number | string;
  state?: 'loading' | 'success' | 'error';
  label?: string;
}) {
  const dim = typeof size === 'number' ? String(size) + 'px' : size;
  const srText =
    label ?? (state === 'success' ? 'Verified' : state === 'error' ? 'Failed' : 'Loading');

  return (
    <span className="tg-shield" data-state={state} style={{ '--s': dim } as CSSProperties} role="status">
      <svg viewBox="12 6 106 130" aria-hidden="true" focusable="false">
        <path className="sh-fill" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" />
        <path className="sh-track" pathLength={1} d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" />
        <path className="sh-tail" pathLength={1} d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" />
        <path className="sh-head" pathLength={1} d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" />
        <path className="sh-done" pathLength={1} d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" />
        <path className="sh-sig" pathLength={1} d="M39 59 L52 48 L64 57 L85 36" />
        <path className="sh-check" pathLength={1} d="M39 76 L57 92 L90 56" />
      </svg>
      <span className="tg-sr">{srText}</span>
    </span>
  );
}

export function SignalSpinner() {
  return (
    <span className="tg-signal" aria-hidden="true">
      <svg viewBox="0 0 28 22">
        <path pathLength={1} d="M2 17 L9 10 L15 14 L26 3" />
        <circle cx="26" cy="3" r="2.2" />
      </svg>
    </span>
  );
}

export const PIPELINES = {
  single: {
    budgetMs: 18000,
    labels: [
      'Sanitizing the feed item',
      'Round 1: Bull, Bear and Risk briefs',
      'Verifying quotes and numbers',
      'Round 2: cross-examination',
      'Chief Judge calibrating probability',
      'Hydrating sources, compliance check',
    ],
  },
  macro: {
    budgetMs: 25000,
    labels: [
      'Sanitizing the feed item',
      'Macro Auditor: direction and size',
      'Sector sensitivity matrix, all holdings',
      'Recalibrating the top movers',
      'Rebalancing the paper portfolio',
      'Hydrating sources, compliance check',
    ],
  },
  quarantine: {
    budgetMs: 3000,
    labels: [
      'Stripping hidden directives',
      'Classifying source credibility',
      'Writing the Quarantine Ledger entry',
    ],
  },
  sandbox: {
    budgetMs: 12000,
    labels: [
      'Validating NSE symbol format',
      'Fetching live Yahoo adjclose and Nifty 50',
      'Computing quant prior with base-rate pull',
    ],
  },
} as const;

export function PipelineLoader({
  labels,
  budgetMs,
  activeIndex,
  elapsedMs,
  blockedIndex = -1,
}: {
  labels: readonly string[];
  budgetMs: number;
  activeIndex: number;
  elapsedMs: number;
  blockedIndex?: number;
}) {
  const pct = Math.min(100, (elapsedMs / budgetMs) * 100);
  const tone = blockedIndex >= 0 || pct > 90 ? 'danger' : pct > 75 ? 'warn' : 'ok';

  return (
    <div>
      <ol className="tg-pipe" role="status" aria-live="polite" aria-label="Pipeline progress">
        {labels.map((label, i) => {
          let s: 'pending' | 'active' | 'done' | 'blocked' = 'pending';
          if (blockedIndex === i) s = 'blocked';
          else if (i < activeIndex) s = 'done';
          else if (i === activeIndex) s = 'active';
          return (
            <li key={label} data-s={s}>
              <span className="tg-pipe__node" />
              <span>{label}</span>
              <span className="tg-pipe__time">
                {s === 'done' ? 'ok' : s === 'blocked' ? 'blocked' : s === 'active' ? 'running' : ''}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="tg-budget" data-tone={tone}>
        <div className="tg-budget__row">
          <span className="tg-label">Latency budget</span>
          <span>
            {(elapsedMs / 1000).toFixed(1)} s of {(budgetMs / 1000).toFixed(0)} s
          </span>
        </div>
        <div className="tg-budget__track">
          <div className="tg-budget__fill" style={{ '--v': pct + '%' } as CSSProperties} />
        </div>
      </div>
    </div>
  );
}

export function ScanSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div style={{ display: 'grid', gap: '10px', padding: '4px 0', width: '100%' }} role="status">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={
            'tg-skel ' + (i === 0 ? 'tg-skel--title' : i === lines - 1 ? 'tg-skel--short' : '')
          }
        />
      ))}
      <span className="tg-sr">Loading passages</span>
    </div>
  );
}