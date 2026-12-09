import fs from 'node:fs';
import path from 'node:path';
import Parser from 'rss-parser';
import YahooFinance from 'yahoo-finance2';
import { BENCHMARK_TICKER, IMMUTABLE_RSS_FEEDS, WATCHLIST } from '../src/lib/watchlist';

function loadLocalEnv(): void {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
}

// v3: default export is a class â€” must instantiate
const yf = new (YahooFinance as any)({
  suppressNotices: ['yahooSurvey'],
  fetchOptions: {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      Accept: 'application/json,text/plain,*/*',
    },
  },
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const NIM_BASE_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NIM_MODELS = [
  { role: 'Sanitizer / Fast Macro', id: 'nvidia/nemotron-3.5-bolt-e4b', timeoutMs: 12000 },
  { role: 'Debate (Bull/Bear/Auditor)', id: 'nvidia/nemotron-3.5-lightning-30b-a3b', timeoutMs: 15000 },
  { role: 'Chief Judge (live + offline)', id: 'nvidia/nemotron-3-ultra-550b-a55b', timeoutMs: 40000 },
] as const;

function isTransientYahooError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    msg.includes('429') ||
    lower.includes('too many requests') ||
    lower.includes('redis') ||
    lower.includes('timeseries') ||
    lower.includes('error occurred while retrieving') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('socket hang up') ||
    lower.includes('timeout')
  );
}

async function fetchChartWithRetry(symbol: string, period1: Date, period2: Date): Promise<any> {
  let lastErr: any = null;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await yf.chart(symbol, { period1, period2, interval: '1d' });
    } catch (err: any) {
      lastErr = err;
      const msg = String(err?.message ?? err ?? '');
      if (!isTransientYahooError(msg)) throw err;
      const wait = 1200 * attempt + Math.floor(Math.random() * 600);
      console.log(`     retry ${symbol} attempt ${attempt}/5 in ${wait}ms (${msg.slice(0, 60)})`);
      await sleep(wait);
    }
  }
  throw lastErr;
}

async function testYahooTickers(): Promise<boolean> {
  console.log('\n[1/3] Testing Yahoo Finance 1Y adjclose continuity (v3 + pacing + backoff)...');
  const symbols = [BENCHMARK_TICKER, ...WATCHLIST.map((w) => w.ticker)];
  const period2 = new Date();
  const period1 = new Date(period2.getTime() - 370 * 24 * 60 * 60 * 1000);
  let allPassed = true;
  for (const symbol of symbols) {
    const start = Date.now();
    try {
      const chart = await fetchChartWithRetry(symbol, period1, period2);
      const quotes = (chart?.quotes ?? []).filter(
        (q: any) => typeof q.adjclose === 'number' && Number.isFinite(q.adjclose) && q.adjclose > 0
      );
      if (quotes.length < 200) {
        console.log(`  FAIL  ${symbol.padEnd(15)} only ${quotes.length} adjclose bars (${Date.now() - start}ms)`);
        allPassed = false;
      } else {
        const latest = quotes[quotes.length - 1];
        const dateStr = new Date(latest.date).toISOString().slice(0, 10);
        console.log(
          `  PASS  ${symbol.padEnd(15)} bars=${String(quotes.length).padEnd(4)} last=${Number(latest.adjclose).toFixed(2).padStart(9)} (${dateStr}) ${Date.now() - start}ms`
        );
      }
    } catch (err: any) {
      console.log(`  FAIL  ${symbol.padEnd(15)} ${err?.message ?? String(err)}`);
      allPassed = false;
    }
    // conservative pacing â€” 350ms between tickers avoids burst 429
    await sleep(350);
  }
  return allPassed;
}

async function testRssFeeds(): Promise<boolean> {
  console.log('\n[2/3] Testing Immutable RSS Allowlist (3s per-feed timeout)...');
  const parser = new Parser();
  let okCount = 0;
  const results = await Promise.allSettled(
    IMMUTABLE_RSS_FEEDS.map(async (feed) => {
      const start = Date.now();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      try {
        const res = await fetch(feed.url, {
          signal: ctrl.signal,
          headers: { 'User-Agent': 'ThesisGuard/1.0 (Educational Research Desk)' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const xml = await res.text();
        const parsed = await parser.parseString(xml);
        return { count: parsed.items?.length ?? 0, ms: Date.now() - start };
      } finally {
        clearTimeout(timer);
      }
    })
  );
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const feed = IMMUTABLE_RSS_FEEDS[i];
    if (r.status === 'fulfilled' && r.value.count > 0) {
      okCount++;
      console.log(`  PASS  ${feed.id.padEnd(18)} items=${String(r.value.count).padEnd(4)} ${r.value.ms}ms`);
    } else {
      const reason = r.status === 'rejected' ? (r.reason?.message ?? String(r.reason)) : '0 items';
      console.log(`  WARN  ${feed.id.padEnd(18)} ${reason}`);
    }
  }
  return okCount >= 2;
}

async function testNimModels(): Promise<boolean> {
  console.log('\n[3/3] Testing NVIDIA NIM Free-Tier Model IDs...');
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey || apiKey.includes('replace-with')) {
    console.log('  FAIL  NVIDIA_API_KEY missing in .env.local');
    return false;
  }
  let allPassed = true;
  for (const model of NIM_MODELS) {
    const start = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), model.timeoutMs);
    try {
      const res = await fetch(NIM_BASE_URL, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: model.id,
          temperature: 0,
          max_tokens: 200,
          messages: [
            { role: 'system', content: 'You must reply with a single JSON object only. No prose, no markdown.' },
            { role: 'user', content: 'Return exactly: {"ok": true}' },
          ],
        }),
      });
      const text = await res.text();
      if (!res.ok) {
        console.log(`  FAIL  ${model.id.padEnd(42)} HTTP ${res.status} â€” ${text.slice(0, 120)}`);
        allPassed = false;
      } else {
        const json = JSON.parse(text);
        const content = String(json?.choices?.[0]?.message?.content ?? '').replace(/\s+/g, ' ').slice(0, 60);
        console.log(`  PASS  ${model.id.padEnd(42)} ${Date.now() - start}ms | ${content}`);
      }
    } catch (err: any) {
      console.log(`  FAIL  ${model.id.padEnd(42)} ${err?.message ?? String(err)}`);
      allPassed = false;
    } finally {
      clearTimeout(timer);
    }
  }
  return allPassed;
}

async function main(): Promise<void> {
  loadLocalEnv();
  const yahooOk = await testYahooTickers();
  const rssOk = await testRssFeeds();
  const nimOk = await testNimModels();
  console.log('\n--- SMOKE TEST SUMMARY ---');
  console.log(`Yahoo Finance (12 .NS + ^NSEI): ${yahooOk ? 'PASS' : 'FAIL'}`);
  console.log(`RSS Feeds (>= 2 active):        ${rssOk ? 'PASS' : 'FAIL'}`);
  console.log(`NVIDIA NIM (3 models):          ${nimOk ? 'PASS' : 'FAIL'}`);
  if (!yahooOk || !rssOk || !nimOk) process.exit(1);
}

main();