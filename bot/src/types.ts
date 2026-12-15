import type { Candle, DetectedPattern } from "../../lib/types";

export type { Candle, DetectedPattern };

export type Side = "BUY" | "SELL";
export type Vote = "BUY" | "SELL" | "HOLD";
export type ExitReason = "stop" | "target" | "liquidated";
export type PauseReason = "drawdown" | "daily" | null;
export type TrendBias = "up" | "down" | "flat";

export type AgentVote = {
  agent: string;
  vote: Vote;
  confidence: number;
  reasons: string[];
};

export type AgentStat = {
  weight: number;
  resolved: number;
  hits: number;
};

export type Position = {
  id: string;
  symbol: string;
  side: Side;
  qty: number;
  entryPrice: number;
  entryFill: number;
  stop: number;
  target: number;
  leverage: number;
  margin: number;
  notional: number;
  entryFee: number;
  riskAmount: number;
  riskPct: number;
  openedAt: number;
  lastCheckedTime: number;
  confidence: number;
  votes: AgentVote[];
};

export type ClosedTrade = {
  id: string;
  symbol: string;
  side: Side;
  qty: number;
  entryFill: number;
  exitFill: number;
  pnl: number;
  pnlPct: number;
  fees: number;
  exitReason: ExitReason;
  openedAt: number;
  closedAt: number;
  margin: number;
  riskAmount: number;
  votes: AgentVote[];
};

export type Portfolio = {
  version: 1;
  cash: number;
  equityPeak: number;
  dayKey: string;
  dayStartEquity: number;
  paused: boolean;
  pauseReason: PauseReason;
  lastDailySummaryDay: string | null;
  lastRunAt: string | null;
  positions: Position[];
  closedTrades: ClosedTrade[];
  cooldowns: Record<string, number>;
  agentStats: Record<string, AgentStat>;
  pendingMessages: string[];
};

export type Book = {
  m15: Candle[];
  h1: Candle[];
  h4: Candle[];
};

export type Features = {
  symbol: string;
  price: number;
  atr: number;
  rsi1h: number | null;
  rsi1hPrev: number | null;
  ema20_15: number | null;
  ema50_1h: number | null;
  ema50_4h: number | null;
  ema200_4h: number | null;
  macd: number | null;
  macdSignal: number | null;
  macdHist: number | null;
  macdHistPrev: number | null;
  bbUpper: number | null;
  bbLower: number | null;
  bbMiddle: number | null;
  volumeRatio: number;
  bullishBar: boolean;
  atrRatio: number;
  return1h: number;
  return4h: number;
  patterns: DetectedPattern[];
};

export type MarketView = {
  features: Record<string, Features>;
  breadthUp: number;
  universe: number;
  btcTrend: TrendBias;
  correlation: Record<string, number>;
};

export type SizedOrder = {
  side: Side;
  entry: number;
  stop: number;
  target: number;
  qty: number;
  notional: number;
  margin: number;
  leverage: number;
  riskAmount: number;
  riskPct: number;
  entryFill: number;
  entryFee: number;
  rewardRisk: number;
};

export type Tally = {
  vote: Vote;
  confidence: number;
  buyScore: number;
  sellScore: number;
  holdScore: number;
  buyVotes: number;
  sellVotes: number;
  holdVotes: number;
  quorum: number;
};
