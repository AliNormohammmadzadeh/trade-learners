/** Paper-trading limits. Nothing here talks to an exchange. */
export const CONFIG = {
  startCash: 100,
  feeRate: 0.0005,
  slippage: 0.0002,
  minRiskPct: 0.01,
  maxRiskPct: 0.02,
  maxLeverage: 5,
  maxPositions: 3,
  minRewardRisk: 2,
  atrStopMultiple: 1.5,
  minStopPct: 0.004,
  dailyLossLimit: 0.03,
  maxDrawdown: 0.12,
  drawdownResumeGap: 0.04,
  voteThreshold: 0.3,
  voteMargin: 0.08,
  minDirectionalVotes: 4,
  voterMinConfidence: 0.45,
  weightAlpha: 0.08,
  weightMin: 0.35,
  weightMax: 1.8,
  weightBase: 0.4,
  weightSlope: 1.2,
  priorHits: 5,
  priorResolved: 10,
  cooldownSec: 60 * 60,
  maxClosedTrades: 200,
  summaryStartHour: 21,
  summaryEndHour: 23,
  universe: [
    "BTCUSDT",
    "ETHUSDT",
    "SOLUSDT",
    "BNBUSDT",
    "XRPUSDT",
    "DOGEUSDT",
    "TONUSDT",
    "AVAXUSDT",
    "LINKUSDT",
    "ADAUSDT",
  ],
} as const;

export const AGENTS = [
  { id: "trend", name: "Trend" },
  { id: "momentum", name: "RSI" },
  { id: "macd", name: "MACD" },
  { id: "bollinger", name: "Bollinger" },
  { id: "volume", name: "Volume" },
  { id: "supportResistance", name: "Support/Resistance" },
  { id: "chartPatterns", name: "Chart patterns" },
  { id: "volatility", name: "Volatility" },
  { id: "higherTimeframe", name: "Higher timeframe" },
  { id: "breadth", name: "Breadth" },
  { id: "btcLeader", name: "BTC leader" },
  { id: "riskAdvocate", name: "Devil's advocate" },
] as const;

export type AgentId = (typeof AGENTS)[number]["id"];

export function agentName(id: string): string {
  return AGENTS.find((agent) => agent.id === id)?.name ?? id;
}

export function pairLabel(symbol: string): string {
  if (symbol.endsWith("USDT")) return `${symbol.slice(0, -4)}/USDT`;
  return symbol;
}
