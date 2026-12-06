import type { MarketCategory, MarketInfo } from "./types";

export const MARKETS: MarketInfo[] = [
  { symbol: "BTCUSDT", base: "BTC", name: "Bitcoin", category: "major", coingeckoId: "bitcoin" },
  { symbol: "ETHUSDT", base: "ETH", name: "Ethereum", category: "major", coingeckoId: "ethereum" },
  { symbol: "BNBUSDT", base: "BNB", name: "BNB", category: "major", coingeckoId: "binancecoin" },
  { symbol: "SOLUSDT", base: "SOL", name: "Solana", category: "major", coingeckoId: "solana" },
  { symbol: "XRPUSDT", base: "XRP", name: "XRP", category: "major", coingeckoId: "ripple" },
  { symbol: "ADAUSDT", base: "ADA", name: "Cardano", category: "major", coingeckoId: "cardano" },
  { symbol: "DOGEUSDT", base: "DOGE", name: "Dogecoin", category: "meme", coingeckoId: "dogecoin" },
  { symbol: "TONUSDT", base: "TON", name: "Toncoin", category: "major", coingeckoId: "the-open-network" },
  { symbol: "AVAXUSDT", base: "AVAX", name: "Avalanche", category: "major", coingeckoId: "avalanche-2" },
  { symbol: "LINKUSDT", base: "LINK", name: "Chainlink", category: "defi", coingeckoId: "chainlink" },
  { symbol: "TRXUSDT", base: "TRX", name: "TRON", category: "major", coingeckoId: "tron" },
  { symbol: "DOTUSDT", base: "DOT", name: "Polkadot", category: "alt", coingeckoId: "polkadot" },
  { symbol: "POLUSDT", base: "POL", name: "Polygon", category: "alt", coingeckoId: "polygon-ecosystem-token" },
  { symbol: "LTCUSDT", base: "LTC", name: "Litecoin", category: "major", coingeckoId: "litecoin" },
  { symbol: "BCHUSDT", base: "BCH", name: "Bitcoin Cash", category: "major", coingeckoId: "bitcoin-cash" },
  { symbol: "UNIUSDT", base: "UNI", name: "Uniswap", category: "defi", coingeckoId: "uniswap" },
  { symbol: "ATOMUSDT", base: "ATOM", name: "Cosmos", category: "alt", coingeckoId: "cosmos" },
  { symbol: "NEARUSDT", base: "NEAR", name: "NEAR", category: "alt", coingeckoId: "near" },
  { symbol: "APTUSDT", base: "APT", name: "Aptos", category: "alt", coingeckoId: "aptos" },
  { symbol: "SUIUSDT", base: "SUI", name: "Sui", category: "alt", coingeckoId: "sui" },
  { symbol: "FILUSDT", base: "FIL", name: "Filecoin", category: "alt", coingeckoId: "filecoin" },
  { symbol: "INJUSDT", base: "INJ", name: "Injective", category: "defi", coingeckoId: "injective-protocol" },
  { symbol: "ARBUSDT", base: "ARB", name: "Arbitrum", category: "defi", coingeckoId: "arbitrum" },
  { symbol: "OPUSDT", base: "OP", name: "Optimism", category: "defi", coingeckoId: "optimism" },
  { symbol: "TIAUSDT", base: "TIA", name: "Celestia", category: "alt", coingeckoId: "celestia" },
  { symbol: "SEIUSDT", base: "SEI", name: "Sei", category: "alt", coingeckoId: "sei-network" },
  { symbol: "ETCUSDT", base: "ETC", name: "Ethereum Classic", category: "major", coingeckoId: "ethereum-classic" },
  { symbol: "PEPEUSDT", base: "PEPE", name: "Pepe", category: "meme", coingeckoId: "pepe" },
  { symbol: "SHIBUSDT", base: "SHIB", name: "Shiba Inu", category: "meme", coingeckoId: "shiba-inu" },
  { symbol: "WIFUSDT", base: "WIF", name: "dogwifhat", category: "meme", coingeckoId: "dogwifhat" },
  { symbol: "PAXGUSDT", base: "PAXG", name: "Gold (PAX Gold)", category: "commodity", coingeckoId: "pax-gold" },
];

export const CATEGORIES: { id: "all" | MarketCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "major", label: "Majors" },
  { id: "defi", label: "DeFi" },
  { id: "alt", label: "Alts" },
  { id: "meme", label: "Memes" },
  { id: "commodity", label: "Gold" },
];

const bySymbol = new Map(MARKETS.map((m) => [m.symbol, m]));

export function getMarket(symbol: string): MarketInfo | undefined {
  return bySymbol.get(symbol.toUpperCase());
}

export function pairLabel(symbol: string): string {
  const market = getMarket(symbol);
  if (!market) return symbol;
  return `${market.base}/USDT`;
}
