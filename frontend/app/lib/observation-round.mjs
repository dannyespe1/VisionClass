export function sanitizeRoundEntries(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((entry) => entry
    && typeof entry.assignmentId === "string"
    && Number.isSafeInteger(entry.participantId) && entry.participantId > 0
    && typeof entry.courseId === "string" && /^\d+$/.test(entry.courseId)
    && typeof entry.completed === "boolean");
}

export function reconcileRoundEntries(entries, assignments) {
  const statuses = new Map(assignments.map((assignment) => [assignment.assignment_id, assignment.status]));
  return entries.flatMap((entry) => {
    if (entry.completed) return [entry];
    const status = statuses.get(entry.assignmentId);
    if (status === "expired" || status === "consent_unavailable") return [];
    return [status === "submitted" ? { ...entry, completed: true } : entry];
  });
}

export function getRoundParticipants(entries, courseId, assignments) {
  const pendingAssignments = new Set(assignments
    .filter(({ status }) => status === "scheduled" || status === "observing" || status === "ready")
    .map(({ assignment_id }) => assignment_id));
  const completed = new Set();
  const pending = new Set();
  for (const entry of entries) {
    if (entry.courseId !== courseId) continue;
    if (entry.completed) completed.add(entry.participantId);
    else if (pendingAssignments.has(entry.assignmentId)) pending.add(entry.participantId);
  }
  return { completed, pending };
}
