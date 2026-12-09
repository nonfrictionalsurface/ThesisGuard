import fs from 'fs';
import path from 'path';
import { Chunk, ChunkSchema } from './schemas';
import { WATCHLIST_TICKERS } from './watchlist';

export function loadChunks(ticker: string): Map<string, Chunk> {
  const map = new Map<string, Chunk>();
  if (!WATCHLIST_TICKERS.has(ticker)) return map;
  
  const file = path.join(process.cwd(), 'data', 'processed', 'chunks', `${ticker}.json`);
  if (!fs.existsSync(file)) return map;

  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data.chunks && Array.isArray(data.chunks)) {
      for (const c of data.chunks) {
        const parsed = ChunkSchema.safeParse(c);
        if (parsed.success) map.set(parsed.data.chunk_id, parsed.data);
      }
    }
  } catch (err) {
    console.error(`Failed to load chunks for ${ticker}:`, err);
  }
  return map;
}