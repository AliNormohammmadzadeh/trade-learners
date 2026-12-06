export const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d", "1w"] as const;

export type Interval = (typeof INTERVALS)[number];

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type Quote = {
  symbol: string;
  price: number;
  changePercent: number;
  high: number;
  low: number;
  volumeQuote: number;
  open: number;
};

export type MarketCategory = "major" | "alt" | "defi" | "meme" | "commodity";

export type MarketInfo = {
  symbol: string;
  base: string;
  name: string;
  category: MarketCategory;
  coingeckoId: string;
};

export type DrawingPoint = { time: number; price: number };

export type Drawing = {
  id: string;
  type: "hline" | "trend" | "rect" | "fib";
  a: DrawingPoint;
  b: DrawingPoint;
  color: string;
};

export type DrawingTool = "cursor" | "trend" | "hline" | "rect" | "fib" | "eraser";

export type IndicatorSettings = {
  sma: { enabled: boolean; period: number };
  emaFast: { enabled: boolean; period: number };
  emaSlow: { enabled: boolean; period: number };
  bb: { enabled: boolean; period: number; stdDev: number };
  vwap: { enabled: boolean };
  ichimoku: { enabled: boolean };
  rsi: { enabled: boolean; period: number };
  macd: { enabled: boolean; fast: number; slow: number; signal: number };
  stoch: { enabled: boolean; period: number; signal: number };
  atr: { enabled: boolean; period: number };
};

export type LinePoint = { time: number; value: number };

export type HistogramPoint = { time: number; value: number; color: string };

export type ComputedIndicators = {
  sma: LinePoint[];
  emaFast: LinePoint[];
  emaSlow: LinePoint[];
  bbUpper: LinePoint[];
  bbMiddle: LinePoint[];
  bbLower: LinePoint[];
  vwap: LinePoint[];
  tenkan: LinePoint[];
  kijun: LinePoint[];
  spanA: LinePoint[];
  spanB: LinePoint[];
  chikou: LinePoint[];
  rsi: LinePoint[];
  macd: LinePoint[];
  macdSignal: LinePoint[];
  macdHist: HistogramPoint[];
  stochK: LinePoint[];
  stochD: LinePoint[];
  atr: LinePoint[];
};

export type Bias = "bullish" | "bearish" | "neutral";

export type PatternKind = "candle" | "swing" | "level" | "chart" | "divergence" | "zone" | "structure";

export type OverlayPoint = { time: number; price: number; label?: string };

export type OverlayLine = { a: DrawingPoint; b: DrawingPoint };

export type DetectedPattern = {
  id: string;
  kind: PatternKind;
  name: string;
  bias: Bias;
  explanation: string;
  lessonSlug: string;
  timeStart: number;
  timeEnd: number;
  priceHigh: number;
  priceLow: number;
  points: OverlayPoint[];
  lines: OverlayLine[];
  zone?: { timeStart: number; timeEnd: number; priceHigh: number; priceLow: number };
};

export type PatternLayers = {
  candles: boolean;
  levels: boolean;
  charts: boolean;
};

export type LessonLevel = "beginner" | "intermediate" | "advanced";

export type QuizQuestion = {
  question: string;
  choices: string[];
  answer: number;
  explain: string;
};

export type LessonChartTab = {
  id: string;
  label: string;
  preset: string;
};

export type LessonChartConfig = {
  source: "live" | "sample";
  preset?: string;
  symbol?: string;
  interval?: Interval;
  compareInterval?: Interval;
  indicators?: string[];
  showPatterns?: boolean;
  tabs?: LessonChartTab[];
};

export type LessonWidget = "position-size" | "backtest" | "psychology";

export type LessonMeta = {
  slug: string;
  title: string;
  summary: string;
  level: LessonLevel;
  order: number;
  minutes: number;
  chart?: LessonChartConfig;
  widget?: LessonWidget;
};

export type Lesson = LessonMeta & {
  quiz: QuizQuestion[];
  body: string;
};

export type DataStatus = "loading" | "live" | "polling" | "reconnecting" | "error";
