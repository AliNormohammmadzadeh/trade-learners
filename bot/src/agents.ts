import { clamp } from "./math";
import type { AgentVote, Features, TrendBias, Vote } from "./types";

function say(agent: string, vote: Vote, confidence: number, reason: string): AgentVote {
  return { agent, vote, confidence: clamp(confidence, 0, 1), reasons: [reason] };
}

export function trendAgent(features: Features): AgentVote {
  const { ema50_4h: fast, ema200_4h: slow, price } = features;
  if (fast == null || slow == null || !(slow > 0)) {
    return say("trend", "HOLD", 0.2, "Not enough 4h history for the 50 and 200 EMAs.");
  }
  const sep = Math.abs(fast - slow) / slow;
  const confidence = clamp(0.4 + sep / 0.02, 0.4, 0.88);
  if (fast > slow && price > fast && price > slow) {
    return say("trend", "BUY", confidence, "4h 50 EMA is above the 200 EMA and price is above both.");
  }
  if (fast < slow && price < fast && price < slow) {
    return say("trend", "SELL", confidence, "4h 50 EMA is below the 200 EMA and price is below both.");
  }
  return say("trend", "HOLD", 0.4, "The 4h trend is mixed.");
}

export function momentumAgent(features: Features): AgentVote {
  const rsi = features.rsi1h;
  const prev = features.rsi1hPrev;
  if (rsi == null) return say("momentum", "HOLD", 0.2, "RSI is not ready.");
  const rising = rsi > (prev ?? rsi);
  if (rsi >= 55 && rsi <= 72 && rising) return say("momentum", "BUY", 0.7, `1h RSI is ${rsi.toFixed(0)} and rising.`);
  if (rsi > 72 && rising) return say("momentum", "BUY", 0.42, `1h RSI is hot at ${rsi.toFixed(0)} but still rising.`);
  if (rsi <= 45 && rsi >= 28 && !rising) return say("momentum", "SELL", 0.7, `1h RSI is ${rsi.toFixed(0)} and falling.`);
  if (rsi < 28 && !rising) return say("momentum", "SELL", 0.42, `1h RSI is washed out at ${rsi.toFixed(0)}.`);
  return say("momentum", "HOLD", 0.3, `1h RSI is mid-range at ${rsi.toFixed(0)}.`);
}

export function macdAgent(features: Features): AgentVote {
  const { macd, macdSignal, macdHist, macdHistPrev } = features;
  if (macd == null || macdSignal == null || macdHist == null || macdHistPrev == null) {
    return say("macd", "HOLD", 0.2, "MACD is not ready.");
  }
  const crossUp = macdHistPrev <= 0 && macdHist > 0;
  const crossDown = macdHistPrev >= 0 && macdHist < 0;
  if (macd > macdSignal && macdHist > 0 && (crossUp || macdHist > macdHistPrev)) {
    return say("macd", "BUY", crossUp ? 0.75 : 0.55, crossUp ? "1h MACD histogram just flipped positive." : "1h MACD is positive and expanding.");
  }
  if (macd < macdSignal && macdHist < 0 && (crossDown || macdHist < macdHistPrev)) {
    return say("macd", "SELL", crossDown ? 0.75 : 0.55, crossDown ? "1h MACD histogram just flipped negative." : "1h MACD is negative and expanding.");
  }
  return say("macd", "HOLD", 0.3, "1h MACD has no fresh push.");
}

export function bollingerAgent(features: Features): AgentVote {
  const { price, bbUpper, bbLower, bbMiddle, ema50_4h, ema200_4h } = features;
  if (bbUpper == null || bbLower == null || bbMiddle == null || bbUpper <= bbLower) {
    return say("bollinger", "HOLD", 0.2, "Bollinger Bands are not ready.");
  }
  const downtrend = ema50_4h != null && ema200_4h != null && ema50_4h < ema200_4h && price < ema50_4h;
  const uptrend = ema50_4h != null && ema200_4h != null && ema50_4h > ema200_4h && price > ema50_4h;
  if (price <= bbLower) {
    if (downtrend) return say("bollinger", "HOLD", 0.55, "Price is on the lower band, but the 4h trend is still down.");
    return say("bollinger", "BUY", 0.64, "Price is on the lower 15m band and the 4h trend is not against a bounce.");
  }
  if (price >= bbUpper) {
    if (uptrend) return say("bollinger", "HOLD", 0.55, "Price is on the upper band inside a 4h uptrend, so this is not a short.");
    return say("bollinger", "SELL", 0.64, "Price is on the upper 15m band and the 4h trend is not against a fade.");
  }
  return say("bollinger", "HOLD", 0.25, "Price is inside the 15m bands.");
}

export function volumeAgent(features: Features): AgentVote {
  if (features.volumeRatio < 1.8) return say("volume", "HOLD", 0.25, "Volume is ordinary.");
  const confidence = clamp(0.4 + (features.volumeRatio - 1.8) / 5, 0.4, 0.85);
  if (features.bullishBar) {
    return say("volume", "BUY", confidence, `Volume is ${features.volumeRatio.toFixed(1)}x the recent average on a green bar.`);
  }
  return say("volume", "SELL", confidence, `Volume is ${features.volumeRatio.toFixed(1)}x the recent average on a red bar.`);
}

export function supportResistanceAgent(features: Features): AgentVote {
  const levels = features.patterns.filter((pattern) => pattern.kind === "level");
  if (!levels.length || !(features.atr > 0)) return say("supportResistance", "HOLD", 0.25, "No nearby support or resistance cluster.");
  const near = features.atr * 0.6;
  let supportDist = Number.POSITIVE_INFINITY;
  let resistDist = Number.POSITIVE_INFINITY;
  for (const level of levels) {
    const price = level.priceLow;
    if (price <= features.price) supportDist = Math.min(supportDist, features.price - price);
    if (price >= features.price) resistDist = Math.min(resistDist, price - features.price);
  }
  const onSupport = supportDist <= near;
  const onResistance = resistDist <= near;
  if (onSupport && onResistance) return say("supportResistance", "HOLD", 0.4, "Price is squeezed between nearby support and resistance.");
  if (onSupport) return say("supportResistance", "BUY", 0.6, "Price is sitting on a support cluster.");
  if (onResistance) return say("supportResistance", "SELL", 0.6, "Price is pressing a resistance cluster.");
  return say("supportResistance", "HOLD", 0.28, "Price is not close to a support or resistance cluster.");
}

export function chartPatternAgent(features: Features): AgentVote {
  const patterns = features.patterns.filter((pattern) => pattern.kind !== "level" && pattern.kind !== "swing" && pattern.bias !== "neutral");
  if (!patterns.length) return say("chartPatterns", "HOLD", 0.25, "No fresh chart pattern.");
  const score = patterns.reduce((sum, pattern) => {
    const weight = pattern.name.includes("forming") ? 0.45 : 0.75;
    return sum + (pattern.bias === "bullish" ? weight : -weight);
  }, 0);
  const newest = [...patterns].sort((a, b) => b.timeEnd - a.timeEnd)[0];
  if (score > 0.4) return say("chartPatterns", "BUY", clamp(0.45 + score / 4, 0.45, 0.8), `${newest.name} leans up.`);
  if (score < -0.4) return say("chartPatterns", "SELL", clamp(0.45 + Math.abs(score) / 4, 0.45, 0.8), `${newest.name} leans down.`);
  return say("chartPatterns", "HOLD", 0.4, "Chart patterns disagree with each other.");
}

export function volatilityAgent(features: Features): AgentVote {
  if (!(features.atr > 0)) return say("volatility", "HOLD", 0.2, "ATR is not ready.");
  if (features.atrRatio < 0.55) return say("volatility", "HOLD", 0.45, "Volatility is unusually quiet.");
  if (features.atrRatio > 2.2) return say("volatility", "HOLD", 0.75, "ATR is in a shock regime. Standing aside.");
  if (features.ema50_1h != null && features.price > features.ema50_1h) {
    return say("volatility", "BUY", 0.5, "ATR is in a normal range and the 1h trend is up.");
  }
  if (features.ema50_1h != null && features.price < features.ema50_1h) {
    return say("volatility", "SELL", 0.5, "ATR is in a normal range and the 1h trend is down.");
  }
  return say("volatility", "HOLD", 0.3, "Volatility is tradable but the hour has no lean.");
}

export function higherTimeframeAgent(features: Features): AgentVote {
  const { ema50_4h, ema200_4h, ema50_1h, price } = features;
  if (ema50_4h == null || ema200_4h == null || ema50_1h == null) {
    return say("higherTimeframe", "HOLD", 0.2, "Higher-timeframe averages are not ready.");
  }
  const fourUp = ema50_4h > ema200_4h && price > ema50_4h;
  const fourDown = ema50_4h < ema200_4h && price < ema50_4h;
  const hourUp = price > ema50_1h;
  const hourDown = price < ema50_1h;
  if (fourUp && hourUp) return say("higherTimeframe", "BUY", 0.72, "The 1h and 4h trends agree up.");
  if (fourDown && hourDown) return say("higherTimeframe", "SELL", 0.72, "The 1h and 4h trends agree down.");
  return say("higherTimeframe", "HOLD", 0.48, "The 1h and 4h trends do not agree.");
}

export function breadthAgent(features: Features, breadthUp: number): AgentVote {
  const pct = Math.round(breadthUp * 100);
  if (breadthUp >= 0.7 && features.return4h > 0) {
    return say("breadth", "BUY", clamp(0.5 + (breadthUp - 0.7), 0.5, 0.8), `${pct}% of the universe is up over 4h, and this coin is with them.`);
  }
  if (breadthUp <= 0.3 && features.return4h < 0) {
    return say("breadth", "SELL", clamp(0.5 + (0.3 - breadthUp), 0.5, 0.8), `${pct}% of the universe is up over 4h, and this coin is with the sellers.`);
  }
  if ((breadthUp >= 0.7 && features.return4h < 0) || (breadthUp <= 0.3 && features.return4h > 0)) {
    return say("breadth", "HOLD", 0.5, "This coin is fighting the rest of the universe.");
  }
  return say("breadth", "HOLD", 0.3, `Breadth is mixed (${pct}% up over 4h).`);
}

export function btcLeaderAgent(features: Features, input: { isBtc: boolean; btcTrend: TrendBias; correlation: number; btcReady: boolean }): AgentVote {
  if (!input.btcReady) return say("btcLeader", "HOLD", 0.2, "Bitcoin data is missing, so the leader filter stands aside.");
  if (input.isBtc) {
    if (input.btcTrend === "up") return say("btcLeader", "BUY", 0.62, "Bitcoin is the leader and its 4h trend is up.");
    if (input.btcTrend === "down") return say("btcLeader", "SELL", 0.62, "Bitcoin is the leader and its 4h trend is down.");
    return say("btcLeader", "HOLD", 0.4, "Bitcoin's own 4h trend is flat.");
  }
  if (input.correlation < 0.35) return say("btcLeader", "HOLD", 0.35, "This coin is not following Bitcoin closely.");
  const confidence = clamp(0.4 + input.correlation * 0.35, 0.4, 0.8);
  if (input.btcTrend === "up" && features.return1h > -0.001) {
    return say("btcLeader", "BUY", confidence, "Bitcoin is leading up and this coin still moves with it.");
  }
  if (input.btcTrend === "down" && features.return1h < 0.001) {
    return say("btcLeader", "SELL", confidence, "Bitcoin is leading down and this coin still moves with it.");
  }
  if (input.btcTrend === "flat") return say("btcLeader", "HOLD", 0.35, "Bitcoin has no clear 4h lead.");
  return say("btcLeader", "HOLD", 0.45, "Bitcoin and this coin are pointing different ways.");
}

export function riskAdvocateAgent(features: Features): AgentVote {
  const extendedUp =
    features.ema20_15 != null && features.atr > 0 && features.price > features.ema20_15 + 2 * features.atr && (features.rsi1h ?? 50) > 68;
  const extendedDown =
    features.ema20_15 != null && features.atr > 0 && features.price < features.ema20_15 - 2 * features.atr && (features.rsi1h ?? 50) < 32;
  const fourUp = features.ema50_4h != null && features.ema200_4h != null && features.ema50_4h > features.ema200_4h;
  const fourDown = features.ema50_4h != null && features.ema200_4h != null && features.ema50_4h < features.ema200_4h;
  const clash = (fourUp && (features.rsi1h ?? 50) < 40) || (fourDown && (features.rsi1h ?? 50) > 60);
  if (features.atrRatio > 2.2) return say("riskAdvocate", "HOLD", 0.8, "Volatility is too wild to press a trade.");
  if (clash) return say("riskAdvocate", "HOLD", 0.62, "The 4h trend and 1h RSI are arguing.");
  if (extendedUp) return say("riskAdvocate", "SELL", 0.58, "Price is stretched above the short average.");
  if (extendedDown) return say("riskAdvocate", "BUY", 0.58, "Price is stretched below the short average.");
  return say("riskAdvocate", "HOLD", 0.25, "Nothing extreme to argue with.");
}

export function runAgents(input: {
  features: Features;
  breadthUp: number;
  btcTrend: TrendBias;
  btcReady: boolean;
  correlation: number;
  isBtc: boolean;
}): AgentVote[] {
  const { features } = input;
  return [
    trendAgent(features),
    momentumAgent(features),
    macdAgent(features),
    bollingerAgent(features),
    volumeAgent(features),
    supportResistanceAgent(features),
    chartPatternAgent(features),
    volatilityAgent(features),
    higherTimeframeAgent(features),
    breadthAgent(features, input.breadthUp),
    btcLeaderAgent(features, input),
    riskAdvocateAgent(features),
  ];
}
