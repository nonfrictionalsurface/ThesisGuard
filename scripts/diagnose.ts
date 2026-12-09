import fs from 'node:fs';
import path from 'node:path';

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

// IDs verified against /v1/models on the user's account (accessible-models.txt)
const MODELS = [
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'mistralai/mistral-large-4-1t-a52b',
  'nvidia/nemotron-3-ultra-550b-a55b',
  'z-ai/glm-5.3-flash',
  'nvidia/nemotron-3.5-bolt-e4b',
];

async function probe(id: string, apiKey: string): Promise<void> {
  const start = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: id,
        temperature: 0,
        max_tokens: 500,
        messages: [
          { role: 'system', content: 'You must reply with a single JSON object only. No prose, no markdown.' },
          { role: 'user', content: 'Return exactly: {"ok": true, "word": "ping"}' },
        ],
      }),
    });
    const text = await res.text();
    const ms = Date.now() - start;
    if (!res.ok) {
      console.log(`FAIL  ${id.padEnd(42)} HTTP ${res.status}  ${text.slice(0, 150)}`);
      return;
    }
    const json = JSON.parse(text);
    const choice = json?.choices?.[0];
    const msg = choice?.message ?? {};
    const content = String(msg.content ?? '').trim();
    const reasoning = String(msg.reasoning_content ?? '').trim();
    const finish = String(choice?.finish_reason ?? '?');

    const shown = content || reasoning;
    const snippet = shown.replace(/\s+/g, ' ').slice(0, 70);
    const isJson = /^\s*\{/.test(content);
    const hasReasoning = reasoning.length > 0;

    console.log(
      `PASS  ${id.padEnd(42)} ${String(ms).padStart(6)}ms  json=${isJson ? 'yes' : 'NO '}  finish=${finish.padEnd(8)}  reasoning=${hasReasoning ? 'yes' : 'no '}  "${snippet}"`
    );
  } catch (err: any) {
    console.log(`FAIL  ${id.padEnd(42)} ${err?.name ?? ''} ${err?.message ?? String(err)}`);
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  loadLocalEnv();
  const key = process.env.NVIDIA_API_KEY;
  if (!key || key.includes('replace-with')) {
    console.log('NVIDIA_API_KEY missing in .env.local');
    process.exit(1);
  }
  console.log(`Probing ${MODELS.length} NIM models (max_tokens=500)...\n`);
  for (const id of MODELS) await probe(id, key);
}

main();