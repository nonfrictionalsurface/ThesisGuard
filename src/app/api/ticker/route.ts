import { NextRequest, NextResponse } from 'next/server';
import { CONSTANTS, TickerRequestSchema } from '@/lib/schemas';
import { WATCHLIST_TICKERS } from '@/lib/watchlist';
import { computeSandboxQuant } from '@/lib/market-data';
import { nowIST } from '@/lib/time';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const start = Date.now();
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = TickerRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid ticker format' }, { status: 400 });
    }

    const { ticker } = parsed.data;
    if (WATCHLIST_TICKERS.has(ticker)) {
      return NextResponse.json(
        { error: 'Core watchlist ticker', details: 'View full verified filings for ' + ticker + ' on the Research Desk.' },
        { status: 400 }
      );
    }

    const quant = await computeSandboxQuant(ticker);
    const pulledProb = Number(
      Math.max(CONSTANTS.BASE_RATE_PULL_MIN, Math.min(CONSTANTS.BASE_RATE_PULL_MAX, quant.quant_prior)).toFixed(3)
    );

    return NextResponse.json({
      ticker,
      status: 'INSUFFICIENT_VERIFIED_EVIDENCE',
      message: 'Limited Filing Passages - Base-Rate Pull Applied (0% portfolio mutation)',
      quant,
      probability_beat_index: pulledProb,
      as_of_ist: nowIST(),
      telemetry: {
        models_invoked: [],
        api_calls: 0,
        latency_ms: Date.now() - start,
        fallback_triggered: false,
        data_mode: quant.market_status,
        estimated_cost_usd: 0,
      },
    });
  } catch (err: any) {
    const msg = String(err?.message ?? err);
    if (msg.startsWith('NOT_FOUND:') || msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('no data')) {
      return NextResponse.json(
        { error: 'Symbol not found on Yahoo Finance', details: msg.replace(/^NOT_FOUND:/, '') },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: 'Sandbox fetch failed', details: msg }, { status: 500 });
  }
}