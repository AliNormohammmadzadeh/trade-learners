"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/format";

const LINKS = [
  { href: "/", label: "Markets" },
  { href: "/academy", label: "Academy" },
  { href: "/academy/practice", label: "Practice" },
];

function normalize(path: string) {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

export function SiteHeader() {
  const pathname = normalize(usePathname() || "/");
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-ink/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
            <rect width="32" height="32" rx="8" fill="#171e29" />
            <rect x="5" y="16" width="4" height="10" rx="1" fill="#2fce9a" />
            <rect x="11" y="11" width="4" height="15" rx="1" fill="#8b97ab" />
            <rect x="17" y="13" width="4" height="13" rx="1" fill="#ff5d73" />
            <rect x="23" y="6" width="4" height="20" rx="1" fill="#e8b84a" />
          </svg>
          <span className="whitespace-nowrap font-display text-base tracking-tight sm:text-lg">Trade Learners</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          {LINKS.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname === link.href || pathname.startsWith(`${link.href}/`);
            const practice = link.href === "/academy/practice";
            const academyOnly = link.href === "/academy" && (pathname === "/academy/practice" || pathname.startsWith("/academy/practice/"));
            const on = practice ? pathname.startsWith("/academy/practice") : active && !academyOnly;
            return (
              <Link key={link.href} href={link.href} className={cx("rounded-lg px-2 py-1.5 sm:px-3", on ? "bg-gold/15 text-gold" : "text-muted hover:text-white")}>
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto max-w-7xl px-4 py-10 text-xs leading-relaxed text-muted">
      <p>
        Trade Learners is an educational project. Nothing here is financial advice, a signal, or a recommendation to buy or sell. Markets can move against any pattern.
      </p>
      <p className="mt-2">
        Prices and candles come from Binance public market data (`data-api.binance.vision`, with `api.binance.com` and CoinGecko as fallbacks). No API key is used. Charts use{" "}
        <a className="text-gold" href="https://github.com/tradingview/lightweight-charts">
          TradingView Lightweight Charts
        </a>
        . Indicators and candlestick scans use{" "}
        <a className="text-gold" href="https://github.com/anandanand84/technicalindicators">
          technicalindicators
        </a>
        . PAX Gold (PAXG) is a tokenized gold market, not a spot forex feed.
      </p>
    </footer>
  );
}
