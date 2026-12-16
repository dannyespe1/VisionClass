from rest_framework import serializers

from .models import CourseLesson, Enrollment


def merge_lesson_progress(enrollment, changes):
    """Merge completions independently of the resume cursor, including legacy counts."""
    previous = enrollment.enrollment_data or {}
    progress = {**previous, **changes}
    tracked_keys = {"last_lesson_id", "completed_lesson_ids", "completed_lessons"}
    if not tracked_keys.intersection(changes):
        return progress

    ordered_ids = list(
        CourseLesson.objects.filter(module__course_id=enrollment.course_id)
        .order_by("module__order", "order", "id")
        .values_list("id", flat=True)
    )
    valid_ids = set(ordered_ids)
    last_lesson = changes.get("last_lesson_id")
    if last_lesson is not None and (type(last_lesson) is not int or last_lesson not in valid_ids):
        raise serializers.ValidationError({"enrollment_data": "La última lección debe pertenecer a este curso."})

    incoming = changes.get("completed_lesson_ids", [])
    if not isinstance(incoming, list) or any(type(value) is not int or value not in valid_ids for value in incoming):
        raise serializers.ValidationError({"enrollment_data": "Las lecciones completadas deben pertenecer a este curso."})

    if isinstance(previous.get("completed_lesson_ids"), list):
        completed = {value for value in previous["completed_lesson_ids"] if type(value) is int} & valid_ids
    else:
        legacy_count = previous.get("completed_lessons", 0)
        if enrollment.status == Enrollment.STATUS_COMPLETED:
            legacy_count = len(ordered_ids)
        completed = set(ordered_ids[:max(legacy_count, 0)]) if type(legacy_count) is int else set()

    legacy_update = changes.get("completed_lessons")
    if "completed_lesson_ids" not in changes and type(legacy_update) is int:
        completed.update(ordered_ids[:max(legacy_update, 0)])
    completed.update(incoming)

    percent = round(100 * len(completed) / len(ordered_ids)) if ordered_ids else 0
    progress.update(
        completed_lesson_ids=[lesson_id for lesson_id in ordered_ids if lesson_id in completed],
        completed_lessons=len(completed),
        total_lessons=len(ordered_ids),
        progress_percent=percent,
        progress=percent,
    )

    # An older keepalive request may arrive after the newer cursor.
    previous_time = previous.get("updated_at")
    incoming_time = changes.get("updated_at")
    if (
        isinstance(previous_time, str)
        and isinstance(incoming_time, str)
        and incoming_time < previous_time
        and "last_lesson_id" in changes
    ):
        progress["last_lesson_id"] = previous.get("last_lesson_id")
        progress["updated_at"] = previous_time
    return progress
