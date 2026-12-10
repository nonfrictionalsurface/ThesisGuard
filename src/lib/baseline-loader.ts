import fs from 'fs';
import path from 'path';
import type {
  DataSources,
  Forecast,
  MarketStatus,
  Portfolio,
  QuarantineLedgerEntry,
  QuarantineLedgerFile,
} from './schemas';

export interface BenchmarkSnapshot {
  ticker: string;
  as_of_ist: string;
  market_status: MarketStatus;
  last_price: number;
  return_1y_pct: number;
  volatility_annualized_pct: number;
}

export interface BaselineBundle {
  forecasts: Forecast[];
  benchmark: BenchmarkSnapshot;
  portfolio: Portfolio;
  initialLedger: QuarantineLedgerEntry[];
  dataSources: DataSources;
}

function readProcessedJson<T>(filename: string): T {
  const filePath = path.join(process.cwd(), 'data', 'processed', filename);
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

export function loadBaselineBundle(): BaselineBundle {
  const f = readProcessedJson<{ benchmark: BenchmarkSnapshot; forecasts: Forecast[] }>('forecasts.json');
  const portfolio = readProcessedJson<Portfolio>('portfolio.json');
  const ledger = readProcessedJson<QuarantineLedgerFile>('quarantine-ledger.json');
  const dataSources = readProcessedJson<DataSources>('data-sources.json');

  return {
    forecasts: f.forecasts,
    benchmark: f.benchmark,
    portfolio,
    initialLedger: ledger.entries,
    dataSources,
  };
}