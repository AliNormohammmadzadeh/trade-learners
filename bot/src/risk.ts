import { CONFIG } from "./config";
import { clamp, money } from "./math";
import { fillPrice, netGainPerUnit, netLossPerUnit, rawFromFill, targetFillFor } from "./pnl";
import { tehranDay } from "./time";
import type { Portfolio, Side, SizedOrder } from "./types";

export type PlanResult = { ok: true; order: SizedOrder } | { ok: false; reason: string };

export function planOrder(input: {
  equity: number;
  cash: number;
  entry: number;
  side: Side;
  atr: number;
  confidence: number;
  openPositions: number;
}): PlanResult {
  const { equity, cash, entry, side, atr, confidence, openPositions } = input;
  if (!(equity > 0) || !(cash > 0) || !(entry > 0) || !(atr > 0)) {
    return { ok: false, reason: "missing a price or the account is empty" };
  }
  if (openPositions >= CONFIG.maxPositions) return { ok: false, reason: "already holding the maximum of 3 positions" };
  if (openPositions < 0) return { ok: false, reason: "position count is invalid" };

  const riskPct = CONFIG.minRiskPct + (CONFIG.maxRiskPct - CONFIG.minRiskPct) * clamp(confidence, 0, 1);
  const riskAmount = equity * riskPct;
  const stopDistance = Math.max(atr * CONFIG.atrStopMultiple, entry * CONFIG.minStopPct);
  const stop = side === "BUY" ? entry - stopDistance : entry + stopDistance;
  if (!(stop > 0)) return { ok: false, reason: "the stop would be at or below zero" };

  const entryFill = fillPrice(entry, side, "entry");
  const stopFill = fillPrice(stop, side, "exit");
  const netRisk = netLossPerUnit(side, entryFill, stopFill);
  if (!(netRisk > 0)) return { ok: false, reason: "the stop is not beyond the fill" };

  let targetFill = targetFillFor(side, entryFill, netRisk);
  let target = money(rawFromFill(targetFill, side, "exit"));
  let rewardRisk = netGainPerUnit(side, entryFill, fillPrice(target, side, "exit")) / netRisk;
  if (rewardRisk < CONFIG.minRewardRisk) {
    const need = CONFIG.minRewardRisk * netRisk;
    const gain = netGainPerUnit(side, entryFill, fillPrice(target, side, "exit"));
    const perRaw = side === "BUY"
      ? (1 - CONFIG.feeRate) * (1 - CONFIG.slippage)
      : (1 + CONFIG.feeRate) * (1 + CONFIG.slippage);
    const delta = (need - gain) / perRaw + entry * 1e-8;
    target = money(side === "BUY" ? target + delta : target - delta);
    targetFill = fillPrice(target, side, "exit");
    rewardRisk = netGainPerUnit(side, entryFill, targetFill) / netRisk;
  }
  if (side === "BUY" && !(target > entry)) return { ok: false, reason: "the target is not above the entry" };
  if (side === "SELL" && !(target > 0 && target < entry)) return { ok: false, reason: "the target is not below the entry" };
  if (!(rewardRisk >= CONFIG.minRewardRisk)) return { ok: false, reason: "reward is below 2:1 after fees" };

  let qty = riskAmount / netRisk;
  let notional = qty * entryFill;
  let entryFee = notional * CONFIG.feeRate;
  const slotsLeft = Math.max(1, CONFIG.maxPositions - openPositions);
  const slotCash = cash / slotsLeft;
  const maxNotional = slotCash / (1 / CONFIG.maxLeverage + CONFIG.feeRate);
  if (notional > maxNotional) {
    notional = maxNotional;
    qty = notional / entryFill;
    entryFee = notional * CONFIG.feeRate;
  }
  const available = slotCash - entryFee;
  if (!(qty > 0) || !(available > 0) || !(notional > 0)) return { ok: false, reason: "not enough free cash for the margin" };
  if (notional < 5) return { ok: false, reason: "the position would be under 5 USDT" };

  let leverage = notional / available;
  if (leverage < 1) leverage = 1;
  if (leverage > CONFIG.maxLeverage) leverage = CONFIG.maxLeverage;
  const margin = notional / leverage;
  if (margin + entryFee > cash + 1e-6) return { ok: false, reason: "margin and fees do not fit in cash" };

  const actualRisk = qty * netRisk;
  if (actualRisk < equity * CONFIG.minRiskPct * 0.25) {
    return { ok: false, reason: "after the 5x cap the trade would risk too little to cover the fees" };
  }

  return {
    ok: true,
    order: {
      side,
      entry,
      stop: money(stop),
      target: money(target),
      qty: money(qty),
      notional: money(notional),
      margin: money(margin),
      leverage,
      riskAmount: money(Math.min(riskAmount, actualRisk)),
      riskPct: Math.round(riskPct * 1e6) / 1e6,
      entryFill: money(entryFill),
      entryFee: money(entryFee),
      rewardRisk,
    },
  };
}

export function gate(portfolio: Portfolio, symbol: string, nowSec: number): string | null {
  if (portfolio.paused && portfolio.pauseReason === "drawdown") return "the drawdown kill switch is on";
  if (portfolio.paused && portfolio.pauseReason === "daily") return "the daily loss limit is on";
  if (portfolio.positions.some((position) => position.symbol === symbol)) return "already in this coin";
  if ((portfolio.cooldowns[symbol] ?? 0) > nowSec) return "cooling down after a trade on this coin";
  if (portfolio.positions.length >= CONFIG.maxPositions) return "already holding the maximum of 3 positions";
  return null;
}

export function assessLimits(
  portfolio: Portfolio,
  equity: number,
  now: Date,
): { portfolio: Portfolio; alerts: string[] } {
  const alerts: string[] = [];
  let next: Portfolio = { ...portfolio, equityPeak: Math.max(portfolio.equityPeak, equity) };
  const today = tehranDay(now);
  if (next.dayKey !== today) {
    const wasDaily = next.paused && next.pauseReason === "daily";
    next = { ...next, dayKey: today, dayStartEquity: equity };
    if (wasDaily) {
      next = { ...next, paused: false, pauseReason: null };
      alerts.push("Daily loss limit reset. Paper trading can look for new trades again.");
    }
  }

  const peak = next.equityPeak > 0 ? next.equityPeak : equity;
  const drawdown = peak > 0 ? (peak - equity) / peak : 0;
  if (drawdown >= CONFIG.maxDrawdown) {
    if (!(next.paused && next.pauseReason === "drawdown")) {
      alerts.push(
        `Drawdown kill switch. Equity is ${(drawdown * 100).toFixed(1)}% under the peak (${equity.toFixed(2)} USDT). New paper trades are paused until the dip heals.`,
      );
    }
    next = { ...next, paused: true, pauseReason: "drawdown" };
  } else if (next.pauseReason === "drawdown" && drawdown <= CONFIG.maxDrawdown - CONFIG.drawdownResumeGap) {
    next = { ...next, paused: false, pauseReason: null };
    alerts.push("Drawdown cooled off. The kill switch is off and paper trading can look for trades again.");
  }

  if (next.pauseReason !== "drawdown" && next.dayStartEquity > 0) {
    const dayLoss = (next.dayStartEquity - equity) / next.dayStartEquity;
    if (dayLoss >= CONFIG.dailyLossLimit) {
      if (!(next.paused && next.pauseReason === "daily")) {
        alerts.push(
          `Daily loss limit. The paper account is down ${(dayLoss * 100).toFixed(1)}% today. No new trades until the next day in Asia/Tehran.`,
        );
      }
      next = { ...next, paused: true, pauseReason: "daily" };
    }
  }

  return { portfolio: next, alerts };
}
