'use client';
import SandboxSearch from '@/components/SandboxSearch';

export default function SandboxPage() {
  return (
    <div className="tg-stack" style={{ gap: '20px' }}>
      <SandboxSearch />
      <div className="tg-card">
        <span className="tg-label">Sandbox isolation rules</span>
        <p className="fc-subnote" style={{ marginTop: '8px' }}>
          Symbols outside the 12-stock core watchlist are validated strictly against the NSE regex allowlist,
          evaluated using live Yahoo Finance adjclose data with base-rate moderation (0.45–0.55), and never
          modify the ₹10,00,000 paper portfolio.
        </p>
      </div>
    </div>
  );
}