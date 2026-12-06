import type { Metadata } from "next";
import { MarketDetail } from "@/components/market/MarketDetail";
import { MARKETS, getMarket, pairLabel } from "@/lib/markets";

export function generateStaticParams() {
  return MARKETS.map((market) => ({ symbol: market.symbol }));
}

export async function generateMetadata({ params }: { params: Promise<{ symbol: string }> }): Promise<Metadata> {
  const { symbol } = await params;
  const market = getMarket(symbol);
  return { title: market ? `${pairLabel(symbol)} · ${market.name}` : symbol };
}

export default async function MarketPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  return <MarketDetail symbol={symbol.toUpperCase()} />;
}
