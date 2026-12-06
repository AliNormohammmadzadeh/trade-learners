"use client";

import { useMemo, useState } from "react";
import { Sparkline } from "@/components/market/Sparkline";
import { smaCrossBacktest } from "@/lib/backtest";
import { formatPercent, formatPrice } from "@/lib/format";
import { MARKETS } from "@/lib/markets";
import { useKlines } from "@/lib/useMarketData";

export function PositionSizer() {
  const [account, setAccount] = useState(10000);
  const [riskPct, setRiskPct] = useState(1);
  const [entry, setEntry] = useState(100);
  const [stop, setStop] = useState(95);
  const [reward, setReward] = useState(2);
  const distance = Math.abs(entry - stop);
  const riskAmount = account * (riskPct / 100);
  const units = distance > 0 ? riskAmount / distance : 0;
  const long = stop < entry;
  const target = long ? entry + distance * reward : entry - distance * reward;
  return (
    <div className="card mt-6 p-5">
      <h2 className="font-display text-2xl">Position size calculator</h2>
      <p className="mt-1 text-sm text-muted">Risk a fixed slice of the account. Size comes from the stop, not from how excited the setup feels.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Account" value={account} onChange={setAccount} />
        <Field label="Risk %" value={riskPct} onChange={setRiskPct} step={0.1} />
        <Field label="Entry" value={entry} onChange={setEntry} step={0.01} />
        <Field label="Stop" value={stop} onChange={setStop} step={0.01} />
        <Field label="Target in R" value={reward} onChange={setReward} step={0.5} />
      </div>
      {distance === 0 ? (
        <p className="mt-4 text-sm text-down">Entry and stop are the same price, so size is undefined.</p>
      ) : (
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat label="Risk amount" value={formatPrice(riskAmount)} />
          <Stat label={long ? "Long size" : "Short size"} value={`${units.toFixed(4)} units`} />
          <Stat label="Notional" value={formatPrice(units * entry)} />
          <Stat label="Stop distance" value={formatPrice(distance)} />
          <Stat label={`${reward}R target`} value={formatPrice(target)} />
          <Stat label="Direction" value={long ? "Long" : "Short"} />
        </dl>
      )}
    </div>
  );
}

export function StrategyLab() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [fast, setFast] = useState(20);
  const [slow, setSlow] = useState(50);
  const [fee, setFee] = useState(0.05);
  const { candles, error, status } = useKlines(symbol, "1d", 500);
  const result = useMemo(() => {
    if (candles.length < slow + 5 || fast >= slow) return null;
    return smaCrossBacktest(candles, fast, slow, fee);
  }, [candles, fast, slow, fee]);
  return (
    <div className="card mt-6 p-5">
      <h2 className="font-display text-2xl">Toy backtest: SMA cross</h2>
      <p className="mt-1 text-sm text-muted">
        Long-only. Buy when the fast SMA crosses above the slow SMA, sell on the cross down. Fees are charged on entry and exit. One historical path is not proof.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="text-xs text-muted">
          Market
          <select className="field mt-1 block" value={symbol} onChange={(event) => setSymbol(event.target.value)}>
            {MARKETS.map((market) => (
              <option key={market.symbol} value={market.symbol}>
                {market.base}
              </option>
            ))}
          </select>
        </label>
        <Field label="Fast SMA" value={fast} onChange={setFast} />
        <Field label="Slow SMA" value={slow} onChange={setSlow} />
        <Field label="Fee %" value={fee} onChange={setFee} step={0.01} />
      </div>
      {error && <p className="mt-3 text-sm text-down">{error}</p>}
      {status === "loading" && <p className="mt-3 text-sm text-muted">Loading daily candles…</p>}
      {fast >= slow && <p className="mt-3 text-sm text-down">Fast period has to be shorter than the slow period.</p>}
      {result && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <Stat label="Return" value={formatPercent(result.totalReturn * 100)} />
            <Stat label="Win rate" value={formatPercent(result.winRate * 100)} />
            <Stat label="Profit factor" value={result.profitFactor === Infinity ? "∞" : result.profitFactor.toFixed(2)} />
            <Stat label="Max drawdown" value={formatPercent(-result.maxDrawdown * 100)} />
          </div>
          <div className="mt-4">
            <p className="mb-1 text-xs text-muted">Equity, started at 1</p>
            <Sparkline data={result.curve} up={result.totalReturn >= 0} />
          </div>
          <p className="mt-3 text-xs text-muted">{result.tradesCount} trades on the loaded daily history. No slippage, no funding, no out-of-sample test.</p>
        </>
      )}
    </div>
  );
}

const CHECKS = [
  ["Wrote the plan before the session", "If the rules appear after the loss, they are an excuse."],
  ["Risk was decided before entry", "The stop and the size exist before the click."],
  ["I can say the invalidation in one sentence", "If you cannot, you do not have a trade."],
  ["I am not adding to a loser", "Averaging down is a new trade, not a repair."],
  ["The last result is not the thesis", "A winner does not make the next idea better. A loser does not make it worse."],
];

export function PsychologyChecklist() {
  const [checked, setChecked] = useState<boolean[]>(() => CHECKS.map(() => false));
  return (
    <div className="card mt-6 p-5">
      <h2 className="font-display text-2xl">Pre-trade checklist</h2>
      <ul className="mt-3 space-y-3">
        {CHECKS.map(([title, note], index) => (
          <li key={title}>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={checked[index]}
                onChange={() => setChecked((prev) => prev.map((value, item) => (item === index ? !value : value)))}
              />
              <span>
                <span className="block font-medium">{title}</span>
                <span className="text-muted">{note}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Field({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (value: number) => void; step?: number }) {
  return (
    <label className="text-xs text-muted">
      {label}
      <input className="field mt-1 block w-full" type="number" step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2">
      <div className="text-xs text-muted">{label}</div>
      <div className="font-mono text-sm">{value}</div>
    </div>
  );
}
