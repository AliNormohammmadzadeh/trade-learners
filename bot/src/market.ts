import { parseKlines } from "../../lib/marketData";
import type { Candle } from "./types";

const VISION = "https://data-api.binance.vision";
const OKX = "https://www.okx.com";

export const BAR_SECONDS = {
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
} as const;

export type BarInterval = keyof typeof BAR_SECONDS;

const OKX_BAR: Record<BarInterval, string> = {
  "15m": "15m",
  "1h": "1H",
  "4h": "4H",
};

export function closedAsOf(candles: Candle[], barSeconds: number, nowSec: number): Candle[] {
  return candles.filter((candle) => candle.time + barSeconds <= nowSec);
}

export function okxInstId(symbol: string): string {
  if (!symbol.endsWith("USDT")) throw new Error(`${symbol} is not a USDT pair`);
  return `${symbol.slice(0, -4)}-USDT`;
}

export function parseOkxRows(raw: unknown): Candle[] {
  if (!Array.isArray(raw)) return [];
  const candles: Candle[] = [];
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const time = Math.floor(Number(row[0]) / 1000);
    const open = Number(row[1]);
    const high = Number(row[2]);
    const low = Number(row[3]);
    const close = Number(row[4]);
    const volume = Number(row[5]);
    if (![time, open, high, low, close].every(Number.isFinite)) continue;
    candles.push({ time, open, high, low, close, volume: Number.isFinite(volume) ? volume : 0 });
  }
  candles.sort((a, b) => a.time - b.time);
  return candles.filter((candle, index) => index === 0 || candle.time !== candles[index - 1].time);
}

function dedupe(candles: Candle[]): Candle[] {
  const sorted = [...candles].sort((a, b) => a.time - b.time);
  return sorted.filter((candle, index) => index === 0 || candle.time !== sorted[index - 1].time);
}

async function fetchJson(url: string): Promise<unknown> {
  let last: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "trade-learners-paper-bot" },
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      last = error instanceof Error ? error : new Error("request failed");
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  throw last ?? new Error("request failed");
}

async function fetchVision(symbol: string, interval: BarInterval, limit: number): Promise<Candle[]> {
  const batches: Candle[][] = [];
  let endTime = Date.now();
  let remaining = limit;
  while (remaining > 0) {
    const batchSize = Math.min(1000, remaining);
    const url = `${VISION}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${batchSize}&endTime=${endTime}`;
    const candles = parseKlines(await fetchJson(url));
    if (!candles.length) break;
    batches.push(candles);
    remaining -= candles.length;
    const oldest = candles[0].time * 1000;
    if (!(oldest < endTime)) break;
    endTime = oldest - 1;
    if (candles.length < batchSize) break;
  }
  return dedupe(batches.flat()).slice(-limit);
}

async function fetchOkx(symbol: string, interval: BarInterval, limit: number): Promise<Candle[]> {
  const pages: Candle[][] = [];
  let after: string | undefined;
  let remaining = limit;
  while (remaining > 0) {
    const batchSize = Math.min(300, remaining);
    const params = new URLSearchParams({
      instId: okxInstId(symbol),
      bar: OKX_BAR[interval],
      limit: String(batchSize),
    });
    if (after) params.set("after", after);
    const body = await fetchJson(`${OKX}/api/v5/market/candles?${params}`);
    if (!body || typeof body !== "object" || (body as { code?: string }).code !== "0") {
      throw new Error("OKX rejected the candle request");
    }
    const candles = parseOkxRows((body as { data?: unknown }).data);
    if (!candles.length) break;
    pages.push(candles);
    remaining -= candles.length;
    const oldestMs = String(candles[0].time * 1000);
    if (after === oldestMs) break;
    after = oldestMs;
    if (candles.length < batchSize) break;
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  return dedupe(pages.flat()).slice(-limit);
}

/**
 * Public candles only. api.binance.com returns HTTP 451 from US GitHub runners,
 * so the first source is data-api.binance.vision and OKX is the backup.
 */
export async function fetchCandles(symbol: string, interval: BarInterval, limit: number): Promise<{ candles: Candle[]; source: string }> {
  try {
    const candles = await fetchVision(symbol, interval, limit);
    if (candles.length < Math.min(limit, 30)) throw new Error("Binance Vision returned too little history");
    return { candles, source: "binance-vision" };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "vision failed";
    console.error(`[market] ${symbol} ${interval}: Binance Vision failed (${reason}). Trying OKX.`);
    const candles = await fetchOkx(symbol, interval, limit);
    if (candles.length < Math.min(limit, 30)) throw new Error(`${symbol} ${interval}: no usable candles from Binance Vision or OKX`);
    return { candles, source: "okx" };
  }
}

export async function mapPool<T, U>(items: readonly T[], limit: number, fn: (item: T) => Promise<U>): Promise<U[]> {
  const out: U[] = new Array(items.length);
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await fn(items[index]);
    }
  }
  const workers = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return out;
}
