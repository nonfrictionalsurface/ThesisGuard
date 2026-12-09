const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPrecise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatINR = (n: number): string => inrWhole.format(Math.round(n));

export const formatINRPrecise = (n: number): string => inrPrecise.format(n);

export const formatShort = (n: number): string => {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`; if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`; return `${sign}${inrWhole.format(Math.round(abs))}`; };  export const formatIST = (d: Date): string => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, }).format(d) + ' IST';  export const formatISTString = (iso: string): string => { const d = new Date(iso); if (Number.isNaN(d.getTime())) return iso; return formatIST(d); };  export function getLiveClockNSEState(now: Date = new Date()): { isOpen: boolean; label: string; stamp: string; } { const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, }).formatToParts(now);  const map: Record<string, string> = {}; for (const p of parts) map[p.type] = p.value;  const mins = Number(map.hour) * 60 + Number(map.minute); const isWeekday = map.weekday !== 'Sat' && map.weekday !== 'Sun'; const isOpen = isWeekday && mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30; const stamp = `${map.day} ${map.month}${map.year}, ${map.hour}:${map.minute} IST`;

  return {
    isOpen,
    label: isOpen ? 'Live · Delayed' : 'NSE Closed · Last Close',
    stamp,
  };
}