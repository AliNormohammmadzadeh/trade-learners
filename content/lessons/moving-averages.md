---
title: Moving averages
slug: moving-averages
level: intermediate
order: 8
minutes: 9
summary: A moving average is a smoothed price. It lags on purpose. The slope matters more than the cross.
chart:
  source: sample
  preset: ma-cross
  indicators:
    - ema20
    - ema50
  showPatterns: false
quiz:
  - question: Why does an EMA hug price more tightly than an SMA of the same length?
    choices:
      - It ignores the close
      - It weights recent prices more heavily
      - It uses volume instead of price
      - It is calculated only on Fridays
    answer: 1
    explain: The exponential average discounts older prices faster. The simple average weights every bar in the window equally, so it lags more.
  - question: A moving-average cross is best used as what?
    choices:
      - A guarantee of the next swing
      - A late confirmation that the average slope has changed
      - A replacement for a stop
      - A volume indicator
    answer: 1
    explain: The cross happens after price has already turned. In a range it will flip back and forth. In a trend it can keep you on the right side, late.
  - question: Price riding above a rising 20-period EMA usually means what?
    choices:
      - The short-term trend is up and pullbacks toward the average are the places to study
      - You must short
      - The average will never be touched again
      - RSI is broken
    answer: 0
    explain: A rising average that price respects is dynamic support. It fails when closes start living on the other side of it.
---

A moving average replaces a noisy series of closes with one smooth line. The **simple moving average (SMA)** is the mean of the last N closes. The **exponential moving average (EMA)** does the same job but gives more weight to the newest closes, so it turns faster and also whipsaws faster.

Common lengths are conventions, not laws: 20 for the swing you are trading, 50 for the larger swing, 200 for the long regime. On the sample, the 20 EMA and the 50 EMA are on. Early in the chart price is under both and the fast average is below the slow one. After the turn, the fast average crosses up. Notice how far price has already traveled before the cross prints.

## How to actually use them

- **Slope.** A flat average means a range. Crosses in a flat average are the trades that chop you up. A rising average means you are looking for longs on pullbacks, not for shorts because price touched it.
- **Dynamic level.** In a trend, pullbacks often stall around a well-watched average. That is a place to look for a candle reversal or a higher low, not a place to buy blindly.
- **Regime.** Many traders only take longs when price is above the 200-period average on their higher timeframe. It will keep you out of some bottoms. It will also keep you out of a lot of falling knives.

You can change the periods in the indicator panel. If you need five averages to like a trade, you are fitting the tool to the opinion. Two is enough: one for the trend you want to trade, one for the trend it has to respect.
