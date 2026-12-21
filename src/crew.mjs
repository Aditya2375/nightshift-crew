import { mkdirSync, writeFileSync } from "fs";
import { loadState, saveState } from "./state.mjs";
import { appendLog, appendHuman } from "./log.mjs";
import { runTriage as defaultRunTriage, runReview as defaultRunReview } from "./agents.mjs";
import { buildReport } from "./report.mjs";

const GITHUB_BASE = "https://api.github.com";

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// GitHub REST helper. fetchImpl is injected so tests can run without the
// network and the real run only touches the GitHub API.
async function githubRequest(fetchImpl, token, method, path, body) {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "nightshift-crew",
    ...(body ? { "Content-Type": "application/json" } : {}),
  };
  const res = await fetchImpl(`${GITHUB_BASE}${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GitHub ${method} ${path} failed: ${res.status} ${text}`);
  }
  if (res.status === 204) return undefined;
  return res.json();
}

export async function listOpenIssues(fetchImpl, token, repo) {
  const issues = await githubRequest(fetchImpl, token, "GET", `/repos/${encodeURIComponent(repo)}/issues?state=open&per_page=100`);
  return Array.isArray(issues) ? issues.filter((issue) => !issue.pull_request) : [];
}

export async function postLabels(fetchImpl, token, repo, number, labels) {
  return githubRequest(
    fetchImpl,
    token,
    "POST",
    `/repos/${encodeURIComponent(repo)}/issues/${encodeURIComponent(number)}/labels`,
    { labels },
  );
}

function labelsFor(triage, approved) {
  const type = triage.type || "unknown";
  const priority = triage.priority || "unknown";
  const labels = [`type:${type}`, `priority:${priority}`, "nightshift:triaged"];
  if (!approved) labels.push("nightshift:needs-review");
  return labels;
}

async function processIssue(issue, ctx) {
  const { fetchImpl, token, repo, runTriage, runReview, logPath } = ctx;
  const number = String(issue.number);
  const issueText = `${issue.title || ""}\n${issue.body || ""}`;

  appendHuman(logPath, `issue #${number}: ${issue.title || "(no title)"}`);
  appendLog(logPath, "triage.started", { issue: number });

  const triage = await runTriage(issueText);
  appendLog(logPath, "triage.done", { issue: number, triage });

  const review = await runReview(issueText, triage);
  appendLog(logPath, "review.done", { issue: number, review });

  const finalTriage = review.approved === true ? triage : (review.corrected || triage);
  const labels = labelsFor(finalTriage, review.approved === true);
  await postLabels(fetchImpl, token, repo, number, labels);
  appendLog(logPath, "labels.posted", { issue: number, labels });

  return {
    triage,
    review,
    appliedAt: new Date().toISOString(),
  };
}

export async function runNightShift({
  durationMinutes = 60,
  pollSeconds = 30,
  maxIssuesPerPoll = 2,
  repo,
  token,
  model,
  statePath = "state.json",
  logPath = "runs/nightshift.log",
  reportPath = "runs/morning-report.md",
  fetchImpl = globalThis.fetch,
  runTriage = defaultRunTriage,
  runReview = defaultRunReview,
} = {}) {
  if (!repo) throw new Error("repo is required");
  if (!token) throw new Error("token is required");
  if (model) process.env.OMEGA_MODEL = model;
  if (!process.env.OMEGA_MODEL) throw new Error("OMEGA_MODEL is required");

  const endAt = Date.now() + Number(durationMinutes) * 60 * 1000;
  const state = loadState(statePath);
  if (!state.startedAt) state.startedAt = new Date().toISOString();

  mkdirSync("runs", { recursive: true });
  appendHuman(logPath, `Night shift started for ${repo} (${durationMinutes} minutes, poll every ${pollSeconds}s)`);
  appendLog(logPath, "shift.started", { repo, durationMinutes, pollSeconds, startedAt: state.startedAt });

  let polls = 0;
  let processed = 0;
  while (Date.now() < endAt) {
    polls++;
    state.lastPollAt = new Date().toISOString();
    appendLog(logPath, "poll.started", { poll: polls });

    let issues;
    try {
      issues = await listOpenIssues(fetchImpl, token, repo);
    } catch (err) {
      appendLog(logPath, "poll.failed", { poll: polls, error: String(err && err.message ? err.message : err) });
      if (Date.now() < endAt) await sleep(Number(pollSeconds) * 1000);
      continue;
    }

    let handledThisPoll = 0;
    for (const issue of issues) {
      if (Date.now() >= endAt) break;
      if (handledThisPoll >= Number(maxIssuesPerPoll)) break;
      const number = String(issue.number);
      if (state.processed[number]) continue;

      try {
        state.processed[number] = await processIssue(issue, { fetchImpl, token, repo, runTriage, runReview, logPath });
        state.steps.push({ issue: number, action: "processed", at: state.processed[number].appliedAt });
        processed++;
        handledThisPoll++;
        // Save immediately after each issue so a crash resumes at the next unprocessed issue.
        saveState(statePath, state);
        appendLog(logPath, "issue.processed", { issue: number, totalProcessed: processed });
      } catch (err) {
        appendLog(logPath, "issue.failed", { issue: number, error: String(err && err.message ? err.message : err) });
      }
    }

    appendLog(logPath, "poll.done", { poll: polls, issues: issues.length, totalProcessed: processed });
    if (Date.now() < endAt) await sleep(Number(pollSeconds) * 1000);
  }

  state.lastPollAt = new Date().toISOString();
  saveState(statePath, state);
  const report = buildReport(state);
  writeFileSync(reportPath, report);
  appendHuman(logPath, `Night shift ended. Processed ${processed} issue(s) across ${polls} poll(s). Report: ${reportPath}`);
  appendLog(logPath, "shift.ended", { processed, polls, reportPath });

  return { processed, polls, reportPath, state };
}

// Lets `node src/crew.mjs` run as a CLI from environment variables.
const isMain = process.argv[1] && process.argv[1].endsWith("crew.mjs");
if (isMain) {
  (async () => {
    const durationMinutes = Number(process.env.NIGHTSHIFT_DURATION_MINUTES || 60);
    const pollSeconds = Number(process.env.NIGHTSHIFT_POLL_SECONDS || 30);
    await runNightShift({
      durationMinutes,
      pollSeconds,
      maxIssuesPerPoll: Number(process.env.NIGHTSHIFT_MAX_ISSUES_PER_POLL || 2),
      repo: process.env.GITHUB_REPO,
      token: process.env.GITHUB_TOKEN,
      model: process.env.OMEGA_MODEL,
      statePath: process.env.STATE_PATH,
      logPath: process.env.LOG_PATH,
      reportPath: process.env.REPORT_PATH,
    });
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
