export type RoundEntry = {
  assignmentId: string;
  participantId: number;
  courseId: string;
  completed: boolean;
};

type AssignmentStatus = { assignment_id: string; status: string };

export function sanitizeRoundEntries(value: unknown): RoundEntry[];
export function reconcileRoundEntries(entries: RoundEntry[], assignments: AssignmentStatus[]): RoundEntry[];
export function getRoundParticipants(entries: RoundEntry[], courseId: string, assignments: AssignmentStatus[]): {
  completed: Set<number>;
  pending: Set<number>;
};
