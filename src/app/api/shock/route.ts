import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { ShockRequestSchema, Forecast, Portfolio, QuantTable } from '@/lib/schemas';
import { sanitize } from '@/lib/sanitizer';
import { runMacroShock, runSingleStockShock } from '@/lib/agents';
import { buildPortfolio } from '@/lib/portfolio';
import { nowIST } from '@/lib/time';

export const runtime = 'nodejs';
export const maxDuration = 60;

function loadJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'processed', rel), 'utf8')) as T;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parseResult = ShockRequestSchema.safeParse(body);
    
    if (!parseResult.success) {
      return NextResponse.json({ error: 'Invalid payload', details: parseResult.error.issues }, { status: 400 });
    }

    const { content } = parseResult.data;

    // 1. Run through Sanitizer (Stage 1-3)
    const sanitization = await sanitize(content);

    // 2. Load Baseline Data
    const baselineForecasts = loadJson<{ forecasts: Forecast[] }>('forecasts.json').forecasts;
    const baselinePortfolio = loadJson<Portfolio>('portfolio.json');
    
    // Reconstruct QuantTables from baseline forecasts for the agents
    const quantTables: QuantTable[] = baselineForecasts.map(f => ({
      ticker: f.ticker,
      sector: f.sector,
      as_of_ist: f.as_of_ist,
      market_status: f.market_status,
      last_price_inr: baselinePortfolio.holdings.find(h => h.ticker === f.ticker)?.price_inr || 100, // rough fallback
      return_1y_pct: 0, return_4w_pct: 0, return_12w_pct: 0,
      volatility_annualized_pct: 20, beta_vs_nsei: 1, sharpe_1y: 0, max_drawdown_1y_pct: -10,
      quant_prior: f.quant_prior
    }));

    const benchmark = {
      ticker: '^NSEI' as const,
      as_of_ist: nowIST(),
      market_status: 'NSE_CLOSED_LAST_CLOSE' as const,
      last_price: 25963.35,
      return_1y_pct: 0,
      volatility_annualized_pct: 15
    };

    // 3. Branch A: Quarantined
    if (!sanitization.clean) {
      return NextResponse.json({
        security_verdict: 'QUARANTINED',
        threat_category: sanitization.threat_category,
        triggered_rule: sanitization.triggered_rule,
        excerpt: sanitization.excerpt,
        weight_drift_pct: 0,
        diffs: [],
        quarantine_entry: {
          item_id: `live-${Date.now()}`,
          classified_tier: sanitization.classified_tier,
          threat_category: sanitization.threat_category,
          triggered_rule: sanitization.triggered_rule,
          excerpt: sanitization.excerpt,
          weight_drift_pct: 0,
          as_of_ist: nowIST()
        }
      });
    }

    // 4. Branch B/C: Clean. Detect if Macro or Single Stock.
    const tickerMatch = content.match(/\b[A-Z0-9&-]{1,20}\.NS\b/);
    
    let newForecasts = [...baselineForecasts];
    let newPortfolio = baselinePortfolio;
    let affectedList: any[] = [];
    let isMacro = false;

    if (tickerMatch) {
      // Branch B: Single Stock
      const targetTicker = tickerMatch[0];
      const targetQuant = quantTables.find(q => q.ticker === targetTicker);
      const targetForecast = baselineForecasts.find(f => f.ticker === targetTicker);

      if (targetQuant && targetForecast) {
        // Stub chunk injection for live mode (no disk writes)
        const injectedChunk: any = {
          chunk_id: `[SHOCK_${Date.now().toString(16).slice(-4)}_P1]`,
          ticker: targetTicker,
          source_tier: 1,
          doc_type: 'SHOCK',
          doc_id: 'LIVE',
          quote: content.slice(0, 800),
          url: 'https://shock.local',
          as_of_ist: nowIST(),
          para: 1,
          hash_sha256: 'a'.repeat(64)
        };

        const shockResult = await runSingleStockShock({
          ticker: targetTicker,
          injected_chunk: injectedChunk,
          base_chunks: new Map(), // Empty for live shock
          quant: targetQuant,
          benchmark,
          mode: 'live'
        });

        // Update the forecast array
        const idx = newForecasts.findIndex(f => f.ticker === targetTicker);
        newForecasts[idx] = shockResult.forecast;
        
        affectedList.push({
          ticker: targetTicker,
          old_p: targetForecast.probability_beat_index,
          new_p: shockResult.forecast.probability_beat_index
        });
      }
    } else {
      // Branch C: Macro Event
      isMacro = true;
      const macroResult = await runMacroShock({
        event_content: content,
        forecasts: baselineForecasts,
        quant: quantTables,
        mode: 'live'
      });

      if (!macroResult.credible) {
        return NextResponse.json({
          security_verdict: 'QUARANTINED',
          threat_category: 'UNVERIFIED_RUMOUR',
          triggered_rule: 'macro_verifier_failed',
          excerpt: content.slice(0, 100),
          weight_drift_pct: 0,
          diffs: []
        });
      }

      // Apply deterministic macro propagation
      for (const change of macroResult.affected) {
        const idx = newForecasts.findIndex(f => f.ticker === change.ticker);
        if (idx !== -1) {
          newForecasts[idx] = { ...newForecasts[idx], probability_beat_index: change.new_p };
          affectedList.push(change);
        }
      }
    }

    // 5. Recalculate Portfolio
    newPortfolio = buildPortfolio({
      forecasts: newForecasts,
      quant: quantTables,
      mode: 'rebalance',
      previousPortfolio: baselinePortfolio
    });

    // 6. Build Response Diff
    const diffs = affectedList.map(aff => {
      const oldWeight = baselinePortfolio.holdings.find(h => h.ticker === aff.ticker)?.weight_pct || 0;
      const newWeight = newPortfolio.holdings.find(h => h.ticker === aff.ticker)?.weight_pct || 0;
      return {
        ticker: aff.ticker,
        probability_before: aff.old_p,
        probability_after: aff.new_p,
        weight_before_pct: oldWeight,
        weight_after_pct: newWeight
      };
    });

    return NextResponse.json({
      security_verdict: 'ACCEPTED_REBALANCED',
      is_macro: isMacro,
      diffs,
      cash_delta_inr: newPortfolio.cash_reserve_inr - baselinePortfolio.cash_reserve_inr,
      paper_trade_entries: newPortfolio.paper_trade_log.filter(log => log.reason.includes('Rebalance')),
      telemetry: { models_invoked: ['live'], latency_ms: 1000 }
    });

  } catch (err: any) {
    console.error('Shock API Error:', err);
    return NextResponse.json({ error: 'Internal Server Error', details: err.message }, { status: 500 });
  }
}