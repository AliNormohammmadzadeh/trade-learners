---
title: MACD
slug: macd
level: intermediate
order: 10
minutes: 8
summary: MACD is the gap between two EMAs, plus a signal line. The histogram shows that gap opening and closing.
chart:
  source: sample
  preset: macd
  indicators:
    - macd
  showPatterns: false
quiz:
  - question: The MACD line is which of these?
    choices:
      - Price minus volume
      - A fast EMA minus a slower EMA, usually 12 and 26
      - The 14-period RSI
      - The high minus the low
    answer: 1
    explain: MACD is a moving-average system drawn in its own pane. The signal line is an EMA of the MACD line, usually 9.
  - question: What is the histogram?
    choices:
      - Volume
      - MACD line minus the signal line
      - The daily range
      - A second RSI
    answer: 1
    explain: When the histogram shrinks toward zero, the MACD line is closing in on its signal. Momentum is fading before the cross.
  - question: Why are MACD crosses late?
    choices:
      - Because they use future prices
      - Because both lines are averages of prices that have already printed
      - Because the histogram is random
      - Because they only update once a week
    answer: 1
    explain: Anything built from moving averages lags. Use the cross as confirmation of a momentum shift you can also see in price, not as the earliest possible tick.
---

MACD (moving average convergence divergence) subtracts a slower EMA from a faster one. The standard settings are 12, 26, and a 9-period signal line. You can change all three in the panel. The blue line is MACD, the gold line is the signal, and the bars are the histogram.

## Reading the pane

- **Cross above the signal.** The fast trend has turned up relative to the slow one. It is the same family of event as an EMA cross on the price chart, seen through momentum.
- **Cross of the zero line.** The fast EMA is now above the slow EMA (or below it). That is a regime hint, and it is slower than the signal cross.
- **Histogram shrinking.** Momentum is still on the same side of the signal, but the push is weakening. This often shows up before the lines cross. It is a prompt to look at price, not a standalone exit.

The sample swings from a rise into a fade. Watch the histogram roll over while price is still near the highs. That is the useful part of MACD: it makes "the trend is getting tired" visible as a number.

## Do not stack it with three EMAs and call it confluence

MACD is derived from EMAs. If you also have the 12 and 26 EMAs on the price chart, you are looking at one idea twice. Pair MACD with something that is not an average of the same closes: structure, a level, or volume. Two copies of the same lag are not confirmation.
