import assert from "node:assert/strict";
import test from "node:test";
import { CONFIG } from "../src/config";
import type { AgentVote } from "../src/types";
import { combineVotes, recordOutcomes } from "../src/voting";

function ballot(agent: string, vote: AgentVote["vote"], confidence: number): AgentVote {
  return { agent, vote, confidence, reasons: [`${agent} ${vote}`] };
}

test("four confident buys beat a quiet room", () => {
  const votes = [
    ballot("a", "BUY", 1),
    ballot("b", "BUY", 1),
    ballot("c", "BUY", 1),
    ballot("d", "BUY", 1),
    ...Array.from({ length: 8 }, (_, index) => ballot(`h${index}`, "HOLD", 0.2)),
  ];
  const tally = combineVotes(votes);
  assert.equal(tally.vote, "BUY");
  assert.equal(tally.quorum, 4);
  assert.ok(tally.buyScore >= CONFIG.voteThreshold);
});

test("a tie stays a hold", () => {
  const votes = [
    ...Array.from({ length: 4 }, (_, index) => ballot(`b${index}`, "BUY", 1)),
    ...Array.from({ length: 4 }, (_, index) => ballot(`s${index}`, "SELL", 1)),
    ...Array.from({ length: 4 }, (_, index) => ballot(`h${index}`, "HOLD", 0)),
  ];
  assert.equal(combineVotes(votes).vote, "HOLD");
});

test("three buyers are not a quorum", () => {
  const votes = [
    ballot("a", "BUY", 1),
    ballot("b", "BUY", 1),
    ballot("c", "BUY", 1),
    ...Array.from({ length: 9 }, (_, index) => ballot(`h${index}`, "HOLD", 0)),
  ];
  const tally = combineVotes(votes);
  assert.equal(tally.vote, "HOLD");
  assert.ok(tally.buyScore < CONFIG.voteThreshold);
});

test("a heavy agent moves the score but cannot skip the quorum", () => {
  const votes = [
    ballot("whale", "BUY", 1),
    ballot("s1", "SELL", 1),
    ballot("s2", "SELL", 1),
    ballot("s3", "SELL", 1),
  ];
  const tally = combineVotes(votes, { whale: 5 });
  assert.ok(tally.buyScore > tally.sellScore);
  assert.equal(tally.vote, "HOLD");
});

test("extra weight on a real quorum can break a tie", () => {
  const votes = [
    ballot("heavy", "BUY", 1),
    ballot("b2", "BUY", 1),
    ballot("b3", "BUY", 1),
    ballot("b4", "BUY", 1),
    ballot("s1", "SELL", 1),
    ballot("s2", "SELL", 1),
    ballot("s3", "SELL", 1),
    ballot("s4", "SELL", 1),
  ];
  assert.equal(combineVotes(votes).vote, "HOLD");
  assert.equal(combineVotes(votes, { heavy: 3 }).vote, "BUY");
});

test("confidence above 1 is treated as 1 and negative confidence adds nothing", () => {
  const loud = combineVotes([ballot("a", "BUY", 5)]);
  const normal = combineVotes([ballot("a", "BUY", 1)]);
  assert.equal(loud.buyScore, normal.buyScore);
  const mute = combineVotes([ballot("a", "BUY", -1)]);
  assert.equal(mute.buyScore, 0);
  assert.equal(mute.buyVotes, 0);
});

test("a hold vote does not change an agent weight", () => {
  const start = { trend: { weight: 1, resolved: 0, hits: 0 } };
  const next = recordOutcomes(start, [ballot("trend", "HOLD", 0.9)], "BUY", true);
  assert.deepEqual(next.trend, start.trend);
});

test("weights move slowly and stay inside their bounds", () => {
  const once = recordOutcomes(
    { trend: { weight: 1, resolved: 0, hits: 0 } },
    [ballot("trend", "SELL", 0.8)],
    "BUY",
    true,
  );
  assert.equal(once.trend.resolved, 1);
  assert.equal(once.trend.hits, 0);
  assert.ok(Math.abs(once.trend.weight - 1) < 0.02);

  let stats: Record<string, { weight: number; resolved: number; hits: number }> = {
    trend: { weight: 1, resolved: 0, hits: 0 },
  };
  for (let i = 0; i < 40; i++) {
    stats = recordOutcomes(stats, [ballot("trend", "BUY", 1)], "BUY", true);
    assert.ok(stats.trend.weight >= CONFIG.weightMin);
    assert.ok(stats.trend.weight <= CONFIG.weightMax);
  }
  assert.ok(stats.trend.weight > 1.15);
  assert.equal(stats.trend.hits, 40);
});
