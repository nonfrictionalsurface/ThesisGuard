export type SectorName =
  | 'Energy & Conglomerate'
  | 'IT Services'
  | 'Banking & Financials'
  | 'Telecom'
  | 'FMCG'
  | 'Infrastructure'
  | 'Pharma'
  | 'Automobile';

export interface WatchlistEntry {
  ticker: string;
  nseSymbol: string;
  companyName: string;
  sector: SectorName;
}

export const BENCHMARK_TICKER = '^NSEI' as const;

export const WATCHLIST: readonly WatchlistEntry[] = [
  { ticker: 'RELIANCE.NS', nseSymbol: 'RELIANCE', companyName: 'Reliance Industries Ltd', sector: 'Energy & Conglomerate' },
  { ticker: 'TCS.NS', nseSymbol: 'TCS', companyName: 'Tata Consultancy Services Ltd', sector: 'IT Services' },
  { ticker: 'HDFCBANK.NS', nseSymbol: 'HDFCBANK', companyName: 'HDFC Bank Ltd', sector: 'Banking & Financials' },
  { ticker: 'INFY.NS', nseSymbol: 'INFY', companyName: 'Infosys Ltd', sector: 'IT Services' },
  { ticker: 'ICICIBANK.NS', nseSymbol: 'ICICIBANK', companyName: 'ICICI Bank Ltd', sector: 'Banking & Financials' },
  { ticker: 'SBIN.NS', nseSymbol: 'SBIN', companyName: 'State Bank of India', sector: 'Banking & Financials' },
  { ticker: 'BHARTIARTL.NS', nseSymbol: 'BHARTIARTL', companyName: 'Bharti Airtel Ltd', sector: 'Telecom' },
  { ticker: 'ITC.NS', nseSymbol: 'ITC', companyName: 'ITC Ltd', sector: 'FMCG' },
  { ticker: 'LT.NS', nseSymbol: 'LT', companyName: 'Larsen & Toubro Ltd', sector: 'Infrastructure' },
  { ticker: 'SUNPHARMA.NS', nseSymbol: 'SUNPHARMA', companyName: 'Sun Pharmaceutical Industries Ltd', sector: 'Pharma' },
  { ticker: 'MARUTI.NS', nseSymbol: 'MARUTI', companyName: 'Maruti Suzuki India Ltd', sector: 'Automobile' },
  { ticker: 'HINDUNILVR.NS', nseSymbol: 'HINDUNILVR', companyName: 'Hindustan Unilever Ltd', sector: 'FMCG' },
] as const;

// Static allowlist used by /api/chunks/[ticker] to prevent path traversal
export const WATCHLIST_TICKERS: ReadonlySet<string> = new Set(WATCHLIST.map((w) => w.ticker));

export const WATCHLIST_MAP: ReadonlyMap<string, WatchlistEntry> = new Map(
  WATCHLIST.map((w) => [w.ticker, w])
);

// Strict regex for ad-hoc NSE ticker validation in /api/ticker
export const NSE_TICKER_REGEX = /^[A-Z0-9&-]{1,20}\.NS$/;

export interface RssSourceConfig {
  id: string;
  name: string;
  url: string;
  tier: 1 | 3;
}

// Hardcoded immutable RSS allowlist (zero SSRF surface)
export const IMMUTABLE_RSS_FEEDS: readonly RssSourceConfig[] = [
  {
    id: 'RBI_PRESS',
    name: 'Reserve Bank of India Press Releases',
    url: 'https://rbi.org.in/pressreleases_rss.xml',
    tier: 1,
  },
  {
    id: 'ET_MARKETS',
    name: 'Economic Times Markets',
    url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms',
    tier: 3,
  },
  {
    id: 'LIVEMINT_MARKETS',
    name: 'LiveMint Markets',
    url: 'https://www.livemint.com/rss/markets',
    tier: 3,
  },
  {
    id: 'MC_MARKETS',
    name: 'Moneycontrol Market Reports',
    url: 'https://www.moneycontrol.com/rss/marketreports.xml',
    tier: 3,
  },
] as const;

// Deterministic sensitivity per +50 bps unexpected RBI repo rate hike
export const MACRO_SECTOR_SENSITIVITY: Readonly<
  Record<SectorName, { rateHike50BpsProbDelta: number; rateHike100BpsPriceImpactPct: number }>
> = {
  'Banking & Financials': { rateHike50BpsProbDelta: -0.06, rateHike100BpsPriceImpactPct: -4.2 },
  'Infrastructure': { rateHike50BpsProbDelta: -0.07, rateHike100BpsPriceImpactPct: -5.0 },
  'Automobile': { rateHike50BpsProbDelta: -0.06, rateHike100BpsPriceImpactPct: -4.5 },
  'Energy & Conglomerate': { rateHike50BpsProbDelta: -0.03, rateHike100BpsPriceImpactPct: -2.5 },
  'Telecom': { rateHike50BpsProbDelta: -0.04, rateHike100BpsPriceImpactPct: -3.0 },
  'FMCG': { rateHike50BpsProbDelta: 0.02, rateHike100BpsPriceImpactPct: -1.0 },
  'Pharma': { rateHike50BpsProbDelta: 0.03, rateHike100BpsPriceImpactPct: -0.6 },
  'IT Services': { rateHike50BpsProbDelta: 0.02, rateHike100BpsPriceImpactPct: -1.2 },
};