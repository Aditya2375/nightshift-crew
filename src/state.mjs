import { readFileSync, writeFileSync, renameSync } from "fs";

// Persistent night-shift state. Written atomically (temp file + rename) so a
// crash mid-write never leaves a corrupt state file, and a restart resumes at
// the next unprocessed issue.
export function defaultState() {
  return {
    processed: {},
    lastPollAt: null,
    startedAt: new Date().toISOString(),
    steps: [],
  };
}

export function loadState(path) {
  try {
    const text = readFileSync(path, "utf8");
    // A newly-created state file can be empty after an interrupted setup.
    // Treat that case like a missing file so the crew can start fresh. Keep
    // malformed non-empty JSON loud because it may contain recoverable state.
    if (text.trim() === "") return defaultState();
    const parsed = JSON.parse(text);
    return {
      processed: parsed && typeof parsed.processed === "object" ? parsed.processed : {},
      lastPollAt: parsed.lastPollAt ?? null,
      startedAt: parsed.startedAt || new Date().toISOString(),
      steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    };
  } catch (err) {
    if (err && err.code === "ENOENT") return defaultState();
    throw err;
  }
}

// Atomic write: serialize to a temp file next to the target, then rename over
// it. rename is POSIX-atomic, so readers always see a whole state file.
export function saveState(path, state) {
  const tmp = `${path}.tmp.${process.pid}`;
  writeFileSync(tmp, JSON.stringify(state, null, 2));
  renameSync(tmp, path);
}
