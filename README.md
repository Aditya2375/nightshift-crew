# nightshift-crew

A Node.js 22 crew of two AI agents that triage GitHub issues overnight and
never repeat work after a crash.

## Demo

[`nightshift-demo.mp4`](nightshift-demo.mp4) is the two-minute demo: Tirion building
this project, the two agents triaging real issues, the kill-and-resume test, and the
SonarQube gate.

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
| `OMEGA_MODEL` | yes | `groq:openai/gpt-oss-20b` | Model for both agents (vendor:model string) |
| `GITHUB_TOKEN` | yes | `ghp_...` | GitHub token (read issues, write labels) |
| `GITHUB_REPO` | yes | `owner/repo` | Repository to triage |
| `NIGHTSHIFT_DURATION_MINUTES` | no | `60` | How long the night shift runs |
| `NIGHTSHIFT_POLL_SECONDS` | no | `300` | Seconds between polls |
| `NIGHTSHIFT_MAX_ISSUES_PER_POLL` | no | `2` | Issues per poll, keeps the run under a free-tier rate limit |
| `STATE_PATH` | no | `state.json` | Crash-safe state file |
| `LOG_PATH` | no | `runs/night-shift.log` | JSON-lines + human log |
| `REPORT_PATH` | no | `runs/morning-report.md` | Markdown report written at end of shift |

## Tests

```bash
npm test
```

Tests use `node:test` only, never touch the network (GitHub is accessed
through an injected `fetch`), and cover state round-trip, log append, defensive
JSON parsing of fenced model output, report building, and the crew processing
one issue with a fake fetch.

## Overnight runs

The shift runs unattended on GitHub Actions (`.github/workflows/night-shift.yml`):
a 350-minute job, a checkpoint loop that commits `runs/` and `state.json` to
`main` every five minutes, and a `tail -f` of the log so the Actions console
shows the crew's own log lines live.

The real run in this repository, with timestamps, is in
[`runs/night-shift.log`](runs/night-shift.log) and the summary the crew wrote at
the end of it is in [`runs/morning-report.md`](runs/morning-report.md). It spans
21 Dec 20:49 IST to 22 Dec 04:48 IST: 70 polls, 24 issues triaged, 343 log
lines. Two issues were escalated with `nightshift:needs-review` rather than
labelled silently.

The log also contains the crash test. The shift was killed mid-job at 22:55 and
re-dispatched at 22:57 with nothing cleaned up by hand. The new process wrote:

```
2026-12-21T17:27:31.360Z Night shift started for Aditya2375/nightshift-crew (350 minutes, poll every 300s)
{"time":"2026-12-21T17:27:31.360Z","event":"shift.started",...,"startedAt":"2026-12-21T15:19:17.596Z"}
{"time":"2026-12-21T17:27:31.937Z","event":"poll.done","poll":1,"issues":24,"totalProcessed":0}
```

It reports the shift as having started at 15:19:17Z, two hours before this
process existed, because that is what the committed state file says. It found 24
open issues and processed none of them, because all 24 were already done. When
new issues arrived the same state let it pick up only the new ones.

Static analysis: the project is scanned on every push and the SonarQube Cloud
quality gate is required on `main`
(https://sonarcloud.io/dashboard?id=aditya-kulkarni_nightshift-crew&branch=main).

## Built with

- **Tirion by Sonar** - used to build this project
- **Omega by Future AGI** - the agent runtime both crew agents run on
- **Groq** - free-tier model provider for the agents
- **SonarQube Cloud** - quality gate on `main`

## Licence

MIT
