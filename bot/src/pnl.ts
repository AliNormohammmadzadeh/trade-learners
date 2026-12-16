import { CONFIG } from "./config";
import { money } from "./math";
import type { Side } from "./types";

export type FillRole = "entry" | "exit";

/** Slippage is always against the paper account. */
export function fillPrice(price: number, side: Side, role: FillRole, slippage = CONFIG.slippage): number {
  const payMore = (side === "BUY" && role === "entry") || (side === "SELL" && role === "exit");
  const sign = payMore ? 1 : -1;
  return price * (1 + sign * slippage);
}

export function rawFromFill(fill: number, side: Side, role: FillRole, slippage = CONFIG.slippage): number {
  const payMore = (side === "BUY" && role === "entry") || (side === "SELL" && role === "exit");
  const sign = payMore ? 1 : -1;
  const denom = 1 + sign * slippage;
  return denom === 0 ? fill : fill / denom;
}

/** Loss per coin at the stop, including both fees. */
export function netLossPerUnit(side: Side, entryFill: number, stopFill: number, feeRate = CONFIG.feeRate): number {
  const priceLoss = side === "BUY" ? entryFill - stopFill : stopFill - entryFill;
  return priceLoss + feeRate * (entryFill + stopFill);
}

/** Gain per coin at the target, after both fees. */
export function netGainPerUnit(side: Side, entryFill: number, targetFill: number, feeRate = CONFIG.feeRate): number {
  const priceGain = side === "BUY" ? targetFill - entryFill : entryFill - targetFill;
  return priceGain - feeRate * (entryFill + targetFill);
}

/** Target fill that makes net reward / net risk equal the requested multiple. */
export function targetFillFor(
  side: Side,
  entryFill: number,
  netRisk: number,
  minRewardRisk = CONFIG.minRewardRisk,
  feeRate = CONFIG.feeRate,
): number {
  const reward = minRewardRisk * netRisk;
  if (side === "BUY") return (reward + entryFill * (1 + feeRate)) / (1 - feeRate);
  return (entryFill * (1 - feeRate) - reward) / (1 + feeRate);
}

export function roundTripPnl(
  side: Side,
  qty: number,
  entryFill: number,
  exitFill: number,
  feeRate = CONFIG.feeRate,
): { gross: number; fees: number; pnl: number } {
  const gross = side === "BUY" ? (exitFill - entryFill) * qty : (entryFill - exitFill) * qty;
  const fees = feeRate * qty * (entryFill + exitFill);
  return { gross: money(gross), fees: money(fees), pnl: money(gross - fees) };
}

export type TradeSummary = {
  count: number;
  wins: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  expectancyR: number;
};

export function summarizeTrades(trades: { pnl: number; riskAmount: number }[]): TradeSummary {
  const count = trades.length;
  if (!count) {
    return { count: 0, wins: 0, winRate: 0, profitFactor: 0, expectancy: 0, expectancyR: 0 };
  }
  let wins = 0;
  let grossWin = 0;
  let grossLoss = 0;
  let pnlSum = 0;
  let rSum = 0;
  for (const trade of trades) {
    pnlSum += trade.pnl;
    if (trade.riskAmount > 0) rSum += trade.pnl / trade.riskAmount;
    if (trade.pnl > 0) {
      wins += 1;
      grossWin += trade.pnl;
    } else {
      grossLoss += Math.abs(trade.pnl);
    }
  }
  return {
    count,
    wins,
    winRate: wins / count,
    profitFactor: grossLoss === 0 ? (grossWin > 0 ? Number.POSITIVE_INFINITY : 0) : grossWin / grossLoss,
    expectancy: pnlSum / count,
    expectancyR: rSum / count,
  };
}

export function maxDrawdown(equity: number[]): number {
  let peak = equity[0] ?? 0;
  let worst = 0;
  for (const value of equity) {
    if (value > peak) peak = value;
    if (peak > 0) worst = Math.max(worst, (peak - value) / peak);
  }
  return worst;
}
