import { NextResponse } from 'next/server';
import { computeBenchmarkQuant } from '@/lib/market-data';
import { nowIST } from '@/lib/time';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST() {
  const start = Date.now();
  try {
    const benchmark = await computeBenchmarkQuant();
    return NextResponse.json({
      status: 'OK',
      benchmark,
      as_of_ist: nowIST(),
      telemetry: {
        models_invoked: [],
        api_calls: 0,
        latency_ms: Date.now() - start,
        fallback_triggered: false,
        data_mode: benchmark.market_status,
        estimated_cost_usd: 0,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: 'Live fetch failed', details: String(err?.message ?? err) }, { status: 500 });
  }
}