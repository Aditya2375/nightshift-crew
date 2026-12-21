# nightshift-crew

A Node.js 22 crew of two AI agents that triage GitHub issues overnight and
never repeat work after a crash.

## What the agents do

- **Triage agent** reads each open issue and returns strict JSON:
  `{"type":"bug|feature|question|docs","priority":"p0|p1|p2|p3","duplicateOf":null,"summary":"one sentence"}`.
- **Reviewer agent** receives the issue text and the triage JSON and returns
  strict JSON:
  `{"approved":true|false,"corrected":{"type","priority","duplicateOf","summary"},"reason":"one sentence"}`.
- When approved, labels like `type:bug` and `priority:p1` are posted to the
  issue; when not approved, the reviewer's correction is used and a
  `nightshift:needs-review` label is added.

State (`state.json`) records every processed issue with its triage, review,
and `appliedAt`, plus `lastPollAt`, `startedAt`, and `steps`. State is saved
atomically (temp file + rename) immediately after each issue, so after a crash
the next run resumes at the next unprocessed issue and never repeats work.

## How to run

```bash
npm install
cp .env.example .env
# edit .env with your GitHub token, repo, and model
npm start
```

`npm start` runs `src/crew.mjs` for `NIGHTSHIFT_DURATION_MINUTES`, polling open
issues every `NIGHTSHIFT_POLL_SECONDS`. At the end it writes `runs/morning-report.md`.

## Setup and env vars

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `OMEGA_MODEL` | yes | `groq:llama-3.3-70b-versatile` | Model for both agents (vendor:model string) |
| `GITHUB_TOKEN` | yes | `ghp_...` | GitHub personal access token (read issues, write labels) |
| `GITHUB_REPO` | yes | `owner/repo` | Repository to triage |
| `NIGHTSHIFT_DURATION_MINUTES` | no | `60` | How long the night shift runs |
| `NIGHTSHIFT_POLL_SECONDS` | no | `30` | Seconds between polls |
| `STATE_PATH` | no | `state.json` | Crash-safe state file |
| `LOG_PATH` | no | `runs/nightshift.log` | JSON-lines + human log |
| `REPORT_PATH` | no | `runs/morning-report.md` | Markdown report written at end of shift |

## Tests

```bash
npm test
```

Tests use `node:test` only, never touch the network (GitHub is accessed
through an injected `fetch`), and cover state round-trip, log append, defensive
JSON parsing of fenced model output, report building, and the crew processing
one issue with a fake fetch.

## AI tools used

This code was written by **Tirion by Sonar**, runs on **Omega by Future AGI** as
the agent runtime, and uses **Groq** as the model provider.
