---
title: Building and backtesting a strategy
slug: building-a-strategy
level: advanced
order: 26
minutes: 11
summary: A strategy is rules precise enough that a stranger could trade them. A backtest is one path through history, not a promise.
chart:
  source: sample
  preset: ma-cross
  indicators:
    - ema20
    - ema50
  showPatterns: false
widget: backtest
quiz:
  - question: What makes a rule testable?
    choices:
      - It uses the word "usually"
      - Another person could decide, from the rule alone, whether a bar was an entry
      - It includes at least four indicators
      - It was profitable last week
    answer: 1
    explain: If the rule needs your mood to interpret it, you cannot test it and you cannot tell when you broke it.
  - question: A perfect equity curve on the same data you used to invent the rules mostly shows what?
    choices:
      - That the market will repeat
      - Overfitting. The rules memorized that sample
      - That fees do not matter
      - That the win rate is above 80% live
    answer: 1
    explain: The more parameters you tune to one history, the more the result is a description of that history. Hold out a later period you did not peek at.
  - question: What should a backtest include besides the entry?
    choices:
      - Only the winning trades
      - Exits, position size, fees, and a definition of the sample
      - A screenshot of the best trade
      - The highest RSI of the year
    answer: 1
    explain: Entries without costs and without a fixed risk rule inflate results. The toy test on this page charges a fee on the way in and the way out for that reason.
---

A strategy is a small set of rules: when you may look, what must be true, where you enter, where the idea is wrong, how much you risk, and when you get out if you are right. If any of those is "I'll know it when I see it," you have a style, not a strategy. Styles can be real. They cannot be backtested, and they are hard to review on a bad Friday.

## Build it in this order

1. **Hypothesis.** One sentence. "In an uptrend on the daily, buying a pullback to the 20 EMA when the pullback holds the last higher low has positive expectancy after fees." The sample chart is that kind of picture, not a proof.
2. **Universe and timeframe.** Which markets, which session, which chart. Write the ones you will ignore.
3. **Rules a stranger can apply.** Entry, stop, target or trailing exit, and the conditions that forbid a trade (news, range, conflict with the higher timeframe).
4. **Risk.** The percent from the [sizing lesson](/academy/risk-management), including the rule about correlated bets.
5. **Sample.** Enough trades that one hot streak is not the whole result. Dozens, not three.

## What the toy test is, and is not

The panel under this lesson runs a long-only SMA cross on daily candles from the public API. Change the lengths and the fee and watch the return, win rate, profit factor, drawdown, and equity curve move. Try to make it beautiful. Then notice how little you had to change to change the story. That is overfitting in miniature.

A serious test also holds out a period you did not use to pick the lengths, includes realistic fees and slippage, and does not reuse the same Bitcoin rally as both the inspiration and the proof. Walk-forward testing — fit on one window, trade the next, roll forward — is the grown-up version. You do not need to build that engine today. You need to refuse to trust a result you cannot break.

## Keep a record

For every live trade, store the setup name, entry, stop, R planned, R realized, and whether you followed the rule. After 30 trades, the journal will tell you if the problem is the strategy or the person operating it. The [practice mode](/academy/practice) is a way to rehearse the call before you rehearse it with money. It is still not a backtest. It is reps.
---
