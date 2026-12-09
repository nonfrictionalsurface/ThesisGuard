import { NextRequest, NextResponse } from 'next/server';
import { loadChunks } from '@/lib/storage';
import { WATCHLIST_TICKERS } from '@/lib/watchlist';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const { ticker } = await params;
  
  if (!WATCHLIST_TICKERS.has(ticker)) {
    return NextResponse.json({ error: 'Unknown watchlist ticker' }, { status: 404 });
  }

  const chunksMap = loadChunks(ticker);
  const chunks = Array.from(chunksMap.values());

  return NextResponse.json({ ticker, chunks });
}