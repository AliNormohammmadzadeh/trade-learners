import { runAgents } from "./agents";
import { CONFIG, pairLabel } from "./config";
import { buildMarketView } from "./features";
import { defaultJudge, type JudgeFn } from "./judge";
import { BAR_SECONDS, closedAsOf } from "./market";
import { formatClose, formatDailySummary, formatSignal } from "./messages";
import { markEquity, settleSymbol, tryOpen } from "./portfolio";
import { assessLimits, gate, planOrder } from "./risk";
import { inDailySummaryWindow, tehranDay } from "./time";
import type { AgentVote, Book, Portfolio, Side, Tally } from "./types";
import { combineVotes, weightsFrom } from "./voting";

export type SymbolReport = {
  symbol: string;
  tally: Tally;
  votes: AgentVote[];
  blocked: string | null;
};

export type CycleResult = {
  portfolio: Portfolio;
  messages: string[];
  reports: SymbolReport[];
  notes: string[];
};

function sliceBook(book: Book): Book {
  return {
    m15: book.m15.slice(-320),
    h1: book.h1.slice(-260),
    h4: book.h4.slice(-280),
  };
}

function closeBook(book: Book, nowSec: number): Book {
  return {
    m15: closedAsOf(book.m15, BAR_SECONDS["15m"], nowSec),
    h1: closedAsOf(book.h1, BAR_SECONDS["1h"], nowSec),
    h4: closedAsOf(book.h4, BAR_SECONDS["4h"], nowSec),
  };
}

/**
 * One paper cycle: settle stops and targets, apply risk limits, then open at most one new simulated trade.
 * `judge` null keeps the run rule-based. Omit it and the default judge runs only when LLM_API_KEY is set.
 */
export async function runCycle(input: {
  portfolio: Portfolio;
  books: Record<string, Book>;
  now: Date;
  judge?: JudgeFn | null;
}): Promise<CycleResult> {
  const nowSec = Math.floor(input.now.getTime() / 1000);
  const judge = input.judge === undefined ? defaultJudge : input.judge;
  const messages: string[] = [];
  const notes: string[] = [];
  const reports: SymbolReport[] = [];
  let portfolio = input.portfolio;

  const closed: Record<string, Book> = {};
  for (const symbol of CONFIG.universe) {
    const book = input.books[symbol];
    if (!book) continue;
    closed[symbol] = closeBook(book, nowSec);
  }

  for (const position of portfolio.positions) {
    const book = closed[position.symbol];
    if (!book) {
      notes.push(`${pairLabel(position.symbol)}: no fresh candles, so the open trade was left alone.`);
      continue;
    }
    const settled = settleSymbol(portfolio, position.symbol, book.m15, BAR_SECONDS["15m"], nowSec);
    portfolio = settled.portfolio;
    for (const trade of settled.closed) messages.push(formatClose(trade));
  }

  const markPrices: Record<string, number> = {};
  for (const [symbol, book] of Object.entries(closed)) {
    const last = book.m15[book.m15.length - 1];
    if (last && last.close > 0) markPrices[symbol] = last.close;
  }
  let equity = markEquity(portfolio, markPrices);
  if (!Number.isFinite(equity)) equity = portfolio.cash;
  const limits = assessLimits(portfolio, equity, input.now);
  portfolio = limits.portfolio;
  for (const alert of limits.alerts) messages.push(`⛔ ${alert}`);

  const view = buildMarketView(Object.fromEntries(Object.entries(closed).map(([symbol, book]) => [symbol, sliceBook(book)])));
  const weights = weightsFrom(portfolio.agentStats);
  const candidates: { symbol: string; tally: Tally; votes: AgentVote[]; price: number; atr: number; barTime: number }[] = [];

  for (const symbol of CONFIG.universe) {
    const features = view.features[symbol];
    if (!features) {
      notes.push(`${pairLabel(symbol)}: not enough candles to score.`);
      continue;
    }
    const votes = runAgents({
      features,
      breadthUp: view.breadthUp,
      btcTrend: view.btcTrend,
      btcReady: Boolean(view.features.BTCUSDT),
      correlation: view.correlation[symbol] ?? 0,
      isBtc: symbol === "BTCUSDT",
    });
    const tally = combineVotes(votes, weights);
    const blocked = gate(portfolio, symbol, nowSec);
    reports.push({ symbol, tally, votes, blocked });
    if (blocked || tally.vote === "HOLD") continue;
    const barTime = closed[symbol]?.m15[closed[symbol].m15.length - 1]?.time ?? nowSec;
    candidates.push({ symbol, tally, votes, price: features.price, atr: features.atr, barTime });
  }

  candidates.sort((a, b) => b.tally.confidence - a.tally.confidence || a.symbol.localeCompare(b.symbol));

  for (const candidate of candidates) {
    let side: Side = candidate.tally.vote === "SELL" ? "SELL" : "BUY";
    let votes = candidate.votes;
    if (judge && (side === "BUY" || side === "SELL")) {
      const judged = await judge({
        symbol: candidate.symbol,
        votes,
        proposed: side,
        confidence: candidate.tally.confidence,
      });
      if (judged.used && judged.vote === "HOLD") {
        notes.push(`${pairLabel(candidate.symbol)}: judge veto. ${judged.reasons[0] ?? "Hold."}`);
        continue;
      }
      if (judged.used && judged.vote !== side && judged.confidence >= 0.65 && (judged.vote === "BUY" || judged.vote === "SELL")) {
        side = judged.vote;
        votes = [...votes, { agent: "judge", vote: side, confidence: judged.confidence, reasons: judged.reasons.length ? judged.reasons : ["Judge flipped the side."] }];
        notes.push(`${pairLabel(candidate.symbol)}: judge flipped the side to ${side}.`);
      }
    }
    const plan = planOrder({
      equity,
      cash: portfolio.cash,
      entry: candidate.price,
      side,
      atr: candidate.atr,
      confidence: candidate.tally.confidence,
      openPositions: portfolio.positions.length,
    });
    if (!plan.ok) {
      notes.push(`${pairLabel(candidate.symbol)}: risk manager veto. ${plan.reason}`);
      continue;
    }
    const opened = tryOpen(portfolio, plan.order, {
      symbol: candidate.symbol,
      confidence: candidate.tally.confidence,
      votes,
      now: nowSec,
      barTime: candidate.barTime,
    });
    if (!opened.ok) {
      notes.push(`${pairLabel(candidate.symbol)}: ${opened.reason}`);
      continue;
    }
    portfolio = opened.portfolio;
    messages.push(formatSignal({ symbol: candidate.symbol, order: plan.order, tally: { ...candidate.tally, vote: side }, votes }));
    notes.push(`Opened ${side} ${pairLabel(candidate.symbol)} at ${plan.order.entryFill}.`);
    break;
  }

  equity = markEquity(portfolio, markPrices);
  const day = tehranDay(input.now);
  if (inDailySummaryWindow(input.now) && portfolio.lastDailySummaryDay !== day) {
    messages.push(formatDailySummary(portfolio, equity, day));
    portfolio = { ...portfolio, lastDailySummaryDay: day };
  }
  portfolio = { ...portfolio, lastRunAt: input.now.toISOString() };
  return { portfolio, messages, reports, notes };
}
