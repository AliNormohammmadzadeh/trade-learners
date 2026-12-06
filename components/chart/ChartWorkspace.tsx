"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PriceChart } from "@/components/chart/PriceChart";
import { INTERVAL_OPTIONS, cx } from "@/lib/format";
import { clampPeriod, normalizeSettings, oscillatorCount } from "@/lib/indicators";
import { detectPatterns, filterPatterns } from "@/lib/patterns";
import { useDrawings, useIndicatorSettings, usePatternLayers } from "@/lib/storage";
import type { Candle, DataStatus, Drawing, DrawingTool, IndicatorSettings, Interval } from "@/lib/types";

const TOOLS: { id: DrawingTool; label: string }[] = [
  { id: "cursor", label: "Cursor" },
  { id: "trend", label: "Trendline" },
  { id: "hline", label: "Horizontal" },
  { id: "rect", label: "Zone" },
  { id: "fib", label: "Fib" },
  { id: "eraser", label: "Eraser" },
];

const COLORS = ["#e8b84a", "#6aa6ff", "#2fce9a", "#ff5d73", "#c084fc"];

export function ChartWorkspace({
  storageKey,
  candles,
  interval,
  onInterval,
  status,
  settingsOverride,
  onSettingsChange,
  showToolbar = true,
  showPatternsDefault = true,
  seedDrawings,
}: {
  storageKey: string;
  candles: Candle[];
  interval: Interval;
  onInterval?: (interval: Interval) => void;
  status?: DataStatus;
  settingsOverride?: IndicatorSettings;
  onSettingsChange?: (settings: IndicatorSettings) => void;
  showToolbar?: boolean;
  showPatternsDefault?: boolean;
  seedDrawings?: Drawing[];
}) {
  const [stored, setStored] = useIndicatorSettings();
  const settings = settingsOverride ?? normalizeSettings(stored);
  const setSettings = (next: IndicatorSettings) => {
    if (onSettingsChange) onSettingsChange(next);
    else if (!settingsOverride) setStored(next);
  };
  const [layers, setLayers] = usePatternLayers();
  const [localLayers, setLocalLayers] = useState(layers);
  const activeLayers = settingsOverride ? localLayers : layers;
  const updateLayers = settingsOverride ? setLocalLayers : setLayers;
  const [drawings, setDrawings, drawingsReady] = useDrawings(storageKey);
  const seededKey = useRef("");
  useEffect(() => {
    if (!drawingsReady || !seedDrawings?.length || seededKey.current === storageKey) return;
    seededKey.current = storageKey;
    if (drawings.length === 0) setDrawings(seedDrawings);
  }, [drawingsReady, drawings.length, seedDrawings, setDrawings, storageKey]);
  const [tool, setTool] = useState<DrawingTool>("cursor");
  const [color, setColor] = useState(COLORS[0]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [patternsOn, setPatternsOn] = useState(showPatternsDefault);

  const detected = useMemo(() => (patternsOn ? detectPatterns(candles, interval) : []), [candles, interval, patternsOn]);
  const patterns = useMemo(() => filterPatterns(detected, activeLayers), [detected, activeLayers]);
  const height = 460 + oscillatorCount(settings) * 118;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "Escape") setTool("cursor");
      if ((event.key === "Backspace" || event.key === "Delete") && drawings.length) {
        event.preventDefault();
        setDrawings(drawings.slice(0, -1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawings, setDrawings]);

  const listed = patterns.filter((pattern) => pattern.kind !== "swing");
  const focused = patterns.find((pattern) => pattern.id === focusId) ?? null;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        {showToolbar && (
          <div className="mb-3 flex flex-col gap-2">
            {onInterval && (
              <div className="flex gap-1 overflow-x-auto">
                {INTERVAL_OPTIONS.map((option) => (
                  <button key={option.id} className={cx("chip", interval === option.id && "chip-active")} onClick={() => onInterval(option.id)}>
                    {option.label}
                  </button>
                ))}
                <span className="ml-auto hidden items-center gap-2 pr-1 text-xs text-muted sm:flex">
                  <span className={cx("pulse-dot", status !== "live" && "opacity-40")} />
                  {status === "live" ? "Live" : status === "reconnecting" ? "Reconnecting" : status === "polling" ? "Polling" : status === "error" ? "Offline" : "Loading"}
                </span>
              </div>
            )}
            <div className="flex gap-1 overflow-x-auto">
              {TOOLS.map((item) => (
                <button key={item.id} aria-pressed={tool === item.id} className={cx("chip whitespace-nowrap", tool === item.id && "chip-active")} onClick={() => setTool(item.id)}>
                  {item.label}
                </button>
              ))}
              {COLORS.map((swatch) => (
                <button key={swatch} aria-label={`Drawing color ${swatch}`} className={cx("h-7 w-7 shrink-0 rounded-full border", color === swatch ? "border-white" : "border-transparent")} style={{ background: swatch }} onClick={() => setColor(swatch)} />
              ))}
              <button className="chip whitespace-nowrap" onClick={() => setDrawings(drawings.slice(0, -1))} disabled={!drawings.length}>
                Undo
              </button>
              <button className="chip whitespace-nowrap" onClick={() => setDrawings([])} disabled={!drawings.length}>
                Clear
              </button>
            </div>
          </div>
        )}
        <div className="card overflow-hidden" style={{ height }}>
          {candles.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted">Waiting for candles…</div>
          ) : (
            <PriceChart
              candles={candles}
              interval={interval}
              settings={settings}
              patterns={patterns}
              drawings={drawings}
              drawingTool={tool}
              drawingColor={color}
              onDrawingsChange={setDrawings}
              focusId={focusId}
              dataKey={`${storageKey}-${interval}`}
            />
          )}
        </div>
        <p className="mt-2 text-xs text-muted">Drawings are saved in this browser for {storageKey}. Delete removes the last one. Esc returns to the cursor.</p>
      </div>
      <aside className="card max-h-[860px] space-y-4 overflow-auto p-4">
        <IndicatorForm settings={settings} onChange={setSettings} locked={false} />
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm">Patterns</h2>
            <button className={cx("chip", patternsOn && "chip-active")} onClick={() => setPatternsOn((value) => !value)}>
              {patternsOn ? "On" : "Off"}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ["candles", "Candles"],
                ["levels", "Levels"],
                ["charts", "Structures"],
              ] as const
            ).map(([key, label]) => (
              <button key={key} className={cx("chip", activeLayers[key] && "chip-active")} onClick={() => updateLayers({ ...activeLayers, [key]: !activeLayers[key] })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {focused && (
          <div className="rounded-xl border border-gold/30 bg-gold/5 p-3 text-sm">
            <p className="font-medium text-gold">{focused.name}</p>
            <p className="mt-1 text-muted">{focused.explanation}</p>
            <Link className="mt-2 inline-block text-xs text-gold underline" href={`/academy/${focused.lessonSlug}`}>
              Open the lesson
            </Link>
          </div>
        )}
        <ul className="space-y-2">
          {listed.length === 0 && <li className="text-sm text-muted">Nothing matched the current window. Try a higher timeframe or another symbol.</li>}
          {listed.map((pattern) => (
            <li key={pattern.id}>
              <button className={cx("w-full rounded-xl border px-3 py-2 text-left", focusId === pattern.id ? "border-gold/50 bg-gold/10" : "border-line hover:border-white/20")} onClick={() => setFocusId(pattern.id === focusId ? null : pattern.id)}>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm">{pattern.name}</span>
                  <span className={cx("text-[10px] uppercase tracking-wide", pattern.bias === "bullish" ? "text-up" : pattern.bias === "bearish" ? "text-down" : "text-muted")}>{pattern.bias}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {patterns.some((pattern) => pattern.kind === "swing") && (
          <p className="text-xs text-muted">
            Swing labels on the chart: {patterns.filter((pattern) => pattern.kind === "swing").slice(-6).map((pattern) => pattern.points[0]?.label).filter(Boolean).join(" · ")}
          </p>
        )}
      </aside>
    </div>
  );
}

function IndicatorForm({
  settings,
  onChange,
  locked,
}: {
  settings: IndicatorSettings;
  onChange: (settings: IndicatorSettings) => void;
  locked: boolean;
}) {
  const set = (next: IndicatorSettings) => {
    if (!locked) onChange(next);
  };
  return (
    <div className={cx("space-y-2", locked && "opacity-80")}>
      <h2 className="font-display text-sm">Indicators</h2>
      {locked && <p className="text-xs text-muted">This lesson turns on a preset. Open the market chart to save your own mix.</p>}
      <ToggleRow label="SMA" enabled={settings.sma.enabled} onToggle={() => set({ ...settings, sma: { ...settings.sma, enabled: !settings.sma.enabled } })}>
        <Num value={settings.sma.period} onChange={(period) => set({ ...settings, sma: { ...settings.sma, period: clampPeriod(period, 2, 400) } })} />
      </ToggleRow>
      <ToggleRow label="EMA fast" enabled={settings.emaFast.enabled} onToggle={() => set({ ...settings, emaFast: { ...settings.emaFast, enabled: !settings.emaFast.enabled } })}>
        <Num value={settings.emaFast.period} onChange={(period) => set({ ...settings, emaFast: { ...settings.emaFast, period: clampPeriod(period, 2, 400) } })} />
      </ToggleRow>
      <ToggleRow label="EMA slow" enabled={settings.emaSlow.enabled} onToggle={() => set({ ...settings, emaSlow: { ...settings.emaSlow, enabled: !settings.emaSlow.enabled } })}>
        <Num value={settings.emaSlow.period} onChange={(period) => set({ ...settings, emaSlow: { ...settings.emaSlow, period: clampPeriod(period, 2, 400) } })} />
      </ToggleRow>
      <ToggleRow label="Bollinger" enabled={settings.bb.enabled} onToggle={() => set({ ...settings, bb: { ...settings.bb, enabled: !settings.bb.enabled } })}>
        <Num value={settings.bb.period} onChange={(period) => set({ ...settings, bb: { ...settings.bb, period: clampPeriod(period, 5, 200) } })} />
        <Num value={settings.bb.stdDev} onChange={(stdDev) => set({ ...settings, bb: { ...settings.bb, stdDev: Math.max(0.5, Math.min(4, stdDev)) } })} />
      </ToggleRow>
      <ToggleRow label="VWAP" enabled={settings.vwap.enabled} onToggle={() => set({ ...settings, vwap: { enabled: !settings.vwap.enabled } })} />
      <ToggleRow label="Ichimoku" enabled={settings.ichimoku.enabled} onToggle={() => set({ ...settings, ichimoku: { enabled: !settings.ichimoku.enabled } })} />
      <ToggleRow label="RSI" enabled={settings.rsi.enabled} onToggle={() => set({ ...settings, rsi: { ...settings.rsi, enabled: !settings.rsi.enabled } })}>
        <Num value={settings.rsi.period} onChange={(period) => set({ ...settings, rsi: { ...settings.rsi, period: clampPeriod(period, 2, 100) } })} />
      </ToggleRow>
      <ToggleRow label="MACD" enabled={settings.macd.enabled} onToggle={() => set({ ...settings, macd: { ...settings.macd, enabled: !settings.macd.enabled } })}>
        <Num value={settings.macd.fast} onChange={(fast) => set({ ...settings, macd: { ...settings.macd, fast: clampPeriod(fast, 2, 50) } })} />
        <Num value={settings.macd.slow} onChange={(slow) => set({ ...settings, macd: { ...settings.macd, slow: clampPeriod(slow, 3, 100) } })} />
        <Num value={settings.macd.signal} onChange={(signal) => set({ ...settings, macd: { ...settings.macd, signal: clampPeriod(signal, 2, 40) } })} />
      </ToggleRow>
      <ToggleRow label="Stochastic" enabled={settings.stoch.enabled} onToggle={() => set({ ...settings, stoch: { ...settings.stoch, enabled: !settings.stoch.enabled } })}>
        <Num value={settings.stoch.period} onChange={(period) => set({ ...settings, stoch: { ...settings.stoch, period: clampPeriod(period, 3, 50) } })} />
        <Num value={settings.stoch.signal} onChange={(signal) => set({ ...settings, stoch: { ...settings.stoch, signal: clampPeriod(signal, 1, 20) } })} />
      </ToggleRow>
      <ToggleRow label="ATR" enabled={settings.atr.enabled} onToggle={() => set({ ...settings, atr: { ...settings.atr, enabled: !settings.atr.enabled } })}>
        <Num value={settings.atr.period} onChange={(period) => set({ ...settings, atr: { ...settings.atr, period: clampPeriod(period, 2, 100) } })} />
      </ToggleRow>
    </div>
  );
}

function ToggleRow({
  label,
  enabled,
  onToggle,
  children,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <button className="flex items-center gap-2" onClick={onToggle} aria-pressed={enabled}>
        <span className={cx("h-4 w-7 rounded-full p-0.5", enabled ? "bg-gold" : "bg-line")}>
          <span className={cx("block h-3 w-3 rounded-full bg-white transition", enabled && "translate-x-3")} />
        </span>
        {label}
      </button>
      <span className="flex gap-1">{children}</span>
    </div>
  );
}

function Num({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <input
      className="w-12 rounded border border-line bg-ink px-1 py-0.5 text-right font-mono text-xs"
      type="number"
      value={value}
      min={1}
      step={value < 5 ? 0.1 : 1}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}
