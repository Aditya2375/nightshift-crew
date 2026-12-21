// Build a markdown morning report from night-shift state.
export function buildReport(state) {
  const processed = state && state.processed ? state.processed : {};
  const items = Object.entries(processed);
  const byType = {};
  const byPriority = {};
  let neededReview = 0;

  for (const [, entry] of items) {
    const triage = entry && entry.triage ? entry.triage : {};
    const type = triage.type || "unknown";
    const priority = triage.priority || "unknown";
    byType[type] = (byType[type] || 0) + 1;
    byPriority[priority] = (byPriority[priority] || 0) + 1;
    if (entry.review && entry.review.approved === false) neededReview++;
  }

  const lines = [];
  lines.push("# Morning Report");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Started: ${state.startedAt || "-"}`);
  lines.push(`Last poll: ${state.lastPollAt || "-"}`);
  lines.push(`Issues triaged: ${items.length}`);
  lines.push(`Issues needing review (not approved): ${neededReview}`);
  lines.push("");

  lines.push("## By type");
  lines.push("");
  if (Object.keys(byType).length === 0) lines.push("_none_");
  for (const [type, count] of Object.entries(byType)) {
    lines.push(`- ${type}: ${count}`);
  }
  lines.push("");

  lines.push("## By priority");
  lines.push("");
  if (Object.keys(byPriority).length === 0) lines.push("_none_");
  for (const [priority, count] of Object.entries(byPriority)) {
    lines.push(`- ${priority}: ${count}`);
  }
  lines.push("");

  lines.push("## Per issue");
  lines.push("");
  if (items.length === 0) lines.push("_no issues processed this run_");
  for (const [number, entry] of items) {
    const triage = entry && entry.triage ? entry.triage : {};
    const review = entry && entry.review ? entry.review : {};
    const approved = review.approved === true ? "yes" : "no";
    lines.push(`- #${number} — type: \`${triage.type || "-"}\`, priority: \`${triage.priority || "-"}\`, approved: \`${approved}\`, summary: ${triage.summary || "-"}`);
    if (review.reason) lines.push(`  - review reason: ${review.reason}`);
  }
  lines.push("");

  return lines.join("\n");
}
