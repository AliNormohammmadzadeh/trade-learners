import assert from "node:assert/strict";
import test from "node:test";
import { resolveExit } from "../src/exits";
import { maxDrawdown, roundTripPnl, summarizeTrades } from "../src/pnl";
import { fillPrice } from "../src/pnl";
import { closePosition, createPortfolio, tryOpen } from "../src/portfolio";
import { planOrder } from "../src/risk";
import type { Candle } from "../src/types";

test("slippage is against the account and fees are 0.05% per side", () => {
  assert.equal(fillPrice(100, "BUY", "entry", 0.0002), 100.02);
  assert.equal(fillPrice(100, "BUY", "exit", 0.0002), 99.98);
  assert.equal(fillPrice(100, "SELL", "entry", 0.0002), 99.98);
  assert.equal(fillPrice(100, "SELL", "exit", 0.0002), 100.02);

  const long = roundTripPnl("BUY", 1, 100, 110, 0.0005);
  assert.equal(long.fees, 0.105);
  assert.equal(long.pnl, 9.895);

  const short = roundTripPnl("SELL", 2, 50, 40, 0.0005);
  assert.equal(short.gross, 20);
  assert.equal(short.fees, 0.09);
  assert.equal(short.pnl, 19.91);
});

test("a candle that hits the stop and the target exits at the stop", () => {
  const both: Candle = { time: 1, open: 105, high: 111, low: 99, close: 102, volume: 1 };
  const hit = resolveExit({ side: "BUY", stop: 100, target: 110 }, both);
  assert.equal(hit?.reason, "stop");
  assert.ok(Math.abs((hit?.fill ?? 0) - 100 * (1 - 0.0002)) < 1e-9);

  const shortBoth: Candle = { time: 1, open: 100, high: 111, low: 89, close: 95, volume: 1 };
  const shortHit = resolveExit({ side: "SELL", stop: 110, target: 90 }, shortBoth);
  assert.equal(shortHit?.reason, "stop");
  assert.ok(Math.abs((shortHit?.fill ?? 0) - 110 * (1 + 0.0002)) < 1e-9);
});

test("a gap through the stop fills at the open", () => {
  const gap: Candle = { time: 1, open: 99, high: 105, low: 98, close: 104, volume: 1 };
  const hit = resolveExit({ side: "BUY", stop: 100, target: 110 }, gap);
  assert.equal(hit?.reason, "stop");
  assert.ok(Math.abs((hit?.fill ?? 0) - 99 * (1 - 0.0002)) < 1e-9);
});

test("a target that is not crossed does not exit", () => {
  const quiet: Candle = { time: 2, open: 105, high: 109, low: 101, close: 108, volume: 1 };
  assert.equal(resolveExit({ side: "BUY", stop: 100, target: 110 }, quiet), null);
  const target: Candle = { time: 3, open: 105, high: 111, low: 101, close: 108, volume: 1 };
  assert.equal(resolveExit({ side: "BUY", stop: 100, target: 110 }, target)?.reason, "target");
});

test("cash after a winning long equals the starting cash plus P/L", () => {
  const plan = planOrder({ equity: 1000, cash: 1000, entry: 100, side: "BUY", atr: 10, confidence: 1, openPositions: 0 });
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  const opened = tryOpen(createPortfolio(1000), plan.order, {
    symbol: "BTCUSDT",
    confidence: 1,
    votes: [{ agent: "trend", vote: "BUY", confidence: 0.8, reasons: ["up"] }],
    now: 10,
    barTime: 10,
  });
  assert.equal(opened.ok, true);
  if (!opened.ok) return;
  assert.ok(Math.abs(opened.portfolio.cash - (1000 - plan.order.margin - plan.order.entryFee)) < 1e-6);

  const closed = closePosition(opened.portfolio, opened.position.id, fillPrice(plan.order.target, "BUY", "exit"), "target", 80);
  assert.ok(closed);
  if (!closed) return;
  assert.equal(closed.trade.exitReason, "target");
  assert.ok(closed.trade.pnl > 0);
  assert.ok(Math.abs(closed.portfolio.cash - (1000 + closed.trade.pnl)) < 1e-4);
  assert.equal(closed.portfolio.positions.length, 0);
  assert.equal(closed.portfolio.agentStats.trend.resolved, 1);
  assert.equal(closed.portfolio.agentStats.trend.hits, 1);
});

test("a short loss reduces cash and an isolated blow-up cannot exceed the margin", () => {
  const plan = planOrder({ equity: 1000, cash: 1000, entry: 100, side: "SELL", atr: 2, confidence: 0.5, openPositions: 0 });
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  const opened = tryOpen(createPortfolio(1000), plan.order, {
    symbol: "ETHUSDT",
    confidence: 0.5,
    votes: [],
    now: 10,
    barTime: 10,
  });
  assert.equal(opened.ok, true);
  if (!opened.ok) return;

  const loss = closePosition(opened.portfolio, opened.position.id, plan.order.stop * 1.5, "stop", 90);
  assert.ok(loss);
  if (!loss) return;
  assert.ok(loss.trade.pnl < 0);
  assert.ok(loss.trade.pnl >= -(plan.order.margin + plan.order.entryFee) - 1e-6);
  assert.ok(loss.portfolio.cash >= -1e-6);
  assert.ok(Math.abs(loss.portfolio.cash - (1000 + loss.trade.pnl)) < 1e-4);

  const wiped = closePosition(opened.portfolio, opened.position.id, 10_000, "stop", 90);
  assert.ok(wiped);
  if (!wiped) return;
  assert.equal(wiped.trade.exitReason, "liquidated");
  assert.ok(Math.abs(wiped.trade.pnl + plan.order.margin + plan.order.entryFee) < 1e-6);
  assert.ok(wiped.portfolio.cash >= -1e-6);
});

test("profit factor, expectancy, and max drawdown", () => {
  const stats = summarizeTrades([
    { pnl: 10, riskAmount: 5 },
    { pnl: 5, riskAmount: 5 },
    { pnl: -5, riskAmount: 5 },
  ]);
  assert.equal(stats.wins, 2);
  assert.equal(stats.winRate, 2 / 3);
  assert.equal(stats.profitFactor, 3);
  assert.ok(Math.abs(stats.expectancy - 10 / 3) < 1e-9);
  assert.equal(summarizeTrades([{ pnl: 4, riskAmount: 2 }]).profitFactor, Number.POSITIVE_INFINITY);
  assert.equal(summarizeTrades([]).count, 0);
  assert.ok(Math.abs(maxDrawdown([100, 110, 90]) - 20 / 110) < 1e-12);
});
