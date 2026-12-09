import { NextResponse } from 'next/server';
import { computeBenchmarkQuant, computeAllQuantTables } from '@/lib/market-data';
import { nowIST } from '@/lib/time';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST() {
  try {
    const start = Date.now();
    // Fetch live data (this uses the TTL cache and pacing we built)
    const { benchmark } = await computeAllQuantTables();
    
    return NextResponse.json({
      status: 'OK',
      benchmark,
      as_of_ist: nowIST(),
      telemetry: {
        models_invoked: [],
        api_calls: 1, // Conceptual
        latency_ms: Date.now() - start,
        fallback_triggered: false,
        data_mode: 'LIVE_DELAYED',
        estimated_cost_usd: 0
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: 'Live fetch failed', details: err.message }, { status: 500 });
  }
}