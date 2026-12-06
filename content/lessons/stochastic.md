---
title: Stochastic
slug: stochastic
level: intermediate
order: 12
minutes: 7
summary: Stochastic asks where the close sits inside the recent high-low range. It is fast, and it chops.
chart:
  source: sample
  preset: stochastic
  indicators:
    - stoch
  showPatterns: false
quiz:
  - question: A stochastic reading of 90 means what?
    choices:
      - The close is near the top of the recent high-low range
      - Volume is at a record
      - The 200-day average was crossed
      - A gap is guaranteed
    answer: 0
    explain: "%K compares the close with the lowest low and highest high of the lookback. Near 100, the close is near the top of that range."
  - question: Compared with RSI, stochastic is generally what?
    choices:
      - Slower and smoother
      - Faster and more prone to false turns
      - Based on volume
      - Only valid on weekly charts
    answer: 1
    explain: Because it uses the high-low range of a short window, it flips quickly. That is useful for timing and expensive if you treat every cross as a trade.
  - question: In a strong uptrend, stochastic pinned above 80 is best read as what?
    choices:
      - A mandatory short
      - Momentum staying strong. Wait for a cross down that also breaks structure before calling it a reversal
      - A data error
      - Proof the bands are too tight
    answer: 1
    explain: Oscillators embed in the direction of a trend. The extreme is the trend, until price structure says otherwise.
---

The stochastic oscillator looks at the last N bars (14 by default) and asks where the current close sits between the lowest low and the highest high. That raw value is **%K**. **%D** is a short moving average of %K, the signal, default 3. Both are on the pane, with guides at 20 and 80.

## Using it without getting chopped

In a range, a cross down from above 80, or up from below 20, lines up with fades at the edge of the range. In a trend, stochastic will sit in the extreme and cross back and forth while price barely pauses. If you short every trip above 80 in an uptrend, you are trading the indicator against the auction.

A practical filter: take stochastic signals only in the direction of the higher-timeframe structure, and only when the cross happens near a level you already cared about. If the oscillator is your only reason, you do not have a location, and location is what makes a fast indicator survivable.

Stochastic and RSI often agree. When they do, you still have one momentum idea, not two. Treat them as alternatives, not as stacked proof.
