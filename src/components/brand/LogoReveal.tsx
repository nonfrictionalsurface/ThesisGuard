'use client';
import { useEffect, useId, useState } from 'react';

export function LogoLockup({ showTagline = false }: { showTagline?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `tg-lock-${uid}`; return ( <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 140" role="img" aria-label="ThesisGuard" style={{ display: 'block', width: '100\%', height: 'auto' }}> <defs> <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1"> <stop offset="0\%" stopColor="#57E6B1" /> <stop offset="100\%" stopColor="#16A37D" /> </linearGradient> </defs> <path d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill="none" stroke={`url(#${gradId})`} strokeWidth="6" strokeLinejoin="round" />
      <path d="M39 59 L52 48 L64 57 L85 36" fill="none" stroke="#DCE9E5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M39 76 L57 92 L90 56" fill="none" stroke="#57E6B1" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <text x="137" y="76" fontFamily="var(--tg-font-sans)" fontSize="43" fontWeight="700" letterSpacing="-2">
        <tspan fill="#F4F7F6">Thesis</tspan>
        <tspan fill="#57E6B1">Guard</tspan>
      </text>
      {showTagline && (
        <text x="140" y="101" fontFamily="var(--tg-font-sans)" fontSize="11" letterSpacing="3.5" fill="#9AA9A5">
          INTELLIGENCE YOU CAN VERIFY
        </text>
      )}
    </svg>
  );
}

export function LogoMark({ size = 28 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `tg-mark-${uid}`; return ( <svg xmlns="http://www.w3.org/2000/svg" viewBox="10 4 110 134" width={size} height={Math.round(size * 1.22)} role="img" aria-label="ThesisGuard"> <defs> <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1"> <stop offset="0\%" stopColor="#57E6B1" /> <stop offset="100\%" stopColor="#16A37D" /> </linearGradient> </defs> <path d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill="none" stroke={`url(#${gradId})`} strokeWidth="6" strokeLinejoin="round" />
      <path d="M39 59 L52 48 L64 57 L85 36" fill="none" stroke="#DCE9E5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M39 76 L57 92 L90 56" fill="none" stroke="#57E6B1" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LogoReveal({ markOnly = false, scale = 1 }: { markOnly?: boolean; scale?: number }) {
  const uid = useId().replace(/:/g, '');
  const ac = `ac-${uid}`; const gl = `gl-${uid}`;
  const sc = `sc-${uid}`;  return ( <svg xmlns="http://www.w3.org/2000/svg" className="tg-reveal" viewBox={markOnly ? '10 4 110 134' : '0 0 500 140'} role="img" aria-label="ThesisGuard. Intelligence you can verify." style={{ '--k': scale } as React.CSSProperties} > <defs> <linearGradient id={ac} x1="0" y1="0" x2="1" y2="1"> <stop offset="0\%" stopColor="#57E6B1" /> <stop offset="100\%" stopColor="#16A37D" /> </linearGradient> <radialGradient id={gl} cx="0.5" cy="0.45" r="0.6"> <stop offset="0" stopColor="#57E6B1" stopOpacity="0.3" /> <stop offset="1" stopColor="#57E6B1" stopOpacity="0" /> </radialGradient> {!markOnly && ( <linearGradient id={sc} x1="0" y1="0" x2="0" y2="1"> <stop offset="0" stopColor="#57E6B1" stopOpacity="0" /> <stop offset="0.5" stopColor="#57E6B1" /> <stop offset="1" stopColor="#57E6B1" stopOpacity="0" /> </linearGradient> )} </defs> <path className="r-glow" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill={`url(#${gl})`} />
      <path className="r-ring" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill="none" stroke="#57E6B1" strokeWidth="2" />
      <path className="r-shield" pathLength={1} d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill="none" stroke={`url(#${ac})`} strokeWidth="6" strokeLinejoin="round" /> <path className="r-signal" pathLength={1} d="M39 59 L52 48 L64 57 L85 36" fill="none" stroke="#DCE9E5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> <circle className="r-node n1" cx="39" cy="59" r="2.8" fill="#DCE9E5" /> <circle className="r-node n2" cx="52" cy="48" r="2.8" fill="#DCE9E5" /> <circle className="r-node n3" cx="64" cy="57" r="2.8" fill="#DCE9E5" /> <circle className="r-node n4" cx="85" cy="36" r="2.8" fill="#DCE9E5" /> <path className="r-check" pathLength={1} d="M39 76 L57 92 L90 56" fill="none" stroke="#57E6B1" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /> {!markOnly && ( <> <g className="r-wipe"> <rect x="137" y="28" width="290" height="62" fill="none" /> <g className="r-word"> <text x="137" y="76" fontFamily="var(--tg-font-sans)" fontSize="43" fontWeight="700" letterSpacing="-2"> <tspan fill="#F4F7F6">Thesis</tspan> <tspan fill="#57E6B1">Guard</tspan> </text> </g> </g> <rect className="r-scan" x="137" y="34" width="2" height="50" fill={`url(#${sc})`} />
          <text className="r-tag" x="140" y="101" fontFamily="var(--tg-font-sans)" fontSize="11" letterSpacing="3.5" fill="#9AA9A5">
            INTELLIGENCE YOU CAN VERIFY
          </text>
        </>
      )}
    </svg>
  );
}

export function Splash() {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<'in' | 'leave'>('in');

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    try {
      if (sessionStorage.getItem('tg_splash_seen') === '1') return;
      sessionStorage.setItem('tg_splash_seen', '1');
    } catch {
      return;
    }

    setVisible(true);
    const tLeave = setTimeout(() => setPhase('leave'), 1450);
    const tHide = setTimeout(() => setVisible(false), 1800);
    return () => {
      clearTimeout(tLeave);
      clearTimeout(tHide);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="tg-splash" data-phase={phase} aria-hidden="true">
      <LogoReveal markOnly scale={0.55} />
    </div>
  );
}

export default Splash;