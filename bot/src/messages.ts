import { formatPercent, formatPrice } from "../../lib/format";
import { agentName, pairLabel } from "./config";
import { summarizeTrades } from "./pnl";
import { topReasons } from "./voting";
import type { AgentStat, ClosedTrade, Portfolio, SizedOrder, Tally, AgentVote } from "./types";

function signedUsdt(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(2)} USDT`;
}

function factorText(value: number): string {
  if (!Number.isFinite(value)) return "no losing trades yet";
  return value.toFixed(2);
}

function agentLine(stats: Record<string, AgentStat>): { best: string; worst: string } {
  const rows = Object.entries(stats).filter(([, stat]) => stat.resolved >= 3);
  if (!rows.length) return { best: "not enough closed trades yet", worst: "not enough closed trades yet" };
  rows.sort((a, b) => b[1].hits / b[1].resolved - a[1].hits / a[1].resolved || a[0].localeCompare(b[0]));
  const label = ([id, stat]: [string, AgentStat]) => `${agentName(id)} ${Math.round((stat.hits / stat.resolved) * 100)}%`;
  return { best: label(rows[0]), worst: label(rows[rows.length - 1]) };
}

export function formatSignal(input: { symbol: string; order: SizedOrder; tally: Tally; votes: AgentVote[] }): string {
  const { symbol, order, tally, votes } = input;
  const icon = order.side === "BUY" ? "🟢" : "🔴";
  const stopPct = ((order.stop - order.entry) / order.entry) * 100;
  const targetPct = ((order.target - order.entry) / order.entry) * 100;
  const reasons = topReasons(votes, order.side, 3);
  return [
    `${icon} ${order.side} ${pairLabel(symbol)}`,
    `Entry ${formatPrice(order.entry)}`,
    `Stop ${formatPrice(order.stop)} (${formatPercent(stopPct)})`,
    `Target ${formatPrice(order.target)} (${formatPercent(targetPct)})`,
    `Leverage ${order.leverage.toFixed(2)}x · risking ${order.riskAmount.toFixed(2)} USDT`,
    `Votes: ${tally.buyVotes} buy, ${tally.sellVotes} sell, ${tally.holdVotes} hold`,
    ...reasons.map((reason) => `• ${reason}`),
  ].join("\n");
}

export function formatClose(trade: ClosedTrade): string {
  const icon = trade.pnl >= 0 ? "✅" : "❌";
  const side = trade.side === "BUY" ? "long" : "short";
  const why = trade.exitReason === "target" ? "Target hit" : trade.exitReason === "liquidated" ? "Isolated margin wiped" : "Stop hit";
  return [
    `${icon} Closed ${pairLabel(trade.symbol)} ${side}`,
    why,
    `${signedUsdt(trade.pnl)} (${formatPercent(trade.pnlPct * 100)} on margin)`,
  ].join("\n");
}

export function formatDailySummary(portfolio: Portfolio, equity: number, day: string): string {
  const stats = summarizeTrades(portfolio.closedTrades);
  const ranks = agentLine(portfolio.agentStats);
  const open = portfolio.positions.length
    ? portfolio.positions.map((position) => `${pairLabel(position.symbol)} ${position.side === "BUY" ? "long" : "short"}`).join(", ")
    : "none";
  const record = stats.count
    ? `Win rate ${Math.round(stats.winRate * 100)}% (${stats.wins}/${stats.count}) · profit factor ${factorText(stats.profitFactor)}`
    : "Win rate n/a · no closed trades yet";
  const paused = !portfolio.paused
    ? "Paused: no"
    : portfolio.pauseReason === "daily"
      ? "Paused: yes, daily loss limit"
      : "Paused: yes, drawdown kill switch";
  return [
    `📋 Paper account ${day} (Asia/Tehran)`,
    `Equity ${equity.toFixed(2)} USDT`,
    record,
    `Open: ${open}`,
    `Best agent: ${ranks.best}`,
    `Worst agent: ${ranks.worst}`,
    paused,
    "Simulated only. Not financial advice.",
  ].join("\n");
}

export function formatReport(input: { symbol: string; tally: Tally; blocked: string | null }): string {
  const { symbol, tally, blocked } = input;
  const note = blocked ? `  · ${blocked}` : "";
  return `${pairLabel(symbol).padEnd(12)} ${tally.vote.padEnd(4)} ${String(Math.round(tally.confidence * 100)).padStart(3)}%   buy ${tally.buyScore.toFixed(2)}  sell ${tally.sellScore.toFixed(2)}${note}`;
}
