import {
  bearishengulfingpattern,
  bearishharami,
  bearishmarubozu,
  bullishengulfingpattern,
  bullishharami,
  bullishmarubozu,
  darkcloudcover,
  doji,
  dragonflydoji,
  gravestonedoji,
  hammerpattern,
  hangingman,
  piercingline,
  shootingstar,
  threeblackcrows,
  threewhitesoldiers,
} from "technicalindicators";
import { atrPercent, rsiSeries } from "./indicators";
import type { Bias, Candle, DetectedPattern, DrawingPoint, Interval, PatternLayers } from "./types";

type CandleInput = { open: number[]; high: number[]; low: number[]; close: number[] };

type CandleDetector = {
  name: string;
  bias: Bias;
  count: number;
  priority: number;
  explain: string;
  test: (data: CandleInput) => boolean;
};

const CANDLE_DETECTORS: CandleDetector[] = [
  {
    name: "Three White Soldiers",
    bias: "bullish",
    count: 3,
    priority: 90,
    explain: "Three strong bullish closes in a row. It shows persistent buying, and it is late if it is already extended.",
    test: threewhitesoldiers,
  },
  {
    name: "Three Black Crows",
    bias: "bearish",
    count: 3,
    priority: 90,
    explain: "Three strong bearish closes in a row. It shows persistent selling, often after a rally.",
    test: threeblackcrows,
  },
  {
    name: "Bullish Engulfing",
    bias: "bullish",
    count: 2,
    priority: 80,
    explain: "A bullish candle whose body covers the prior bearish body. Buyers took the whole prior range.",
    test: bullishengulfingpattern,
  },
  {
    name: "Bearish Engulfing",
    bias: "bearish",
    count: 2,
    priority: 80,
    explain: "A bearish candle whose body covers the prior bullish body. Sellers took the whole prior range.",
    test: bearishengulfingpattern,
  },
  {
    name: "Hammer",
    bias: "bullish",
    count: 5,
    priority: 70,
    explain: "A long lower wick after a decline, with a confirming bullish close. Sellers failed to hold the lows.",
    test: hammerpattern,
  },
  {
    name: "Hanging Man",
    bias: "bearish",
    count: 5,
    priority: 70,
    explain: "A hammer-shaped candle after a rally. The long lower wick shows selling into strength.",
    test: hangingman,
  },
  {
    name: "Shooting Star",
    bias: "bearish",
    count: 5,
    priority: 70,
    explain: "A long upper wick after a rally, with a confirming bearish close. Buyers failed to hold the highs.",
    test: shootingstar,
  },
  {
    name: "Piercing Line",
    bias: "bullish",
    count: 2,
    priority: 60,
    explain: "A bullish candle that opens below the prior low and closes back through the prior midpoint.",
    test: piercingline,
  },
  {
    name: "Dark Cloud Cover",
    bias: "bearish",
    count: 2,
    priority: 60,
    explain: "A bearish candle that opens above the prior high and closes back through the prior midpoint.",
    test: darkcloudcover,
  },
  {
    name: "Bullish Harami",
    bias: "bullish",
    count: 2,
    priority: 50,
    explain: "A small bullish body inside the prior bearish body. The decline paused. Wait for confirmation.",
    test: bullishharami,
  },
  {
    name: "Bearish Harami",
    bias: "bearish",
    count: 2,
    priority: 50,
    explain: "A small bearish body inside the prior bullish body. The rally paused. Wait for confirmation.",
    test: bearishharami,
  },
  {
    name: "Bullish Marubozu",
    bias: "bullish",
    count: 1,
    priority: 40,
    explain: "A candle with almost no wicks that closes at the high. The whole period belonged to buyers.",
    test: bullishmarubozu,
  },
  {
    name: "Bearish Marubozu",
    bias: "bearish",
    count: 1,
    priority: 40,
    explain: "A candle with almost no wicks that closes at the low. The whole period belonged to sellers.",
    test: bearishmarubozu,
  },
  {
    name: "Dragonfly Doji",
    bias: "bullish",
    count: 1,
    priority: 35,
    explain: "Open, close, and high are nearly the same, with a long lower wick. A rejection of lower prices.",
    test: dragonflydoji,
  },
  {
    name: "Gravestone Doji",
    bias: "bearish",
    count: 1,
    priority: 35,
    explain: "Open, close, and low are nearly the same, with a long upper wick. A rejection of higher prices.",
    test: gravestonedoji,
  },
  {
    name: "Doji",
    bias: "neutral",
    count: 1,
    priority: 10,
    explain: "Open and close are nearly equal. The auction finished undecided. Context decides the next read.",
    test: doji,
  },
];

export type Swing = {
  index: number;
  time: number;
  price: number;
  kind: "high" | "low";
  label: string;
};

export function findSwings(candles: Candle[], wing = 4): Swing[] {
  const raw: Swing[] = [];
  for (let i = wing; i < candles.length - wing; i++) {
    let high = true;
    let low = true;
    for (let j = i - wing; j <= i + wing; j++) {
      if (j === i) continue;
      if (candles[j].high > candles[i].high) high = false;
      if (candles[j].low < candles[i].low) low = false;
    }
    if (high && low) {
      const up = candles[i].high - candles[i].close;
      const down = candles[i].close - candles[i].low;
      if (up >= down) high = true;
      else low = true;
      if (up >= down) low = false;
      else high = false;
    }
    if (high) raw.push({ index: i, time: candles[i].time, price: candles[i].high, kind: "high", label: "H" });
    else if (low) raw.push({ index: i, time: candles[i].time, price: candles[i].low, kind: "low", label: "L" });
  }
  const swings: Swing[] = [];
  for (const swing of raw) {
    const prev = swings[swings.length - 1];
    if (!prev || prev.kind !== swing.kind) {
      swings.push(swing);
      continue;
    }
    if (swing.kind === "high" && swing.price >= prev.price) swings[swings.length - 1] = swing;
    if (swing.kind === "low" && swing.price <= prev.price) swings[swings.length - 1] = swing;
  }
  let prevHigh: number | null = null;
  let prevLow: number | null = null;
  for (const swing of swings) {
    if (swing.kind === "high") {
      swing.label = prevHigh == null ? "H" : swing.price >= prevHigh ? "HH" : "LH";
      prevHigh = swing.price;
    } else {
      swing.label = prevLow == null ? "L" : swing.price >= prevLow ? "HL" : "LL";
      prevLow = swing.price;
    }
  }
  return swings;
}

function sliceOf(candles: Candle[], index: number, count: number): CandleInput {
  const start = index - count + 1;
  return {
    open: candles.slice(start, index + 1).map((c) => c.open),
    high: candles.slice(start, index + 1).map((c) => c.high),
    low: candles.slice(start, index + 1).map((c) => c.low),
    close: candles.slice(start, index + 1).map((c) => c.close),
  };
}

function isMorningStar(candles: Candle[], index: number): boolean {
  if (index < 6) return false;
  const a = candles[index - 2];
  const b = candles[index - 1];
  const c = candles[index];
  const bodyA = Math.abs(a.close - a.open);
  const bodyB = Math.abs(b.close - b.open);
  const bodyC = Math.abs(c.close - c.open);
  const bearish = a.close < a.open && bodyA > 0;
  const small = bodyB <= bodyA * 0.45;
  const bullish = c.close > c.open && bodyC >= bodyA * 0.5;
  const mid = (a.open + a.close) / 2;
  const downtrend = candles[index - 6].close > a.close;
  return bearish && small && bullish && c.close > mid && downtrend && b.high < Math.max(a.open, a.close);
}

function isEveningStar(candles: Candle[], index: number): boolean {
  if (index < 6) return false;
  const a = candles[index - 2];
  const b = candles[index - 1];
  const c = candles[index];
  const bodyA = Math.abs(a.close - a.open);
  const bodyB = Math.abs(b.close - b.open);
  const bodyC = Math.abs(c.close - c.open);
  const bullish = a.close > a.open && bodyA > 0;
  const small = bodyB <= bodyA * 0.45;
  const bearish = c.close < c.open && bodyC >= bodyA * 0.5;
  const mid = (a.open + a.close) / 2;
  const uptrend = candles[index - 6].close < a.close;
  return bullish && small && bearish && c.close < mid && uptrend && b.low > Math.min(a.open, a.close);
}

function detectCandles(candles: Candle[]): DetectedPattern[] {
  type Hit = DetectedPattern & { priority: number };
  const hits: Hit[] = [];
  const ranges = candles.map((c) => c.high - c.low).sort((a, b) => a - b);
  const medianRange = ranges[Math.floor(ranges.length / 2)] || 0;
  const maxCount = Math.max(...CANDLE_DETECTORS.map((d) => d.count));
  for (let i = maxCount; i < candles.length; i++) {
    for (const detector of CANDLE_DETECTORS) {
      if (i + 1 < detector.count) continue;
      let matched = false;
      try {
        matched = detector.test(sliceOf(candles, i, detector.count));
      } catch {
        matched = false;
      }
      if (!matched) continue;
      if (detector.name.includes("Doji")) {
        const range = candles[i].high - candles[i].low;
        if (medianRange > 0 && range < medianRange * 0.7) continue;
      }
      const start = candles[i - detector.count + 1];
      const window = candles.slice(i - detector.count + 1, i + 1);
      hits.push(candlePattern(candles, i, start.time, window, detector));
    }
    if (isMorningStar(candles, i)) {
      const window = candles.slice(i - 2, i + 1);
      hits.push(
        candlePattern(candles, i, window[0].time, window, {
          name: "Morning Star",
          bias: "bullish",
          count: 3,
          priority: 88,
          explain:
            "A large bearish candle, a small pause, then a bullish candle closing through the first midpoint. A classic reversal shape. Crypto rarely gaps, so this version does not require a gap.",
          test: () => true,
        }),
      );
    }
    if (isEveningStar(candles, i)) {
      const window = candles.slice(i - 2, i + 1);
      hits.push(
        candlePattern(candles, i, window[0].time, window, {
          name: "Evening Star",
          bias: "bearish",
          count: 3,
          priority: 88,
          explain:
            "A large bullish candle, a small pause, then a bearish candle closing through the first midpoint. A classic reversal shape without requiring a gap.",
          test: () => true,
        }),
      );
    }
  }
  const best = new Map<number, Hit>();
  for (const hit of hits) {
    const key = hit.timeEnd;
    const prev = best.get(key);
    if (!prev || hit.priority > prev.priority) best.set(key, hit);
  }
  return [...best.values()]
    .sort((a, b) => a.timeEnd - b.timeEnd)
    .slice(-8)
    .map(({ priority: _priority, ...pattern }) => pattern);
}

function candlePattern(
  candles: Candle[],
  index: number,
  timeStart: number,
  window: Candle[],
  detector: CandleDetector,
): DetectedPattern & { priority: number } {
  const candle = candles[index];
  const priceHigh = Math.max(...window.map((c) => c.high));
  const priceLow = Math.min(...window.map((c) => c.low));
  return {
    priority: detector.priority,
    id: `candle-${detector.name}-${candle.time}`,
    kind: "candle",
    name: detector.name,
    bias: detector.bias,
    explanation: detector.explain,
    lessonSlug: "candlestick-patterns",
    timeStart,
    timeEnd: candle.time,
    priceHigh,
    priceLow,
    points: [
      {
        time: candle.time,
        price: detector.bias === "bearish" ? candle.high : candle.low,
        label: shortCandle(detector.name),
      },
    ],
    lines: [],
  };
}

function shortCandle(name: string): string {
  if (name.includes("Engulfing")) return "Engulf";
  if (name.includes("Soldiers")) return "Soldiers";
  if (name.includes("Crows")) return "Crows";
  if (name.includes("Marubozu")) return "Marubozu";
  if (name.includes("Harami")) return "Harami";
  if (name.includes("Star")) return name.includes("Morning") ? "M-Star" : name.includes("Evening") ? "E-Star" : "Star";
  if (name.includes("Doji")) return "Doji";
  return name;
}

function line(a: DrawingPoint, b: DrawingPoint) {
  return { a, b };
}

function box(candles: Candle[], start: number, end: number) {
  const slice = candles.slice(start, end + 1);
  return {
    priceHigh: Math.max(...slice.map((c) => c.high)),
    priceLow: Math.min(...slice.map((c) => c.low)),
  };
}

function detectDoubleTop(candles: Candle[], swings: Swing[], atrPct: number): DetectedPattern | null {
  const match = Math.max(0.012, atrPct * 0.55);
  const depthNeed = Math.max(0.025, atrPct * 1.15);
  const highs = swings.filter((s) => s.kind === "high");
  for (let i = highs.length - 1; i >= 1; i--) {
    const right = highs[i];
    const left = highs[i - 1];
    if (candles.length - 1 - right.index > 120) break;
    if (right.index - left.index < 8) continue;
    const avg = (left.price + right.price) / 2;
    if (Math.abs(left.price - right.price) / avg > match) continue;
    const mid = swings.find((s) => s.kind === "low" && s.index > left.index && s.index < right.index);
    if (!mid) continue;
    if ((avg - mid.price) / avg < depthNeed) continue;
    const later = candles.slice(right.index + 1);
    const confirmed = later.some((c) => c.close < mid.price);
    const end = later.length ? later[later.length - 1] : candles[right.index];
    const bounds = box(candles, left.index, Math.min(candles.length - 1, right.index + 8));
    return {
      id: `double-top-${right.time}`,
      kind: "chart",
      name: confirmed ? "Double Top" : "Double Top (forming)",
      bias: "bearish",
      explanation: confirmed
        ? "Two highs at a similar price, then a close through the trough between them. The failed retest is the pattern."
        : "Two highs at a similar price with a trough between them. It is still forming until price closes through that trough.",
      lessonSlug: "chart-patterns-reversal",
      timeStart: candles[left.index].time,
      timeEnd: end.time,
      priceHigh: Math.max(bounds.priceHigh, left.price, right.price),
      priceLow: Math.min(bounds.priceLow, mid.price),
      points: [
        { time: left.time, price: left.price, label: "Top 1" },
        { time: right.time, price: right.price, label: "Top 2" },
      ],
      lines: [
        line({ time: left.time, price: left.price }, { time: right.time, price: right.price }),
        line({ time: candles[left.index].time, price: mid.price }, { time: end.time, price: mid.price }),
      ],
    };
  }
  return null;
}

function detectDoubleBottom(candles: Candle[], swings: Swing[], atrPct: number): DetectedPattern | null {
  const match = Math.max(0.012, atrPct * 0.55);
  const depthNeed = Math.max(0.025, atrPct * 1.15);
  const lows = swings.filter((s) => s.kind === "low");
  for (let i = lows.length - 1; i >= 1; i--) {
    const right = lows[i];
    const left = lows[i - 1];
    if (candles.length - 1 - right.index > 120) break;
    if (right.index - left.index < 8) continue;
    const avg = (left.price + right.price) / 2;
    if (Math.abs(left.price - right.price) / avg > match) continue;
    const mid = swings.find((s) => s.kind === "high" && s.index > left.index && s.index < right.index);
    if (!mid) continue;
    if ((mid.price - avg) / avg < depthNeed) continue;
    const later = candles.slice(right.index + 1);
    const confirmed = later.some((c) => c.close > mid.price);
    const end = later.length ? later[later.length - 1] : candles[right.index];
    return {
      id: `double-bottom-${right.time}`,
      kind: "chart",
      name: confirmed ? "Double Bottom" : "Double Bottom (forming)",
      bias: "bullish",
      explanation: confirmed
        ? "Two lows at a similar price, then a close through the peak between them."
        : "Two lows at a similar price with a peak between them. It is forming until price closes through that peak.",
      lessonSlug: "chart-patterns-reversal",
      timeStart: candles[left.index].time,
      timeEnd: end.time,
      priceHigh: mid.price,
      priceLow: Math.min(left.price, right.price),
      points: [
        { time: left.time, price: left.price, label: "Bottom 1" },
        { time: right.time, price: right.price, label: "Bottom 2" },
      ],
      lines: [
        line({ time: left.time, price: left.price }, { time: right.time, price: right.price }),
        line({ time: candles[left.index].time, price: mid.price }, { time: end.time, price: mid.price }),
      ],
    };
  }
  return null;
}

function detectHeadShoulders(candles: Candle[], swings: Swing[], inverse: boolean): DetectedPattern | null {
  const highs = swings.filter((s) => (inverse ? s.kind === "low" : s.kind === "high"));
  for (let i = highs.length - 3; i >= 0; i--) {
    const left = highs[i];
    const head = highs[i + 1];
    const right = highs[i + 2];
    if (candles.length - 1 - right.index > 140) break;
    const headLeads = inverse ? head.price < left.price * 0.985 && head.price < right.price * 0.985 : head.price > left.price * 1.015 && head.price > right.price * 1.015;
    if (!headLeads) continue;
    if (Math.abs(left.price - right.price) / left.price > 0.05) continue;
    const neckKind = inverse ? "high" : "low";
    const neck1 = swings.find((s) => s.kind === neckKind && s.index > left.index && s.index < head.index);
    const neck2 = swings.find((s) => s.kind === neckKind && s.index > head.index && s.index < right.index);
    if (!neck1 || !neck2) continue;
    const neckAvg = (neck1.price + neck2.price) / 2;
    const prominence = inverse ? (neckAvg - head.price) / neckAvg : (head.price - neckAvg) / head.price;
    if (prominence < 0.03) continue;
    const later = candles.slice(right.index + 1);
    const confirmed = later.some((c) => (inverse ? c.close > necklineAt(neck1, neck2, c.time) : c.close < necklineAt(neck1, neck2, c.time)));
    const endTime = later.length ? later[later.length - 1].time : right.time;
    const name = inverse ? "Inverse Head & Shoulders" : "Head & Shoulders";
    return {
      id: `${inverse ? "ihs" : "hs"}-${head.time}`,
      kind: "chart",
      name: confirmed ? name : `${name} (forming)`,
      bias: inverse ? "bullish" : "bearish",
      explanation: inverse
        ? "Three troughs, the middle one the lowest, with a neckline across the peaks between them. A close through the neckline confirms it."
        : "Three peaks, the middle one the highest, with a neckline across the troughs between them. A close through the neckline confirms it.",
      lessonSlug: "chart-patterns-reversal",
      timeStart: left.time,
      timeEnd: endTime,
      priceHigh: Math.max(left.price, head.price, right.price, neck1.price, neck2.price),
      priceLow: Math.min(left.price, head.price, right.price, neck1.price, neck2.price),
      points: [
        { time: left.time, price: left.price, label: "LS" },
        { time: head.time, price: head.price, label: "Head" },
        { time: right.time, price: right.price, label: "RS" },
      ],
      lines: [
        line({ time: left.time, price: left.price }, { time: head.time, price: head.price }),
        line({ time: head.time, price: head.price }, { time: right.time, price: right.price }),
        line({ time: neck1.time, price: neck1.price }, { time: endTime, price: necklineAt(neck1, neck2, endTime) }),
      ],
    };
  }
  return null;
}

function necklineAt(a: Swing, b: Swing, time: number): number {
  if (b.time === a.time) return a.price;
  const slope = (b.price - a.price) / (b.time - a.time);
  return a.price + slope * (time - a.time);
}

function detectTriangleOrWedge(candles: Candle[], swings: Swing[], atrPct: number): DetectedPattern | null {
  const highs = swings.filter((s) => s.kind === "high");
  const lows = swings.filter((s) => s.kind === "low");
  if (highs.length < 3 || lows.length < 3) return null;
  const rh = highs.slice(-3);
  const rl = lows.slice(-3);
  const end = Math.max(rh[2].index, rl[2].index);
  if (candles.length - 1 - end > 30) return null;
  const start = Math.min(rh[0].index, rl[0].index);
  if (end - start < 12) return null;
  const highSlope = (rh[2].price - rh[0].price) / rh[0].price;
  const lowSlope = (rl[2].price - rl[0].price) / rl[0].price;
  const startSpread = rh[0].price - rl[0].price;
  const endSpread = rh[2].price - rl[2].price;
  if (startSpread <= 0 || endSpread <= 0 || endSpread > startSpread * 0.82) return null;
  const flat = Math.max(0.01, atrPct * 0.7);
  let name = "";
  let bias: Bias = "neutral";
  let explanation = "";
  if (highSlope > 0.012 && lowSlope > 0.012 && highSlope < lowSlope - 0.005) {
    name = "Rising Wedge";
    bias = "bearish";
    explanation = "Both trendlines rise, and they converge. Rallies are getting weaker. It often breaks down, but only a close outside it counts.";
  } else if (highSlope < -0.012 && lowSlope < -0.012 && lowSlope < highSlope - 0.005) {
    name = "Falling Wedge";
    bias = "bullish";
    explanation = "Both trendlines fall, and they converge. Selling is getting weaker. It often breaks up.";
  } else if (Math.abs(highSlope) < flat && lowSlope > flat) {
    name = "Ascending Triangle";
    bias = "bullish";
    explanation = "Highs are flat and lows are rising. Buyers are paying up against a shared ceiling.";
  } else if (Math.abs(lowSlope) < flat && highSlope < -flat) {
    name = "Descending Triangle";
    bias = "bearish";
    explanation = "Lows are flat and highs are falling. Sellers are leaning on a shared floor.";
  } else if (highSlope < -flat && lowSlope > flat) {
    name = "Symmetrical Triangle";
    bias = "neutral";
    explanation = "Highs fall and lows rise. Range is compressing. The break decides the direction, not the triangle itself.";
  } else {
    return null;
  }
  const endTime = candles[Math.min(candles.length - 1, end + 6)].time;
  return {
    id: `tri-${name}-${rh[2].time}`,
    kind: "chart",
    name,
    bias,
    explanation,
    lessonSlug: "chart-patterns-continuation",
    timeStart: candles[start].time,
    timeEnd: endTime,
    priceHigh: Math.max(...rh.map((s) => s.price)),
    priceLow: Math.min(...rl.map((s) => s.price)),
    points: [],
    lines: [
      line({ time: rh[0].time, price: rh[0].price }, { time: rh[2].time, price: rh[2].price }),
      line({ time: rl[0].time, price: rl[0].price }, { time: rl[2].time, price: rl[2].price }),
    ],
  };
}

function detectFlag(candles: Candle[], atrPct: number): DetectedPattern | null {
  const poleNeed = Math.max(0.07, atrPct * 3.2);
  const last = candles.length - 1;
  for (let flagEnd = last; flagEnd > 30; flagEnd--) {
    if (last - flagEnd > 8) break;
    for (let flagLen = 6; flagLen <= 18; flagLen++) {
      const flagStart = flagEnd - flagLen + 1;
      for (let poleLen = 4; poleLen <= 16; poleLen++) {
        const poleStart = flagStart - poleLen;
        if (poleStart < 1) continue;
        const poleMove = (candles[flagStart - 1].close - candles[poleStart].close) / candles[poleStart].close;
        const bull = poleMove > poleNeed;
        const bear = poleMove < -poleNeed;
        if (!bull && !bear) continue;
        const flag = candles.slice(flagStart, flagEnd + 1);
        const flagHigh = Math.max(...flag.map((c) => c.high));
        const flagLow = Math.min(...flag.map((c) => c.low));
        const poleSize = Math.abs(candles[flagStart - 1].close - candles[poleStart].close);
        if ((flagHigh - flagLow) > poleSize * 0.5) continue;
        const retrace = bull
          ? (candles[flagStart - 1].close - flagLow) / poleSize
          : (flagHigh - candles[flagStart - 1].close) / poleSize;
        if (retrace > 0.5 || retrace < 0.05) continue;
        const name = bull ? "Bull Flag" : "Bear Flag";
        return {
          id: `flag-${flagEnd}`,
          kind: "chart",
          name,
          bias: bull ? "bullish" : "bearish",
          explanation: bull
            ? "A sharp rally (the pole) then a tight downward pause. Continuation is a close above the flag, not the pause itself."
            : "A sharp drop (the pole) then a tight upward pause. Continuation is a close below the flag.",
          lessonSlug: "chart-patterns-continuation",
          timeStart: candles[poleStart].time,
          timeEnd: candles[flagEnd].time,
          priceHigh: Math.max(flagHigh, ...candles.slice(poleStart, flagStart).map((c) => c.high)),
          priceLow: Math.min(flagLow, ...candles.slice(poleStart, flagStart).map((c) => c.low)),
          points: [{ time: candles[flagStart].time, price: bull ? flagHigh : flagLow, label: name }],
          lines: [],
          zone: {
            timeStart: candles[flagStart].time,
            timeEnd: candles[flagEnd].time,
            priceHigh: flagHigh,
            priceLow: flagLow,
          },
        };
      }
    }
  }
  return null;
}

function detectLevels(candles: Candle[], swings: Swing[], atrPct: number): DetectedPattern[] {
  const tolerance = Math.max(0.005, atrPct * 0.45);
  const clusters: { price: number; touches: number; lastIndex: number }[] = [];
  for (const swing of swings) {
    const found = clusters.find((cluster) => Math.abs(cluster.price - swing.price) / swing.price <= tolerance);
    if (!found) {
      clusters.push({ price: swing.price, touches: 1, lastIndex: swing.index });
      continue;
    }
    found.price = (found.price * found.touches + swing.price) / (found.touches + 1);
    found.touches += 1;
    found.lastIndex = Math.max(found.lastIndex, swing.index);
  }
  const price = candles[candles.length - 1].close;
  return clusters
    .filter((cluster) => cluster.touches >= 2)
    .map((cluster) => ({
      ...cluster,
      score: cluster.touches + cluster.lastIndex / candles.length,
    }))
    .sort((a, b) => b.score - a.score)
    .filter((cluster, index, all) => all.findIndex((other) => Math.abs(other.price - cluster.price) / cluster.price < tolerance * 0.8) === index)
    .slice(0, 4)
    .map((cluster) => {
      const support = price >= cluster.price;
      return {
        id: `sr-${Math.round(cluster.price * 1000)}`,
        kind: "level" as const,
        name: support ? "Support" : "Resistance",
        bias: "neutral" as const,
        explanation: `${cluster.touches} swing touches cluster near this price. It is a zone, not a guarantee. A close through it is information.`,
        lessonSlug: "support-resistance",
        timeStart: candles[0].time,
        timeEnd: candles[candles.length - 1].time,
        priceHigh: cluster.price,
        priceLow: cluster.price,
        points: [],
        lines: [
          line(
            { time: candles[0].time, price: cluster.price },
            { time: candles[candles.length - 1].time, price: cluster.price },
          ),
        ],
      };
    });
}

function detectDivergence(candles: Candle[], swings: Swing[], atrPct: number): DetectedPattern | null {
  const rsi = rsiSeries(candles, 14);
  const price = candles[candles.length - 1].close;
  const minMove = Math.max(0.008, atrPct * 0.7);
  const lows = swings.filter((s) => s.kind === "low" && rsi[s.index] != null);
  for (let i = lows.length - 1; i >= 1; i--) {
    const right = lows[i];
    const left = lows[i - 1];
    if (candles.length - 1 - right.index > 80) break;
    const r1 = rsi[left.index];
    const r2 = rsi[right.index];
    if (r1 == null || r2 == null) continue;
    if (right.price < left.price * (1 - minMove) && r2 > r1 + 3) {
      return divergencePattern("Bullish RSI divergence", "bullish", left, right, r1, r2, price);
    }
  }
  const highs = swings.filter((s) => s.kind === "high" && rsi[s.index] != null);
  for (let i = highs.length - 1; i >= 1; i--) {
    const right = highs[i];
    const left = highs[i - 1];
    if (candles.length - 1 - right.index > 80) break;
    const r1 = rsi[left.index];
    const r2 = rsi[right.index];
    if (r1 == null || r2 == null) continue;
    if (right.price > left.price * (1 + minMove) && r2 < r1 - 3) {
      return divergencePattern("Bearish RSI divergence", "bearish", left, right, r1, r2, price);
    }
  }
  return null;
}

function divergencePattern(name: string, bias: Bias, left: Swing, right: Swing, r1: number, r2: number, _price: number): DetectedPattern {
  return {
    id: `div-${right.time}`,
    kind: "divergence",
    name,
    bias,
    explanation:
      bias === "bullish"
        ? `Price made a lower low while RSI made a higher low (${r1.toFixed(1)} → ${r2.toFixed(1)}). Momentum disagreed with price. It is a clue, not an entry by itself.`
        : `Price made a higher high while RSI made a lower high (${r1.toFixed(1)} → ${r2.toFixed(1)}). Momentum disagreed with price. Wait for structure to agree.`,
    lessonSlug: "divergences",
    timeStart: left.time,
    timeEnd: right.time,
    priceHigh: Math.max(left.price, right.price),
    priceLow: Math.min(left.price, right.price),
    points: [
      { time: left.time, price: left.price, label: "1" },
      { time: right.time, price: right.price, label: "2" },
    ],
    lines: [line({ time: left.time, price: left.price }, { time: right.time, price: right.price })],
  };
}

function detectFvg(candles: Candle[]): DetectedPattern[] {
  const found: DetectedPattern[] = [];
  const price = candles[candles.length - 1].close || 1;
  for (let i = candles.length - 3; i >= 2 && found.length < 3; i--) {
    if (candles.length - 1 - i > 80) break;
    const left = candles[i - 2];
    const right = candles[i];
    const bullGap = right.low - left.high;
    const bearGap = left.low - right.high;
    if (bullGap / price > 0.0015) {
      const filled = candles.slice(i + 1).some((c) => c.low <= left.high);
      if (filled) continue;
      found.push(fvgPattern("Bullish fair value gap", "bullish", left, right, left.high, right.low, candles[candles.length - 1].time));
    } else if (bearGap / price > 0.0015) {
      const filled = candles.slice(i + 1).some((c) => c.high >= left.low);
      if (filled) continue;
      found.push(fvgPattern("Bearish fair value gap", "bearish", left, right, right.high, left.low, candles[candles.length - 1].time));
    }
  }
  return found.slice(0, 2);
}

function fvgPattern(
  name: string,
  bias: Bias,
  left: Candle,
  right: Candle,
  priceLow: number,
  priceHigh: number,
  endTime: number,
): DetectedPattern {
  const low = Math.min(priceLow, priceHigh);
  const high = Math.max(priceLow, priceHigh);
  return {
    id: `fvg-${right.time}`,
    kind: "zone",
    name,
    bias,
    explanation:
      "A three-candle imbalance: the middle candle left a gap between the wick of the candle before it and the wick of the candle after it. Price often revisits unfilled gaps. It is not a promise.",
    lessonSlug: "smart-money-concepts",
    timeStart: left.time,
    timeEnd: endTime,
    priceHigh: high,
    priceLow: low,
    points: [],
    lines: [],
    zone: { timeStart: left.time, timeEnd: endTime, priceHigh: high, priceLow: low },
  };
}

function detectStructureBreak(candles: Candle[], swings: Swing[]): DetectedPattern | null {
  if (swings.length < 4) return null;
  let trend: "up" | "down" | "range" = "range";
  const labels = swings.map((s) => s.label);
  const recent = labels.slice(-6).join(" ");
  if (recent.includes("HH") && recent.includes("HL")) trend = "up";
  if (recent.includes("LH") && recent.includes("LL")) trend = "down";
  const lastClose = candles[candles.length - 1];
  const priorHighs = swings.filter((s) => s.kind === "high" && s.index < candles.length - 2);
  const priorLows = swings.filter((s) => s.kind === "low" && s.index < candles.length - 2);
  const lastHigh = priorHighs[priorHighs.length - 1];
  const lastLow = priorLows[priorLows.length - 1];
  if (!lastHigh || !lastLow) return null;
  const brokeUp = lastClose.close > lastHigh.price && lastClose.time > lastHigh.time;
  const brokeDown = lastClose.close < lastLow.price && lastClose.time > lastLow.time;
  if (!brokeUp && !brokeDown) return null;
  const bullish = brokeUp;
  const choch = (bullish && trend === "down") || (!bullish && trend === "up");
  const name = choch ? (bullish ? "Bullish CHoCH" : "Bearish CHoCH") : bullish ? "Bullish BOS" : "Bearish BOS";
  const level = bullish ? lastHigh : lastLow;
  if (candles.length - 1 - level.index > 40) return null;
  return {
    id: `bos-${lastClose.time}`,
    kind: "structure",
    name,
    bias: bullish ? "bullish" : "bearish",
    explanation: choch
      ? "Change of character: price closed through the last swing against the prior trend. It is the first sign the trend may be changing, not a completed reversal."
      : "Break of structure: price closed through the last swing in the direction of the trend. Continuation traders watch the next pullback.",
    lessonSlug: "smart-money-concepts",
    timeStart: level.time,
    timeEnd: lastClose.time,
    priceHigh: level.price,
    priceLow: level.price,
    points: [{ time: level.time, price: level.price, label: name }],
    lines: [line({ time: level.time, price: level.price }, { time: lastClose.time, price: level.price })],
  };
}

function detectSwingMarkers(swings: Swing[]): DetectedPattern[] {
  return swings.slice(-10).map((swing) => ({
    id: `swing-${swing.time}-${swing.kind}`,
    kind: "swing" as const,
    name: swing.kind === "high" ? `Swing high ${swing.label}` : `Swing low ${swing.label}`,
    bias: "neutral" as const,
    explanation:
      swing.label === "HH" || swing.label === "HL"
        ? "Higher than the previous swing of the same kind. That is the footprint of an uptrend, until it fails."
        : swing.label === "LH" || swing.label === "LL"
          ? "Lower than the previous swing of the same kind. That is the footprint of a downtrend, until it fails."
          : "A swing point: a local high or low confirmed by the bars on either side.",
    lessonSlug: "market-structure",
    timeStart: swing.time,
    timeEnd: swing.time,
    priceHigh: swing.price,
    priceLow: swing.price,
    points: [{ time: swing.time, price: swing.price, label: swing.label }],
    lines: [],
  }));
}

export function detectPatterns(candles: Candle[], interval: Interval): DetectedPattern[] {
  if (candles.length < 20) return [];
  const wing = interval === "1w" ? 2 : interval === "1m" || interval === "5m" ? 6 : 4;
  const swings = findSwings(candles, wing);
  const atrPct = atrPercent(candles);
  const patterns: DetectedPattern[] = [];
  const candlesHits = detectCandles(candles);
  const levels = detectLevels(candles, swings, atrPct);
  const swingMarks = detectSwingMarkers(swings);
  const hs = detectHeadShoulders(candles, swings, false);
  const ihs = detectHeadShoulders(candles, swings, true);
  let top = detectDoubleTop(candles, swings, atrPct);
  let bottom = detectDoubleBottom(candles, swings, atrPct);
  if (hs && top && top.points.length === 2) {
    const used = new Set([hs.points[0]?.time, hs.points[2]?.time]);
    if (top.points.every((p) => used.has(p.time))) top = null;
  }
  if (ihs && bottom && bottom.points.length === 2) {
    const used = new Set([ihs.points[0]?.time, ihs.points[2]?.time]);
    if (bottom.points.every((p) => used.has(p.time))) bottom = null;
  }
  const triangle = detectTriangleOrWedge(candles, swings, atrPct);
  let flag = detectFlag(candles, atrPct);
  const majors = [hs, ihs, top, bottom].filter((item): item is DetectedPattern => item != null);
  if (flag && majors.some((item) => item.timeStart <= flag!.timeEnd && flag!.timeStart <= item.timeEnd)) flag = null;
  const divergence = detectDivergence(candles, swings, atrPct);
  const fvgs = detectFvg(candles);
  const bos = detectStructureBreak(candles, swings);
  for (const item of [hs, ihs, top, bottom, triangle, flag, divergence, bos]) {
    if (item) patterns.push(item);
  }
  patterns.push(...fvgs, ...levels, ...swingMarks, ...candlesHits);
  return patterns;
}

export function filterPatterns(patterns: DetectedPattern[], layers: PatternLayers): DetectedPattern[] {
  return patterns.filter((pattern) => {
    if (pattern.kind === "candle") return layers.candles;
    if (pattern.kind === "level" || pattern.kind === "swing") return layers.levels;
    return layers.charts;
  });
}

export const PATTERN_CALLS = [
  "Double Top",
  "Double Bottom",
  "Head & Shoulders",
  "Inverse Head & Shoulders",
  "Ascending Triangle",
  "Descending Triangle",
  "Symmetrical Triangle",
  "Rising Wedge",
  "Falling Wedge",
  "Bull Flag",
  "Bear Flag",
] as const;
