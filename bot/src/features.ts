import { computeIndicators, defaultIndicators } from "../../lib/indicators";
import { detectPatterns } from "../../lib/patterns";
import type { Candle, IndicatorSettings, Interval } from "../../lib/types";
import { mean, pearson } from "./math";
import type { Book, DetectedPattern, Features, MarketView, TrendBias } from "./types";

const patternCache = new Map<string, DetectedPattern[]>();

function settingsFor(options: {
  emaFast?: number;
  emaSlow?: number;
  rsi?: boolean;
  macd?: boolean;
  bb?: boolean;
  atr?: boolean;
}): IndicatorSettings {
  const settings = defaultIndicators();
  if (options.emaFast) {
    settings.emaFast.enabled = true;
    settings.emaFast.period = options.emaFast;
  }
  if (options.emaSlow) {
    settings.emaSlow.enabled = true;
    settings.emaSlow.period = options.emaSlow;
  }
  settings.rsi.enabled = Boolean(options.rsi);
  settings.macd.enabled = Boolean(options.macd);
  settings.bb.enabled = Boolean(options.bb);
  settings.atr.enabled = Boolean(options.atr);
  return settings;
}

function lastValue(points: { value: number }[]): number | null {
  const value = points[points.length - 1]?.value;
  return value != null && Number.isFinite(value) ? value : null;
}

function prevValue(points: { value: number }[]): number | null {
  const value = points[points.length - 2]?.value;
  return value != null && Number.isFinite(value) ? value : null;
}

function change(candles: Candle[], barsBack: number): number {
  if (candles.length <= barsBack) return 0;
  const prev = candles[candles.length - 1 - barsBack].close;
  const last = candles[candles.length - 1].close;
  if (!(prev > 0)) return 0;
  return (last - prev) / prev;
}

function recentPatterns(symbol: string, candles: Candle[], interval: Interval): DetectedPattern[] {
  if (candles.length < 30) return [];
  const window = candles.slice(-180);
  const key = `${symbol}:${interval}:${window[0]?.time}:${window[window.length - 1]?.time}:${window.length}`;
  const cached = patternCache.get(key);
  if (cached) return cached;
  if (patternCache.size > 5000) patternCache.clear();
  const last = window[window.length - 1].time;
  const found = detectPatterns(window, interval).filter((pattern) => {
    if (pattern.kind === "swing") return false;
    if (pattern.kind === "level") return true;
    return last - pattern.timeEnd <= 8 * 3600;
  });
  patternCache.set(key, found);
  return found;
}

export function buildFeatures(symbol: string, book: Book): Features | null {
  const m15 = book.m15;
  const h1 = book.h1;
  const h4 = book.h4;
  if (m15.length < 30 || h1.length < 30) return null;
  const price = m15[m15.length - 1].close;
  if (!(price > 0)) return null;

  const short = computeIndicators(
    m15,
    settingsFor({ emaFast: 20, bb: true, atr: true }),
    "15m",
  );
  const hour = computeIndicators(
    h1,
    settingsFor({ emaSlow: 50, rsi: true, macd: true, atr: true }),
    "1h",
  );
  const trend = computeIndicators(h4, settingsFor({ emaFast: 50, emaSlow: 200, atr: true }), "4h");
  const atr = lastValue(short.atr) ?? 0;
  const atrValues = short.atr.slice(-50).map((point) => point.value).filter((value) => value > 0);
  const atrBaseline = mean(atrValues);
  const volumes = m15.map((candle) => candle.volume);
  const lastVolume = volumes[volumes.length - 1] ?? 0;
  const priorVolume = mean(volumes.slice(-21, -1).filter((value) => value > 0));
  const bar = m15[m15.length - 1];

  return {
    symbol,
    price,
    atr,
    rsi1h: lastValue(hour.rsi),
    rsi1hPrev: prevValue(hour.rsi),
    ema20_15: lastValue(short.emaFast),
    ema50_1h: lastValue(hour.emaSlow),
    ema50_4h: lastValue(trend.emaFast),
    ema200_4h: lastValue(trend.emaSlow),
    macd: lastValue(hour.macd),
    macdSignal: lastValue(hour.macdSignal),
    macdHist: lastValue(hour.macdHist),
    macdHistPrev: prevValue(hour.macdHist),
    bbUpper: lastValue(short.bbUpper),
    bbLower: lastValue(short.bbLower),
    bbMiddle: lastValue(short.bbMiddle),
    volumeRatio: priorVolume > 0 ? lastVolume / priorVolume : 1,
    bullishBar: bar.close >= bar.open,
    atrRatio: atrBaseline > 0 ? atr / atrBaseline : 1,
    return1h: change(h1, 1),
    return4h: change(h1, 4),
    patterns: recentPatterns(symbol, h1, "1h"),
  };
}

function returnsByTime(candles: Candle[]): Map<number, number> {
  const map = new Map<number, number>();
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1].close;
    if (prev > 0) map.set(candles[i].time, (candles[i].close - prev) / prev);
  }
  return map;
}

function trendOf(features: Features | undefined): TrendBias {
  if (!features?.ema50_4h || !features.ema200_4h) return "flat";
  const sep = (features.ema50_4h - features.ema200_4h) / features.ema200_4h;
  if (sep > 0.002 && features.price > features.ema50_4h) return "up";
  if (sep < -0.002 && features.price < features.ema50_4h) return "down";
  return "flat";
}

export function buildMarketView(books: Record<string, Book>): MarketView {
  const features: Record<string, Features> = {};
  for (const [symbol, book] of Object.entries(books)) {
    const row = buildFeatures(symbol, book);
    if (row) features[symbol] = row;
  }
  const rows = Object.values(features);
  const breadthUp = rows.length ? rows.filter((row) => row.return4h > 0).length / rows.length : 0;
  const btcMap = books.BTCUSDT ? returnsByTime(books.BTCUSDT.h1) : new Map<number, number>();
  const correlation: Record<string, number> = {};
  for (const symbol of Object.keys(features)) {
    if (symbol === "BTCUSDT") {
      correlation[symbol] = 1;
      continue;
    }
    const map = returnsByTime(books[symbol]?.h1 ?? []);
    const xs: number[] = [];
    const ys: number[] = [];
    for (const [time, value] of map) {
      const other = btcMap.get(time);
      if (other != null) {
        xs.push(value);
        ys.push(other);
      }
    }
    correlation[symbol] = pearson(xs.slice(-24), ys.slice(-24));
  }
  return {
    features,
    breadthUp,
    universe: rows.length,
    btcTrend: trendOf(features.BTCUSDT),
    correlation,
  };
}
