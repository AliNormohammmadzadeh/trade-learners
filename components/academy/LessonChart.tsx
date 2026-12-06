"use client";

import { useEffect, useState } from "react";
import { ChartWorkspace } from "@/components/chart/ChartWorkspace";
import { cx } from "@/lib/format";
import { indicatorsFromNames } from "@/lib/indicators";
import { getSample } from "@/lib/sampleData";
import { useKlines } from "@/lib/useMarketData";
import type { IndicatorSettings, Interval, LessonChartConfig } from "@/lib/types";

export function LessonChart({ slug, config }: { slug: string; config: LessonChartConfig }) {
  const tabs = config.tabs ?? [];
  const [tab, setTab] = useState(tabs[0]?.id ?? "main");
  const preset = tabs.find((item) => item.id === tab)?.preset ?? config.preset ?? "trend";
  if (config.source === "live") {
    return (
      <div>
        {config.compareInterval ? (
          <div className="grid gap-4 xl:grid-cols-2">
            <LivePane slug={slug} symbol={config.symbol ?? "BTCUSDT"} interval={config.interval ?? "1d"} indicators={config.indicators} showPatterns={config.showPatterns} label="Higher timeframe" />
            <LivePane slug={slug} symbol={config.symbol ?? "BTCUSDT"} interval={config.compareInterval} indicators={config.indicators} showPatterns={false} label="Lower timeframe" />
          </div>
        ) : (
          <LivePane slug={slug} symbol={config.symbol ?? "BTCUSDT"} interval={config.interval ?? "4h"} indicators={config.indicators} showPatterns={config.showPatterns} />
        )}
      </div>
    );
  }
  const sample = getSample(preset);
  return (
    <div>
      {tabs.length > 0 && (
        <div className="mb-3 flex gap-1 overflow-x-auto">
          {tabs.map((item) => (
            <button key={item.id} className={cx("chip whitespace-nowrap", tab === item.id && "chip-active")} onClick={() => setTab(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      )}
      <p className="mb-3 text-sm text-muted">{sample.caption}</p>
      <SamplePane slug={slug} preset={preset} indicators={config.indicators} showPatterns={config.showPatterns !== false} drawings={sample.drawings} candles={sample.candles} />
    </div>
  );
}

function LivePane({
  slug,
  symbol,
  interval,
  indicators,
  showPatterns,
  label,
}: {
  slug: string;
  symbol: string;
  interval: Interval;
  indicators?: string[];
  showPatterns?: boolean;
  label?: string;
}) {
  const [active, setActive] = useState(interval);
  const [settings, setSettings] = useState<IndicatorSettings>(() => indicatorsFromNames(indicators));
  const data = useKlines(symbol, active, 400);
  useEffect(() => {
    setSettings(indicatorsFromNames(indicators));
  }, [indicators]);
  return (
    <div>
      {label && <p className="mb-2 text-xs uppercase tracking-wide text-muted">{label}</p>}
      {data.error && <p className="mb-2 text-sm text-down">{data.error}</p>}
      <ChartWorkspace
        storageKey={`lesson:${slug}:${symbol}:${active}`}
        candles={data.candles}
        interval={active}
        onInterval={setActive}
        status={data.status}
        settingsOverride={settings}
        onSettingsChange={setSettings}
        showPatternsDefault={Boolean(showPatterns)}
      />
    </div>
  );
}

function SamplePane({
  slug,
  preset,
  indicators,
  showPatterns,
  drawings,
  candles,
}: {
  slug: string;
  preset: string;
  indicators?: string[];
  showPatterns: boolean;
  drawings: ReturnType<typeof getSample>["drawings"];
  candles: ReturnType<typeof getSample>["candles"];
}) {
  const [settings, setSettings] = useState<IndicatorSettings>(() => indicatorsFromNames(indicators));
  useEffect(() => {
    setSettings(indicatorsFromNames(indicators));
  }, [indicators, preset]);
  return (
    <ChartWorkspace
      storageKey={`lesson:${slug}:${preset}`}
      candles={candles}
      interval="4h"
      settingsOverride={settings}
      onSettingsChange={setSettings}
      showPatternsDefault={showPatterns}
      seedDrawings={drawings}
    />
  );
}
