---
title: Ichimoku Cloud
slug: ichimoku
level: advanced
order: 23
minutes: 9
summary: Ichimoku is a trend system. Start with the cloud and the Kijun. Add the other lines only when those two are boring.
chart:
  source: sample
  preset: ichimoku
  indicators:
    - ichimoku
  showPatterns: false
quiz:
  - question: The cloud (Kumo) is the space between which two lines?
    choices:
      - RSI and MACD
      - Senkou Span A and Senkou Span B, plotted 26 periods ahead
      - The high and the low of today
      - Two volume bars
    answer: 1
    explain: Span A is the average of the conversion and base lines. Span B is the midpoint of the last 52 periods. Both are shifted forward.
  - question: Price above a rising cloud is best read as what?
    choices:
      - A short signal
      - A bullish regime, with the cloud as an area of support
      - A guarantee of no pullbacks
      - A volume climax
    answer: 1
    explain: The cloud is future-shifted equilibrium. Above it, pullbacks into the cloud are the places to study longs, not automatic shorts.
  - question: The Chikou span is what?
    choices:
      - Today's close shifted backward 26 periods, so you can see if price is clear of its own past
      - A 9-period RSI
      - The fee line
      - Yesterday's volume
    answer: 0
    explain: If the lagging line is buried inside past candles, the trend is not clean. If it is in open space, the path behind price is clear.
---

Ichimoku Kinko Hyo means "one look equilibrium chart." It looks crowded because it draws five calculations at once. The defaults used here are the usual ones: conversion line (Tenkan) 9, base line (Kijun) 26, span B 52, and a displacement of 26. The cloud is shifted forward by that displacement. The library computes the lines. This chart plots the cloud 26 bars ahead and draws the Chikou span as the close shifted 26 bars back, which the library does not include.

## Read it in this order

1. **Cloud.** Price above the cloud is a bullish regime. Price below is bearish. Price inside the cloud is a range, and most signals there are junk. A thick cloud is harder to cross than a thin one. A twist, where span A crosses span B, marks a possible change in that future equilibrium.
2. **Kijun.** The 26-period midpoint is the mean. In a trend, price pulls back toward it and leaves again. A close through the Kijun is a stronger event than a wick.
3. **Tenkan / Kijun cross.** The fast midpoint crossing the slow one is a momentum cross, similar in spirit to a moving-average cross, and just as late. Take it in the direction of the cloud, or do not take it.
4. **Chikou.** The lagging close should be clear of price for a clean signal. If it is tangled in old candles, the "trend" is overlapping itself.

The sample is a rising market so the cloud can act as support. Turn the indicator off and on in the panel until you can name each line. If you cannot, you are not ready to trade a five-line cross. Ichimoku is a filter for trend and location. It is not five separate reasons to enter.
