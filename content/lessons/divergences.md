---
title: Divergences
slug: divergences
level: intermediate
order: 18
minutes: 8
summary: Divergence is momentum disagreeing with price. It is a warning about the current push, not an entry ticket.
chart:
  source: sample
  preset: divergence
  indicators:
    - rsi
  showPatterns: true
quiz:
  - question: Regular bullish divergence is which combination?
    choices:
      - Price higher high, RSI higher high
      - Price lower low, RSI higher low
      - Price flat, volume flat
      - Price lower low, RSI lower low
    answer: 1
    explain: Price made a new low and momentum did not. The selling is less forceful than the previous selling.
  - question: Hidden bullish divergence, the continuation version, looks like what?
    choices:
      - Price higher low, RSI lower low
      - Price lower low, RSI lower low
      - Price higher high, RSI lower high
      - A doji at the 200-day average
    answer: 0
    explain: Price holds a higher low while the oscillator makes a deeper pullback. Momentum reset harder than price. Traders read that as a trend continuation clue.
  - question: What is the main way traders misuse divergence?
    choices:
      - They wait for a level
      - They short or buy the divergence immediately, while the trend is still making new extremes
      - They use RSI instead of MACD
      - They check a second timeframe
    answer: 1
    explain: Divergence can persist for many bars. The trade, if you take one, is the break of structure after the disagreement, not the disagreement alone.
---

Draw a line between two swing lows on price and the same two moments on RSI or MACD. **Regular bullish divergence:** price made a lower low, the oscillator made a higher low. Selling lost force. **Regular bearish divergence:** price made a higher high, the oscillator made a lower high. Buying lost force.

**Hidden divergence** points the other way and is used as a continuation clue. Hidden bullish: price makes a higher low while RSI makes a lower low. Hidden bearish: price makes a lower high while RSI makes a higher high. Learn the regular kind first. Hidden divergence is easy to "find" if you are allowed to pick any two swings.

## What the scanner does

On a live chart, with structures enabled, a bullish or bearish RSI divergence is marked between the two swings when the price move is meaningful relative to ATR and the RSI gap is at least a few points. It will miss some and it will mark some you would throw out. Click the mark and read which swings it used. If the swings are not the ones a human would pick, ignore the mark.

## How to act on one

1. You already have a level or a trendline where a turn would make sense.
2. The second swing lands there, and momentum disagrees.
3. You still wait for a close that breaks the tiny structure of the push (a lower high after bearish divergence, a higher low after bullish divergence).
4. The stop goes beyond the divergence swing. If price makes another lower low, the observation was early and the idea is wrong.

Divergence on a 5-minute chart against a daily trend is a scalp at best. Check the higher timeframe before you promote it to a reversal of the whole move.
