from django.urls import reverse
from rest_framework.test import APITestCase

from .models import Course, CourseLesson, CourseModule, Enrollment, User


class CourseProgressTests(APITestCase):
    def setUp(self):
        teacher = User.objects.create_user(username="course-owner", role=User.ROLE_TEACHER)
        self.student = User.objects.create_user(username="course-student", role=User.ROLE_STUDENT)
        self.course = Course.objects.create(title="Course", owner=teacher)
        module = CourseModule.objects.create(course=self.course, title="Module")
        self.lessons = [
            CourseLesson.objects.create(module=module, title=f"Lesson {index}", order=index)
            for index in range(3)
        ]
        self.enrollment = Enrollment.objects.create(
            course=self.course, user=self.student,
            enrollment_data={"completed_lessons": 1, "last_lesson_id": self.lessons[1].id, "last_quiz_score": 80},
        )
        self.url = reverse("enrollment-detail", args=[self.enrollment.id])
        self.client.force_authenticate(self.student)

    def save_progress(self, **changes):
        return self.client.patch(self.url, {"enrollment_data": changes}, format="json")

    def test_revisiting_earlier_lesson_does_not_uncomplete_later_lesson(self):
        first, middle, last = self.lessons
        response = self.save_progress(last_lesson_id=last.id, completed_lesson_ids=[last.id])
        self.assertEqual(response.status_code, 200, response.data)
        response = self.save_progress(last_lesson_id=first.id, completed_lesson_ids=[])
        self.assertEqual(response.status_code, 200, response.data)
        progress = self.client.get(self.url).data["enrollment_data"]
        self.assertEqual(progress["last_lesson_id"], first.id)
        self.assertEqual(progress["completed_lesson_ids"], [first.id, last.id])
        self.assertNotIn(middle.id, progress["completed_lesson_ids"])
        self.assertEqual(progress["completed_lessons"], 2)
        self.assertEqual(progress["last_quiz_score"], 80)

    def test_late_request_adds_completion_without_moving_newer_cursor(self):
        first, middle, last = self.lessons
        response = self.save_progress(
            last_lesson_id=first.id, completed_lesson_ids=[], updated_at="2026-01-02T12:00:00.000Z",
        )
        self.assertEqual(response.status_code, 200, response.data)
        response = self.save_progress(
            last_lesson_id=last.id, completed_lesson_ids=[middle.id], updated_at="2026-01-02T11:59:59.000Z",
        )
        self.assertEqual(response.status_code, 200, response.data)
        progress = response.data["enrollment_data"]
        self.assertEqual(progress["last_lesson_id"], first.id)
        self.assertEqual(progress["completed_lesson_ids"], [first.id, middle.id])

    def test_foreign_lesson_and_other_student_are_rejected(self):
        foreign_course = Course.objects.create(title="Other", owner=self.course.owner)
        module = CourseModule.objects.create(course=foreign_course, title="Other module")
        foreign = CourseLesson.objects.create(module=module, title="Other lesson")
        self.assertEqual(self.save_progress(last_lesson_id=foreign.id).status_code, 400)
        self.assertEqual(self.save_progress(completed_lesson_ids=[foreign.id]).status_code, 400)
        other_student = User.objects.create_user(username="other-student", role=User.ROLE_STUDENT)
        self.client.force_authenticate(other_student)
        self.assertEqual(self.save_progress(last_lesson_id=self.lessons[0].id).status_code, 404)
