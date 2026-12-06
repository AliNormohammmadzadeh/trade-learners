import { fibonacciretracement } from "technicalindicators";

const RATIOS = [0, 23.6, 38.2, 50, 61.8, 78.6, 100, 127.2, 161.8];

export type FibLevel = { ratio: number; price: number };

export function fibLevels(start: number, end: number): FibLevel[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start === end) return [];
  const prices = fibonacciretracement(start, end);
  const levels: FibLevel[] = [];
  RATIOS.forEach((ratio, index) => {
    const price = prices[index];
    if (!Number.isFinite(price) || price <= 0) return;
    if (levels.some((level) => Math.abs(level.price - price) / price < 1e-8)) return;
    levels.push({ ratio, price });
  });
  return levels;
}
