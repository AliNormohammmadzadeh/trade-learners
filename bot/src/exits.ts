import { CONFIG } from "./config";
import { fillPrice } from "./pnl";
import type { Candle, ExitReason, Side } from "./types";

export type ExitHit = {
  reason: ExitReason;
  fill: number;
};

/**
 * If the stop and the target are both touched in one candle, the stop wins.
 * A gap through either level fills at the open, then slippage.
 */
export function resolveExit(
  position: { side: Side; stop: number; target: number },
  candle: Candle,
  slippage = CONFIG.slippage,
): ExitHit | null {
  const long = position.side === "BUY";
  if (long) {
    if (candle.open <= position.stop) return { reason: "stop", fill: fillPrice(candle.open, "BUY", "exit", slippage) };
    if (candle.open >= position.target) return { reason: "target", fill: fillPrice(candle.open, "BUY", "exit", slippage) };
    if (candle.low <= position.stop) return { reason: "stop", fill: fillPrice(position.stop, "BUY", "exit", slippage) };
    if (candle.high >= position.target) return { reason: "target", fill: fillPrice(position.target, "BUY", "exit", slippage) };
    return null;
  }
  if (candle.open >= position.stop) return { reason: "stop", fill: fillPrice(candle.open, "SELL", "exit", slippage) };
  if (candle.open <= position.target) return { reason: "target", fill: fillPrice(candle.open, "SELL", "exit", slippage) };
  if (candle.high >= position.stop) return { reason: "stop", fill: fillPrice(position.stop, "SELL", "exit", slippage) };
  if (candle.low <= position.target) return { reason: "target", fill: fillPrice(position.target, "SELL", "exit", slippage) };
  return null;
}
