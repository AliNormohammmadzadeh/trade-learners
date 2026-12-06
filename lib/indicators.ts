import {
  ATR,
  BollingerBands,
  EMA,
  IchimokuCloud,
  MACD,
  RSI,
  SMA,
  Stochastic,
  VWAP,
} from "technicalindicators";
import { isIntraday } from "./format";
import type { Candle, ComputedIndicators, HistogramPoint, IndicatorSettings, Interval, LinePoint } from "./types";

export const ICHIMOKU_DISPLACEMENT = 26;

export function normalizeSettings(value?: Partial<IndicatorSettings> | null): IndicatorSettings {
  const base = defaultIndicators();
  if (!value) return base;
  return {
    sma: { ...base.sma, ...value.sma },
    emaFast: { ...base.emaFast, ...value.emaFast },
    emaSlow: { ...base.emaSlow, ...value.emaSlow },
    bb: { ...base.bb, ...value.bb },
    vwap: { ...base.vwap, ...value.vwap },
    ichimoku: { ...base.ichimoku, ...value.ichimoku },
    rsi: { ...base.rsi, ...value.rsi },
    macd: { ...base.macd, ...value.macd },
    stoch: { ...base.stoch, ...value.stoch },
    atr: { ...base.atr, ...value.atr },
  };
}

export function defaultIndicators(): IndicatorSettings {
  return {
    sma: { enabled: false, period: 50 },
    emaFast: { enabled: false, period: 20 },
    emaSlow: { enabled: false, period: 50 },
    bb: { enabled: false, period: 20, stdDev: 2 },
    vwap: { enabled: false },
    ichimoku: { enabled: false },
    rsi: { enabled: false, period: 14 },
    macd: { enabled: false, fast: 12, slow: 26, signal: 9 },
    stoch: { enabled: false, period: 14, signal: 3 },
    atr: { enabled: false, period: 14 },
  };
}

export function indicatorsFromNames(names: string[] = []): IndicatorSettings {
  const settings = defaultIndicators();
  for (const name of names) {
    if (name === "sma" || name === "sma50") settings.sma.enabled = true;
    if (name === "sma200") {
      settings.sma.enabled = true;
      settings.sma.period = 200;
    }
    if (name === "ema" || name === "ema20") {
      settings.emaFast.enabled = true;
      settings.emaFast.period = 20;
    }
    if (name === "ema9") {
      settings.emaFast.enabled = true;
      settings.emaFast.period = 9;
    }
    if (name === "ema50") {
      settings.emaSlow.enabled = true;
      settings.emaSlow.period = 50;
    }
    if (name === "ema200") {
      settings.emaSlow.enabled = true;
      settings.emaSlow.period = 200;
    }
    if (name === "bb" || name === "bollinger") settings.bb.enabled = true;
    if (name === "vwap") settings.vwap.enabled = true;
    if (name === "ichimoku") settings.ichimoku.enabled = true;
    if (name === "rsi") settings.rsi.enabled = true;
    if (name === "macd") settings.macd.enabled = true;
    if (name === "stoch" || name === "stochastic") settings.stoch.enabled = true;
    if (name === "atr") settings.atr.enabled = true;
  }
  return settings;
}

export function clampPeriod(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function align(candles: Candle[], values: number[]): LinePoint[] {
  if (!values.length || values.length > candles.length) return [];
  const pad = candles.length - values.length;
  const out: LinePoint[] = [];
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (value == null || !Number.isFinite(value)) continue;
    out.push({ time: candles[i + pad].time, value });
  }
  return out;
}

function stepSeconds(candles: Candle[]): number {
  if (candles.length < 2) return 3600;
  const diffs: number[] = [];
  for (let i = 1; i < candles.length; i++) diffs.push(candles[i].time - candles[i - 1].time);
  diffs.sort((a, b) => a - b);
  return diffs[Math.floor(diffs.length / 2)] || 3600;
}

function shiftForward(candles: Candle[], points: LinePoint[], displacement: number): LinePoint[] {
  const indexByTime = new Map(candles.map((c, i) => [c.time, i]));
  const step = stepSeconds(candles);
  const last = candles.length - 1;
  return points.map((point) => {
    const index = indexByTime.get(point.time);
    if (index == null) return point;
    const target = index + displacement;
    const time = target <= last ? candles[target].time : candles[last].time + (target - last) * step;
    return { time, value: point.value };
  });
}

function sessionVwap(candles: Candle[], interval: Interval): LinePoint[] {
  const high = candles.map((c) => c.high);
  const low = candles.map((c) => c.low);
  const close = candles.map((c) => c.close);
  const volume = candles.map((c) => (c.volume > 0 ? c.volume : 1e-8));
  if (!isIntraday(interval)) {
    return align(candles, VWAP.calculate({ high, low, close, volume }));
  }
  const out: LinePoint[] = [];
  const dayOf = (time: number) => Math.floor(time / 86400);
  let start = 0;
  for (let i = 1; i <= candles.length; i++) {
    const boundary = i === candles.length || dayOf(candles[i].time) !== dayOf(candles[start].time);
    if (!boundary) continue;
    const slice = candles.slice(start, i);
    const values = VWAP.calculate({
      high: slice.map((c) => c.high),
      low: slice.map((c) => c.low),
      close: slice.map((c) => c.close),
      volume: slice.map((c) => (c.volume > 0 ? c.volume : 1e-8)),
    });
    out.push(...align(slice, values));
    start = i;
  }
  return out;
}

export function emptyIndicators(): ComputedIndicators {
  return {
    sma: [],
    emaFast: [],
    emaSlow: [],
    bbUpper: [],
    bbMiddle: [],
    bbLower: [],
    vwap: [],
    tenkan: [],
    kijun: [],
    spanA: [],
    spanB: [],
    chikou: [],
    rsi: [],
    macd: [],
    macdSignal: [],
    macdHist: [],
    stochK: [],
    stochD: [],
    atr: [],
  };
}

export function computeIndicators(
  candles: Candle[],
  settings: IndicatorSettings,
  interval: Interval,
): ComputedIndicators {
  const out = emptyIndicators();
  if (candles.length < 5) return out;
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);

  if (settings.sma.enabled && closes.length >= settings.sma.period) {
    out.sma = align(candles, SMA.calculate({ period: settings.sma.period, values: closes }));
  }
  if (settings.emaFast.enabled && closes.length >= settings.emaFast.period) {
    out.emaFast = align(candles, EMA.calculate({ period: settings.emaFast.period, values: closes }));
  }
  if (settings.emaSlow.enabled && closes.length >= settings.emaSlow.period) {
    out.emaSlow = align(candles, EMA.calculate({ period: settings.emaSlow.period, values: closes }));
  }
  if (settings.bb.enabled && closes.length >= settings.bb.period) {
    const bands = BollingerBands.calculate({
      period: settings.bb.period,
      stdDev: settings.bb.stdDev,
      values: closes,
    });
    const pad = candles.length - bands.length;
    for (let i = 0; i < bands.length; i++) {
      const time = candles[i + pad].time;
      out.bbMiddle.push({ time, value: bands[i].middle });
      out.bbUpper.push({ time, value: bands[i].upper });
      out.bbLower.push({ time, value: bands[i].lower });
    }
  }
  if (settings.vwap.enabled) out.vwap = sessionVwap(candles, interval);
  if (settings.ichimoku.enabled && candles.length > 52) {
    const cloud = IchimokuCloud.calculate({
      high: highs,
      low: lows,
      conversionPeriod: 9,
      basePeriod: 26,
      spanPeriod: 52,
      displacement: ICHIMOKU_DISPLACEMENT,
    });
    const pad = candles.length - cloud.length;
    const tenkan: LinePoint[] = [];
    const kijun: LinePoint[] = [];
    const spanA: LinePoint[] = [];
    const spanB: LinePoint[] = [];
    cloud.forEach((row, i) => {
      const time = candles[i + pad].time;
      if (Number.isFinite(row.conversion)) tenkan.push({ time, value: row.conversion });
      if (Number.isFinite(row.base)) kijun.push({ time, value: row.base });
      if (Number.isFinite(row.spanA)) spanA.push({ time, value: row.spanA });
      if (Number.isFinite(row.spanB)) spanB.push({ time, value: row.spanB });
    });
    out.tenkan = tenkan;
    out.kijun = kijun;
    out.spanA = shiftForward(candles, spanA, ICHIMOKU_DISPLACEMENT);
    out.spanB = shiftForward(candles, spanB, ICHIMOKU_DISPLACEMENT);
    const chikou: LinePoint[] = [];
    for (let i = ICHIMOKU_DISPLACEMENT; i < candles.length; i++) {
      chikou.push({ time: candles[i - ICHIMOKU_DISPLACEMENT].time, value: candles[i].close });
    }
    out.chikou = chikou;
  }
  if (settings.rsi.enabled && closes.length > settings.rsi.period) {
    out.rsi = align(candles, RSI.calculate({ period: settings.rsi.period, values: closes }));
  }
  if (settings.macd.enabled && closes.length > settings.macd.slow + settings.macd.signal) {
    const rows = MACD.calculate({
      values: closes,
      fastPeriod: settings.macd.fast,
      slowPeriod: settings.macd.slow,
      signalPeriod: settings.macd.signal,
      SimpleMAOscillator: false,
      SimpleMASignal: false,
    });
    const pad = candles.length - rows.length;
    const macd: LinePoint[] = [];
    const signal: LinePoint[] = [];
    const hist: HistogramPoint[] = [];
    rows.forEach((row, i) => {
      const time = candles[i + pad]?.time;
      if (time == null) return;
      if (row.MACD != null && Number.isFinite(row.MACD)) macd.push({ time, value: row.MACD });
      if (row.signal != null && Number.isFinite(row.signal)) signal.push({ time, value: row.signal });
      if (row.histogram != null && Number.isFinite(row.histogram)) {
        hist.push({
          time,
          value: row.histogram,
          color: row.histogram >= 0 ? "rgba(47,206,154,0.75)" : "rgba(255,93,115,0.75)",
        });
      }
    });
    out.macd = macd;
    out.macdSignal = signal;
    out.macdHist = hist;
  }
  if (settings.stoch.enabled && closes.length > settings.stoch.period) {
    const rows = Stochastic.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: settings.stoch.period,
      signalPeriod: settings.stoch.signal,
    });
    const pad = candles.length - rows.length;
    rows.forEach((row, i) => {
      const time = candles[i + pad]?.time;
      if (time == null) return;
      if (Number.isFinite(row.k)) out.stochK.push({ time, value: row.k });
      if (Number.isFinite(row.d)) out.stochD.push({ time, value: row.d });
    });
  }
  if (settings.atr.enabled && closes.length > settings.atr.period) {
    out.atr = align(
      candles,
      ATR.calculate({ high: highs, low: lows, close: closes, period: settings.atr.period }),
    );
  }
  return out;
}

export function atrPercent(candles: Candle[], period = 14): number {
  if (candles.length < period + 2) return 0.01;
  const values = ATR.calculate({
    high: candles.map((c) => c.high),
    low: candles.map((c) => c.low),
    close: candles.map((c) => c.close),
    period,
  });
  const last = values[values.length - 1];
  const price = candles[candles.length - 1].close;
  if (!last || !price) return 0.01;
  return last / price;
}

export function rsiSeries(candles: Candle[], period = 14): (number | null)[] {
  const values = RSI.calculate({ period, values: candles.map((c) => c.close) });
  const out: (number | null)[] = Array(candles.length).fill(null);
  const pad = candles.length - values.length;
  values.forEach((value, i) => {
    out[i + pad] = value;
  });
  return out;
}

export function oscillatorCount(settings: IndicatorSettings): number {
  return [settings.rsi.enabled, settings.macd.enabled, settings.stoch.enabled, settings.atr.enabled].filter(Boolean)
    .length;
}
