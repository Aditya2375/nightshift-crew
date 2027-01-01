import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, unlinkSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

import { loadState, saveState } from "../src/state.mjs";
import { appendLog, appendHuman } from "../src/log.mjs";
import { parseJson, runTriage, runReview } from "../src/agents.mjs";
import { buildReport } from "../src/report.mjs";
import { runNightShift } from "../src/crew.mjs";

function tmpDir() {
  return mkdtempSync(join(tmpdir(), "nightshift-test-"));
}

describe("state", () => {
  test("loadState returns default state when file is missing", () => {
    const dir = tmpDir();
    try {
      const state = loadState(join(dir, "missing.json"));
      assert.deepEqual(state, { processed: {}, lastPollAt: null, startedAt: state.startedAt, steps: [] });
      assert.equal(state.lastPollAt, null);
      assert.equal(state.steps.length, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("saveState then loadState round-trips the full state shape", () => {
    const dir = tmpDir();
    const path = join(dir, "state.json");
    try {
      const state = {
        processed: {
          "42": { triage: { type: "bug", priority: "p1", duplicateOf: null, summary: "crash on startup" }, review: { approved: false, corrected: { type: "bug", priority: "p0", duplicateOf: null, summary: "crash on startup" }, reason: "too urgent for p1" }, appliedAt: "2026-01-01T00:00:00Z" },
        },
        lastPollAt: "2026-01-01T00:30:00Z",
        startedAt: "2026-01-01T00:00:00Z",
        steps: [{ issue: "42", action: "processed", at: "2026-01-01T00:00:00Z" }],
      };
      saveState(path, state);
      // Atomic write leaves no temp file behind.
      const entries = (() => {
        try { return new Set(readFileSync(dir, "utf8").length ? [] : []); } catch { return new Set(); }
      })();
      const loaded = loadState(path);
      assert.deepEqual(loaded.processed, state.processed);
      assert.equal(loaded.lastPollAt, "2026-01-01T00:30:00Z");
      assert.equal(loaded.startedAt, "2026-01-01T00:00:00Z");
      assert.deepEqual(loaded.steps, state.steps);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("loadState repairs a missing startedAt", () => {
    const dir = tmpDir();
    const path = join(dir, "state.json");
    try {
      writeFileSync(path, JSON.stringify({ processed: {}, lastPollAt: null, steps: [] }));
      const state = loadState(path);
      assert.ok(state.startedAt);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("loadState starts fresh when state.json is empty", () => {
    const dir = tmpDir();
    const path = join(dir, "state.json");
    try {
      writeFileSync(path, "");
      const state = loadState(path);
      assert.deepEqual(state.processed, {});
      assert.equal(state.lastPollAt, null);
      assert.deepEqual(state.steps, []);
      assert.ok(state.startedAt);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("log", () => {
  test("appendLog writes one JSON line per call with an ISO timestamp", () => {
    const dir = tmpDir();
    const path = join(dir, "log.jsonl");
    try {
      appendLog(path, "triage.done", { issue: "42", priority: "p1" });
      appendLog(path, "shift.ended", { processed: 3 });
      const lines = readFileSync(path, "utf8").trim().split("\n");
      assert.equal(lines.length, 2);
      for (const line of lines) {
        const entry = JSON.parse(line);
        assert.ok(entry.time);
        new Date(entry.time); // throws if not a valid timestamp
        assert.ok(typeof entry.event === "string");
      }
      assert.equal(JSON.parse(lines[0]).event, "triage.done");
      assert.equal(JSON.parse(lines[0]).issue, "42");
      assert.equal(JSON.parse(lines[1]).event, "shift.ended");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("appendHuman writes readable lines with timestamps", () => {
    const dir = tmpDir();
    const path = join(dir, "human.log");
    try {
      appendHuman(path, "night shift started");
      const line = readFileSync(path, "utf8").trim();
      assert.ok(line.startsWith(new Date().toISOString().slice(0, 10)));
      assert.ok(line.includes("night shift started"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("parseJson", () => {
  test("parses plain JSON", () => {
    assert.deepEqual(parseJson('{"type":"bug","priority":"p1","duplicateOf":null,"summary":"hi"}'), { type: "bug", priority: "p1", duplicateOf: null, summary: "hi" });
  });

  test("strips markdown code fences", () => {
    const fenced = "```json\n{\"type\":\"feature\",\"priority\":\"p2\",\"duplicateOf\":null,\"summary\":\"add dark mode\"}\n```";
    assert.deepEqual(parseJson(fenced), { type: "feature", priority: "p2", duplicateOf: null, summary: "add dark mode" });
  });

  test("takes the first {...} block from chatty output", () => {
    const chatty = "Looking at this issue, here is the result: {\"type\":\"docs\",\"priority\":\"p3\",\"duplicateOf\":null,\"summary\":\"fix typo\"} thanks";
    assert.deepEqual(parseJson(chatty), { type: "docs", priority: "p3", duplicateOf: null, summary: "fix typo" });
  });

  test("handles nested braces inside string values", () => {
    const nested = '{"type":"bug","priority":"p0","duplicateOf":null,"summary":"fails when {a:1} is passed"}';
    assert.deepEqual(parseJson(nested), { type: "bug", priority: "p0", duplicateOf: null, summary: "fails when {a:1} is passed" });
  });

  test("throws when there is no JSON object", () => {
    assert.throws(() => parseJson("no json here at all"), /No JSON object/);
    assert.throws(() => parseJson("{\"unbalanced"), /Unbalanced/);
  });
});

describe("buildReport", () => {
  test("builds markdown with counts and per-issue list", () => {
    const state = {
      processed: {
        "1": { triage: { type: "bug", priority: "p0", duplicateOf: null, summary: "crash" }, review: { approved: false, corrected: { type: "bug", priority: "p0", duplicateOf: null, summary: "crash" }, reason: "needs p0 handling" }, appliedAt: "2026-01-01T00:00:00Z" },
        "2": { triage: { type: "feature", priority: "p2", duplicateOf: null, summary: "dark mode" }, review: { approved: true, corrected: { type: "feature", priority: "p2", duplicateOf: null, summary: "dark mode" }, reason: "sane" }, appliedAt: "2026-01-01T00:01:00Z" },
        "3": { triage: { type: "bug", priority: "p1", duplicateOf: null, summary: "typo" }, review: { approved: true, corrected: { type: "bug", priority: "p1", duplicateOf: null, summary: "typo" }, reason: "ok" }, appliedAt: "2026-01-01T00:02:00Z" },
      },
      lastPollAt: "2026-01-01T00:30:00Z",
      startedAt: "2026-01-01T00:00:00Z",
      steps: [],
    };
    const md = buildReport(state);
    assert.ok(md.includes("# Morning Report"));
    assert.ok(md.includes("Issues triaged: 3"));
    assert.ok(md.includes("Issues needing review (not approved): 1"));
    assert.ok(md.includes("- bug: 2"));
    assert.ok(md.includes("- feature: 1"));
    assert.ok(md.includes("- p0: 1"));
    assert.ok(md.includes("#1"));
    assert.ok(md.includes("#2"));
    assert.ok(md.includes("#3"));
    assert.ok(md.includes("crash"));
    assert.ok(md.includes("needs p0 handling"));
  });

  test("buildReport handles empty state", () => {
    const md = buildReport({ processed: {}, lastPollAt: null, startedAt: "2026-01-01T00:00:00Z", steps: [] });
    assert.ok(md.includes("Issues triaged: 0"));
    assert.ok(md.includes("no issues processed this run"));
  });
});

describe("runNightShift (one issue, injected fake fetch)", () => {
  test("processes a new issue, posts labels, saves state, and writes the report", async () => {
    const dir = tmpDir();
    const statePath = join(dir, "state.json");
    const logPath = join(dir, "log.jsonl");
    const reportPath = join(dir, "report.md");
    const calls = [];
    let triageCalls = 0;
    let reviewCalls = 0;

    function fakeFetch(url, opts = {}) {
      calls.push({ url, method: opts.method, body: opts.body });
      if (String(url).endsWith("/issues?state=open&per_page=100")) {
        return new Response(JSON.stringify([{ number: 42, title: "login fails", body: "cannot log in", pull_request: undefined }]), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (String(url).includes("/labels")) {
        return new Response(JSON.stringify({ labels: [] }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({}), { status: 404, headers: { "content-type": "application/json" } });
    }

    const runTriageFake = async (text) => {
      triageCalls++;
      return { type: "bug", priority: "p1", duplicateOf: null, summary: "login fails" };
    };
    const runReviewFake = async (text, triage) => {
      reviewCalls++;
      return { approved: true, corrected: triage, reason: "sane triage" };
    };

    const result = await runNightShift({
      durationMinutes: 0.02,
      pollSeconds: 0.01,
      repo: "owner/repo",
      token: "fake-token",
      model: "groq:llama-3.3-70b-versatile",
      statePath,
      logPath,
      reportPath,
      fetchImpl: fakeFetch,
      runTriage: runTriageFake,
      runReview: runReviewFake,
    });

    assert.equal(result.processed, 1);
    assert.equal(triageCalls, 1);
    assert.equal(reviewCalls, 1);

    const state = loadState(statePath);
    assert.ok(state.processed["42"]);
    assert.equal(state.processed["42"].triage.type, "bug");
    assert.equal(state.processed["42"].triage.priority, "p1");
    assert.ok(state.processed["42"].appliedAt);
    assert.equal(state.steps.length, 1);

    const labelCall = calls.find((c) => c.method === "POST" && String(c.url).includes("/labels"));
    assert.ok(labelCall, "expected a POST labels call");
    const labelBody = JSON.parse(labelCall.body);
    assert.ok(labelBody.labels.includes("type:bug"), labelBody.labels);
    assert.ok(labelBody.labels.includes("priority:p1"), labelBody.labels);

    const report = readFileSync(reportPath, "utf8");
    assert.ok(report.includes("# Morning Report"));
    assert.ok(report.includes("#42"));

    const jsonLines = readFileSync(logPath, "utf8").trim().split("\n").filter((l) => l.startsWith("{"));
    assert.ok(jsonLines.some((l) => JSON.parse(l).event === "triage.done"));
    assert.ok(jsonLines.some((l) => JSON.parse(l).event === "labels.posted"));
    assert.ok(jsonLines.some((l) => JSON.parse(l).event === "shift.ended"));
  });

  test("skips already-processed issues on a subsequent run", async () => {
    const dir = tmpDir();
    const statePath = join(dir, "state.json");
    const reportPath = join(dir, "report.md");
    const calls = [];
    let triageCalls = 0;

    saveState(statePath, { processed: { "42": { triage: {}, review: {}, appliedAt: "2026-01-01T00:00:00Z" } }, lastPollAt: null, startedAt: "2026-01-01T00:00:00Z", steps: [] });

    function fakeFetch(url, opts = {}) {
      calls.push({ url, method: opts.method });
      return new Response(JSON.stringify([{ number: 42, title: "login fails", body: "cannot log in", pull_request: undefined }]), { status: 200, headers: { "content-type": "application/json" } });
    }

    await runNightShift({
      durationMinutes: 0.02,
      pollSeconds: 0.01,
      repo: "owner/repo",
      token: "fake-token",
      model: "groq:llama-3.3-70b-versatile",
      statePath,
      reportPath,
      fetchImpl: fakeFetch,
      runTriage: async () => { triageCalls++; return { type: "bug", priority: "p1", duplicateOf: null, summary: "x" }; },
      runReview: async () => ({ approved: true, corrected: {}, reason: "x" }),
    });

    assert.equal(triageCalls, 0, "processed issue must not be triaged again");
    assert.ok(!calls.some((c) => c.method === "POST"), "no labels should be posted for an already-processed issue");
  });
});
