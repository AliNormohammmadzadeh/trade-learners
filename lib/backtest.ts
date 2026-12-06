import { SMA } from "technicalindicators";
import type { Candle } from "./types";

export type BacktestTrade = {
  entryTime: number;
  exitTime: number;
  entry: number;
  exit: number;
  returnPct: number;
};

export type BacktestResult = {
  curve: number[];
  trades: BacktestTrade[];
  totalReturn: number;
  winRate: number;
  profitFactor: number;
  maxDrawdown: number;
  tradesCount: number;
};

export function smaCrossBacktest(candles: Candle[], fastPeriod: number, slowPeriod: number, feePct: number): BacktestResult {
  const closes = candles.map((c) => c.close);
  const fast = SMA.calculate({ period: fastPeriod, values: closes });
  const slow = SMA.calculate({ period: slowPeriod, values: closes });
  const fastPad = closes.length - fast.length;
  const slowPad = closes.length - slow.length;
  const fee = Math.max(0, feePct) / 100;
  let cash = 1;
  let units = 0;
  let entryPrice = 0;
  let entryTime = 0;
  const curve: number[] = [];
  const trades: BacktestTrade[] = [];
  let peak = 1;
  let maxDrawdown = 0;

  for (let i = 1; i < candles.length; i++) {
    const price = candles[i].close;
    const f = i >= fastPad ? fast[i - fastPad] : undefined;
    const s = i >= slowPad ? slow[i - slowPad] : undefined;
    const pf = i - 1 >= fastPad ? fast[i - 1 - fastPad] : undefined;
    const ps = i - 1 >= slowPad ? slow[i - 1 - slowPad] : undefined;
    if (f != null && s != null && pf != null && ps != null) {
      const crossUp = pf <= ps && f > s;
      const crossDown = pf >= ps && f < s;
      if (units === 0 && crossUp && price > 0) {
        cash *= 1 - fee;
        units = cash / price;
        cash = 0;
        entryPrice = price;
        entryTime = candles[i].time;
      } else if (units > 0 && crossDown) {
        cash = units * price * (1 - fee);
        trades.push({
          entryTime,
          exitTime: candles[i].time,
          entry: entryPrice,
          exit: price,
          returnPct: (price - entryPrice) / entryPrice - 2 * fee,
        });
        units = 0;
      }
    }
    const equity = cash + units * price;
    curve.push(equity);
    peak = Math.max(peak, equity);
    if (peak > 0) maxDrawdown = Math.max(maxDrawdown, (peak - equity) / peak);
  }

  if (units > 0) {
    const price = candles[candles.length - 1].close;
    cash = units * price * (1 - fee);
    trades.push({
      entryTime,
      exitTime: candles[candles.length - 1].time,
      entry: entryPrice,
      exit: price,
      returnPct: (price - entryPrice) / entryPrice - 2 * fee,
    });
    curve[curve.length - 1] = cash;
  }

  const wins = trades.filter((trade) => trade.returnPct > 0);
  const losses = trades.filter((trade) => trade.returnPct <= 0);
  const grossWin = wins.reduce((sum, trade) => sum + trade.returnPct, 0);
  const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + trade.returnPct, 0));
  const end = curve[curve.length - 1] ?? 1;
  return {
    curve,
    trades,
    totalReturn: end - 1,
    winRate: trades.length ? wins.length / trades.length : 0,
    profitFactor: grossLoss === 0 ? (grossWin > 0 ? Infinity : 0) : grossWin / grossLoss,
    maxDrawdown,
    tradesCount: trades.length,
  };
}
