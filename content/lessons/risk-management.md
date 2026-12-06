---
title: Risk management and position sizing
slug: risk-management
level: advanced
order: 24
minutes: 10
summary: The setup does not decide how much you make. The distance to the stop and the fraction you risk decide whether you survive.
chart:
  source: sample
  preset: structure
  showPatterns: false
widget: position-size
quiz:
  - question: Position size should be derived from what?
    choices:
      - How confident you feel
      - The cash you will lose if the stop is hit, divided by the distance to that stop
      - The all-time high
      - The number of indicators that agree
    answer: 1
    explain: Risk amount is account times risk percent. Size is that amount divided by the stop distance. Confidence does not appear in the formula.
  - question: Expectancy is positive when what is true?
    choices:
      - Win rate is above 50%
      - Average win times win rate beats average loss times loss rate, after costs
      - You had three winners in a row
      - ATR is falling
    answer: 1
    explain: A 40% win rate is fine if winners are much larger than losers. A 70% win rate can still lose money if the losses are huge.
  - question: Why is risking 10% of the account per trade a bad default?
    choices:
      - Because fees are lower that way
      - Because a normal losing streak does permanent damage, and several correlated trades are really one bet
      - Because stops become more accurate
      - Because win rate must then exceed 90%
    answer: 1
    explain: Five losses at 10% is not a 50% dip you shrug off. It is a hole that forces oversized bets later. One percent survives a bad month. Ten percent becomes the bad month.
---

Risk management is the only part of this course that works even when your read of the chart is ordinary. You will be wrong often. The job is to make "wrong" a small, planned number.

## One trade

Decide the invalidation first. That is the price where the idea is false, not the price where the loss starts to sting. Then:

`risk amount = account × risk percent`

`position size = risk amount / |entry − stop|`

The calculator under the chart does this and projects a target in R, where 1R is the amount you risked. A trade that makes twice the stop distance is +2R, whether the coin moved 1% or 15%. Thinking in R stops you from bragging about a huge percent move that risked an even huger amount.

A practical band for a learning account is **0.25% to 1%** per idea. Not per click. Five altcoins that all fall when Bitcoin falls are one idea. Count them as one.

## A series of trades

Expectancy is `win rate × average win − loss rate × average loss`, after fees. You do not need a high win rate. You need this number to be positive on a sample large enough to include your bad week. Track R, not dollars, so a growing account does not disguise a bad process.

Never move a stop farther away to avoid a loss. That is a new, larger risk you did not size. Moving a stop *toward* profit, after the trade has earned it under rules you wrote beforehand, is allowed. The difference is whether the rule existed before the emotion.

The chart on this page is only there to remind you that structure gives you the stop location. The arithmetic gives you the size. If the size is so small the trade is not worth placing, the stop is too far for your account. Skip it. There is no bonus for participation.
