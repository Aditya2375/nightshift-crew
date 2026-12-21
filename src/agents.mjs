import { runAgent } from "@future-agi/omega-core";

// Model used by both agents. Must be a vendor:model string Omega can infer a
// provider from, e.g. "groq:llama-3.3-70b-versatile" (key from GROQ_API_KEY).
export function modelFromEnv() {
  return process.env.OMEGA_MODEL;
}

const TRIAGE_INSTRUCTIONS = `You are a triage agent for GitHub issues.
Classify the issue below and answer with STRICT JSON only, no markdown fences, no extra text:

{"type":"bug|feature|question|docs","priority":"p0|p1|p2|p3","duplicateOf":null,"summary":"one sentence"}

Rules:
- type: one of bug, feature, question, docs.
- priority: one of p0, p1, p2, p3 (p0 = most urgent).
- duplicateOf: null unless the issue is a duplicate of another issue, then that issue's number.
- summary: one sentence.
Output exactly one JSON object and nothing else.`;

const REVIEW_INSTRUCTIONS = `You are a reviewer agent for GitHub issue triage.
You receive an issue and a triage JSON produced by another agent. Answer with STRICT JSON only, no markdown fences, no extra text:

{"approved":true|false,"corrected":{"type","priority","duplicateOf","summary"},"reason":"one sentence"}

Rules:
- approved: true if the triage is sane and consistent with the issue text, false otherwise.
- corrected: always the full corrected object with keys type, priority, duplicateOf, summary. If approved, it equals the triage; otherwise it holds your corrections.
- reason: one sentence explaining the verdict.
Output exactly one JSON object and nothing else.`;

export function makeTriageAgent() {
  return { name: "triage-agent", instructions: TRIAGE_INSTRUCTIONS, model: modelFromEnv() };
}

export function makeReviewerAgent() {
  return { name: "reviewer-agent", instructions: REVIEW_INSTRUCTIONS, model: modelFromEnv() };
}

// Defensive JSON parsing for agent output: strip code fences, then take the
// first balanced {...} block so fenced or chatty model output still parses.
export function parseJson(text) {
  let cleaned = String(text ?? "");
  cleaned = cleaned.replace(/```[a-zA-Z]*\s*/g, "").replace(/```\s*$/g, "");
  const start = cleaned.indexOf("{");
  if (start === -1) throw new Error("No JSON object found in agent output");
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) return JSON.parse(cleaned.slice(start, i + 1));
    }
  }
  throw new Error("Unbalanced JSON object in agent output");
}

export async function runTriage(issueText) {
  const output = await runAgent(makeTriageAgent(), String(issueText ?? ""));
  return parseJson(output.content);
}

export async function runReview(issueText, triage) {
  const prompt = `ISSUE:\n${String(issueText ?? "")}\n\nTRIAGE:\n${JSON.stringify(triage ?? {}, null, 2)}`;
  const output = await runAgent(makeReviewerAgent(), prompt);
  return parseJson(output.content);
}
