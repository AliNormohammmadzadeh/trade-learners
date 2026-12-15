import { clamp } from "./math";
import type { AgentVote, Side, Vote } from "./types";

export type JudgeInput = {
  symbol: string;
  votes: AgentVote[];
  proposed: Side;
  confidence: number;
};

export type JudgeResult = {
  used: boolean;
  vote: Vote;
  confidence: number;
  reasons: string[];
};

export type JudgeFn = (input: JudgeInput) => Promise<JudgeResult>;

function unused(input: JudgeInput): JudgeResult {
  return { used: false, vote: input.proposed, confidence: input.confidence, reasons: [] };
}

function parseJudge(text: string): { vote: Vote; confidence: number; reasons: string[] } | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let body: unknown;
  try {
    body = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!body || typeof body !== "object") return null;
  const vote = (body as { vote?: unknown }).vote;
  if (vote !== "BUY" && vote !== "SELL" && vote !== "HOLD") return null;
  const reasonsRaw = (body as { reasons?: unknown }).reasons;
  const reasons = Array.isArray(reasonsRaw) ? reasonsRaw.filter((reason): reason is string => typeof reason === "string").slice(0, 3) : [];
  return { vote, confidence: clamp(Number((body as { confidence?: unknown }).confidence), 0, 1), reasons };
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
      return "";
    })
    .join("\n");
}

/**
 * Optional last look. With no LLM_API_KEY this returns immediately and the rule vote stands.
 * A judge can veto to HOLD, or flip the side only when it is confident. It cannot invent a trade the rules rejected.
 */
export async function defaultJudge(input: JudgeInput): Promise<JudgeResult> {
  const key = process.env.LLM_API_KEY?.trim();
  if (!key) return unused(input);
  const base = (process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL?.trim() || "gpt-4o-mini";
  const brief = input.votes
    .map((vote) => `${vote.agent} ${vote.vote} ${vote.confidence.toFixed(2)}: ${vote.reasons[0] ?? ""}`)
    .join("\n");
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          {
            role: "system",
            content:
              "You are a cautious judge for a crypto PAPER-trading simulator. You never place real orders. Reply with JSON only: {\"vote\":\"BUY\"|\"SELL\"|\"HOLD\",\"confidence\":0 to 1,\"reasons\":[\"short reason\"]}. Prefer HOLD when the agents disagree. Do not invent prices.",
          },
          {
            role: "user",
            content: `Symbol ${input.symbol}. The rules currently say ${input.proposed} with confidence ${input.confidence.toFixed(2)}.\n${brief}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      console.error(`[judge] request failed (${response.status}). Keeping the rule-based vote.`);
      return unused(input);
    }
    const payload: unknown = await response.json();
    const text = messageText((payload as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content);
    const parsed = parseJudge(text);
    if (!parsed) {
      console.error("[judge] reply was not usable JSON. Keeping the rule-based vote.");
      return unused(input);
    }
    return { used: true, ...parsed };
  } catch (error) {
    console.error(`[judge] ${error instanceof Error ? error.message : "request failed"}. Keeping the rule-based vote.`);
    return unused(input);
  }
}
