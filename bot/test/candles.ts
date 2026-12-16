import type { Book, Candle } from "../src/types";

export function trendCandles(startPrice: number, count: number, step: number, drift: number, startTime = 1_700_000_000): Candle[] {
  const out: Candle[] = [];
  let price = startPrice;
  for (let i = 0; i < count; i++) {
    const open = price;
    price *= 1 + drift;
    const close = price;
    out.push({
      time: startTime + i * step,
      open,
      high: Math.max(open, close) * 1.001,
      low: Math.min(open, close) * 0.999,
      close,
      volume: 100,
    });
  }
  return out;
}

export function resample(candles: Candle[], factor: number): Candle[] {
  const out: Candle[] = [];
  for (let i = 0; i + factor <= candles.length; i += factor) {
    const slice = candles.slice(i, i + factor);
    let high = slice[0].high;
    let low = slice[0].low;
    let volume = 0;
    for (const candle of slice) {
      if (candle.high > high) high = candle.high;
      if (candle.low < low) low = candle.low;
      volume += candle.volume;
    }
    out.push({
      time: slice[0].time,
      open: slice[0].open,
      high,
      low,
      close: slice[slice.length - 1].close,
      volume,
    });
  }
  return out;
}

/** One 15m path, folded into 1h and 4h so the price agrees across timeframes. */
export function bookFrom15m(candles: Candle[]): Book {
  return {
    m15: candles,
    h1: resample(candles, 4),
    h4: resample(candles, 16),
  };
}
