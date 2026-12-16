import { AGENTS, CONFIG } from "./config";
import { clamp } from "./math";
import type { AgentStat, AgentVote, Side, Tally, Vote } from "./types";

export function emptyStats(): Record<string, AgentStat> {
  return Object.fromEntries(AGENTS.map((agent) => [agent.id, { weight: 1, resolved: 0, hits: 0 }]));
}

/**
 * Weighted vote. A side wins only when its score clears a threshold,
 * beats the other side by a margin, and enough agents actually voted for it.
 */
export function combineVotes(
  votes: AgentVote[],
  weights: Record<string, number> = {},
  cfg: {
    threshold?: number;
    margin?: number;
    minVoters?: number;
    voterMinConfidence?: number;
  } = {},
): Tally {
  const threshold = cfg.threshold ?? CONFIG.voteThreshold;
  const margin = cfg.margin ?? CONFIG.voteMargin;
  const minVoters = cfg.minVoters ?? CONFIG.minDirectionalVotes;
  const voterMin = cfg.voterMinConfidence ?? CONFIG.voterMinConfidence;
  let buy = 0;
  let sell = 0;
  let hold = 0;
  let weightSum = 0;
  let buyVotes = 0;
  let sellVotes = 0;
  let holdVotes = 0;
  for (const ballot of votes) {
    const weight = weights[ballot.agent] ?? 1;
    const confidence = clamp(ballot.confidence, 0, 1);
    if (!(weight > 0)) continue;
    weightSum += weight;
    if (ballot.vote === "BUY") {
      buy += weight * confidence;
      if (confidence >= voterMin) buyVotes += 1;
    } else if (ballot.vote === "SELL") {
      sell += weight * confidence;
      if (confidence >= voterMin) sellVotes += 1;
    } else {
      hold += weight * confidence;
      holdVotes += 1;
    }
  }
  const buyScore = weightSum ? buy / weightSum : 0;
  const sellScore = weightSum ? sell / weightSum : 0;
  const holdScore = weightSum ? hold / weightSum : 0;
  let vote: Vote = "HOLD";
  if (buyScore >= threshold && buyScore >= sellScore + margin && buyVotes >= minVoters) vote = "BUY";
  else if (sellScore >= threshold && sellScore >= buyScore + margin && sellVotes >= minVoters) vote = "SELL";
  const quorum = vote === "BUY" ? buyVotes : vote === "SELL" ? sellVotes : 0;
  const confidence = vote === "BUY" ? buyScore : vote === "SELL" ? sellScore : holdScore;
  return { vote, confidence, buyScore, sellScore, holdScore, buyVotes, sellVotes, holdVotes, quorum };
}

export function topReasons(votes: AgentVote[], side: Vote, limit = 3): string[] {
  return votes
    .filter((ballot) => ballot.vote === side)
    .sort((a, b) => b.confidence - a.confidence)
    .map((ballot) => ballot.reasons.find((reason) => reason.trim().length > 0) ?? "")
    .filter(Boolean)
    .slice(0, limit);
}

/**
 * Nudge a weight toward the agent's hit rate. A small prior keeps one trade
 * from yanking the weight, and each update only blends in a little of the new target.
 */
export function recordOutcomes(
  stats: Record<string, AgentStat>,
  votes: AgentVote[],
  side: Side,
  won: boolean,
): Record<string, AgentStat> {
  const next: Record<string, AgentStat> = { ...stats };
  for (const ballot of votes) {
    const current = next[ballot.agent] ?? { weight: 1, resolved: 0, hits: 0 };
    if (ballot.vote === "HOLD") {
      next[ballot.agent] = current;
      continue;
    }
    const correct = (ballot.vote === side && won) || (ballot.vote !== side && !won);
    const resolved = current.resolved + 1;
    const hits = current.hits + (correct ? 1 : 0);
    const hitRate = (hits + CONFIG.priorHits) / (resolved + CONFIG.priorResolved);
    const target = clamp(CONFIG.weightBase + CONFIG.weightSlope * hitRate, CONFIG.weightMin, CONFIG.weightMax);
    const weight = clamp(
      current.weight * (1 - CONFIG.weightAlpha) + target * CONFIG.weightAlpha,
      CONFIG.weightMin,
      CONFIG.weightMax,
    );
    next[ballot.agent] = { weight, resolved, hits };
  }
  return next;
}

export function weightsFrom(stats: Record<string, AgentStat>): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const agent of AGENTS) weights[agent.id] = stats[agent.id]?.weight ?? 1;
  return weights;
}
