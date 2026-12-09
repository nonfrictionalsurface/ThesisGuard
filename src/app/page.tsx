export const runtime = 'nodejs';

import fs from 'fs';
import path from 'path';
import DashboardClient from '@/components/DashboardClient';
import type { DataSources, Forecast, Portfolio, QuarantineLedgerFile } from '@/lib/schemas';

interface ForecastsFile {
  benchmark: {
    ticker: string;
    as_of_ist: string;
    market_status: 'LIVE_DELAYED' | 'NSE_CLOSED_LAST_CLOSE' | 'CACHED_SNAPSHOT';
    last_price: number;
    return_1y_pct: number;
    volatility_annualized_pct: number;
  };
  forecasts: Forecast[];
}

function loadJson<T>(rel: string): T {
  return JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'data', 'processed', rel), 'utf8')
  ) as T;
}

export default function Page() {
  const f = loadJson<ForecastsFile>('forecasts.json');
  const p = loadJson<Portfolio>('portfolio.json');
  const l = loadJson<QuarantineLedgerFile>('quarantine-ledger.json');
  const ds = loadJson<DataSources>('data-sources.json');

  return (
    <DashboardClient
      forecasts={f.forecasts}
      benchmark={f.benchmark}
      portfolio={p}
      initialLedger={l.entries}
      dataSources={ds}
    />
  );
}