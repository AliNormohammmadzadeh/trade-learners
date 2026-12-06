---
title: Bollinger Bands
slug: bollinger-bands
level: intermediate
order: 11
minutes: 8
summary: The bands are a moving average plus and minus a multiple of standard deviation. They measure volatility, not direction.
chart:
  source: sample
  preset: bollinger
  indicators:
    - bb
  showPatterns: false
quiz:
  - question: A Bollinger Band squeeze is what?
    choices:
      - Price pinned to the upper band in a trend
      - A period when the bands narrow because recent volatility is unusually low
      - RSI above 80
      - A gap between two candles
    answer: 1
    explain: Standard deviation falls when bars get small. The bands pinch. A squeeze says a larger move is more likely, not which way it will go.
  - question: Price walking up the upper band usually means what?
    choices:
      - An automatic short
      - A strong trend. The band is a description of the rally, not a ceiling you must fade
      - That volume is zero
      - That the SMA is falling
    answer: 1
    explain: In trends, closes can hug the outer band for a long time. Fading every tag of the band fights the trend.
  - question: The default middle line is what?
    choices:
      - An EMA of volume
      - A 20-period SMA of price, with bands at 2 standard deviations
      - The daily VWAP
      - Yesterday's close
    answer: 1
    explain: Those are the usual settings. They are editable. Wider deviations mean fewer tags and a slower picture of volatility.
---

Bollinger Bands draw a 20-period SMA and place an upper and lower band a number of standard deviations away, usually two. When recent candles are quiet, standard deviation shrinks and the bands pinch together. When candles get wide, the bands open. The sample starts in a tight chop and then expands.

## Three situations

**Squeeze.** The bands are the narrowest they have been in a while. Traders get ready, they do not guess the direction. The break is a close outside the range of the squeeze, preferably with volume, and the failure is a close back inside.

**Walk the band.** In a trend, price rides the outer band and the middle band becomes the pullback area. Tagging the upper band is not "overbought" in this context. It is the trend doing what trends do. The warning is a close back through the middle band after a long walk, especially if the next push cannot reach the outer band again.

**Mean reversion.** In a range, tags of the outer band that immediately close back inside can be fades, back toward the middle. This is the opposite playbook from the walk. You have to know which market you are in. The bands will not choose for you.

The middle band is just a moving average. If you already trust the 20 SMA as dynamic support, the bands add the volatility envelope around it. They do not add a new direction.
