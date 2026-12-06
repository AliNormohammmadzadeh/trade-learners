---
title: ATR
slug: atr
level: intermediate
order: 13
minutes: 7
summary: Average true range measures how wide bars are. It has no bullish or bearish reading. It sizes stops.
chart:
  source: sample
  preset: atr
  indicators:
    - atr
  showPatterns: false
quiz:
  - question: ATR tells you what?
    choices:
      - Whether buyers or sellers are in control
      - How large recent bars have been, including gaps
      - The fair price of the asset
      - The win rate of your strategy
    answer: 1
    explain: True range is the greatest of the bar's high-low, the gap from the prior close to the high, and the gap from the prior close to the low. ATR averages that.
  - question: A reasonable use of ATR for a stop is what?
    choices:
      - Put the stop a fixed multiple of ATR beyond the swing, so normal noise does not knock you out
      - Put the stop exactly at the current ATR value as a price
      - Never use a stop if ATR is rising
      - Set the stop one tick above entry
    answer: 0
    explain: If your stop is closer than ordinary noise, you will be right on the idea and out of the trade. ATR is how you estimate that noise.
  - question: ATR is rising sharply. What changed?
    choices:
      - Direction, which is now up
      - Volatility. The same price distance is a smaller move relative to recent bars, so size should usually come down
      - Volume is now meaningless
      - The trendline is invalid
    answer: 1
    explain: Wider bars mean a 1% stop is inside the noise. Either widen the stop and cut the size, or skip the trade. Do not keep the old size with a wider stop.
---

True range is the bar's high minus low, expanded if the bar gapped away from the previous close. **ATR** is a moving average of true range, usually 14 periods. The pane on this lesson climbs when the sample leaves a quiet stretch and starts printing wide candles.

## Stops and size

Suppose ATR is 500 on Bitcoin and your setup is a long above a swing. A stop 100 below entry is inside an ordinary bar. You are not placing a stop beyond the idea. You are placing it where noise lives. A common template is one to two ATR beyond the swing that invalidates the trade. The [position sizing](/academy/risk-management) lesson then converts that distance into a number of coins:

`size = (account × risk%) / stop distance`

When ATR expands, distance grows, so size shrinks. That is the point. Volatility is not a reason to "give it more room" while risking more money. It is a reason to risk the same money over a wider distance, which means fewer units.

ATR does not say buy or sell. A rising ATR in a downtrend and a rising ATR in an uptrend look the same on this pane. Read direction from price.
