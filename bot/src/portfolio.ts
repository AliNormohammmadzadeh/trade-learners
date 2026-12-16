import { CONFIG } from "./config";
import { resolveExit } from "./exits";
import { money } from "./math";
import { emptyStats, recordOutcomes } from "./voting";
import type { AgentVote, Candle, ClosedTrade, ExitReason, Portfolio, Position, SizedOrder } from "./types";

export function createPortfolio(cash: number = CONFIG.startCash): Portfolio {
  return {
    version: 1,
    cash,
    equityPeak: cash,
    dayKey: "",
    dayStartEquity: cash,
    paused: false,
    pauseReason: null,
    lastDailySummaryDay: null,
    lastRunAt: null,
    positions: [],
    closedTrades: [],
    cooldowns: {},
    agentStats: emptyStats(),
    pendingMessages: [],
  };
}

export function unrealizedPnl(position: Position, price: number, feeRate = CONFIG.feeRate): number {
  const gross = position.side === "BUY" ? (price - position.entryFill) * position.qty : (position.entryFill - price) * position.qty;
  const exitFee = Math.max(0, price) * position.qty * feeRate;
  // Isolated margin: an open loss cannot eat more than the margin posted for this trade.
  return Math.max(gross - exitFee, -position.margin);
}

export function markEquity(portfolio: Portfolio, prices: Record<string, number>, feeRate = CONFIG.feeRate): number {
  let equity = portfolio.cash;
  for (const position of portfolio.positions) {
    const price = prices[position.symbol];
    if (!(price > 0)) {
      equity += position.margin;
      continue;
    }
    equity += position.margin + unrealizedPnl(position, price, feeRate);
  }
  return equity;
}

export function tryOpen(
  portfolio: Portfolio,
  order: SizedOrder,
  info: { symbol: string; confidence: number; votes: AgentVote[]; now: number; barTime: number },
): { ok: true; portfolio: Portfolio; position: Position } | { ok: false; reason: string } {
  const cost = order.margin + order.entryFee;
  if (cost > portfolio.cash + 1e-6) return { ok: false, reason: "not enough cash" };
  const position: Position = {
    id: `${info.symbol}-${info.now}`,
    symbol: info.symbol,
    side: order.side,
    qty: order.qty,
    entryPrice: order.entry,
    entryFill: order.entryFill,
    stop: order.stop,
    target: order.target,
    leverage: order.leverage,
    margin: order.margin,
    notional: order.notional,
    entryFee: order.entryFee,
    riskAmount: order.riskAmount,
    riskPct: order.riskPct,
    openedAt: info.now,
    lastCheckedTime: info.barTime,
    confidence: info.confidence,
    votes: info.votes,
  };
  return {
    ok: true,
    position,
    portfolio: {
      ...portfolio,
      cash: money(portfolio.cash - cost),
      positions: [...portfolio.positions, position],
    },
  };
}

export function closePosition(
  portfolio: Portfolio,
  positionId: string,
  exitFill: number,
  reason: ExitReason,
  closedAt: number,
): { portfolio: Portfolio; trade: ClosedTrade } | null {
  const position = portfolio.positions.find((row) => row.id === positionId);
  if (!position) return null;
  const gross = position.side === "BUY"
    ? (exitFill - position.entryFill) * position.qty
    : (position.entryFill - exitFill) * position.qty;
  const exitFee = Math.max(0, exitFill) * position.qty * CONFIG.feeRate;
  const worst = -(position.margin + position.entryFee);
  let pnl = money(gross - position.entryFee - exitFee);
  let exitReason = reason;
  if (pnl < worst) {
    pnl = money(worst);
    exitReason = "liquidated";
  }
  const credit = Math.max(0, position.margin + gross - exitFee);
  const trade: ClosedTrade = {
    id: position.id,
    symbol: position.symbol,
    side: position.side,
    qty: position.qty,
    entryFill: position.entryFill,
    exitFill: money(exitFill),
    pnl,
    pnlPct: position.margin > 0 ? pnl / position.margin : 0,
    fees: money(position.entryFee + exitFee),
    exitReason,
    openedAt: position.openedAt,
    closedAt,
    margin: position.margin,
    riskAmount: position.riskAmount,
    votes: position.votes,
  };
  return {
    trade,
    portfolio: {
      ...portfolio,
      cash: money(portfolio.cash + (exitReason === "liquidated" ? 0 : credit)),
      positions: portfolio.positions.filter((row) => row.id !== positionId),
      closedTrades: [...portfolio.closedTrades, trade].slice(-CONFIG.maxClosedTrades),
      cooldowns: { ...portfolio.cooldowns, [position.symbol]: closedAt + CONFIG.cooldownSec },
      agentStats: recordOutcomes(portfolio.agentStats, position.votes, position.side, pnl > 0),
    },
  };
}

export function settleSymbol(
  portfolio: Portfolio,
  symbol: string,
  candles: Candle[],
  barSeconds: number,
  nowSec: number,
): { portfolio: Portfolio; closed: ClosedTrade[] } {
  const closed: ClosedTrade[] = [];
  let next = portfolio;
  const position = next.positions.find((row) => row.symbol === symbol);
  if (!position) return { portfolio: next, closed };
  const fresh = candles.filter((candle) => candle.time > position.lastCheckedTime).sort((a, b) => a.time - b.time);
  let open = position;
  for (const candle of fresh) {
    const hit = resolveExit(open, candle);
    if (!hit) {
      open = { ...open, lastCheckedTime: candle.time };
      continue;
    }
    const closedAt = Math.min(nowSec, candle.time + barSeconds);
    const result = closePosition(
      { ...next, positions: next.positions.map((row) => (row.id === open.id ? open : row)) },
      open.id,
      hit.fill,
      hit.reason,
      closedAt,
    );
    if (!result) break;
    next = result.portfolio;
    closed.push(result.trade);
    break;
  }
  if (!closed.length) {
    next = { ...next, positions: next.positions.map((row) => (row.id === open.id ? open : row)) };
  }
  return { portfolio: next, closed };
}
