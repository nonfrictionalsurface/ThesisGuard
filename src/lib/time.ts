// ThesisGuard — src/lib/time.ts
// Pure time helpers. Zero framework imports. Leaf module.
// Extracted from market-data.ts so sanitizer.ts does not transitively
// import yahoo-finance2 (only needs IST formatting, not market calls).

import { MarketStatus } from './schemas';

export function nowIST(): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 3600 * 1000;
  const ist = new Date(istMs);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  const ss = String(ist.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}+05:30`;
}

export function currentMarketStatus(): MarketStatus {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 3600 * 1000;
  const ist = new Date(istMs);
  const day = ist.getUTCDay();
  const t = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const isWeekday = day >= 1 && day <= 5;
  const inSession = t >= 9 * 60 + 15 && t <= 15 * 60 + 30;
  return isWeekday && inSession ? 'LIVE_DELAYED' : 'NSE_CLOSED_LAST_CLOSE';
}