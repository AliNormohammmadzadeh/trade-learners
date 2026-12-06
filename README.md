# Trade Learners

A static site that pairs a live crypto market dashboard with a technical-analysis course. Open a coin, put indicators and drawings on a candlestick chart, and read detected patterns that link back to the lesson that explains them.

Nothing in this project is financial advice.

![Markets dashboard with live prices and sparklines](docs/screenshots/dashboard.png)

![Bitcoin daily chart with moving averages, Bollinger Bands, RSI, and a detected head and shoulders](docs/screenshots/chart.png)

![Academy lesson on double tops, with the pattern highlighted on a sample chart](docs/screenshots/lesson.png)

## Features

**Markets**

- Live quotes for major crypto pairs (BTC, ETH, BNB, SOL, XRP, ADA, DOGE, TON, AVAX, LINK, and others), plus PAX Gold as a tokenized gold market.
- Price, 24h change, quote volume, and a 24-hour sparkline.
- Search, category filters, column sorting, and a watchlist stored in the browser.

**Chart**

- Candles and volume from 1 minute through 1 week, updating over a public WebSocket when the exchange stream is available.
- Indicators you can toggle and retune: SMA, two EMAs, Bollinger Bands, session or anchored VWAP, Ichimoku (cloud, Tenkan, Kijun, Chikou), RSI, MACD, Stochastic, and ATR. Calculations come from the `technicalindicators` library.
- Drawings: trendline, horizontal level, rectangle zone, and Fibonacci retracement (levels from the same library). Drawings are saved per symbol in `localStorage`.
- Automatic pattern notes: candlestick patterns, swing labels (HH/HL/LH/LL), support and resistance clusters, double top and bottom, head and shoulders and the inverse, triangles, wedges, flags, RSI divergence, fair value gaps, and a recent break of structure or change of character. Each note links to the related lesson.

**Academy**

- 26 lessons from how a market moves through candlesticks, structure, the standard indicators, chart patterns, Elliott, Wyckoff, smart-money terms, Ichimoku, risk, psychology, and a toy backtest.
- Lessons are Markdown files. Each one can embed a live or sample chart and a short quiz.
- Progress and quiz scores stay in `localStorage`.
- Practice mode hides the right-hand side of a real historical chart, asks for a directional call, then reveals what happened.

## Run it

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

A production build is a static export. No server and no API keys:

```bash
npm run build
npm run preview
```

`npm run build` writes the site to `out/`. `npm run check:lessons` checks that every lesson file has a matching slug, a unique order, and a valid quiz.

## Deploy

The app is a client-side Next.js export (`output: "export"`), so it can sit on Vercel, Netlify, GitHub Pages, or any static host.

- **Vercel or Netlify:** import the repository. The build command is `npm run build` and the output directory is `out`.
- **GitHub Pages on a project subpath:** build with the base path set, then publish `out/`.

```bash
NEXT_PUBLIC_BASE_PATH=/your-repo-name npm run build
```

## Add a lesson

1. Copy any file in `content/lessons/` to `content/lessons/your-slug.md`. The filename and the `slug` field must match.
2. Set a unique `order`, a `level` (`beginner`, `intermediate`, or `advanced`), `minutes`, and a one-sentence `summary`.
3. Optional `chart` block:

```yaml
chart:
  source: sample          # or live
  preset: double-top      # sample shape, ignored when source is live
  symbol: BTCUSDT         # live only
  interval: 1d
  compareInterval: 4h     # optional second live chart
  indicators: [ema20, rsi]
  showPatterns: true
  tabs:
    - id: dt
      label: Double top
      preset: double-top
```

Sample presets live in `lib/sampleData.ts` (`trend`, `structure`, `double-top`, `head-shoulders`, `bull-flag`, `ichimoku`, and the rest of that list). Indicator names: `sma`, `sma200`, `ema20`, `ema50`, `ema9`, `ema200`, `bb`, `vwap`, `ichimoku`, `rsi`, `macd`, `stoch`, `atr`.

4. Optional `widget`: `position-size`, `backtest`, or `psychology`.
5. Add at least two quiz items. `answer` is the zero-based index of the correct choice.
6. Run `npm run check:lessons` and rebuild. New slugs are picked up by `generateStaticParams`.

## Data sources

No secrets are required.

| Source | Used for |
| --- | --- |
| [Binance public market data](https://data-api.binance.vision) | 24h tickers, klines, and the WebSocket at `wss://data-stream.binance.vision` |
| `api.binance.com` and `stream.binance.com` | Fallback if the vision hosts fail |
| [CoinGecko](https://www.coingecko.com/en/api) | Fallback quotes, sparklines, and coarse OHLC if both Binance hosts fail |

Requests back off on rate limits and on socket disconnects. If a feed fails, the screen keeps the last good payload and offers a retry. Spot forex is not included: the free keyless candle APIs that this site can call from a browser do not cover it. PAX Gold (`PAXGUSDT`) is the gold market, and it is a token, not a wholesale bullion quote.

Candle pattern scans (doji, engulfing, hammer, stars, harami, marubozu, soldiers, crows, and the rest of that set) use `technicalindicators`. Morning and evening star also have a gap-optional reading, because crypto trades through the weekend and textbook stock gaps are rare. Swing structure, chart patterns, and fair value gaps are geometric rules in `lib/patterns.ts`.

## Credits

- [TradingView Lightweight Charts](https://github.com/tradingview/lightweight-charts) (Apache-2.0) draws the candles, volume, and indicator series. The attribution logo on the chart links to TradingView.
- [technicalindicators](https://github.com/anandanand84/technicalindicators) calculates SMA, EMA, RSI, MACD, Bollinger Bands, Stochastic, ATR, VWAP, Ichimoku, Fibonacci levels, and the candlestick scans.
- UI is Next.js, React, and Tailwind CSS.

## Disclaimer

Trade Learners is for study. Pattern highlights are rules of thumb running on recent candles. They miss setups and they mark setups that fail. Size and risk are your own decision.
