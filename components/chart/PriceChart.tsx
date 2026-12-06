"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type LineData,
  type MouseEventParams,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { fibLevels } from "@/lib/fib";
import { formatPrice, formatTime, isIntraday, uid } from "@/lib/format";
import { computeIndicators } from "@/lib/indicators";
import type { Candle, DetectedPattern, Drawing, DrawingPoint, DrawingTool, IndicatorSettings, Interval } from "@/lib/types";

type CandleSeries = ISeriesApi<"Candlestick">;
type LineSeriesApi = ISeriesApi<"Line">;
type HistSeries = ISeriesApi<"Histogram">;

type SeriesBag = {
  candle?: CandleSeries;
  volume?: HistSeries;
  sma?: LineSeriesApi;
  emaFast?: LineSeriesApi;
  emaSlow?: LineSeriesApi;
  bbUpper?: LineSeriesApi;
  bbMiddle?: LineSeriesApi;
  bbLower?: LineSeriesApi;
  vwap?: LineSeriesApi;
  tenkan?: LineSeriesApi;
  kijun?: LineSeriesApi;
  spanA?: LineSeriesApi;
  spanB?: LineSeriesApi;
  chikou?: LineSeriesApi;
  rsi?: LineSeriesApi;
  macd?: LineSeriesApi;
  macdSignal?: LineSeriesApi;
  macdHist?: HistSeries;
  stochK?: LineSeriesApi;
  stochD?: LineSeriesApi;
  atr?: LineSeriesApi;
  markers?: ISeriesMarkersPluginApi<Time>;
};

type ChartHandle = { chart: IChartApi; candle: CandleSeries };

const UP = "#2fce9a";
const DOWN = "#ff5d73";

function stamp(time: number): UTCTimestamp {
  return time as UTCTimestamp;
}

function toLine(point: { time: number; value: number }): LineData<UTCTimestamp> {
  return { time: stamp(point.time), value: point.value };
}

function structureKey(settings: IndicatorSettings): string {
  return [
    settings.sma.enabled,
    settings.emaFast.enabled,
    settings.emaSlow.enabled,
    settings.bb.enabled,
    settings.vwap.enabled,
    settings.ichimoku.enabled,
    settings.rsi.enabled,
    settings.macd.enabled,
    settings.stoch.enabled,
    settings.atr.enabled,
  ].join("");
}

function lineSeries(chart: IChartApi, color: string, pane = 0, style: LineStyle = LineStyle.Solid) {
  return chart.addSeries(
    LineSeries,
    {
      color,
      lineWidth: 2,
      lineStyle: style,
      priceLineVisible: false,
      lastValueVisible: pane === 0,
      crosshairMarkerVisible: false,
    },
    pane,
  );
}

export function PriceChart({
  candles,
  interval,
  settings,
  patterns,
  drawings,
  drawingTool,
  drawingColor,
  onDrawingsChange,
  focusId,
  guide,
  dataKey,
}: {
  candles: Candle[];
  interval: Interval;
  settings: IndicatorSettings;
  patterns: DetectedPattern[];
  drawings: Drawing[];
  drawingTool: DrawingTool;
  drawingColor: string;
  onDrawingsChange?: (drawings: Drawing[]) => void;
  focusId?: string | null;
  guide?: { time: number; label: string } | null;
  dataKey: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const seriesRef = useRef<SeriesBag>({});
  const fitKey = useRef("");
  const toolRef = useRef(drawingTool);
  const colorRef = useRef(drawingColor);
  const drawingsRef = useRef(drawings);
  const onChangeRef = useRef(onDrawingsChange);
  const draftRef = useRef<DrawingPoint | null>(null);
  const [handle, setHandle] = useState<ChartHandle | null>(null);
  const [rev, setRev] = useState(0);
  const [draft, setDraft] = useState<DrawingPoint | null>(null);
  const [hoverPoint, setHoverPoint] = useState<DrawingPoint | null>(null);
  const [legend, setLegend] = useState<Candle | null>(null);

  toolRef.current = drawingTool;
  colorRef.current = drawingColor;
  drawingsRef.current = drawings;
  onChangeRef.current = onDrawingsChange;

  const indicators = useMemo(() => computeIndicators(candles, settings, interval), [candles, settings, interval]);
  const key = structureKey(settings);

  useEffect(() => {
    draftRef.current = null;
    setDraft(null);
  }, [drawingTool]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8b97ab",
        fontFamily: "IBM Plex Sans, system-ui, sans-serif",
        fontSize: 12,
        attributionLogo: true,
        panes: { separatorColor: "#2a3548", separatorHoverColor: "rgba(232,184,74,0.4)", enableResize: true },
      },
      grid: {
        vertLines: { color: "rgba(255,255,255,0.04)" },
        horzLines: { color: "rgba(255,255,255,0.04)" },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: "#2a3548" },
      timeScale: { borderColor: "#2a3548", timeVisible: isIntraday(interval), secondsVisible: false, rightOffset: 4 },
      localization: { priceFormatter: (price: number) => formatPrice(price) },
      handleScroll: true,
      handleScale: true,
    });
    const candle = chart.addSeries(CandlestickSeries, {
      upColor: UP,
      downColor: DOWN,
      borderVisible: false,
      wickUpColor: UP,
      wickDownColor: DOWN,
    });
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: "volume",
      priceFormat: { type: "volume" },
      priceLineVisible: false,
      lastValueVisible: false,
    });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
    chart.priceScale("right").applyOptions({ scaleMargins: { top: 0.08, bottom: 0.22 } });
    const bag: SeriesBag = { candle, volume, markers: createSeriesMarkers(candle, []) };
    if (settings.sma.enabled) bag.sma = lineSeries(chart, "#f4f7fb");
    if (settings.emaFast.enabled) bag.emaFast = lineSeries(chart, "#6aa6ff");
    if (settings.emaSlow.enabled) bag.emaSlow = lineSeries(chart, "#e8b84a");
    if (settings.bb.enabled) {
      bag.bbUpper = lineSeries(chart, "rgba(192,132,252,0.85)", 0, LineStyle.Dashed);
      bag.bbMiddle = lineSeries(chart, "rgba(139,151,171,0.9)");
      bag.bbLower = lineSeries(chart, "rgba(192,132,252,0.85)", 0, LineStyle.Dashed);
    }
    if (settings.vwap.enabled) bag.vwap = lineSeries(chart, "#f59e0b");
    if (settings.ichimoku.enabled) {
      bag.tenkan = lineSeries(chart, "#6aa6ff");
      bag.kijun = lineSeries(chart, "#e8b84a");
      bag.spanA = lineSeries(chart, "rgba(47,206,154,0.9)");
      bag.spanB = lineSeries(chart, "rgba(255,93,115,0.9)");
      bag.chikou = lineSeries(chart, "#c084fc", 0, LineStyle.Dotted);
    }
    let pane = 1;
    const openPane = (build: (index: number) => void) => {
      const index = pane;
      build(index);
      chart.panes()[index]?.setHeight(118);
      pane += 1;
    };
    if (settings.rsi.enabled) {
      openPane((index) => {
      bag.rsi = lineSeries(chart, "#e8b84a", index);
      bag.rsi.createPriceLine({ price: 70, color: "rgba(255,93,115,0.45)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
      bag.rsi.createPriceLine({ price: 30, color: "rgba(47,206,154,0.45)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
      bag.rsi.applyOptions({ autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }) });
      });
    }
    if (settings.macd.enabled) {
      openPane((index) => {
      bag.macdHist = chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, index);
      bag.macd = lineSeries(chart, "#6aa6ff", index);
      bag.macdSignal = lineSeries(chart, "#e8b84a", index);
      });
    }
    if (settings.stoch.enabled) {
      openPane((index) => {
      bag.stochK = lineSeries(chart, "#6aa6ff", index);
      bag.stochD = lineSeries(chart, "#e8b84a", index);
      bag.stochK.createPriceLine({ price: 80, color: "rgba(255,93,115,0.4)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
      bag.stochK.createPriceLine({ price: 20, color: "rgba(47,206,154,0.4)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
      bag.stochK.applyOptions({ autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }) });
      });
    }
    if (settings.atr.enabled) {
      openPane((index) => {
        bag.atr = lineSeries(chart, "#c084fc", index);
      });
    }
    seriesRef.current = bag;

    const bump = () => setRev((value) => value + 1);
    const onCross = (param: MouseEventParams<Time>) => {
      if (param.time == null || typeof param.time !== "number") {
        setLegend(null);
        setHoverPoint(null);
        return;
      }
      const time = param.time;
      const found = candlesRef.current.find((item) => item.time === time) ?? null;
      setLegend(found);
      if (!param.point || (param.paneIndex ?? 0) !== 0) {
        setHoverPoint(null);
        return;
      }
      const price = seriesRef.current.candle?.coordinateToPrice(param.point.y);
      if (price == null) setHoverPoint(null);
      else setHoverPoint({ time, price });
    };
    const onClick = (param: MouseEventParams<Time>) => {
      const commit = onChangeRef.current;
      const tool = toolRef.current;
      if (!commit || tool === "cursor") return;
      if ((param.paneIndex ?? 0) !== 0 || !param.point || typeof param.time !== "number") return;
      const price = seriesRef.current.candle?.coordinateToPrice(param.point.y);
      if (price == null) return;
      const point = { time: param.time, price };
      if (tool === "eraser") {
        const id = hitTest(chart, seriesRef.current.candle!, drawingsRef.current, param.point.x, param.point.y);
        if (id) commit(drawingsRef.current.filter((item) => item.id !== id));
        return;
      }
      if (tool === "hline") {
        commit([...drawingsRef.current, { id: uid("d"), type: "hline", a: point, b: point, color: colorRef.current }]);
        return;
      }
      if (!draftRef.current) {
        draftRef.current = point;
        setDraft(point);
        return;
      }
      const a = draftRef.current;
      draftRef.current = null;
      setDraft(null);
      commit([...drawingsRef.current, { id: uid("d"), type: tool, a, b: point, color: colorRef.current }]);
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(bump);
    chart.subscribeCrosshairMove(onCross);
    chart.subscribeClick(onClick);
    setHandle({ chart, candle });
    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(bump);
      chart.unsubscribeCrosshairMove(onCross);
      chart.unsubscribeClick(onClick);
      chart.remove();
      seriesRef.current = {};
      setHandle(null);
    };
    // candlesRef is read from the latest render; the chart itself is rebuilt only when series structure changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const candlesRef = useRef(candles);
  candlesRef.current = candles;

  useEffect(() => {
    const bag = seriesRef.current;
    if (!handle || !bag.candle) return;
    const chart = handle.chart;
    const range = chart.timeScale().getVisibleLogicalRange();
    const stickRight = !range || range.to > candles.length - 2.5;
    bag.candle.setData(candles.map((c) => ({ time: stamp(c.time), open: c.open, high: c.high, low: c.low, close: c.close })));
    bag.volume?.setData(
      candles.map((c) => ({
        time: stamp(c.time),
        value: c.volume,
        color: c.close >= c.open ? "rgba(47,206,154,0.45)" : "rgba(255,93,115,0.42)",
      })),
    );
    bag.sma?.setData(indicators.sma.map(toLine));
    bag.emaFast?.setData(indicators.emaFast.map(toLine));
    bag.emaSlow?.setData(indicators.emaSlow.map(toLine));
    bag.bbUpper?.setData(indicators.bbUpper.map(toLine));
    bag.bbMiddle?.setData(indicators.bbMiddle.map(toLine));
    bag.bbLower?.setData(indicators.bbLower.map(toLine));
    bag.vwap?.setData(indicators.vwap.map(toLine));
    bag.tenkan?.setData(indicators.tenkan.map(toLine));
    bag.kijun?.setData(indicators.kijun.map(toLine));
    bag.spanA?.setData(indicators.spanA.map(toLine));
    bag.spanB?.setData(indicators.spanB.map(toLine));
    bag.chikou?.setData(indicators.chikou.map(toLine));
    bag.rsi?.setData(indicators.rsi.map(toLine));
    bag.macd?.setData(indicators.macd.map(toLine));
    bag.macdSignal?.setData(indicators.macdSignal.map(toLine));
    bag.macdHist?.setData(indicators.macdHist.map((p) => ({ time: stamp(p.time), value: p.value, color: p.color })));
    bag.stochK?.setData(indicators.stochK.map(toLine));
    bag.stochD?.setData(indicators.stochD.map(toLine));
    bag.atr?.setData(indicators.atr.map(toLine));
    const markers: SeriesMarker<Time>[] = patterns
      .filter((pattern) => pattern.kind === "candle")
      .map((pattern): SeriesMarker<Time> => ({
        time: stamp(pattern.timeEnd),
        position: pattern.bias === "bearish" ? "aboveBar" : "belowBar",
        shape: pattern.bias === "bearish" ? "arrowDown" : pattern.bias === "bullish" ? "arrowUp" : "circle",
        color: pattern.bias === "bearish" ? DOWN : pattern.bias === "bullish" ? UP : "#e8b84a",
        text: pattern.points[0]?.label ?? pattern.name,
      }))
      .sort((a, b) => Number(a.time) - Number(b.time));
    bag.markers?.setMarkers(markers);
    if (candles.length && fitKey.current !== dataKey) {
      chart.timeScale().fitContent();
      fitKey.current = dataKey;
    } else if (!stickRight && range) {
      chart.timeScale().setVisibleLogicalRange(range);
    }
    setRev((value) => value + 1);
  }, [handle, candles, indicators, patterns, dataKey]);

  useEffect(() => {
    handle?.chart.applyOptions({ timeScale: { timeVisible: isIntraday(interval), secondsVisible: false } });
  }, [handle, interval]);

  useEffect(() => {
    if (!handle || !focusId) return;
    const pattern = patterns.find((item) => item.id === focusId);
    if (!pattern) return;
    const pad = Math.max(pattern.timeEnd - pattern.timeStart, 3600) * 0.45;
    handle.chart.timeScale().setVisibleRange({
      from: stamp(pattern.timeStart - pad),
      to: stamp(pattern.timeEnd + pad),
    });
  }, [focusId, handle, patterns]);

  const active = legend ?? candles[candles.length - 1];
  const preview =
    draft && hoverPoint && drawingTool !== "cursor" && drawingTool !== "hline" && drawingTool !== "eraser"
      ? { id: "draft", type: drawingTool, a: draft, b: hoverPoint, color: drawingColor }
      : null;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="absolute inset-0" role="img" aria-label="Candlestick chart" />
      {handle && (
        <ChartSvg
          rev={rev}
          chart={handle.chart}
          series={handle.candle}
          drawings={preview ? [...drawings, preview] : drawings}
          patterns={patterns}
          focusId={focusId}
          guide={guide}
          spanA={settings.ichimoku.enabled ? indicators.spanA : []}
          spanB={settings.ichimoku.enabled ? indicators.spanB : []}
        />
      )}
      {active && (
        <div className="pointer-events-none absolute left-3 top-2 z-10 flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-ink/70 px-2.5 py-1.5 font-mono text-[11px] text-muted backdrop-blur">
          <span>{formatTime(active.time, interval)}</span>
          <span>O {formatPrice(active.open)}</span>
          <span>H {formatPrice(active.high)}</span>
          <span>L {formatPrice(active.low)}</span>
          <span className={active.close >= active.open ? "text-up" : "text-down"}>C {formatPrice(active.close)}</span>
        </div>
      )}
      {draft && <p className="pointer-events-none absolute bottom-8 left-3 z-10 text-xs text-gold">Click the second point. Esc cancels.</p>}
    </div>
  );
}

function ChartSvg({
  rev,
  chart,
  series,
  drawings,
  patterns,
  focusId,
  guide,
  spanA,
  spanB,
}: {
  rev: number;
  chart: IChartApi;
  series: CandleSeries;
  drawings: Drawing[];
  patterns: DetectedPattern[];
  focusId?: string | null;
  guide?: { time: number; label: string } | null;
  spanA: { time: number; value: number }[];
  spanB: { time: number; value: number }[];
}) {
  void rev;
  const width = chart.paneSize(0).width;
  const height = chart.paneSize(0).height;
  const xy = (time: number, price: number) => {
    const x = chart.timeScale().timeToCoordinate(stamp(time));
    const y = series.priceToCoordinate(price);
    if (x == null || y == null) return null;
    return { x, y };
  };
  const clouds = cloudPaths(spanA, spanB, xy);
  return (
    <svg className="pointer-events-none absolute left-0 top-0 z-[1]" width={width} height={height}>
      {clouds.map((cloud, index) => (
        <polygon key={`cloud-${index}`} points={cloud.points} fill={cloud.bull ? "rgba(47,206,154,0.13)" : "rgba(255,93,115,0.12)"} />
      ))}
      {patterns.map((pattern) => {
        const focused = pattern.id === focusId;
        const color = pattern.bias === "bullish" ? UP : pattern.bias === "bearish" ? DOWN : "#e8b84a";
        return (
          <g key={pattern.id} opacity={focused ? 1 : 0.85}>
            {pattern.zone && <Zone timeStart={pattern.zone.timeStart} timeEnd={pattern.zone.timeEnd} priceHigh={pattern.zone.priceHigh} priceLow={pattern.zone.priceLow} color={color} xy={xy} />}
            {pattern.lines.map((item, index) => (
              <Segment key={index} a={item.a} b={item.b} color={color} width={focused ? 2 : 1.25} dash={pattern.kind === "level" ? "5 4" : undefined} xy={xy} />
            ))}
            {pattern.points.map((point, index) => {
              const pos = xy(point.time, point.price);
              if (!pos || !point.label || pattern.kind === "candle") return null;
              return (
                <text key={index} x={pos.x + 6} y={pos.y - 6} fill={color} fontSize="11" fontFamily="IBM Plex Sans, sans-serif">
                  {point.label}
                </text>
              );
            })}
            {pattern.kind === "chart" && <PatternTitle pattern={pattern} color={color} xy={xy} />}
          </g>
        );
      })}
      {drawings.map((drawing) => (
        <DrawingShape key={drawing.id} drawing={drawing} xy={xy} width={width} />
      ))}
      {guide && <Guide chart={chart} time={guide.time} label={guide.label} height={height} />}
    </svg>
  );
}

function Segment({
  a,
  b,
  color,
  width,
  dash,
  xy,
}: {
  a: DrawingPoint;
  b: DrawingPoint;
  color: string;
  width: number;
  dash?: string;
  xy: (time: number, price: number) => { x: number; y: number } | null;
}) {
  const p1 = xy(a.time, a.price);
  const p2 = xy(b.time, b.price);
  if (!p1 || !p2) return null;
  return <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={color} strokeWidth={width} strokeDasharray={dash} />;
}

function Zone({
  timeStart,
  timeEnd,
  priceHigh,
  priceLow,
  color,
  xy,
}: {
  timeStart: number;
  timeEnd: number;
  priceHigh: number;
  priceLow: number;
  color: string;
  xy: (time: number, price: number) => { x: number; y: number } | null;
}) {
  const a = xy(timeStart, priceHigh);
  const b = xy(timeEnd, priceLow);
  if (!a || !b) return null;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return <rect x={x} y={y} width={Math.max(2, Math.abs(b.x - a.x))} height={Math.max(2, Math.abs(b.y - a.y))} fill={color} opacity={0.14} stroke={color} strokeOpacity={0.7} />;
}

function PatternTitle({
  pattern,
  color,
  xy,
}: {
  pattern: DetectedPattern;
  color: string;
  xy: (time: number, price: number) => { x: number; y: number } | null;
}) {
  const midTime = (pattern.timeStart + pattern.timeEnd) / 2;
  const pos = xy(midTime, pattern.priceHigh);
  if (!pos) return null;
  return (
    <text x={pos.x} y={Math.max(14, pos.y - 10)} fill={color} fontSize="12" fontFamily="IBM Plex Sans, sans-serif" textAnchor="middle">
      {pattern.name}
    </text>
  );
}

function DrawingShape({
  drawing,
  xy,
  width,
}: {
  drawing: Drawing;
  xy: (time: number, price: number) => { x: number; y: number } | null;
  width: number;
}) {
  if (drawing.type === "hline") {
    const y = xy(drawing.a.time, drawing.a.price)?.y;
    if (y == null) return null;
    return (
      <g>
        <line x1={0} y1={y} x2={width} y2={y} stroke={drawing.color} strokeWidth={1.4} strokeDasharray="4 3" />
        <text x={8} y={y - 4} fill={drawing.color} fontSize="11">
          {formatPrice(drawing.a.price)}
        </text>
      </g>
    );
  }
  if (drawing.type === "rect") {
    return <Zone timeStart={Math.min(drawing.a.time, drawing.b.time)} timeEnd={Math.max(drawing.a.time, drawing.b.time)} priceHigh={Math.max(drawing.a.price, drawing.b.price)} priceLow={Math.min(drawing.a.price, drawing.b.price)} color={drawing.color} xy={xy} />;
  }
  if (drawing.type === "fib") {
    const levels = fibLevels(drawing.a.price, drawing.b.price);
    const t1 = Math.min(drawing.a.time, drawing.b.time);
    const t2 = Math.max(drawing.a.time, drawing.b.time);
    return (
      <g>
        {levels.map((level) => {
          const p1 = xy(t1, level.price);
          const p2 = xy(t2, level.price);
          if (!p1 || !p2) return null;
          return (
            <g key={level.ratio}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={drawing.color} strokeWidth={1} strokeOpacity={0.85} />
              <text x={p2.x + 4} y={p2.y - 3} fill={drawing.color} fontSize="10">
                {level.ratio}% · {formatPrice(level.price)}
              </text>
            </g>
          );
        })}
      </g>
    );
  }
  return <Segment a={drawing.a} b={drawing.b} color={drawing.color} width={1.6} xy={xy} />;
}

function Guide({ chart, time, label, height }: { chart: IChartApi; time: number; label: string; height: number }) {
  const x = chart.timeScale().timeToCoordinate(stamp(time));
  if (x == null) return null;
  return (
    <g>
      <line x1={x} y1={0} x2={x} y2={height} stroke="#e8b84a" strokeDasharray="4 4" />
      <text x={x + 6} y={16} fill="#e8b84a" fontSize="11">
        {label}
      </text>
    </g>
  );
}

function cloudPaths(
  spanA: { time: number; value: number }[],
  spanB: { time: number; value: number }[],
  xy: (time: number, price: number) => { x: number; y: number } | null,
) {
  const bMap = new Map(spanB.map((point) => [point.time, point.value]));
  const paths: { points: string; bull: boolean }[] = [];
  let upper: { x: number; y: number }[] = [];
  let lower: { x: number; y: number }[] = [];
  let bull: boolean | null = null;
  const flush = () => {
    if (upper.length > 1) {
      const points = [...upper, ...lower.reverse()].map((p) => `${p.x},${p.y}`).join(" ");
      paths.push({ points, bull: bull === true });
    }
    upper = [];
    lower = [];
  };
  for (const point of spanA) {
    const other = bMap.get(point.time);
    if (other == null) {
      flush();
      bull = null;
      continue;
    }
    const top = xy(point.time, point.value);
    const bot = xy(point.time, other);
    if (!top || !bot) {
      flush();
      bull = null;
      continue;
    }
    const nextBull = point.value >= other;
    if (bull != null && nextBull !== bull) flush();
    bull = nextBull;
    upper.push(top);
    lower.push(bot);
  }
  flush();
  return paths;
}

function hitTest(chart: IChartApi, series: CandleSeries, drawings: Drawing[], x: number, y: number): string | null {
  let bestId: string | null = null;
  let bestDist = 12;
  const consider = (id: string, dist: number) => {
    if (dist < bestDist) {
      bestId = id;
      bestDist = dist;
    }
  };
  for (const drawing of drawings) {
    if (drawing.type === "hline") {
      const py = series.priceToCoordinate(drawing.a.price);
      if (py != null) consider(drawing.id, Math.abs(py - y));
      continue;
    }
    if (drawing.type === "rect") {
      const p1 = pointOf(chart, series, drawing.a);
      const p2 = pointOf(chart, series, drawing.b);
      if (!p1 || !p2) continue;
      const left = Math.min(p1.x, p2.x);
      const right = Math.max(p1.x, p2.x);
      const top = Math.min(p1.y, p2.y);
      const bottom = Math.max(p1.y, p2.y);
      const inside = x >= left && x <= right && y >= top && y <= bottom;
      consider(drawing.id, inside ? 0 : Math.min(Math.abs(x - left), Math.abs(x - right), Math.abs(y - top), Math.abs(y - bottom)));
      continue;
    }
    if (drawing.type === "fib") {
      for (const level of fibLevels(drawing.a.price, drawing.b.price)) {
        const py = series.priceToCoordinate(level.price);
        if (py != null) consider(drawing.id, Math.abs(py - y));
      }
      continue;
    }
    const p1 = pointOf(chart, series, drawing.a);
    const p2 = pointOf(chart, series, drawing.b);
    if (p1 && p2) consider(drawing.id, segmentDistance(x, y, p1.x, p1.y, p2.x, p2.y));
  }
  return bestId;
}

function pointOf(chart: IChartApi, series: CandleSeries, point: DrawingPoint) {
  const x = chart.timeScale().timeToCoordinate(stamp(point.time));
  const y = series.priceToCoordinate(point.price);
  if (x == null || y == null) return null;
  return { x, y };
}

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  if (len === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
