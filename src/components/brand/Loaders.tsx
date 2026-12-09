export function ShieldLoader({ size = '64px' }: { size?: string }) {
  return (
    <span className="tg-shield" data-state="loading" style={{ '--s': size } as any} role="status">
      <svg viewBox="12 6 106 130" aria-hidden="true" focusable="false">
        <path className="sh-fill" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z"/>
        <path className="sh-track" pathLength="1" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z"/>
        <path className="sh-tail" pathLength="1" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z"/>
        <path className="sh-head" pathLength="1" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z"/>
        <path className="sh-done" pathLength="1" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z"/>
        <path className="sh-sig" pathLength="1" d="M39 59 L52 48 L64 57 L85 36"/>
        <path className="sh-check" pathLength="1" d="M39 76 L57 92 L90 56"/>
      </svg>
      <span className="tg-sr">Loading</span>
    </span>
  );
}

export function SignalSpinner() {
  return (
    <span className="tg-signal" aria-hidden="true">
      <svg viewBox="0 0 28 22"><path pathLength="1" d="M2 17 L9 10 L15 14 L26 3"/><circle cx="26" cy="3" r="2.2"/></svg>
    </span>
  );
}

export function ScanSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px 0' }}>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={`tg-skel ${i === 0 ? 'tg-skel--title' : i === lines - 1 ? 'tg-skel--short' : ''}`} />
      ))}
    </div>
  );
}