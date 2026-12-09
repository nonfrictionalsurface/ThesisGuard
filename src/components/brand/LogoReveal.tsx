'use client';
import { useEffect, useState } from 'react';

export default function LogoReveal() {
  const [phase, setPhase] = useState<'in' | 'leave'>('in');
  const [show, setShow] = useState(true);

  useEffect(() => {
    // Start the fade out at 3.2s
    const timer = setTimeout(() => {
      setPhase('leave');
      // Unmount entirely after the CSS transition (320ms) completes
      setTimeout(() => setShow(false), 350);
    }, 3200);
    return () => clearTimeout(timer);
  }, []);

  if (!show) return null;

  return (
    <div className={`tg-splash ${phase === 'leave' ? 'tg-splash--leave' : ''}`} data-phase={phase}>
      <svg xmlns="http://www.w3.org/2000/svg" className="tg-reveal" viewBox="0 0 500 140" role="img" aria-label="ThesisGuard. Intelligence you can verify.">
        <defs>
          <linearGradient id="ac-h" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#57E6B1"/><stop offset="100%" stopColor="#16A37D"/></linearGradient>
          <radialGradient id="gl-h" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stopColor="#57E6B1" stopOpacity="0.3"/><stop offset="1" stopColor="#57E6B1" stopOpacity="0"/></radialGradient>
          <linearGradient id="sc-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#57E6B1" stopOpacity="0"/><stop offset="0.5" stopColor="#57E6B1"/><stop offset="1" stopColor="#57E6B1" stopOpacity="0"/></linearGradient>
        </defs>
        <path className="r-glow" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill="url(#gl-h)"/>
        <path className="r-ring" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill="none" stroke="#57E6B1" strokeWidth="2"/>
        <path className="r-shield" pathLength="1" d="M65 12 L112 29 V64 C112 94 91 116 65 130 C39 116 18 94 18 64 V29 Z" fill="none" stroke="url(#ac-h)" strokeWidth="6" strokeLinejoin="round"/>
        <path className="r-signal" pathLength="1" d="M39 59 L52 48 L64 57 L85 36" fill="none" stroke="#DCE9E5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        <circle className="r-node n1" cx="39" cy="59" r="2.8" fill="#DCE9E5"/>
        <circle className="r-node n2" cx="52" cy="48" r="2.8" fill="#DCE9E5"/>
        <circle className="r-node n3" cx="64" cy="57" r="2.8" fill="#DCE9E5"/>
        <circle className="r-node n4" cx="85" cy="36" r="2.8" fill="#DCE9E5"/>
        <path className="r-check" pathLength="1" d="M39 76 L57 92 L90 56" fill="none" stroke="#57E6B1" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
        <g className="r-wipe"><rect x="137" y="28" width="290" height="62" fill="none"/><g className="r-word"><text x="137" y="76" fontFamily="Inter, Arial, sans-serif" fontSize="43" fontWeight="700" letterSpacing="-2"><tspan fill="#F4F7F6">Thesis</tspan><tspan fill="#57E6B1">Guard</tspan></text></g></g>
        <rect className="r-scan" x="137" y="34" width="2" height="50" fill="url(#sc-h)"/>
        <text className="r-tag" x="140" y="101" fontFamily="Arial, sans-serif" fontSize="11" letterSpacing="3.5" fill="#9AA9A5">INTELLIGENCE YOU CAN VERIFY</text>
      </svg>
    </div>
  );
}