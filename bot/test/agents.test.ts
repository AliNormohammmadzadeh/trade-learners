import assert from "node:assert/strict";
import test from "node:test";
import { AGENTS } from "../src/config";
import { runAgents } from "../src/agents";
import { runCycle } from "../src/cycle";
import { buildMarketView } from "../src/features";
import { defaultJudge } from "../src/judge";
import { parseOkxRows, okxInstId } from "../src/market";
import { createPortfolio, markEquity } from "../src/portfolio";
import { readPortfolio } from "../src/state";
import path from "node:path";
import { bookFrom15m, trendCandles } from "./candles";

const START = 1_700_000_000;

test("OKX rows come out oldest first", () => {
  const candles = parseOkxRows([
    ["2000", "2", "3", "1", "2.5", "9"],
    ["1000", "1", "2", "0.5", "1.5", "8"],
  ]);
  assert.equal(candles.length, 2);
  assert.equal(candles[0].time, 1);
  assert.equal(candles[0].close, 1.5);
  assert.equal(candles[1].close, 2.5);
  assert.equal(okxInstId("SOLUSDT"), "SOL-USDT");
});

test("the judge stays off when no API key is set", async () => {
  const previous = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  try {
    const result = await defaultJudge({
      symbol: "BTCUSDT",
      votes: [],
      proposed: "BUY",
      confidence: 0.6,
    });
    assert.equal(result.used, false);
    assert.equal(result.vote, "BUY");
  } finally {
    if (previous === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = previous;
  }
});

test("twelve agents each vote on a rising market", () => {
  const book = bookFrom15m(trendCandles(100, 3600, 900, 0.0003, START));
  const view = buildMarketView({ BTCUSDT: book, ETHUSDT: book });
  const features = view.features.BTCUSDT;
  assert.ok(features);
  const votes = runAgents({
    features,
    breadthUp: view.breadthUp,
    btcTrend: view.btcTrend,
    btcReady: true,
    correlation: 1,
    isBtc: true,
  });
  assert.deepEqual(votes.map((vote) => vote.agent), AGENTS.map((agent) => agent.id));
  for (const vote of votes) {
    assert.ok(vote.confidence >= 0 && vote.confidence <= 1);
    assert.ok(vote.reasons[0] && vote.reasons[0].length > 0);
    assert.ok(vote.vote === "BUY" || vote.vote === "SELL" || vote.vote === "HOLD");
  }
  assert.equal(votes.find((vote) => vote.agent === "trend")?.vote, "BUY");
  assert.equal(votes.find((vote) => vote.agent === "higherTimeframe")?.vote, "BUY");
});

test("a cycle on synthetic books keeps leverage and cash inside the rules", async () => {
  const btc = bookFrom15m(trendCandles(100, 3600, 900, 0.0003, START));
  const eth = bookFrom15m(trendCandles(50, 3600, 900, 0.00025, START));
  const last = btc.m15[btc.m15.length - 1];
  const result = await runCycle({
    portfolio: createPortfolio(100),
    books: { BTCUSDT: btc, ETHUSDT: eth },
    now: new Date((last.time + 900) * 1000),
    judge: null,
  });
  const equity = markEquity(result.portfolio, { BTCUSDT: last.close, ETHUSDT: eth.m15[eth.m15.length - 1].close });
  assert.ok(Number.isFinite(equity));
  assert.ok(equity > 0);
  const locked = result.portfolio.positions.reduce((sum, position) => sum + position.margin, 0);
  assert.ok(result.portfolio.cash + locked <= 100 + 1e-6);
  assert.ok(result.reports.length >= 2);
  for (const position of result.portfolio.positions) {
    assert.ok(position.leverage <= 5 + 1e-9);
    assert.ok(position.leverage >= 1);
    const risk = Math.abs(position.entryPrice - position.stop);
    const reward = Math.abs(position.target - position.entryPrice);
    assert.ok(reward / risk >= 2);
  }
});

test("the seed account is 100 USDT and flat", () => {
  const portfolio = readPortfolio(path.join(process.cwd(), "bot/state/portfolio.json"));
  assert.equal(portfolio.version, 1);
  assert.equal(portfolio.cash, 100);
  assert.equal(portfolio.positions.length, 0);
  assert.equal(portfolio.paused, false);
  assert.equal(Object.keys(portfolio.agentStats).length, AGENTS.length);
});
