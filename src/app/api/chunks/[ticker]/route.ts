import { NextRequest, NextResponse } from 'next/server';
import { WATCHLIST_TICKERS } from '@/lib/watchlist';
import { loadChunks } from '@/lib/storage';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ ticker: string }> }
) {
  const { ticker: raw } = await context.params;
  const ticker = decodeURIComponent(raw || '').toUpperCase().trim();

  if (!WATCHLIST_TICKERS.has(ticker)) {
    return NextResponse.json({ error: 'Unknown watchlist ticker' }, { status: 404 });
  }

  const chunkMap = loadChunks(ticker);
  return NextResponse.json({
    ticker,
    chunks: Array.from(chunkMap.values()),
  });
}