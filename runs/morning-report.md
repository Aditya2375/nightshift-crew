# Morning Report

Generated: 2026-12-24T01:54:34.306Z
Started: 2026-12-21T15:19:17.596Z
Last poll: 2026-12-24T01:54:34.305Z
Issues triaged: 26
Issues needing review (not approved): 2

## By type

- bug: 14
- feature: 7
- question: 3
- docs: 2

## By priority

- p1: 3
- p3: 6
- p2: 8
- p0: 9

## Per issue

- #1 — type: `bug`, priority: `p1`, approved: `yes`, summary: Login button does nothing on Safari 17, causing a silent promise rejection
  - review reason: The triage accurately captures the issue details and severity.
- #2 — type: `feature`, priority: `p3`, approved: `yes`, summary: Add dark mode to the report page
  - review reason: The triage correctly identifies the issue as a feature with appropriate priority and no duplicates.
- #3 — type: `question`, priority: `p3`, approved: `yes`, summary: Ask how to change the poll interval via environment variable.
  - review reason: Triage accurately reflects the issue as a question about setting a poll interval environment variable.
- #4 — type: `docs`, priority: `p2`, approved: `yes`, summary: README still references a non-existent config file; should point to .env.example.
  - review reason: The triage accurately captures the issue details.
- #5 — type: `bug`, priority: `p0`, approved: `yes`, summary: Crash occurs when state.json exists but is empty, causing a JSON parse error and the application exits instead of starting fresh.
  - review reason: The triage correctly identifies the issue as a bug, assigns an appropriate priority, and summarizes it accurately.
- #6 — type: `bug`, priority: `p2`, approved: `yes`, summary: API base URL is hardcoded to api.github.com, preventing use of internal GitHub Enterprise Server
  - review reason: The triage accurately reflects the issue.
- #7 — type: `bug`, priority: `p0`, approved: `yes`, summary: Labels are not created automatically when they don't exist, causing posting to fail on fresh repositories.
  - review reason: The triage accurately reflects the issue as a bug with appropriate priority and description.
- #8 — type: `bug`, priority: `p0`, approved: `yes`, summary: Log file runs/night-shift.log grows without bound and should be rotated or capped.
  - review reason: The triage accurately captures the issue details.
- #9 — type: `feature`, priority: `p3`, approved: `yes`, summary: Add a dry-run mode to preview actions without applying labels.
  - review reason: Triage accurately reflects the issue's intent.
- #10 — type: `bug`, priority: `p3`, approved: `yes`, summary: Typo in .env.example: NIGHTSHIFT_POLL_SECONDS spelled incorrectly as NIGHTSHIFT_POLL_SECOND.
  - review reason: The triage accurately reflects the issue details.
- #11 — type: `bug`, priority: `p0`, approved: `no`, summary: Login fails in Safari 17.2, similar to the previously reported Safari login issue.
  - review reason: The issue duplicates an earlier Safari login bug, so duplicateOf should reference that issue.
- #12 — type: `bug`, priority: `p0`, approved: `yes`, summary: Crew crashes on 429 response; should retry with backoff.
  - review reason: Triage matches issue and is appropriate.
- #13 — type: `feature`, priority: `p2`, approved: `yes`, summary: Add time spent metrics to morning reports.
  - review reason: The triage accurately captures the feature request and priority.
- #14 — type: `bug`, priority: `p1`, approved: `yes`, summary: Windows path separators break the runs directory and cause report write failures
  - review reason: Issue matches triage description.
- #15 — type: `question`, priority: `p2`, approved: `yes`, summary: How do I run only the reviewer agent without running the triage agent again?
  - review reason: The triage accurately reflects the issue's content and classification.
- #16 — type: `feature`, priority: `p3`, approved: `no`, summary: Add tests for report builder empty state and all-reviewed case.
  - review reason: The type should be test rather than feature.
- #17 — type: `question`, priority: `p2`, approved: `yes`, summary: Does the project support Node 20?
  - review reason: The triage accurately captures the issue.
- #18 — type: `bug`, priority: `p0`, approved: `yes`, summary: Cancelling a job mid-issue causes partial results to be lost and the issue is retried from scratch on the next run.
  - review reason: The triage correctly captures the issue type, priority, and summary with no duplicate indicated.
- #19 — type: `feature`, priority: `p2`, approved: `yes`, summary: Add a metrics endpoint for scraping triaged issue counts per night.
  - review reason: The triage correctly identifies the request as a feature with appropriate priority and summary matching the issue.
- #20 — type: `bug`, priority: `p1`, approved: `yes`, summary: Add clear error handling for invalid token to fail fast instead of deep loop error
  - review reason: The triage is accurate and consistent with the issue.
- #21 — type: `bug`, priority: `p0`, approved: `yes`, summary: Labels missing in a fresh repository cause posting type: question to fail.
  - review reason: The triage correctly identifies a critical bug affecting post creation due to missing labels.
- #22 — type: `docs`, priority: `p3`, approved: `yes`, summary: Add documentation for the fields in the state.json file referenced in the README.
  - review reason: The triage accurately reflects the issue description.
- #23 — type: `bug`, priority: `p0`, approved: `yes`, summary: Startup slows significantly when many open issues are present, causing the first poll to take several seconds.
  - review reason: The triage accurately reflects the issue description and priority.
- #24 — type: `feature`, priority: `p2`, approved: `yes`, summary: Add a --once flag to process current issues once and exit
  - review reason: The triage accurately captures the issue as a new feature, with a reasonable priority and correct summary.
- #25 — type: `bug`, priority: `p0`, approved: `yes`, summary: Report view goes blank when a filter matches no results.
  - review reason: The triage accurately captures the issue type, priority, and summary, and no duplicate was identified.
- #26 — type: `feature`, priority: `p2`, approved: `yes`, summary: Add a --dry-run flag to preview label actions without applying them.
  - review reason: The triage accurately reflects the issue as a feature request with appropriate priority.
