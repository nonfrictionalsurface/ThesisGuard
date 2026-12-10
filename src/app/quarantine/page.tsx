'use client';
import Link from 'next/link';
import QuarantineLedger from '@/components/QuarantineLedger';
import { useThesisGuard } from '@/components/AppShell';

export default function QuarantinePage() {
  const { ledgerEntries } = useThesisGuard();

  return (
    <div className="tg-stack" style={{ gap: '20px' }}>
      <QuarantineLedger entries={ledgerEntries} />

      <div className="tg-card tg-between">
        <div>
          <span className="tg-label">Test the firewall live</span>
          <p className="fc-note" style={{ marginTop: '4px' }}>
            Any rumour or prompt injection blocked on the Market Shock page appends here in real time.
          </p>
        </div>
        <Link href="/shock" className="tg-btn tg-btn--primary tg-btn--sm">
          Run Live Shock Test
        </Link>
      </div>
    </div>
  );
}