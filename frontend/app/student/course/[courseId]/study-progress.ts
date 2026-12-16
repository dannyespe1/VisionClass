import type { EnrollmentDataApi } from "../../../lib/api-types";

export type CourseProgress = {
  last_lesson_id: number | null;
  completed_lesson_ids: number[];
  updated_at: string;
};

export function restoreCourseProgress(
  orderedIds: number[],
  enrollment: EnrollmentDataApi,
  cached: CourseProgress | null,
  courseCompleted: boolean,
): CourseProgress {
  const lessonSet = new Set(orderedIds);
  const legacyCount = courseCompleted ? orderedIds.length : Number(enrollment.completed_lessons) || 0;
  const completed = new Set([
    ...(enrollment.completed_lesson_ids ?? orderedIds.slice(0, Math.max(0, legacyCount))),
    ...(cached?.completed_lesson_ids ?? []),
  ]);
  const useCache = cached && cached.updated_at > (enrollment.updated_at ?? "");
  const resumeId = useCache ? cached.last_lesson_id : enrollment.last_lesson_id;
  return {
    last_lesson_id: resumeId && lessonSet.has(resumeId) ? resumeId : orderedIds[0] ?? null,
    completed_lesson_ids: orderedIds.filter((id) => completed.has(id)),
    updated_at: (useCache ? cached.updated_at : enrollment.updated_at) ?? "",
  };
}

export function readCourseProgress(key: string): CourseProgress | null {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return null;
    const value = JSON.parse(saved) as CourseProgress;
    return Array.isArray(value.completed_lesson_ids) && typeof value.updated_at === "string" ? value : null;
  } catch {
    return null;
  }
}
