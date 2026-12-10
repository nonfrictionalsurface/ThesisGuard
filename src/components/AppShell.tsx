'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogoLockup } from './brand/LogoReveal';
import RefreshButton from './RefreshButton';
import type { ShockResultPayload } from './ShockConsole';
import { formatISTString, getLiveClockNSEState } from '@/lib/format';
import type { BaselineBundle, BenchmarkSnapshot } from '@/lib/baseline-loader';
import type { QuarantineLedgerEntry, TelemetryEnvelope } from '@/lib/schemas';

interface AppContextValue {
  baseline: BaselineBundle;
  readingMode: 'analyst' | 'plain';
  setReadingMode: (mode: 'analyst' | 'plain') => void;
  asOfIst: string;
  ledgerEntries: QuarantineLedgerEntry[];
  hasActiveShock: boolean;
  telemetry: TelemetryEnvelope;
  setTelemetry: (t: TelemetryEnvelope) => void;
  handleShockComplete: (res: ShockResultPayload) => void;
  handleResetBaseline: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useThesisGuard(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useThesisGuard must be used inside AppShell');
  return ctx;
}

const NAV_ITEMS = [
  { href: '/', label: 'Research Desk' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/shock', label: 'Market Shock' },
  { href: '/quarantine', label: 'Quarantine' },
  { href: '/sandbox', label: 'Sandbox' },
] as const;

const ZERO_COST_LABEL = 'cost ' + String.fromCharCode(36) + '0.00';

export default function AppShell({
  baseline,
  children,
}: {
  baseline: BaselineBundle;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [readingMode, setReadingMode] = useState<'analyst' | 'plain'>('analyst');
  const [benchmark, setBenchmark] = useState<BenchmarkSnapshot>(baseline.benchmark);
  const [liveClock, setLiveClock] = useState(() => ({
    isOpen: baseline.benchmark.market_status === 'LIVE_DELAYED',
    label:
      baseline.benchmark.market_status === 'LIVE_DELAYED'
        ? 'Live · Delayed'
        : 'NSE Closed · Last Close',
    stamp: formatISTString(baseline.benchmark.as_of_ist),
  }));
  const [asOfIst, setAsOfIst] = useState(baseline.portfolio.as_of_ist);
  const [ledgerEntries, setLedgerEntries] = useState<QuarantineLedgerEntry[]>(baseline.initialLedger);
  const [hasActiveShock, setHasActiveShock] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetryEnvelope>({
    models_invoked: [],
    api_calls: 0,
    latency_ms: 0,
    fallback_triggered: false,
    data_mode: baseline.benchmark.market_status,
    estimated_cost_usd: 0,
  });

  useEffect(() => {
    setLiveClock(getLiveClockNSEState());
    const id = setInterval(() => setLiveClock(getLiveClockNSEState()), 30000);
    return () => clearInterval(id);
  }, []);

  function handleShockComplete(res: ShockResultPayload) {
    setHasActiveShock(true);
    if (res.telemetry) setTelemetry(res.telemetry);
    if (res.quarantine_entry) {
      setLedgerEntries((prev) => [res.quarantine_entry!, ...prev]);
    }
  }

  function handleResetBaseline() {
    setHasActiveShock(false);
    setLedgerEntries(baseline.initialLedger);
    setBenchmark(baseline.benchmark);
    setAsOfIst(baseline.portfolio.as_of_ist);
    setTelemetry({
      models_invoked: [],
      api_calls: 0,
      latency_ms: 0,
      fallback_triggered: false,
      data_mode: baseline.benchmark.market_status,
      estimated_cost_usd: 0,
    });
  }

  const liveBaseline: BaselineBundle = { ...baseline, benchmark };

  return (
    <AppContext.Provider
      value={{
        baseline: liveBaseline,
        readingMode,
        setReadingMode,
        asOfIst,
        ledgerEntries,
        hasActiveShock,
        telemetry,
        setTelemetry,
        handleShockComplete,
        handleResetBaseline,
      }}
    >
      <header className="tg-topbar">
        <div className="tg-topbar__inner">
          <Link href="/" className="tg-topbar__brand" aria-label="ThesisGuard home">
            <LogoLockup />
          </Link>

          <nav className="tg-topbar__nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isCurrent = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {item.label}
                  {item.href === '/quarantine' ? ' (' + ledgerEntries.length + ')' : ''}
                </Link>
              );
            })}
          </nav>

          <div className="tg-row tg-topbar__actions">
            <span className={'tg-badge ' + (liveClock.isOpen ? 'tg-badge--live' : 'tg-badge--plain')}>
              {liveClock.label}
            </span>
            <RefreshButton
              onRefreshed={({ as_of_ist, benchmark: nextBench, telemetry: nextTel }) => {
                setAsOfIst(as_of_ist);
                if (nextBench) setBenchmark(nextBench);
                if (nextTel) setTelemetry(nextTel);
              }}
            />
          </div>
        </div>
      </header>

      <main id="main-content" className="tg-wrap">
        <div className="tg-disclaimer" role="note">
          <strong>Paper trading only</strong>
          <span>Educational research, not investment advice. No real money, no brokerage connection.</span>
          <span className="tg-num tg-disclaimer__stamp">
            as_of_ist {formatISTString(asOfIst)}
          </span>
        </div>

        {children}

        <footer className="tg-footer">
          <div className="tg-telemetry" role="status" aria-label="Runtime telemetry">
            <span>
              models <em>{telemetry.models_invoked.length}</em>
            </span>
            <span>
              calls <em>{telemetry.api_calls}</em>
            </span>
            <span>
              latency <em>{telemetry.latency_ms.toLocaleString('en-IN')} ms</em>
            </span>
            <span className={telemetry.fallback_triggered ? 'warn' : ''}>
              fallback <em>{String(telemetry.fallback_triggered)}</em>
            </span>
            <span>
              mode <em>{telemetry.data_mode}</em>
            </span>
            <span className="ok">{ZERO_COST_LABEL}</span>
          </div>

          <div className="tg-between tg-footer__meta">
            <span>Sources: {baseline.dataSources.market_data.map((s) => s.name).join(' · ')}</span>
            <span>
              Educational research · Paper trading only · Not investment advice ·{' '}
              <span
                className="tg-term"
                tabIndex={0}
                data-tip="One basis point is 0.01%. 100 basis points is 1%."
              >
                15 bps
              </span>{' '}
              simulated friction
            </span>
          </div>
        </footer>
      </main>
    </AppContext.Provider>
  );
}