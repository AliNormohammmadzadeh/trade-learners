import { getMarket, MARKETS } from "./markets";
import type { Candle, Interval, Quote } from "./types";

const REST_HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"];
const WS_HOSTS = ["wss://data-stream.binance.vision/ws", "wss://stream.binance.com:9443/ws"];

export function restHostLabel(host: string): string {
  return host.includes("vision") ? "Binance market data" : "Binance";
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (response.status === 429 || response.status === 418) {
    throw new Error("The data source is rate limiting requests. Try again in a moment.");
  }
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export function parseKlines(raw: unknown): Candle[] {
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

export async function fetchKlines(
  symbol: string,
  interval: Interval,
  signal?: AbortSignal,
  limit = 500,
): Promise<{ candles: Candle[]; source: string }> {
  let lastError: Error | null = null;
  for (const host of REST_HOSTS) {
    try {
      const url = `${host}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${limit}`;
      const raw = await fetchJson(url, signal);
      const candles = parseKlines(raw);
      if (!candles.length) throw new Error("No candles returned");
      return { candles, source: restHostLabel(host) };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      lastError = error instanceof Error ? error : new Error("Could not reach the exchange");
    }
  }
  try {
    return await fetchCoinGeckoOhlc(symbol, interval, signal);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw lastError ?? (error instanceof Error ? error : new Error("No market data"));
  }
}

function geckoDays(interval: Interval): string {
  if (interval === "1w") return "365";
  if (interval === "1d") return "180";
  if (interval === "4h") return "90";
  return "1";
}

async function fetchCoinGeckoOhlc(
  symbol: string,
  interval: Interval,
  signal?: AbortSignal,
): Promise<{ candles: Candle[]; source: string }> {
  const market = getMarket(symbol);
  if (!market) throw new Error("Unknown market");
  const url = `https://api.coingecko.com/api/v3/coins/${market.coingeckoId}/ohlc?vs_currency=usd&days=${geckoDays(interval)}`;
  const raw = await fetchJson(url, signal);
  if (!Array.isArray(raw)) throw new Error("Unexpected fallback payload");
  const candles: Candle[] = raw
    .map((row) => {
      if (!Array.isArray(row) || row.length < 5) return null;
      return {
        time: Math.floor(Number(row[0]) / 1000),
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
        volume: 0,
      };
    })
    .filter((candle): candle is Candle => candle != null && [candle.open, candle.high, candle.low, candle.close].every(Number.isFinite));
  if (!candles.length) throw new Error("Fallback returned no candles");
  return {
    candles,
    source: "CoinGecko (limited candle size)",
  };
}

type TickerRow = {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
  openPrice: string;
};

export async function fetchTickers(signal?: AbortSignal): Promise<{ quotes: Record<string, Quote>; source: string }> {
  const symbols = MARKETS.map((m) => m.symbol);
  let lastError: Error | null = null;
  const encoded = encodeURIComponent(JSON.stringify(symbols));
  for (const host of REST_HOSTS) {
    try {
      const raw = await fetchJson(`${host}/api/v3/ticker/24hr?symbols=${encoded}`, signal);
      if (!Array.isArray(raw)) throw new Error("Unexpected ticker payload");
      const quotes: Record<string, Quote> = {};
      for (const row of raw as TickerRow[]) {
        quotes[row.symbol] = {
          symbol: row.symbol,
          price: Number(row.lastPrice),
          changePercent: Number(row.priceChangePercent),
          high: Number(row.highPrice),
          low: Number(row.lowPrice),
          volumeQuote: Number(row.quoteVolume),
          open: Number(row.openPrice),
        };
      }
      if (!Object.keys(quotes).length) throw new Error("No tickers");
      return { quotes, source: restHostLabel(host) };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      lastError = error instanceof Error ? error : new Error("Ticker request failed");
    }
  }
  try {
    return await fetchCoinGeckoTickers(signal);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw lastError ?? (error instanceof Error ? error : new Error("No ticker data"));
  }
}

async function fetchCoinGeckoTickers(signal?: AbortSignal): Promise<{ quotes: Record<string, Quote>; source: string }> {
  const ids = MARKETS.map((m) => m.coingeckoId).join(",");
  const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&sparkline=true&price_change_percentage=24h`;
  const raw = await fetchJson(url, signal);
  if (!Array.isArray(raw)) throw new Error("Unexpected fallback tickers");
  const byId = new Map(MARKETS.map((m) => [m.coingeckoId, m]));
  const quotes: Record<string, Quote> = {};
  for (const row of raw as Array<Record<string, unknown>>) {
    const market = byId.get(String(row.id));
    if (!market) continue;
    const price = Number(row.current_price);
    const change = Number(row.price_change_percentage_24h);
    quotes[market.symbol] = {
      symbol: market.symbol,
      price,
      changePercent: Number.isFinite(change) ? change : 0,
      high: Number(row.high_24h),
      low: Number(row.low_24h),
      volumeQuote: Number(row.total_volume),
      open: price / (1 + (Number.isFinite(change) ? change : 0) / 100),
    };
  }
  if (!Object.keys(quotes).length) throw new Error("Fallback tickers were empty");
  return { quotes, source: "CoinGecko" };
}

export async function fetchSparklines(signal?: AbortSignal): Promise<Record<string, number[]>> {
  const out: Record<string, number[]> = {};
  const queue = [...MARKETS];
  const workers = Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const market = queue.shift();
      if (!market) return;
      for (const host of REST_HOSTS) {
        try {
          const raw = await fetchJson(
            `${host}/api/v3/klines?symbol=${market.symbol}&interval=1h&limit=24`,
            signal,
          );
          const candles = parseKlines(raw);
          if (candles.length) {
            out[market.symbol] = candles.map((c) => c.close);
            break;
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
    }
  });
  await Promise.all(workers);
  return out;
}

export function tickerSocketUrl(symbols: string[], hostIndex: number): string {
  const host = WS_HOSTS[Math.min(hostIndex, WS_HOSTS.length - 1)];
  if (symbols.length === 1) return `${host}/${symbols[0].toLowerCase()}@miniTicker`;
  const streams = symbols.map((s) => `${s.toLowerCase()}@miniTicker`).join("/");
  return host.replace(/\/ws$/, "/stream") + `?streams=${streams}`;
}

export function klineSocketUrl(symbol: string, interval: Interval, hostIndex: number): string {
  const host = WS_HOSTS[Math.min(hostIndex, WS_HOSTS.length - 1)];
  return `${host}/${symbol.toLowerCase()}@kline_${interval}`;
}

export function quoteFromMiniTicker(data: {
  s?: string;
  c?: string;
  o?: string;
  h?: string;
  l?: string;
  q?: string;
}): Quote | null {
  if (!data.s || !data.c || !data.o) return null;
  const price = Number(data.c);
  const open = Number(data.o);
  if (!Number.isFinite(price) || !Number.isFinite(open) || open === 0) return null;
  return {
    symbol: data.s,
    price,
    open,
    changePercent: ((price - open) / open) * 100,
    high: Number(data.h),
    low: Number(data.l),
    volumeQuote: Number(data.q),
  };
}

export function candleFromKline(k: {
  t?: number;
  o?: string;
  h?: string;
  l?: string;
  c?: string;
  v?: string;
}): Candle | null {
  if (!k.t || !k.o || !k.h || !k.l || !k.c) return null;
  const candle: Candle = {
    time: Math.floor(k.t / 1000),
    open: Number(k.o),
    high: Number(k.h),
    low: Number(k.l),
    close: Number(k.c),
    volume: Number(k.v ?? 0),
  };
  if (![candle.open, candle.high, candle.low, candle.close].every(Number.isFinite)) return null;
  return candle;
}

export function mergeCandle(candles: Candle[], next: Candle): Candle[] {
  if (!candles.length) return [next];
  const last = candles[candles.length - 1];
  if (next.time === last.time) {
    const copy = candles.slice();
    copy[copy.length - 1] = next;
    return copy;
  }
  if (next.time > last.time) return [...candles, next];
  return candles;
}
