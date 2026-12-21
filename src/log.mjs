import { appendFileSync } from "fs";

// Structured log: one JSON line per call, stamped with an ISO timestamp.
// appendHuman writes a free-form readable line with the same timestamping.
export function appendLog(path, event, data = {}) {
  const line = JSON.stringify({
    time: new Date().toISOString(),
    event,
    ...data,
  });
  appendFileSync(path, line + "\n");
}

export function appendHuman(path, line) {
  appendFileSync(path, `${new Date().toISOString()} ${line}\n`);
}
