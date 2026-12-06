---
title: Fibonacci retracement and extension
slug: fibonacci
level: intermediate
order: 14
minutes: 8
summary: Fib levels measure how much of a swing was given back. They matter when they land on structure you already see.
chart:
  source: sample
  preset: fib
  showPatterns: false
quiz:
  - question: A 61.8% retracement means what?
    choices:
      - Price gave back about 61.8% of the measured swing
      - Volume fell by 61.8%
      - The trend is required to reverse
      - ATR equals the swing
    answer: 0
    explain: You measure from the start of the impulse to its end. The retracement levels are fractions of that distance, stepped back from the end.
  - question: When is a Fib level worth attention?
    choices:
      - Whenever it is drawn, because the ratio is universal
      - When it lines up with a swing, a moving average, or a prior level
      - Only on the 1-minute chart
      - Only if RSI is 50
    answer: 1
    explain: Ratios are common because swings often retrace a large fraction of themselves. The trade is the overlap with something else, not the ratio alone.
  - question: Extensions such as 127.2% and 161.8% are used as what?
    choices:
      - Stops inside the swing
      - Projected targets beyond the swing, once price has cleared the end of it
      - A replacement for position size
      - Volume forecasts
    answer: 1
    explain: Extensions project the same impulse past the high or low. They are estimates of where a trend might pause, not appointments.
---

Pick a completed swing: the low where the impulse started and the high where it ended, in an uptrend. The drawing tool on this chart uses the `technicalindicators` Fibonacci retracement. The 0% level sits at the second point you click (the end of the swing) and 100% sits at the first point (the start). In between you get 23.6, 38.2, 50, 61.8, and 78.6. Beyond 100% you get extensions.

The sample has a fib already drawn on the impulse. The pullback dies in the middle of the retracement band. That is the picture people mean by "it held the 50 to 61.8 pocket." It is a description. The next impulse does not owe you a repeat.

## A disciplined way to draw it

- Draw in the direction of the trend you are trying to join. For a long, the swing is the up-move you want to buy a dip in.
- Do not draw from an arbitrary candle because it makes 61.8% land on the current price. That is fitting.
- Prefer the level that also matches a prior swing or a moving average. One ratio in empty space is weak. The same ratio at a higher low is a location.
- If price closes through the start of the swing, the impulse you measured is over. Delete the fib. The retracement idea failed.

Extensions are for targets after the break of the swing high or low, not for entries inside the pullback. Take partial profit there if that is the plan, and let the stop still be the invalidation of the entry, not the extension.
