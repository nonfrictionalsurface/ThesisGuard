import { NextRequest, NextResponse } from 'next/server';
import { TickerRequestSchema, NSE_TICKER_REGEX } from '@/lib/schemas';
import { WATCHLIST_TICKERS } from '@/lib/watchlist';
import { computeQuantTable } from '@/lib/market-data';
import { computeAllQuantTables } from '@/lib/market-data';
import { nowIST } from '@/lib/time';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = TickerRequestSchema.safeParse(body);
    
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid ticker format' }, { status: 400 });
    }

    const { ticker } = parsed.data;
    
    if (WATCHLIST_TICKERS.has(ticker)) {
      return NextResponse.json({ error: 'Ticker is in core watchlist, use baseline' }, { status: 400 });
    }

    // Fetch benchmark context first
    const { benchmark } = await computeAllQuantTables();
    
    // We can't easily get the daily returns context here without refactoring market-data, 
    // so for the sandbox we just do a simplified quant fetch.
    const quant = await computeQuantTable(ticker, {
      return12w_pct: 0,
      vol_pct: benchmark.volatility_annualized_pct,
      dailyReturns: []
    });

    return NextResponse.json({
      ticker,
      status: 'INSUFFICIENT_VERIFIED_EVIDENCE',
      message: 'Limited Filing Passages - Base-Rate Pull Applied',
      quant,
      probability_beat_index: Math.max(0.45, Math.min(0.55, quant.quant_prior)),
      as_of_ist: nowIST()
    });

  } catch (err: any) {
    return NextResponse.json({ error: 'Sandbox fetch failed', details: err.message }, { status: 500 });
  }
}