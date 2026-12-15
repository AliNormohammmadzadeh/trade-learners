import { CONFIG, pairLabel } from "./config";
import { runCycle } from "./cycle";
import { fetchCandles, mapPool } from "./market";
import { maxDrawdown, summarizeTrades } from "./pnl";
import { createPortfolio, markEquity } from "./portfolio";
import type { Book } from "./types";

/**
 * Walk recent public candles through the same paper rules as the live cycle.
 * Prints win rate, profit factor, max drawdown, and expectancy. No Telegram and no judge.
 */

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1];
  return undefined;
}

function fmtTime(sec: number): string {
  return new Date(sec * 1000).toISOString().slice(0, 16).replace("T", " ");
}

function fmtPct(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

async function main(): Promise<void> {
  const bars = Math.max(50, Number(argValue("--bars") ?? 600) || 600);
  console.error("Fetching public history (Binance Vision, OKX if a symbol fails)...");
  const books: Record<string, Book> = {};
  const rows = await mapPool(CONFIG.universe, 3, async (symbol) => {
    const [m15, h1, h4] = await Promise.all([
      fetchCandles(symbol, "15m", 1200),
      fetchCandles(symbol, "1h", 800),
      fetchCandles(symbol, "4h", 420),
    ]);
    console.error(`${pairLabel(symbol)} via ${m15.source} · 15m ${m15.candles.length} · 1h ${h1.candles.length} · 4h ${h4.candles.length}`);
    return { symbol, book: { m15: m15.candles, h1: h1.candles, h4: h4.candles } };
  });
  for (const row of rows) books[row.symbol] = row.book;

  const timeline = books.BTCUSDT?.m15 ?? [];
  if (timeline.length < 250) throw new Error("Not enough BTC 15m candles to backtest.");
  const startIndex = Math.max(200, timeline.length - bars);
  let portfolio = createPortfolio(CONFIG.startCash);
  const curve: number[] = [CONFIG.startCash];
  let first = 0;
  let last = 0;

  for (let i = startIndex; i < timeline.length; i++) {
    const nowSec = timeline[i].time + 900;
    const sliced: Record<string, Book> = {};
    for (const symbol of CONFIG.universe) {
      const book = books[symbol];
      if (!book) continue;
      sliced[symbol] = {
        m15: book.m15.filter((candle) => candle.time + 900 <= nowSec),
        h1: book.h1.filter((candle) => candle.time + 3600 <= nowSec),
        h4: book.h4.filter((candle) => candle.time + 14400 <= nowSec),
      };
    }
    if ((sliced.BTCUSDT?.h4.length ?? 0) < 210) continue;
    if (!first) first = nowSec;
    last = nowSec;
    const result = await runCycle({ portfolio, books: sliced, now: new Date(nowSec * 1000), judge: null });
    portfolio = result.portfolio;
    const prices: Record<string, number> = {};
    for (const symbol of CONFIG.universe) {
      const row = sliced[symbol]?.m15[sliced[symbol].m15.length - 1];
      if (row) prices[symbol] = row.close;
    }
    curve.push(markEquity(portfolio, prices));
    if ((i - startIndex) % 100 === 0) console.error(`  walked ${i - startIndex} bars, trades ${portfolio.closedTrades.length}, open ${portfolio.positions.length}`);
  }

  const stats = summarizeTrades(portfolio.closedTrades);
  const drawdown = maxDrawdown(curve);
  const ending = curve[curve.length - 1] ?? CONFIG.startCash;
  const factor = Number.isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : "no losing trades";
  console.log("");
  console.log("Paper backtest (same rules as the live bot, no lookahead on unclosed candles)");
  console.log(`Window: ${fmtTime(first)} → ${fmtTime(last)} UTC`);
  console.log(`Starting equity: ${CONFIG.startCash.toFixed(2)} USDT`);
  console.log(`Ending equity:   ${ending.toFixed(2)} USDT`);
  console.log(`Closed trades:   ${stats.count}`);
  console.log(`Win rate:        ${stats.count ? fmtPct(stats.winRate) : "n/a"}`);
  console.log(`Profit factor:   ${stats.count ? factor : "n/a"}`);
  console.log(`Max drawdown:    ${fmtPct(drawdown)}`);
  console.log(`Expectancy:      ${stats.count ? `${stats.expectancy.toFixed(3)} USDT/trade (${stats.expectancyR.toFixed(3)} R)` : "n/a"}`);
  console.log(`Open at the end: ${portfolio.positions.length}`);
  console.log(`Paused at the end: ${portfolio.paused ? (portfolio.pauseReason ?? "yes") : "no"}`);
  console.log("Simulated fills with 0.05% fees per side and 0.02% slippage. Not financial advice.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
