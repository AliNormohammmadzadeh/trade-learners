import path from "node:path";
import { CONFIG, pairLabel } from "./config";
import { runCycle } from "./cycle";
import { BAR_SECONDS, closedAsOf, fetchCandles, mapPool, type BarInterval } from "./market";
import { formatReport } from "./messages";
import { markEquity } from "./portfolio";
import { readPortfolio, writePortfolio } from "./state";
import { deliverTelegram } from "./telegram";
import type { Book } from "./types";

/**
 * One paper-trading cycle. Public market data and optional Telegram only.
 * This process never places an exchange order and never reads an exchange API key.
 */

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1];
  return undefined;
}

function isDryRun(): boolean {
  return process.argv.includes("--dry-run") || process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
}

async function loadBooks(limits: Record<BarInterval, number>): Promise<{ books: Record<string, Book>; sources: Set<string>; failures: string[] }> {
  const sources = new Set<string>();
  const failures: string[] = [];
  const books: Record<string, Book> = {};
  const rows = await mapPool(CONFIG.universe, 3, async (symbol) => {
    try {
      const [m15, h1, h4] = await Promise.all([
        fetchCandles(symbol, "15m", limits["15m"]),
        fetchCandles(symbol, "1h", limits["1h"]),
        fetchCandles(symbol, "4h", limits["4h"]),
      ]);
      for (const part of [m15, h1, h4]) sources.add(part.source);
      return { symbol, book: { m15: m15.candles, h1: h1.candles, h4: h4.candles } as Book, error: null };
    } catch (error) {
      return { symbol, book: null, error: error instanceof Error ? error.message : "fetch failed" };
    }
  });
  for (const row of rows) {
    if (row.book) books[row.symbol] = row.book;
    else failures.push(`${pairLabel(row.symbol)}: ${row.error}`);
  }
  return { books, sources, failures };
}

async function main(): Promise<void> {
  const dry = isDryRun();
  const statePath = path.resolve(argValue("--state") ?? path.join(process.cwd(), "bot/state/portfolio.json"));
  const portfolio = readPortfolio(statePath);
  const { books, sources, failures } = await loadBooks({ "15m": 320, "1h": 260, "4h": 280 });
  if (!Object.keys(books).length) {
    console.error("No market data. Nothing was saved.");
    for (const failure of failures) console.error(failure);
    process.exitCode = 1;
    return;
  }

  const judgeOn = Boolean(process.env.LLM_API_KEY?.trim());
  console.log(`Paper cycle ${new Date().toISOString()}`);
  const sourceLabel = [...sources].map((source) => (source === "binance-vision" ? "Binance Vision (data-api.binance.vision)" : "OKX public candles")).join(", ");
  console.log(`Data: ${sourceLabel}. api.binance.com is not used.`);
  console.log(judgeOn ? "Judge: on" : "Judge: off (no LLM_API_KEY)");
  if (dry) console.log("Dry run: Telegram will not be called.");
  for (const failure of failures) console.log(`Skipped ${failure}`);

  const result = await runCycle({ portfolio, books, now: new Date() });
  const nowSec = Date.now() / 1000;
  const prices: Record<string, number> = {};
  for (const [symbol, book] of Object.entries(books)) {
    const closed = closedAsOf(book.m15, BAR_SECONDS["15m"], nowSec);
    const last = closed[closed.length - 1];
    if (last) prices[symbol] = last.close;
  }
  const equity = markEquity(result.portfolio, prices);
  console.log(`Equity ${equity.toFixed(2)} USDT · cash ${result.portfolio.cash.toFixed(2)} · open ${result.portfolio.positions.length} · peak ${result.portfolio.equityPeak.toFixed(2)}`);
  if (result.portfolio.paused) console.log(`Paused (${result.portfolio.pauseReason ?? "yes"})`);
  console.log("");
  for (const report of result.reports) console.log(formatReport(report));
  console.log("");
  for (const note of result.notes) console.log(note);
  if (!result.notes.length) console.log("No new trade.");

  const secrets = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim());
  const pending = dry ? result.portfolio.pendingMessages : [];
  const outbound = dry ? result.messages : [...result.portfolio.pendingMessages, ...result.messages];
  if (!dry) {
    for (const message of outbound) {
      const delivery = await deliverTelegram(message);
      if (delivery === "failed" && secrets) pending.push(message);
    }
  } else {
    for (const message of result.messages) await deliverTelegram(message, { ...process.env, DRY_RUN: "1" });
  }
  const saved = { ...result.portfolio, pendingMessages: pending.slice(-20) };
  writePortfolio(statePath, saved);
  console.log(`Saved paper account to ${statePath}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
