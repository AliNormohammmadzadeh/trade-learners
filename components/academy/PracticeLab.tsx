"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PriceChart } from "@/components/chart/PriceChart";
import { defaultIndicators } from "@/lib/indicators";
import { atrPercent } from "@/lib/indicators";
import { MARKETS } from "@/lib/markets";
import { PATTERN_CALLS, detectPatterns } from "@/lib/patterns";
import { usePracticeScore } from "@/lib/storage";
import { useKlines } from "@/lib/useMarketData";
import { cx, formatPercent } from "@/lib/format";
import type { Interval } from "@/lib/types";

const VISIBLE = 90;
const HIDDEN = 24;

export function PracticeLab() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [interval, setInterval] = useState<Interval>("1d");
  const [seed, setSeed] = useState(1);
  const [call, setCall] = useState<"bullish" | "bearish" | "neutral" | null>(null);
  const [patternGuess, setPatternGuess] = useState("");
  const [revealed, setRevealed] = useState(false);
  const { candles, status, error, source } = useKlines(symbol, interval, 800);
  const [score, record] = usePracticeScore();

  const window = useMemo(() => {
    if (candles.length < VISIBLE + HIDDEN + 5) return null;
    const maxStart = candles.length - VISIBLE - HIDDEN - 1;
    const start = 5 + (Math.abs(hash(`${symbol}-${interval}-${seed}`)) % Math.max(1, maxStart - 5));
    return { start, cut: start + VISIBLE, end: start + VISIBLE + HIDDEN };
  }, [candles.length, interval, seed, symbol]);

  const visible = window ? candles.slice(window.start, window.cut) : [];
  const shown = window ? candles.slice(window.start, revealed ? window.end : window.cut) : [];
  const seenPatterns = useMemo(() => (visible.length ? detectPatterns(visible, interval) : []), [visible, interval]);

  function reveal() {
    if (!window || !call || revealed) return;
    const entry = candles[window.cut - 1].close;
    const future = candles[window.end - 1].close;
    const ret = (future - entry) / entry;
    const threshold = Math.max(0.004, atrPercent(candles.slice(window.start, window.cut)) * 0.8);
    const outcome = ret > threshold ? "bullish" : ret < -threshold ? "bearish" : "neutral";
    record(outcome === call);
    setRevealed(true);
  }

  const outcome = useMemo(() => {
    if (!revealed || !window) return null;
    const entry = candles[window.cut - 1].close;
    const future = candles[window.end - 1].close;
    const ret = (future - entry) / entry;
    const threshold = Math.max(0.004, atrPercent(candles.slice(window.start, window.cut)) * 0.8);
    const direction = ret > threshold ? "bullish" : ret < -threshold ? "bearish" : "neutral";
    const names = seenPatterns.map((pattern) => pattern.name.replace(" (forming)", ""));
    return { ret, direction, patternHit: patternGuess ? names.some((name) => name === patternGuess) : null, names };
  }, [candles, patternGuess, revealed, seenPatterns, window]);

  function nextRound() {
    setSeed((value) => value + 1);
    setCall(null);
    setPatternGuess("");
    setRevealed(false);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <p className="text-xs uppercase tracking-[0.18em] text-gold">Practice</p>
      <h1 className="font-display text-3xl tracking-tight">Call the next move, then look</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        You see a slice of real history. The bars to the right are hidden. Make a directional call, optionally name a chart pattern, then reveal what the market actually did. Score tracks direction only.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted">
          Market
          <select className="field mt-1 block" value={symbol} onChange={(event) => { setSymbol(event.target.value); nextRound(); }}>
            {MARKETS.map((market) => (
              <option key={market.symbol} value={market.symbol}>{market.base}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          Timeframe
          <select className="field mt-1 block" value={interval} onChange={(event) => { setInterval(event.target.value as Interval); setSeed((n) => n + 1); setRevealed(false); setCall(null); }}>
            <option value="4h">4H</option>
            <option value="1d">1D</option>
            <option value="1w">1W</option>
          </select>
        </label>
        <p className="text-sm text-muted">
          {score.total ? `${score.correct}/${score.total} correct · streak ${score.streak} · best ${score.bestStreak}` : "No rounds yet"}
          {source ? ` · ${source}` : ""}
        </p>
      </div>
      {error && <p className="mt-3 text-sm text-down">{error}</p>}
      <div className="card mt-4 h-[520px] overflow-hidden">
        {shown.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted">{status === "error" ? "Could not load history." : "Loading history…"}</div>
        ) : (
          <PriceChart
            candles={shown}
            interval={interval}
            settings={defaultIndicators()}
            patterns={revealed ? seenPatterns : []}
            drawings={[]}
            drawingTool="cursor"
            drawingColor="#e8b84a"
            guide={window ? { time: candles[window.cut - 1].time, label: "Decision" } : null}
            dataKey={`${symbol}-${interval}-${seed}-${revealed ? "open" : "hide"}`}
          />
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {(["bullish", "bearish", "neutral"] as const).map((option) => (
          <button key={option} disabled={revealed} className={cx("chip capitalize", call === option && "chip-active")} onClick={() => setCall(option)}>
            {option === "neutral" ? "Sideways" : option}
          </button>
        ))}
        <select className="field" value={patternGuess} disabled={revealed} onChange={(event) => setPatternGuess(event.target.value)}>
          <option value="">No pattern call</option>
          {PATTERN_CALLS.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        {!revealed ? (
          <button className="btn btn-active" disabled={!call || !window} onClick={reveal}>Reveal</button>
        ) : (
          <button className="btn btn-active" onClick={nextRound}>Next chart</button>
        )}
      </div>
      {outcome && (
        <div className="card mt-4 p-4 text-sm">
          <p>
            The hidden stretch moved <strong>{formatPercent(outcome.ret * 100)}</strong>. Against a move of about {formatPercent(Math.max(0.4, atrPercent(visible) * 80))} that counts as <strong>{outcome.direction}</strong>.
            {call === outcome.direction ? " Your direction call matched." : " Your direction call did not match."}
          </p>
          {patternGuess && (
            <p className="mt-2">
              {outcome.patternHit
                ? `The detector also marks ${patternGuess} on the bars you could see.`
                : `The detector does not mark ${patternGuess} on the visible bars. It does mark: ${outcome.names.filter((name) => PATTERN_CALLS.includes(name as (typeof PATTERN_CALLS)[number])).join(", ") || "no major chart pattern"}.`}
            </p>
          )}
          <p className="mt-2 text-muted">
            Patterns after the fact are easy. The lesson pages for{" "}
            <Link className="text-gold" href="/academy/chart-patterns-reversal">reversals</Link> and{" "}
            <Link className="text-gold" href="/academy/chart-patterns-continuation">continuations</Link> are the place to slow down.
          </p>
        </div>
      )}
    </div>
  );
}

function hash(value: string) {
  let h = 0;
  for (const char of value) h = Math.imul(31, h) + char.charCodeAt(0);
  return h;
}
