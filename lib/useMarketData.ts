"use client";

import { useEffect, useState } from "react";
import {
  candleFromKline,
  fetchKlines,
  fetchSparklines,
  fetchTickers,
  klineSocketUrl,
  mergeCandle,
  quoteFromMiniTicker,
  tickerSocketUrl,
} from "./marketData";
import { MARKETS } from "./markets";
import type { Candle, DataStatus, Interval, Quote } from "./types";

export function useTickers() {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [sparklines, setSparklines] = useState<Record<string, number[]>>({});
  const [status, setStatus] = useState<DataStatus>("loading");
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    let ws: WebSocket | null = null;
    let reconnect: ReturnType<typeof setTimeout> | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let closed = false;
    let hostIndex = 0;
    let misses = 0;
    let loaded = false;

    async function load() {
      if (!loaded) {
        setStatus("loading");
        setError(null);
      }
      try {
        const ticker = await fetchTickers(ac.signal);
        if (closed) return;
        setQuotes(ticker.quotes);
        setSource(ticker.source);
        loaded = true;
        if (ticker.source.startsWith("Binance")) openSocket();
        else if (!poll) {
          setStatus("polling");
          poll = setInterval(() => {
            void load();
          }, 60000);
        }
      } catch (err) {
        if (closed || (err instanceof DOMException && err.name === "AbortError")) return;
        setStatus("error");
        setError(err instanceof Error ? err.message : "Could not load markets");
      }
    }

    function openSocket() {
      if (closed) return;
      const previous = ws;
      const socket = new WebSocket(tickerSocketUrl(MARKETS.map((market) => market.symbol), hostIndex));
      ws = socket;
      if (previous) {
        previous.onclose = null;
        previous.close();
      }
      socket.onopen = () => {
        if (closed) return;
        misses = 0;
        setStatus("live");
      };
      socket.onmessage = (event) => {
        const payload = JSON.parse(String(event.data)) as { data?: unknown } | Record<string, unknown>;
        const row = (payload && "data" in payload ? payload.data : payload) as {
          s?: string;
          c?: string;
          o?: string;
          h?: string;
          l?: string;
          q?: string;
        };
        const quote = quoteFromMiniTicker(row);
        if (!quote) return;
        setQuotes((prev) => ({ ...prev, [quote.symbol]: { ...prev[quote.symbol], ...quote } }));
      };
      socket.onerror = () => undefined;
      socket.onclose = () => {
        if (closed || ws !== socket) return;
        misses += 1;
        if (misses % 2 === 0) hostIndex = (hostIndex + 1) % 2;
        setStatus("reconnecting");
        reconnect = setTimeout(openSocket, Math.min(15000, 800 * misses));
      };
    }

    void load();
    fetchSparklines(ac.signal)
      .then((rows) => {
        if (!closed) setSparklines(rows);
      })
      .catch(() => undefined);

    return () => {
      closed = true;
      ac.abort();
      ws?.close();
      if (poll) clearInterval(poll);
      if (reconnect) clearTimeout(reconnect);
    };
  }, [nonce]);

  return {
    quotes,
    sparklines,
    status,
    source,
    error,
    reload: () => setNonce((n) => n + 1),
  };
}

export function useKlines(symbol: string, interval: Interval, limit = 500) {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [status, setStatus] = useState<DataStatus>("loading");
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    let ws: WebSocket | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let reconnect: ReturnType<typeof setTimeout> | null = null;
    let closed = false;
    let hostIndex = 0;
    let misses = 0;

    async function load(background = false) {
      if (!background) {
        setStatus("loading");
        setCandles([]);
        setError(null);
      }
      try {
        const result = await fetchKlines(symbol, interval, ac.signal, limit);
        if (closed) return;
        setCandles(result.candles);
        setSource(result.source);
        if (result.source.startsWith("Binance")) {
          if (!ws) openSocket();
          else setStatus((prev) => (prev === "live" ? prev : "live"));
        } else if (!poll) {
          setStatus("polling");
          poll = setInterval(() => {
            void load(true);
          }, 20000);
        }
      } catch (err) {
        if (closed || (err instanceof DOMException && err.name === "AbortError")) return;
        if (!background) {
          setStatus("error");
          setError(err instanceof Error ? err.message : "Could not load candles");
        }
      }
    }

    function openSocket() {
      if (closed) return;
      const previous = ws;
      const socket = new WebSocket(klineSocketUrl(symbol, interval, hostIndex));
      ws = socket;
      if (previous) {
        previous.onclose = null;
        previous.close();
      }
      socket.onopen = () => {
        if (closed) return;
        misses = 0;
        setStatus("live");
      };
      socket.onmessage = (event) => {
        const payload = JSON.parse(String(event.data)) as { k?: { t?: number; o?: string; h?: string; l?: string; c?: string; v?: string } };
        const candle = payload.k ? candleFromKline(payload.k) : null;
        if (!candle) return;
        setCandles((prev) => mergeCandle(prev, candle));
      };
      socket.onerror = () => undefined;
      socket.onclose = () => {
        if (closed || ws !== socket) return;
        misses += 1;
        if (misses % 2 === 0) hostIndex = (hostIndex + 1) % 2;
        setStatus("reconnecting");
        reconnect = setTimeout(openSocket, Math.min(15000, 800 * misses));
      };
    }

    void load();
    return () => {
      closed = true;
      ac.abort();
      ws?.close();
      if (poll) clearInterval(poll);
      if (reconnect) clearTimeout(reconnect);
    };
  }, [symbol, interval, limit, nonce]);

  return { candles, status, source, error, reload: () => setNonce((n) => n + 1) };
}
