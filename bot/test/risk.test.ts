import assert from "node:assert/strict";
import test from "node:test";
import { CONFIG } from "../src/config";
import { fillPrice, netLossPerUnit } from "../src/pnl";
import { createPortfolio } from "../src/portfolio";
import { assessLimits, gate, planOrder } from "../src/risk";
import { inDailySummaryWindow, tehranDay } from "../src/time";
import type { Position } from "../src/types";

test("a wide stop risks the budget at 1x", () => {
  const plan = planOrder({
    equity: 1000,
    cash: 1000,
    entry: 100,
    side: "BUY",
    atr: 10,
    confidence: 1,
    openPositions: 0,
  });
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.order.riskPct, 0.02);
  assert.ok(Math.abs(plan.order.riskAmount - 20) < 0.05);
  assert.equal(plan.order.leverage, 1);
  assert.ok(plan.order.rewardRisk >= 2);
  assert.ok(plan.order.stop < plan.order.entry);
  assert.ok(plan.order.target > plan.order.entry);
  const loss = plan.order.qty * netLossPerUnit("BUY", plan.order.entryFill, fillPrice(plan.order.stop, "BUY", "exit"));
  assert.ok(Math.abs(loss - 20) < 0.05, `expected about 20 USDT at the stop, got ${loss}`);
  assert.ok(plan.order.margin + plan.order.entryFee <= 1000 / CONFIG.maxPositions + 1e-4);
});

test("confidence 0 risks 1% and a short still clears 2:1", () => {
  const plan = planOrder({
    equity: 1000,
    cash: 1000,
    entry: 100,
    side: "SELL",
    atr: 10,
    confidence: 0,
    openPositions: 0,
  });
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.order.riskPct, 0.01);
  assert.ok(Math.abs(plan.order.riskAmount - 10) < 0.05);
  assert.ok(plan.order.stop > plan.order.entry);
  assert.ok(plan.order.target < plan.order.entry);
  assert.ok(plan.order.rewardRisk >= CONFIG.minRewardRisk);
  assert.ok(plan.order.leverage <= CONFIG.maxLeverage);
});

test("a tight stop is capped at 5x and then risks less than the budget", () => {
  const plan = planOrder({
    equity: 100,
    cash: 100,
    entry: 100,
    side: "BUY",
    atr: 0.01,
    confidence: 1,
    openPositions: 0,
  });
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.ok(plan.order.leverage <= CONFIG.maxLeverage + 1e-9);
  assert.ok(plan.order.leverage > 4.5);
  assert.ok(plan.order.riskAmount < 2);
  assert.ok(plan.order.riskAmount > 0);
  assert.ok(plan.order.margin + plan.order.entryFee <= 100 / CONFIG.maxPositions + 1e-3);
  const priceRisk = Math.abs(plan.order.entry - plan.order.stop);
  const priceReward = Math.abs(plan.order.target - plan.order.entry);
  assert.ok(priceReward / priceRisk >= 2);
});

test("the fourth position is refused", () => {
  const plan = planOrder({
    equity: 100,
    cash: 100,
    entry: 100,
    side: "BUY",
    atr: 1,
    confidence: 1,
    openPositions: 3,
  });
  assert.equal(plan.ok, false);
});

test("the gate blocks a pause, a duplicate, a cooldown, and a full book", () => {
  const now = 1_700_000_000;
  assert.equal(gate(createPortfolio(), "BTCUSDT", now), null);

  const daily = { ...createPortfolio(), paused: true, pauseReason: "daily" as const };
  assert.match(gate(daily, "BTCUSDT", now) ?? "", /daily/);

  const killed = { ...createPortfolio(), paused: true, pauseReason: "drawdown" as const };
  assert.match(gate(killed, "BTCUSDT", now) ?? "", /drawdown/);

  const cooling = { ...createPortfolio(), cooldowns: { BTCUSDT: now + 10 } };
  assert.match(gate(cooling, "BTCUSDT", now) ?? "", /cool/);
  assert.equal(gate(cooling, "ETHUSDT", now), null);

  const dummy = { symbol: "BTCUSDT" } as Position;
  const full = {
    ...createPortfolio(),
    positions: [dummy, { ...dummy, symbol: "ETHUSDT" }, { ...dummy, symbol: "SOLUSDT" }],
  };
  assert.match(gate(full, "XRPUSDT", now) ?? "", /maximum/);
  assert.match(gate({ ...createPortfolio(), positions: [dummy] }, "BTCUSDT", now) ?? "", /already/);
});

test("daily loss limit pauses and the next Tehran day clears it", () => {
  const now = new Date(Date.UTC(2026, 11, 15, 12, 0));
  const start = { ...createPortfolio(100), dayKey: tehranDay(now), dayStartEquity: 100, equityPeak: 100 };
  const hit = assessLimits(start, 96.9, now);
  assert.equal(hit.portfolio.paused, true);
  assert.equal(hit.portfolio.pauseReason, "daily");
  assert.equal(hit.alerts.length, 1);
  assert.equal(assessLimits(hit.portfolio, 96.9, now).alerts.length, 0);

  const nextDay = assessLimits(hit.portfolio, 96.9, new Date(Date.UTC(2026, 11, 16, 12, 0)));
  assert.equal(nextDay.portfolio.paused, false);
  assert.equal(nextDay.portfolio.pauseReason, null);
});

test("drawdown kill switch stays on until the dip heals", () => {
  const now = new Date(Date.UTC(2026, 11, 15, 12, 0));
  const start = { ...createPortfolio(100), dayKey: tehranDay(now), dayStartEquity: 100, equityPeak: 100 };
  const tripped = assessLimits(start, 87, now);
  assert.equal(tripped.portfolio.pauseReason, "drawdown");
  assert.match(tripped.alerts[0] ?? "", /kill switch/);

  const stillDown = assessLimits(tripped.portfolio, 90, now);
  assert.equal(stillDown.portfolio.pauseReason, "drawdown");
  assert.equal(stillDown.alerts.length, 0);

  const nextDay = assessLimits(tripped.portfolio, 87, new Date(Date.UTC(2026, 11, 16, 12, 0)));
  assert.equal(nextDay.portfolio.pauseReason, "drawdown");

  const stillDaily = assessLimits(tripped.portfolio, 93, now);
  assert.equal(stillDaily.portfolio.pauseReason, "daily");

  const healed = assessLimits(tripped.portfolio, 98, now);
  assert.equal(healed.portfolio.paused, false);
  assert.equal(healed.portfolio.pauseReason, null);
});

test("the daily summary window is 21:00 to 23:00 in Asia/Tehran", () => {
  assert.equal(inDailySummaryWindow(new Date(Date.UTC(2026, 11, 15, 17, 0))), false);
  assert.equal(inDailySummaryWindow(new Date(Date.UTC(2026, 11, 15, 17, 30))), true);
  assert.equal(inDailySummaryWindow(new Date(Date.UTC(2026, 11, 15, 19, 29))), true);
  assert.equal(inDailySummaryWindow(new Date(Date.UTC(2026, 11, 15, 19, 30))), false);
  assert.equal(tehranDay(new Date(Date.UTC(2026, 11, 15, 17, 30))), "2026-12-15");
});
