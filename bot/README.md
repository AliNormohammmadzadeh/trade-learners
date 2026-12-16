# Paper trading bot

This is a **paper-trading toy** for learning how a small stack of rules can argue about a coin. It pretends to buy and sell with a fake 100 USDT account. It does **not** place real orders, it does **not** ask for an exchange API key, and it cannot withdraw anything.

It is education, not a signal service. The rules are simple technical heuristics. A good-looking simulated result is not a promise about future prices. **Nothing here is financial advice.**

The Next.js site in the rest of this repo is unchanged. The bot lives in `bot/` and is not part of the static site build.

## What it does on each run

Every 15 minutes (or when you run it yourself) it:

1. Downloads public candles for BTC, ETH, SOL, BNB, XRP, DOGE, TON, AVAX, LINK, and ADA, all versus USDT. It uses 15-minute and 1-hour candles, plus 4-hour candles for the trend. US GitHub runners get HTTP 451 from `api.binance.com`, so the bot reads `https://data-api.binance.vision` and falls back to OKX public candles if that fails.
2. Asks 12 rule-based agents for a vote. Each one returns buy, sell, or hold, a confidence from 0 to 1, and a short reason.
3. Combines the votes with weights. A side wins only if it clears a score threshold, beats the other side, and at least four agents actually voted for it.
4. Lets a risk manager say no. It can veto for the position cap, a coin that is already open, a cooldown, the daily loss limit, or the drawdown kill switch.
5. If something gets through, it simulates **one** new trade with fake money. Long and short are both allowed.
6. Checks open trades against new candles and closes them at the stop or the target. If one candle hits both, the stop wins. Fees are 0.05% per side and slippage is 0.02% against the account.
7. Sends a short Telegram message for a new trade, a closed trade, a daily summary, and a pause. If the Telegram secrets are missing, it prints the message and keeps going.

There is no chat server. The bot does not listen for `/status`. It runs once and exits.

### The 12 agents

| Agent | What it looks at |
| --- | --- |
| Trend | 4h 50 and 200 EMAs |
| RSI | 1h RSI, rising or falling |
| MACD | 1h MACD and its histogram |
| Bollinger | 15m bands, and it will not fade a strong 4h trend |
| Volume | A 15m bar with unusually high volume |
| Support/Resistance | Nearby swing clusters from the site's pattern detector |
| Chart patterns | Recent patterns from that same detector |
| Volatility | Whether 15m ATR is quiet, normal, or wild |
| Higher timeframe | 1h and 4h pointing the same way |
| Breadth | How many coins in the universe are up over 4 hours |
| BTC leader | Whether an alt is moving with Bitcoin |
| Devil's advocate | Stretched price, a volatility shock, or timeframes that disagree |

Indicator math and pattern detection are the same code the site uses (`lib/indicators.ts` and `lib/patterns.ts`).

Weights start at 1. After a paper trade closes, each agent who took a side gets a hit or a miss. The weight nudges toward that hit rate. A small prior means one trade cannot swing a weight, and each update only blends in a little. Weights stay between 0.35 and 1.8.

### Optional judge

If the repository secret `LLM_API_KEY` is set, one extra "judge" can look at the winning idea. It may veto it to hold, or flip the side only when it is confident. If the key is missing, or the call fails, the judge is off and the rule vote stands. You can also set `LLM_BASE_URL` (default `https://api.openai.com/v1`) and `LLM_MODEL` (default `gpt-4o-mini`).

### Risk rules

- Risk about 1% to 2% of equity per trade. Higher vote confidence risks closer to 2%.
- Stop distance is 1.5 times the 15-minute ATR, and at least 0.4% of price.
- The target is placed so the reward is still at least 2:1 **after** fees and slippage.
- Leverage is only as high as the size needs, and never above 5x. Margin is isolated: a blow-up loses the margin posted for that trade, not the whole account.
- At most 3 open positions, and at most one new trade per run. Each trade reserves room so three can fit.
- After a coin closes, that coin waits an hour before a new trade.
- If the account is down 3% on the Tehran day, new trades wait until the next day in `Asia/Tehran`.
- If equity falls 12% from its peak, a kill switch pauses new trades and sends an alert. It comes back on by itself once the drawdown has healed to 8%.

## Run it on your machine

From the repository root:

```bash
npm install
npm run bot:test
npm run bot -- --dry-run
npm run bot:backtest
```

`--dry-run` still updates the paper account file, but it does not call Telegram. To leave the committed seed account alone, point it at another file:

```bash
npm run bot -- --dry-run --state /tmp/paper.json
```

`npm run bot:backtest` replays recent candles with the same rules and prints win rate, profit factor, max drawdown, and expectancy. It does not send Telegram and it does not turn the judge on.

## Telegram

1. In Telegram, open a chat with [@BotFather](https://t.me/BotFather).
2. Send `/newbot` and follow the prompts. Name it whatever you like.
3. BotFather replies with a token that looks like `123456:ABC-DEF...`. That is `TELEGRAM_BOT_TOKEN`. Do not commit it and do not paste it into the code.
4. Open your new bot and send it any message, such as `hi`.
5. In a browser, open `https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates`.
6. Find `"chat":{"id":123456789}`. That number is `TELEGRAM_CHAT_ID`. For a group it is often negative. You must message the bot before this page will show a chat.

## GitHub Actions

The workflow is `.github/workflows/paper-bot.yml`. After this branch is merged to the default branch, GitHub runs it every 15 minutes. Scheduled runs can start a few minutes late; that is normal for GitHub's free schedulers. You can also run it by hand from the Actions tab. The manual form has a dry-run switch that prints messages instead of sending them.

In the repository: **Settings → Secrets and variables → Actions → New repository secret**.

| Secret | Required | What it is |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | yes, if you want messages | The token from BotFather |
| `TELEGRAM_CHAT_ID` | yes, if you want messages | The chat id from `getUpdates` |
| `LLM_API_KEY` | no | Turns the judge on |
| `LLM_BASE_URL` | no | OpenAI-compatible base URL |
| `LLM_MODEL` | no | Model name |

If the Telegram secrets are empty, the job logs the text and still finishes. A missing judge key leaves the bot fully rule-based.

### Where the account is saved

`bot/state/portfolio.json` on `main` is only the starting account: 100 USDT, no trades.

After the first successful run on `main`, the workflow commits the live paper account to a branch named `bot-state`, and later runs read it back from there. That branch is not what the site deploys from, and the workflow does not run on push, so saving state does not rebuild the site or start a loop.

To wipe the paper account, replace `bot/state/portfolio.json` on `bot-state` with the seed file from `main`. The next run will continue from whatever is on `bot-state` at the start.

## A message looks like this

This is the wording, not a real call:

```text
🟢 BUY BTC/USDT
Entry 100.00
Stop 98.00 (-2.00%)
Target 104.20 (+4.20%)
Leverage 1.50x · risking 1.60 USDT
Votes: 6 buy, 2 sell, 4 hold
• 4h 50 EMA is above the 200 EMA and price is above both.
```

The daily note is sent on the first run between 21:00 and 23:00 Asia/Tehran. It includes equity, win rate, profit factor, open positions, and the best and worst agent.

## Honest limits

- These are canned rules. They will take losing paper trades. That is the point of the simulation.
- Stops can gap. Isolated margin caps the loss at the margin for that trade, which is harsher than the planned 1–2% when the candle jumps.
- The backtest uses the same public candles and the same costs. It is one recent window, not proof the rules work.
- Do not connect an exchange key. The code has nowhere to put one, and you should not add one.
