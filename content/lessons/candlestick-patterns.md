---
title: Candlestick patterns
slug: candlestick-patterns
level: intermediate
order: 15
minutes: 10
summary: Doji, hammer, engulfing, stars, and soldiers are names for shifts in one to three bars. Context decides if the name matters.
chart:
  source: sample
  preset: candle-hammer
  showPatterns: true
  tabs:
    - id: hammer
      label: Hammer
      preset: candle-hammer
    - id: engulf
      label: Engulfing
      preset: candle-engulf
    - id: star
      label: Morning star
      preset: candle-star
quiz:
  - question: A doji says what, by itself?
    choices:
      - The next bar will reverse
      - Open and close were nearly equal, so the bar finished undecided
      - Volume climaxed
      - A trendline broke
    answer: 1
    explain: A doji is indecision. At a level, after a trend, it can mark a pause worth watching. In the middle of a chop it is just another bar.
  - question: What confirms a hammer?
    choices:
      - The wick alone
      - A following close back in the direction of the rejection, ideally through a nearby level
      - RSI under 30
      - A gap the next morning, which crypto often does not have
    answer: 1
    explain: The hammer shows rejection. Confirmation is the market trading as if that rejection mattered.
  - question: Why does this app's morning-star rule not require a gap?
    choices:
      - Gaps are illegal on Binance
      - Crypto trades nearly 24/7, so textbook gaps are rare. The three-candle shape is the part worth learning
      - Stars are not real patterns
      - The library cannot see the open
    answer: 1
    explain: "The classic stock definition wants a gap around the middle candle. You will rarely get that on Bitcoin. The lesson still wants the shape — impulse, pause, impulse the other way through the first candle's midpoint."
---

Candlestick patterns are short sequences with names. The chart scans them with the `technicalindicators` library (engulfing, hammer, hanging man, shooting star, harami, marubozu, doji, soldiers, crows, and related forms) and adds a gap-optional morning and evening star, because crypto sessions rarely gap.

Use the tabs. Each sample is built so the shape is obvious.

## The ones worth knowing cold

| Pattern | Shape | Bias, with context |
| --- | --- | --- |
| Doji | Open and close almost equal | Indecision. Needs a location |
| Hammer | Small body at the top, long lower wick, after a decline | Buyers rejected the lows |
| Hanging man | Same shape after a rally | Selling showed up into strength |
| Shooting star | Small body at the bottom, long upper wick, after a rally | Buyers failed to hold the highs |
| Bullish engulfing | Bearish body, then a bullish body that covers it | Control flipped inside two bars |
| Bearish engulfing | The mirror image | Control flipped the other way |
| Morning star | Long bearish bar, small bar, bullish bar through the midpoint | A three-bar reversal attempt |
| Evening star | The mirror image | A three-bar reversal attempt |
| Three soldiers / crows | Three strong closes in a row | Persistent pressure, often late |

## The rule that keeps them honest

A pattern at a random price is a shape. A pattern at support, at a trendline, or at a break of structure is a reason to look for a trade. Even then, the stop belongs beyond the pattern's wick. If the hammer's low is the rejection, a close back through that low kills the idea. Names are not stops.

On a live chart, turn candle patterns on and click a marker. The note tells you what the scanner saw and links back here. You will get false marks. Dojis in particular show up whenever a bar closes near its open. Read the location before you read the label.
