"use client";

import Link from "next/link";
import { useState } from "react";
import { ChartWorkspace } from "@/components/chart/ChartWorkspace";
import { cx, formatCompact, formatPercent, formatPrice, pnlClass } from "@/lib/format";
import { getMarket, pairLabel } from "@/lib/markets";
import { useWatchlist } from "@/lib/storage";
import { useKlines, useTickers } from "@/lib/useMarketData";
import type { Interval } from "@/lib/types";

export function MarketDetail({ symbol }: { symbol: string }) {
  const market = getMarket(symbol);
  const [interval, setInterval] = useState<Interval>("4h");
  const { candles, status, source, error, reload } = useKlines(symbol, interval, 500);
  const tickers = useTickers();
  const [watchlist, toggleWatch] = useWatchlist();
  const quote = tickers.quotes[symbol];
  const last = candles[candles.length - 1];
  const price = quote?.price ?? last?.close;
  const change = quote?.changePercent;

  if (!market) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-display text-3xl">Unknown market</h1>
        <Link className="btn mt-4" href="/">
          Back to markets
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      <Link href="/" className="text-sm text-muted hover:text-white">
        ← Markets
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl tracking-tight">{pairLabel(symbol)}</h1>
            <button className={cx("text-xl", watchlist.includes(symbol) ? "text-gold" : "text-muted")} onClick={() => toggleWatch(symbol)} aria-label="Toggle watchlist">
              {watchlist.includes(symbol) ? "★" : "☆"}
            </button>
          </div>
          <p className="text-sm text-muted">{market.name}</p>
          <p className="mt-2 font-mono text-2xl">
            {price != null ? formatPrice(price) : "…"}{" "}
            {change != null && <span className={cx("text-base", pnlClass(change))}>{formatPercent(change)}</span>}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-xs text-muted">24h high</dt>
            <dd className="font-mono">{quote ? formatPrice(quote.high) : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">24h low</dt>
            <dd className="font-mono">{quote ? formatPrice(quote.low) : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Quote volume</dt>
            <dd className="font-mono">{quote ? formatCompact(quote.volumeQuote) : "—"}</dd>
          </div>
        </dl>
      </div>
      {source && <p className="mt-2 text-xs text-muted">Candles: {source}</p>}
      {error && (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-down/40 bg-down/10 px-4 py-3 text-sm">
          <p>{error}</p>
          <button className="btn" onClick={reload}>
            Retry
          </button>
        </div>
      )}
      <div className="mt-4">
        <ChartWorkspace storageKey={symbol} candles={candles} interval={interval} onInterval={setInterval} status={status} />
      </div>
    </div>
  );
}
