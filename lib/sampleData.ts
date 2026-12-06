import type { Candle, Drawing } from "./types";

export type SamplePack = {
  candles: Candle[];
  drawings: Drawing[];
  caption: string;
};

const START = 1_704_067_200;
const STEP = 4 * 60 * 60;

export const SAMPLE_PRESETS = [
  "trend",
  "candles",
  "structure",
  "range",
  "channel",
  "volume",
  "ma-cross",
  "rsi",
  "macd",
  "bollinger",
  "stochastic",
  "atr",
  "fib",
  "candle-hammer",
  "candle-engulf",
  "candle-star",
  "double-top",
  "double-bottom",
  "head-shoulders",
  "inv-head-shoulders",
  "asc-triangle",
  "desc-triangle",
  "sym-triangle",
  "bull-flag",
  "bear-flag",
  "rising-wedge",
  "falling-wedge",
  "cup-handle",
  "divergence",
  "elliott",
  "wyckoff",
  "smc",
  "ichimoku",
] as const;

export type SamplePreset = (typeof SAMPLE_PRESETS)[number];

function bar(i: number, open: number, close: number, wick = 0.0035, volume = 120): Candle {
  const top = Math.max(open, close);
  const bot = Math.min(open, close);
  const span = Math.max(top - bot, top * 0.0015);
  return {
    time: START + i * STEP,
    open,
    close,
    high: top + span * 0.35 + top * wick,
    low: bot - span * 0.35 - bot * wick,
    volume,
  };
}

function fromPath(values: number[], wick = 0.003, volumeAt?: (i: number) => number): Candle[] {
  const candles: Candle[] = [];
  let prev = values[0];
  values.forEach((close, i) => {
    candles.push(bar(i, prev, close, wick, volumeAt ? volumeAt(i) : 100 + Math.abs(close - prev) * 8));
    prev = close;
  });
  return candles;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function segment(start: number, end: number, from: number, to: number, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(lerp(from, to, count === 1 ? 1 : i / (count - 1)));
  return out;
}

function join(parts: number[][]): number[] {
  const out: number[] = [];
  parts.forEach((part, index) => {
    part.forEach((value, i) => {
      if (index > 0 && i === 0) return;
      out.push(value);
    });
  });
  return out;
}

function trendline(candles: Candle[], i1: number, i2: number, field: "high" | "low", color: string, id: string): Drawing {
  return {
    id,
    type: "trend",
    color,
    a: { time: candles[i1].time, price: candles[i1][field] },
    b: { time: candles[i2].time, price: candles[i2][field] },
  };
}

const packs: Record<SamplePreset, () => SamplePack> = {
  trend: () => ({
    caption: "An uptrend is higher highs and higher lows. The pullbacks are the pauses, not automatically the reversal.",
    drawings: [],
    candles: fromPath(Array.from({ length: 80 }, (_, i) => 100 + i * 0.55 + Math.sin(i / 3) * 1.8)),
  }),
  candles: () => {
    const lead = fromPath(Array.from({ length: 40 }, (_, i) => 100 + Math.sin(i / 2.2) * 3 + i * 0.05));
    const base = lead[lead.length - 1].close;
    const extra: Candle[] = [
      bar(40, base, base - 2.2, 0.002, 180),
      bar(41, base - 2.2, base - 1.5, 0.02, 220),
      bar(42, base - 1.5, base + 0.4, 0.002, 260),
    ];
    extra[1].low = base - 5.4;
    extra[1].high = Math.max(extra[1].open, extra[1].close) + 0.05;
    return {
      caption: "Bodies show who won the bar. Wicks show where price was rejected. The highlighted bar is a hammer: a long lower wick after a drop.",
      drawings: [],
      candles: [...lead.slice(0, 40), ...extra],
    };
  },
  structure: () => ({
    caption: "Label swings in order. HH + HL is an uptrend. The first LH is a warning. LH + LL is a downtrend.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 112, 10),
        segment(0, 1, 112, 106, 6),
        segment(0, 1, 106, 120, 10),
        segment(0, 1, 120, 114, 6),
        segment(0, 1, 114, 126, 8),
        segment(0, 1, 126, 118, 6),
        segment(0, 1, 118, 123, 6),
        segment(0, 1, 123, 112, 8),
        segment(0, 1, 112, 116, 5),
        segment(0, 1, 116, 108, 8),
      ]),
      0.002,
    ),
  }),
  range: () => ({
    caption: "Support and resistance are zones where the auction has already turned. Two touches start the idea. A close through the zone ends it.",
    drawings: [],
    candles: fromPath(Array.from({ length: 72 }, (_, i) => 110 + Math.sin(i / 2.4) * 6.5)),
  }),
  channel: () => {
    const candles = fromPath(Array.from({ length: 70 }, (_, i) => 100 + i * 0.42 + Math.sin(i / 3.1) * 4.2), 0.002);
    return {
      caption: "A channel is two parallel boundaries. The second touch draws it. The third touch is the test. A close outside the channel is the break.",
      candles,
      drawings: [trendline(candles, 5, 49, "low", "#2fce9a", "ch-sup"), trendline(candles, 10, 54, "high", "#ff5d73", "ch-res")],
    };
  },
  volume: () => ({
    caption: "The last push climbs on rising volume, then a wide bar closes back down on the heaviest volume. Effort without follow-through is a warning.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 108, 18),
        segment(0, 1, 108, 116, 8),
        segment(0, 1, 116, 121, 4),
        segment(0, 1, 121, 112, 6),
        segment(0, 1, 112, 114, 10),
      ]),
      0.0025,
      (i) => (i > 22 && i < 30 ? 900 : 140),
    ),
  }),
  "ma-cross": () => ({
    caption: "The fast average crosses the slow one after the turn has already started. Use the cross as confirmation of a slope change, not as a crystal ball.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 130, 108, 28),
        segment(0, 1, 108, 104, 10),
        segment(0, 1, 104, 122, 24),
        segment(0, 1, 122, 128, 12),
      ]),
    ),
  }),
  rsi: () => ({
    caption: "A strong rally pushes RSI into the high band. In a trend that can stay there. The useful event is RSI turning with price, not the number 70 by itself.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 112, 16),
        segment(0, 1, 112, 128, 10),
        segment(0, 1, 128, 118, 8),
        segment(0, 1, 118, 124, 8),
        segment(0, 1, 124, 108, 14),
        segment(0, 1, 108, 111, 8),
      ]),
    ),
  }),
  macd: () => ({
    caption: "MACD is the gap between two EMAs. The histogram shrinking means that gap is closing — momentum is fading before the averages cross.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 120, 22),
        segment(0, 1, 120, 117, 8),
        segment(0, 1, 117, 127, 14),
        segment(0, 1, 127, 116, 16),
      ]),
    ),
  }),
  bollinger: () => ({
    caption: "The bands pinch when volatility dries up, then open when it returns. A walk up the upper band is a trend, not an automatic short.",
    drawings: [],
    candles: fromPath(
      Array.from({ length: 70 }, (_, i) => {
        if (i < 28) return 100 + Math.sin(i / 2) * 0.7;
        if (i < 40) return 100 + (i - 28) * 0.85;
        return 110 + Math.sin(i / 2.5) * 2.4;
      }),
      0.0015,
    ),
  }),
  stochastic: () => ({
    caption: "Stochastic measures where the close sits inside the recent high-low range. It flips faster than RSI, so it also chops more in a range.",
    drawings: [],
    candles: fromPath(Array.from({ length: 72 }, (_, i) => 100 + Math.sin(i / 2.1) * 6 + Math.sin(i / 6) * 2)),
  }),
  atr: () => ({
    caption: "ATR expands when bars get wider and contracts when they get quiet. It has no bullish or bearish sign. It tells you how wide a stop needs to be.",
    drawings: [],
    candles: fromPath(
      Array.from({ length: 72 }, (_, i) => 100 + Math.sin(i / 4) * (i < 36 ? 0.6 : 3.4) + i * 0.04),
      0.002,
    ).map((candle, i) => (i < 36 ? { ...candle, high: candle.close + 0.15, low: candle.close - 0.15 } : candle)),
  }),
  fib: () => {
    const candles = fromPath(
      join([
        segment(0, 1, 100, 104, 8),
        segment(0, 1, 104, 140, 16),
        segment(0, 1, 140, 126, 10),
        segment(0, 1, 126, 132, 12),
      ]),
    );
    const low = candles[7];
    const high = candles[23];
    return {
      caption: "The impulse runs from the swing low to the swing high. Retracements are measured back from that high. 50% and 61.8% matter when they land on structure.",
      candles,
      drawings: [
        {
          id: "fib-sample",
          type: "fib",
          color: "#e8b84a",
          a: { time: low.time, price: low.low },
          b: { time: high.time, price: high.high },
        },
      ],
    };
  },
  "candle-hammer": () => {
    const lead = fromPath(join([segment(0, 1, 120, 104, 24)]), 0.002);
    const last = lead[lead.length - 1].close;
    const hammer = bar(lead.length, last, last + 0.6, 0.001, 260);
    hammer.low = last - 4.8;
    hammer.high = hammer.close + 0.08;
    const confirm = bar(lead.length + 1, hammer.close, hammer.close + 1.4, 0.002, 220);
    return {
      caption: "Hammer: after a decline, a small body at the top of the bar and a long lower wick. The next bullish close is the confirmation this chart is showing.",
      drawings: [],
      candles: [...lead, hammer, confirm],
    };
  },
  "candle-engulf": () => {
    const lead = fromPath(join([segment(0, 1, 100, 112, 16), segment(0, 1, 112, 108, 6)]), 0.002);
    const i = lead.length;
    const prevClose = lead[i - 1].close;
    const bear = bar(i, prevClose + 0.2, prevClose - 1.4, 0.001, 160);
    const bull = bar(i + 1, bear.close - 0.3, bear.open + 0.6, 0.001, 280);
    return {
      caption: "Bullish engulfing: the second body starts below the first body and closes above it. Location at support matters more than the shape alone.",
      drawings: [],
      candles: [...lead, bear, bull],
    };
  },
  "candle-star": () => {
    const lead = fromPath(join([segment(0, 1, 130, 112, 18)]), 0.002);
    const i = lead.length;
    const a = bar(i, 112, 106, 0.001, 200);
    const b = bar(i + 1, 105.2, 105.6, 0.002, 90);
    const c = bar(i + 2, 105.8, 111.2, 0.001, 240);
    return {
      caption: "Morning star: a long bearish candle, a small indecision candle, then a bullish candle that closes back through the first candle's midpoint.",
      drawings: [],
      candles: [...lead, a, b, c],
    };
  },
  "double-top": () => ({
    caption: "Two highs near the same price, a trough between them, then a close under that trough. The measured idea is the height of the pattern projected down from the break.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 130, 16),
        segment(0, 1, 130, 116, 8),
        segment(0, 1, 116, 130.4, 10),
        segment(0, 1, 130.4, 108, 14),
        segment(0, 1, 108, 110, 6),
      ]),
      0.0016,
    ),
  }),
  "double-bottom": () => ({
    caption: "Two lows near the same price and a peak between them. The pattern is confirmed by a close through that peak, not by the second low alone.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 130, 100, 14),
        segment(0, 1, 100, 114, 8),
        segment(0, 1, 114, 100.3, 10),
        segment(0, 1, 100.3, 122, 14),
      ]),
      0.0016,
    ),
  }),
  "head-shoulders": () => ({
    caption: "Left shoulder, higher head, right shoulder, and a neckline through the two troughs. A close under the neckline is the confirmation.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 118, 8),
        segment(0, 1, 118, 110, 5),
        segment(0, 1, 110, 132, 8),
        segment(0, 1, 132, 109, 6),
        segment(0, 1, 109, 119, 7),
        segment(0, 1, 119, 100, 10),
      ]),
      0.0015,
    ),
  }),
  "inv-head-shoulders": () => ({
    caption: "The inverse pattern: three troughs, the middle one the deepest, then a close through the neckline.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 130, 112, 8),
        segment(0, 1, 112, 120, 5),
        segment(0, 1, 120, 100, 8),
        segment(0, 1, 100, 121, 6),
        segment(0, 1, 121, 111, 7),
        segment(0, 1, 111, 128, 10),
      ]),
      0.0015,
    ),
  }),
  "asc-triangle": () => ({
    caption: "Flat highs, rising lows. Buyers accept higher prices against the same ceiling. The trade is the close through the ceiling, with the ceiling then acting as support.",
    drawings: [],
    candles: fromPath(
      Array.from({ length: 56 }, (_, i) => {
        const ceiling = 120;
        const floor = 104 + i * 0.22;
        const phase = Math.sin(i / 2.15);
        return lerp(floor, ceiling, 0.5 + phase * 0.48);
      }),
      0.0012,
    ),
  }),
  "desc-triangle": () => ({
    caption: "Flat lows, falling highs. Sellers accept lower prices against the same floor.",
    drawings: [],
    candles: fromPath(
      Array.from({ length: 56 }, (_, i) => {
        const floor = 100;
        const ceiling = 116 - i * 0.22;
        const phase = Math.sin(i / 2.15);
        return lerp(floor, ceiling, 0.5 + phase * 0.48);
      }),
      0.0012,
    ),
  }),
  "sym-triangle": () => ({
    caption: "Falling highs and rising lows. Energy is compressing. The triangle does not choose the direction. The close outside it does.",
    drawings: [],
    candles: fromPath(
      Array.from({ length: 56 }, (_, i) => {
        const high = 124 - i * 0.28;
        const low = 100 + i * 0.28;
        return lerp(low, high, 0.5 + Math.sin(i / 2.05) * 0.48);
      }),
      0.0012,
    ),
  }),
  "bull-flag": () => ({
    caption: "A near-vertical pole, then a short, tight drift down. The flag is the pause. Continuation is a close above the pause.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 103, 12),
        segment(0, 1, 103, 122, 7),
        segment(0, 1, 122, 117.5, 8),
        segment(0, 1, 117.5, 126, 8),
      ]),
      0.0012,
    ),
  }),
  "bear-flag": () => ({
    caption: "A sharp drop, then a short, tight drift up. The flag leans against the pole. Continuation is a close under the pause.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 130, 127, 12),
        segment(0, 1, 127, 110, 7),
        segment(0, 1, 110, 114.5, 8),
        segment(0, 1, 114.5, 106, 8),
      ]),
      0.0012,
    ),
  }),
  "rising-wedge": () => ({
    caption: "Both boundaries rise and converge. Each push covers less new ground. Rising wedges often break down, and they also fail.",
    drawings: [],
    candles: fromPath(
      Array.from({ length: 60 }, (_, i) => {
        const low = 100 + i * 0.55;
        const high = 112 + i * 0.28;
        return lerp(low, high, 0.5 + Math.sin(i / 2.2) * 0.48);
      }),
      0.0012,
    ),
  }),
  "falling-wedge": () => {
    const candles = fromPath(
      Array.from({ length: 60 }, (_, i) => {
        const high = 130 - i * 0.45;
        const low = 116 - i * 0.7;
        return lerp(low, high, 0.5 + Math.sin(i / 2.2) * 0.48);
      }),
      0.0012,
    );
    return {
      caption: "Both boundaries fall and converge. Selling makes less progress. Falling wedges often break up.",
      candles,
      drawings: [trendline(candles, 3, 45, "high", "#ff5d73", "fw-high"), trendline(candles, 10, 52, "low", "#2fce9a", "fw-low")],
    };
  },
  "cup-handle": () => ({
    caption: "A rounded base (the cup) returns to the old high, then a shallow pause (the handle). The idea is a break above the rim after the handle.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 120, 104, 10),
        segment(0, 1, 104, 100, 6),
        segment(0, 1, 100, 104, 6),
        segment(0, 1, 104, 119.5, 12),
        segment(0, 1, 119.5, 115.5, 6),
        segment(0, 1, 115.5, 123, 6),
      ]),
      0.0018,
    ),
  }),
  divergence: () => ({
    caption: "The second low in price is lower, but it was a slower decline. RSI at that low is higher. Momentum did not confirm the new low.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 120, 100, 8),
        segment(0, 1, 100, 118, 10),
        segment(0, 1, 118, 112, 4),
        segment(0, 1, 112, 108, 4),
        segment(0, 1, 108, 104, 4),
        segment(0, 1, 104, 99, 6),
        segment(0, 1, 99, 110, 10),
      ]),
      0.002,
    ),
  }),
  elliott: () => ({
    caption: "Five swings up, labeled as a teaching sketch: 1 impulse, 2 pullback, 3 extension, 4 pullback, 5 last push. Wave 3 is not the shortest. Counts are subjective.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 100, 112, 8),
        segment(0, 1, 112, 106, 5),
        segment(0, 1, 106, 128, 10),
        segment(0, 1, 128, 120, 5),
        segment(0, 1, 120, 134, 7),
        segment(0, 1, 134, 124, 6),
        segment(0, 1, 124, 118, 5),
        segment(0, 1, 118, 126, 6),
      ]),
      0.0018,
    ),
  }),
  wyckoff: () => ({
    caption: "A range after a decline. The spring is a brief break under support that snaps back. Markup starts when price leaves the range and holds above it.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 120, 104, 10),
        ...Array.from({ length: 8 }, () => segment(0, 1, 104, 110, 3)),
        segment(0, 1, 110, 101, 3),
        segment(0, 1, 101, 112, 4),
        segment(0, 1, 112, 118, 8),
        segment(0, 1, 118, 124, 6),
      ]),
      0.0015,
    ),
  }),
  smc: () => {
    const candles = fromPath(
      join([
        segment(0, 1, 100, 108, 14),
        segment(0, 1, 108, 103, 6),
        segment(0, 1, 103, 118, 4),
        segment(0, 1, 118, 116, 4),
        segment(0, 1, 116, 124, 10),
      ]),
      0.001,
    );
    const impulse = candles[20];
    const before = candles[18];
    if (impulse && before && impulse.low > before.high) {
      /* already gapped by the path if wicks are small enough */
    }
    candles.forEach((candle, i) => {
      if (i === 19) {
        candle.open = candles[18].close;
        candle.close = candles[18].close + 6;
        candle.low = candle.open - 0.2;
        candle.high = candle.close + 0.3;
        candle.volume = 800;
      }
      if (i === 20) {
        candle.open = candles[19].close;
        candle.close = candle.open + 3;
        candle.low = candles[19].close + 0.8;
        candle.high = candle.close + 0.3;
      }
    });
    return {
      caption: "The last down candle before the impulse is the order-block idea. The gap between wicks after the impulse is a fair value gap: unfinished auction.",
      drawings: [
        {
          id: "ob",
          type: "rect",
          color: "#6aa6ff",
          a: { time: candles[18].time, price: candles[18].high },
          b: { time: candles[18].time, price: candles[18].low },
        },
      ],
      candles,
    };
  },
  ichimoku: () => ({
    caption: "When price is above a rising cloud, the cloud is support. Tenkan (fast) and Kijun (slow) are the short and medium equilibrium prices. The cloud is shifted forward.",
    drawings: [],
    candles: fromPath(
      join([
        segment(0, 1, 90, 100, 20),
        segment(0, 1, 100, 108, 16),
        segment(0, 1, 108, 104, 8),
        segment(0, 1, 104, 122, 20),
        segment(0, 1, 122, 118, 8),
        segment(0, 1, 118, 130, 16),
      ]),
      0.002,
    ),
  }),
};

export function getSample(preset: string): SamplePack {
  const key = (SAMPLE_PRESETS as readonly string[]).includes(preset) ? (preset as SamplePreset) : "trend";
  const pack = packs[key]();
  return {
    ...pack,
    caption: key === preset ? pack.caption : `Unknown sample “${preset}”. Showing a plain trend instead.`,
  };
}
