"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkline } from "@/components/market/Sparkline";
import { cx, formatCompact, formatPercent, formatPrice, pnlClass } from "@/lib/format";
import { CATEGORIES, MARKETS } from "@/lib/markets";
import { useWatchlist } from "@/lib/storage";
import { useTickers } from "@/lib/useMarketData";
import type { MarketCategory, MarketInfo, Quote } from "@/lib/types";

type SortKey = "listed" | "name" | "price" | "change" | "volume";

export function Dashboard() {
  const router = useRouter();
  const { quotes, sparklines, status, source, error, reload } = useTickers();
  const [watchlist, toggleWatch] = useWatchlist();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | MarketCategory | "watch">("all");
  const [sortKey, setSortKey] = useState<SortKey>("listed");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = MARKETS.filter((market) => {
      if (category === "watch") return watchlist.includes(market.symbol);
      if (category !== "all" && market.category !== category) return false;
      if (!needle) return true;
      return `${market.base} ${market.name} ${market.symbol}`.toLowerCase().includes(needle);
    });
    const order = new Map(MARKETS.map((market, index) => [market.symbol, index]));
    const value = (market: MarketInfo, quote?: Quote) => {
      if (sortKey === "name") return market.name;
      if (sortKey === "price") return quote?.price ?? -1;
      if (sortKey === "change") return quote?.changePercent ?? -999;
      if (sortKey === "volume") return quote?.volumeQuote ?? -1;
      return order.get(market.symbol) ?? 0;
    };
    list = [...list].sort((a, b) => {
      const av = value(a, quotes[a.symbol]);
      const bv = value(b, quotes[b.symbol]);
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "listed") return (Number(av) - Number(bv)) * (sortDir === "asc" ? 1 : 1);
      if (typeof av === "string" && typeof bv === "string") return av.localeCompare(bv) * dir;
      return (Number(av) - Number(bv)) * dir;
    });
    if (sortKey === "listed") {
      list.sort((a, b) => (order.get(a.symbol)! - order.get(b.symbol)!) * (sortDir === "desc" ? 1 : -1));
    }
    return list;
  }, [category, query, quotes, sortDir, sortKey, watchlist]);

  const loaded = Object.values(quotes);
  const gainers = loaded.filter((quote) => quote.changePercent > 0).length;

  function sortBy(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-gold">Markets</p>
          <h1 className="font-display text-3xl tracking-tight sm:text-4xl">Live crypto, ready to study</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Prices, 24h change, quote volume, and a one-day sparkline. Open any market for candles, indicators, drawings, and automatic pattern notes tied to the academy.
          </p>
        </div>
        <Link href="/academy" className="btn">
          Start the academy
        </Link>
      </div>

      <div className="mt-5 flex gap-3 overflow-x-auto pb-1 text-sm">
        {MARKETS.slice(0, 8).map((market) => {
          const quote = quotes[market.symbol];
          return (
            <Link key={market.symbol} href={`/markets/${market.symbol}`} className="card min-w-[140px] px-3 py-2">
              <div className="text-xs text-muted">{market.base}</div>
              <div className="font-mono text-sm">{quote ? formatPrice(quote.price) : "…"}</div>
              <div className={cx("text-xs", pnlClass(quote?.changePercent ?? 0))}>{quote ? formatPercent(quote.changePercent) : ""}</div>
            </Link>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <input className="field w-full sm:w-64" placeholder="Search BTC, gold, solana…" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search markets" />
        {CATEGORIES.map((item) => (
          <button key={item.id} className={cx("chip", category === item.id && "chip-active")} onClick={() => setCategory(item.id)}>
            {item.label}
          </button>
        ))}
        <button className={cx("chip", category === "watch" && "chip-active")} onClick={() => setCategory("watch")}>
          Watchlist ({watchlist.length})
        </button>
        <span className="ml-auto flex items-center gap-2 text-xs text-muted">
          <span className={cx("pulse-dot", status !== "live" && "bg-gold")} />
          {status === "live" ? "Live" : status === "reconnecting" ? "Reconnecting" : status === "polling" ? "Delayed" : status === "error" ? "Offline" : "Loading"}
          {source ? ` · ${source}` : ""}
          {loaded.length ? ` · ${gainers}/${loaded.length} up` : ""}
        </span>
      </div>

      {error && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-down/40 bg-down/10 px-4 py-3 text-sm">
          <p>{error}</p>
          <button className="btn" onClick={reload}>
            Retry
          </button>
        </div>
      )}

      <div className="card mt-4 overflow-hidden">
        <div className="hidden grid-cols-[40px_1.4fr_1fr_0.8fr_0.9fr_110px] gap-2 border-b border-line px-3 py-2 text-xs text-muted md:grid">
          <span />
          <SortButton label="Asset" active={sortKey === "name"} onClick={() => sortBy("name")} />
          <SortButton label="Price" active={sortKey === "price"} onClick={() => sortBy("price")} />
          <SortButton label="24h" active={sortKey === "change"} onClick={() => sortBy("change")} />
          <SortButton label="Volume" active={sortKey === "volume"} onClick={() => sortBy("volume")} />
          <span className="text-right">24h path</span>
        </div>
        {rows.length === 0 && <p className="px-4 py-8 text-sm text-muted">{category === "watch" ? "Star a market to keep it here. The list stays in this browser." : "No markets match that search."}</p>}
        <ul>
          {rows.map((market) => {
            const quote = quotes[market.symbol];
            const up = (quote?.changePercent ?? 0) >= 0;
            return (
              <li key={market.symbol} className="relative border-b border-line/70 last:border-0">
                <div className="grid grid-cols-[32px_1fr_auto] items-center gap-3 px-3 py-3 md:grid-cols-[40px_1.4fr_1fr_0.8fr_0.9fr_110px]">
                  <button
                    className={cx("relative z-10 text-lg", watchlist.includes(market.symbol) ? "text-gold" : "text-muted")}
                    aria-label={watchlist.includes(market.symbol) ? `Remove ${market.base} from watchlist` : `Add ${market.base} to watchlist`}
                    onClick={() => toggleWatch(market.symbol)}
                  >
                    {watchlist.includes(market.symbol) ? "★" : "☆"}
                  </button>
                  <button className="min-w-0 text-left" onClick={() => router.push(`/markets/${market.symbol}`)}>
                    <span className="flex items-center gap-2">
                      <Avatar symbol={market.base} />
                      <span>
                        <span className="block font-medium">{market.base}<span className="text-muted">/USDT</span></span>
                        <span className="block text-xs text-muted">{market.name}</span>
                      </span>
                    </span>
                  </button>
                  <button className="hidden text-left font-mono md:block" onClick={() => router.push(`/markets/${market.symbol}`)}>
                    {quote ? formatPrice(quote.price) : "…"}
                  </button>
                  <button className={cx("hidden text-left font-mono md:block", pnlClass(quote?.changePercent ?? 0))} onClick={() => router.push(`/markets/${market.symbol}`)}>
                    {quote ? formatPercent(quote.changePercent) : "…"}
                  </button>
                  <button className="hidden text-left font-mono text-sm text-muted md:block" onClick={() => router.push(`/markets/${market.symbol}`)}>
                    {quote ? formatCompact(quote.volumeQuote) : "…"}
                  </button>
                  <button className="flex items-center justify-end gap-3 md:block" onClick={() => router.push(`/markets/${market.symbol}`)}>
                    <span className="text-right md:hidden">
                      <span className="block font-mono text-sm">{quote ? formatPrice(quote.price) : "…"}</span>
                      <span className={cx("font-mono text-xs", pnlClass(quote?.changePercent ?? 0))}>{quote ? formatPercent(quote.changePercent) : ""}</span>
                    </span>
                    <span className="inline-block">
                      <Sparkline data={sparklines[market.symbol]} up={up} />
                    </span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function SortButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button className={cx("text-left", active && "text-gold")} onClick={onClick}>
      {label}
    </button>
  );
}

function Avatar({ symbol }: { symbol: string }) {
  let hue = 0;
  for (const char of symbol) hue = (hue * 33 + char.charCodeAt(0)) % 360;
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold text-ink" style={{ background: `hsl(${hue} 70% 62%)` }}>
      {symbol.slice(0, 3)}
    </span>
  );
}
