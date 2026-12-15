import fs from "node:fs";
import path from "node:path";
import { createPortfolio } from "./portfolio";
import { emptyStats } from "./voting";
import type { AgentStat, ClosedTrade, PauseReason, Portfolio, Position, Side } from "./types";

function isSide(value: unknown): value is Side {
  return value === "BUY" || value === "SELL";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function statOf(value: unknown): AgentStat | null {
  if (!isRecord(value)) return null;
  const weight = value.weight;
  const resolved = value.resolved;
  const hits = value.hits;
  if (typeof weight !== "number" || typeof resolved !== "number" || typeof hits !== "number") return null;
  if (![weight, resolved, hits].every(Number.isFinite)) return null;
  return { weight, resolved, hits };
}

function positionOf(value: unknown): Position {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.symbol !== "string" || !isSide(value.side)) {
    throw new Error("Portfolio has a position that is missing its id, symbol, or side.");
  }
  const numeric = ["qty", "entryPrice", "entryFill", "stop", "target", "leverage", "margin", "notional", "entryFee", "riskAmount", "riskPct", "openedAt", "lastCheckedTime", "confidence"] as const;
  const position = { ...value } as Position;
  for (const key of numeric) {
    if (typeof position[key] !== "number" || !Number.isFinite(position[key])) {
      throw new Error(`Portfolio position ${position.id} has an invalid ${key}.`);
    }
  }
  position.votes = Array.isArray(value.votes) ? (value.votes as Position["votes"]) : [];
  return position;
}

function tradeOf(value: unknown): ClosedTrade {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.symbol !== "string" || !isSide(value.side)) {
    throw new Error("Portfolio history has a trade that is missing its id, symbol, or side.");
  }
  return value as ClosedTrade;
}

export function loadPortfolio(raw: unknown): Portfolio {
  if (!isRecord(raw)) throw new Error("Portfolio file is not a JSON object.");
  if (raw.version !== 1) throw new Error("Portfolio version is not supported.");
  if (typeof raw.cash !== "number" || !Number.isFinite(raw.cash)) throw new Error("Portfolio cash is invalid.");
  const base = createPortfolio(raw.cash);
  const pauseReason: PauseReason = raw.pauseReason === "drawdown" || raw.pauseReason === "daily" ? raw.pauseReason : null;
  const agentStats = { ...emptyStats() };
  if (isRecord(raw.agentStats)) {
    for (const [id, stat] of Object.entries(raw.agentStats)) {
      const parsed = statOf(stat);
      if (parsed) agentStats[id] = parsed;
    }
  }
  const cooldowns: Record<string, number> = {};
  if (isRecord(raw.cooldowns)) {
    for (const [symbol, until] of Object.entries(raw.cooldowns)) {
      if (typeof until === "number" && Number.isFinite(until)) cooldowns[symbol] = until;
    }
  }
  return {
    ...base,
    cash: raw.cash,
    equityPeak: typeof raw.equityPeak === "number" && Number.isFinite(raw.equityPeak) ? raw.equityPeak : raw.cash,
    dayKey: typeof raw.dayKey === "string" ? raw.dayKey : "",
    dayStartEquity: typeof raw.dayStartEquity === "number" && Number.isFinite(raw.dayStartEquity) ? raw.dayStartEquity : raw.cash,
    paused: Boolean(raw.paused),
    pauseReason,
    lastDailySummaryDay: typeof raw.lastDailySummaryDay === "string" ? raw.lastDailySummaryDay : null,
    lastRunAt: typeof raw.lastRunAt === "string" ? raw.lastRunAt : null,
    positions: Array.isArray(raw.positions) ? raw.positions.map(positionOf) : [],
    closedTrades: Array.isArray(raw.closedTrades) ? raw.closedTrades.map(tradeOf).slice(-200) : [],
    cooldowns,
    agentStats,
    pendingMessages: Array.isArray(raw.pendingMessages) ? raw.pendingMessages.filter((item): item is string => typeof item === "string").slice(-20) : [],
  };
}

export function serializePortfolio(portfolio: Portfolio): string {
  const agentStats: Record<string, AgentStat> = {};
  for (const id of Object.keys(portfolio.agentStats).sort()) agentStats[id] = portfolio.agentStats[id];
  const cooldowns: Record<string, number> = {};
  for (const symbol of Object.keys(portfolio.cooldowns).sort()) cooldowns[symbol] = portfolio.cooldowns[symbol];
  const ordered: Portfolio = {
    version: 1,
    cash: portfolio.cash,
    equityPeak: portfolio.equityPeak,
    dayKey: portfolio.dayKey,
    dayStartEquity: portfolio.dayStartEquity,
    paused: portfolio.paused,
    pauseReason: portfolio.pauseReason,
    lastDailySummaryDay: portfolio.lastDailySummaryDay,
    lastRunAt: portfolio.lastRunAt,
    positions: portfolio.positions,
    closedTrades: portfolio.closedTrades,
    cooldowns,
    agentStats,
    pendingMessages: portfolio.pendingMessages,
  };
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

export function readPortfolio(file: string): Portfolio {
  if (!fs.existsSync(file)) return createPortfolio();
  return loadPortfolio(JSON.parse(fs.readFileSync(file, "utf8")));
}

export function writePortfolio(file: string, portfolio: Portfolio): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, serializePortfolio(portfolio));
}
