---
title: RSI
slug: rsi
level: intermediate
order: 9
minutes: 8
summary: RSI measures the speed of gains versus losses. Overbought is not a sell signal in a strong trend.
chart:
  source: sample
  preset: rsi
  indicators:
    - rsi
  showPatterns: false
quiz:
  - question: What does RSI compare?
    choices:
      - Today's volume with last month's volume
      - The size of recent gains with the size of recent losses
      - The high with the 200-day average
      - The spread with the fee
    answer: 1
    explain: RSI is built from average gains and average losses over the period, usually 14. It is scaled from 0 to 100.
  - question: RSI stays above 70 for many bars in a strong rally. What is the better read?
    choices:
      - The rally is invalid and must be shorted
      - Momentum is strong. Overbought can persist. Look for a turn in RSI with price, not for the number 70 alone
      - The calculation is broken
      - You should switch to a 2-period RSI and ignore price
    answer: 1
    explain: In trends, RSI lives in the upper or lower band. Fading 70 in a bull market is a classic way to short strength.
  - question: A period of 7 instead of 14 makes RSI what?
    choices:
      - Smoother and later
      - Faster and noisier
      - Identical
      - Volume-weighted
    answer: 1
    explain: Shorter periods react to the last few bars. You get earlier turns and more false ones.
---

The relative strength index is a momentum oscillator. Over the lookback (14 by default) it compares the average up-close with the average down-close and scales the result from 0 to 100. The classic bands are 70 and 30. They are drawn on the RSI pane.

## What the number is for

RSI answers "how one-sided has the recent auction been?" A reading above 70 means recent gains have dominated. Below 30 means recent losses have. In a sideways market those extremes often snap back, so traders look for a rejection candle when RSI is stretched. In a trend, RSI can sit in the extreme for a long time while price keeps going. The sample rally is there to show the stretch. Watch whether RSI turns down while price is still making new highs — that disagreement is the subject of the [divergence](/academy/divergences) lesson.

## A usable routine

1. Decide the regime from structure or a moving average, not from RSI.
2. In a range, extremes plus a reversal candle at the edge of the range are the candidates.
3. In a trend, use RSI leaving the extreme, or a failure swing, as a sign the push is tiring. Do not fade the extreme by itself.
4. If you change the period, write it down. A 7-period RSI will "signal" constantly. That is not more insight. It is more noise.
