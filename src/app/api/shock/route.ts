import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { ShockRequestSchema, Forecast, Portfolio, QuantTable, Citation } from '@/lib/schemas';
import { sanitize } from '@/lib/sanitizer';
import { makeAmbiguousClassifier } from '@/lib/nim';
import { runMacroShock, runSingleStockShock } from '@/lib/agents';
import { buildPortfolio } from '@/lib/portfolio';
import { loadChunks } from '@/lib/storage';
import { currentMarketStatus, nowIST } from '@/lib/time';

export const runtime = 'nodejs';
export const maxDuration = 60;

function loadJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'processed', rel), 'utf8')) as T;
}

export async function POST(req: NextRequest) {
  const start = Date.now();
  try {
    const origin = req.headers.get('origin');
    const host = req.headers.get('host');
    if (origin && host) {
      try {
        if (new URL(origin).host !== host) {
          return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 });
        }
      } catch {
        return NextResponse.json({ error: 'Invalid origin header' }, { status: 403 });
      }
    }

    const rawText = await req.text();
    if (Buffer.byteLength(rawText, 'utf8') > 25000) {
      return NextResponse.json({ error: 'Payload exceeds 25 KB limit' }, { status: 413 });
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parseResult = ShockRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json({ error: 'Invalid payload', details: parseResult.error.issues }, { status: 400 });
    }

    const { content, target_ticker } = parseResult.data;
    const sanitization = await sanitize(content, {
      classifier: makeAmbiguousClassifier({ mode: 'live' }),
      classifier_timeout_ms: 2500,
    });

    const baselineFile = loadJson<{ benchmark?: any; forecasts: Forecast[] }>('forecasts.json');
    const baselineForecasts = baselineFile.forecasts;
    const baselinePortfolio = loadJson<Portfolio>('portfolio.json');

    const quantTables: QuantTable[] = baselineForecasts.map((f) => ({
      ticker: f.ticker,
      sector: f.sector,
      as_of_ist: f.as_of_ist,
      market_status: f.market_status,
      last_price_inr: baselinePortfolio.holdings.find((h) => h.ticker === f.ticker)?.price_inr || 100,
      return_1y_pct: 0,
      return_4w_pct: 0,
      return_12w_pct: 0,
      volatility_annualized_pct: 20,
      beta_vs_nsei: 1,
      sharpe_1y: 0,
      max_drawdown_1y_pct: -10,
      quant_prior: f.quant_prior,
    }));

    const benchmark = baselineFile.benchmark ?? {
      ticker: '^NSEI' as const,
      as_of_ist: nowIST(),
      market_status: currentMarketStatus(),
      last_price: 25963.35,
      return_1y_pct: 0,
      volatility_annualized_pct: 15,
    };

    const stamp = nowIST();
    const usedStage2b = sanitization.detection_stage === 2.5;

    // Branch A: Quarantined
    if (!sanitization.clean) {
      return NextResponse.json({
        security_verdict: 'QUARANTINED',
        threat_category: sanitization.threat_category,
        triggered_rule: sanitization.triggered_rule,
        excerpt: sanitization.excerpt,
        weight_drift_pct: 0,
        diffs: [],
        cash_delta_inr: 0,
        cash_before_pct: baselinePortfolio.cash_reserve_pct,
        cash_after_pct: baselinePortfolio.cash_reserve_pct,
        paper_trade_entries: [],
        citations: [],
        as_of_ist: stamp,
        quarantine_entry: {
          item_id: 'Q-LIVE-' + Date.now().toString(36).toUpperCase().slice(-4),
          classified_tier: sanitization.classified_tier,
          threat_category: sanitization.threat_category,
          triggered_rule: sanitization.triggered_rule,
          excerpt: sanitization.excerpt,
          weight_drift_pct: 0,
          as_of_ist: stamp,
        },
        telemetry: {
          models_invoked: usedStage2b ? ['nvidia/nemotron-3.5-bolt-e4b'] : [],
          api_calls: usedStage2b ? 1 : 0,
          latency_ms: Date.now() - start,
          fallback_triggered: false,
          data_mode: currentMarketStatus(),
          estimated_cost_usd: 0,
        },
      });
    }

    // Branch B / C: Clean
    const tickerMatch = content.match(/\b[A-Z0-9&-]{1,20}\.NS\b/);
    const resolvedTicker = target_ticker || tickerMatch?.[0] || null;
    const newForecasts = [...baselineForecasts];
    const affectedList: Array<{ ticker: string; old_p: number; new_p: number }> = [];
    const shockCitations: Citation[] = [];
    let isMacro = false;
    let apiCalls = usedStage2b ? 1 : 0;
    const modelsSet = new Set<string>(usedStage2b ? ['nvidia/nemotron-3.5-bolt-e4b'] : []);
    let fallbackTriggered = false;
    const shockId = '[SHOCK_' + Date.now().toString(16).slice(-4) + '_P1]';

    if (resolvedTicker) {
      const targetQuant = quantTables.find((q) => q.ticker === resolvedTicker);
      const targetForecast = baselineForecasts.find((f) => f.ticker === resolvedTicker);

      if (targetQuant && targetForecast) {
        const injectedChunk: any = {
          chunk_id: shockId,
          ticker: resolvedTicker,
          source_tier: sanitization.classified_tier === 1 ? 1 : 3,
          doc_type: 'SHOCK',
          doc_id: 'LIVE',
          quote: sanitization.content.slice(0, 800),
          url: 'https://www.nseindia.com/',
          as_of_ist: stamp,
          para: 1,
          hash_sha256: 'a'.repeat(64),
        };

        const baseChunks = loadChunks(resolvedTicker);
        const shockResult = await runSingleStockShock({
          ticker: resolvedTicker,
          injected_chunk: injectedChunk,
          base_chunks: baseChunks,
          quant: targetQuant,
          benchmark,
          mode: 'live',
        });

        for (const m of shockResult.telemetry.models_invoked) modelsSet.add(m);
        apiCalls += shockResult.telemetry.api_calls;
        if (shockResult.telemetry.fallback_triggered) fallbackTriggered = true;

        const idx = newForecasts.findIndex((f) => f.ticker === resolvedTicker);
        newForecasts[idx] = shockResult.forecast;
        affectedList.push({
          ticker: resolvedTicker,
          old_p: targetForecast.probability_beat_index,
          new_p: shockResult.forecast.probability_beat_index,
        });
        shockCitations.push({
          ref_id: shockId,
          quote: sanitization.content.slice(0, 240),
          source_tier: sanitization.classified_tier === 1 ? 1 : 3,
          as_of_ist: stamp,
          url: 'https://www.nseindia.com/',
        });
      }
    } else {
      isMacro = true;
      const macroResult = await runMacroShock({
        event_content: sanitization.content,
        forecasts: baselineForecasts,
        quant: quantTables,
        mode: 'live',
      });

      for (const m of macroResult.telemetry.models_invoked) modelsSet.add(m);
      apiCalls += macroResult.telemetry.api_calls;
      if (macroResult.telemetry.fallback_triggered) fallbackTriggered = true;

      if (!macroResult.credible) {
        return NextResponse.json({
          security_verdict: 'QUARANTINED',
          threat_category: 'UNVERIFIED_RUMOUR',
          triggered_rule: 'macro_verifier_failed',
          excerpt: sanitization.content.slice(0, 140),
          weight_drift_pct: 0,
          diffs: [],
          cash_delta_inr: 0,
          cash_before_pct: baselinePortfolio.cash_reserve_pct,
          cash_after_pct: baselinePortfolio.cash_reserve_pct,
          paper_trade_entries: [],
          citations: [],
          as_of_ist: stamp,
          quarantine_entry: {
            item_id: 'Q-LIVE-' + Date.now().toString(36).toUpperCase().slice(-4),
            classified_tier: 4,
            threat_category: 'UNVERIFIED_RUMOUR',
            triggered_rule: 'macro_verifier_failed',
            excerpt: sanitization.content.slice(0, 140),
            weight_drift_pct: 0,
            as_of_ist: stamp,
          },
          telemetry: {
            models_invoked: Array.from(modelsSet),
            api_calls: apiCalls,
            latency_ms: Date.now() - start,
            fallback_triggered: fallbackTriggered,
            data_mode: currentMarketStatus(),
            estimated_cost_usd: 0,
          },
        });
      }

      for (const change of macroResult.affected) {
        const idx = newForecasts.findIndex((f) => f.ticker === change.ticker);
        if (idx !== -1) {
          newForecasts[idx] = { ...newForecasts[idx], probability_beat_index: change.new_p };
          affectedList.push(change);
        }
      }
      shockCitations.push({
        ref_id: shockId,
        quote: sanitization.content.slice(0, 240),
        source_tier: 1,
        as_of_ist: stamp,
        url: 'https://rbi.org.in/pressreleases_rss.xml',
      });
    }

    const newPortfolio = buildPortfolio({
      forecasts: newForecasts,
      quant: quantTables,
      mode: 'rebalance',
      previousPortfolio: baselinePortfolio,
    });

    const diffs = affectedList.map((aff) => {
      const oldWeight = baselinePortfolio.holdings.find((h) => h.ticker === aff.ticker)?.weight_pct || 0;
      const newWeight = newPortfolio.holdings.find((h) => h.ticker === aff.ticker)?.weight_pct || 0;
      return {
        ticker: aff.ticker,
        probability_before: aff.old_p,
        probability_after: aff.new_p,
        weight_before_pct: oldWeight,
        weight_after_pct: newWeight,
      };
    });

    return NextResponse.json({
      security_verdict: 'ACCEPTED_REBALANCED',
      is_macro: isMacro,
      diffs,
      cash_delta_inr: Number((newPortfolio.cash_reserve_inr - baselinePortfolio.cash_reserve_inr).toFixed(2)),
      cash_before_pct: baselinePortfolio.cash_reserve_pct,
      cash_after_pct: newPortfolio.cash_reserve_pct,
      paper_trade_entries: newPortfolio.paper_trade_log.filter((log) => log.action !== 'HOLD'),
      citations: shockCitations,
      as_of_ist: stamp,
      telemetry: {
        models_invoked: Array.from(modelsSet),
        api_calls: apiCalls,
        latency_ms: Date.now() - start,
        fallback_triggered: fallbackTriggered,
        data_mode: currentMarketStatus(),
        estimated_cost_usd: 0,
      },
    });
  } catch (err: any) {
    console.error('Shock API Error:', err);
    return NextResponse.json({ error: 'Internal Server Error', details: err.message }, { status: 500 });
  }
}