from unittest.mock import patch

from allauth.account.models import EmailAddress
from allauth.socialaccount.models import SocialAccount, SocialLogin
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import Course, CourseLesson, CourseModule, Enrollment, User


class CourseArchiveTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", role=User.ROLE_TEACHER)
        self.other = User.objects.create_user(username="other", email="new@example.invalid", role=User.ROLE_TEACHER)
        self.student = User.objects.create_user(username="student", role=User.ROLE_STUDENT)
        self.admin = User.objects.create_user(username="admin", role=User.ROLE_ADMIN)
        self.course = Course.objects.create(title="Course", owner=self.owner)
        self.module = CourseModule.objects.create(title="Module", course=self.course)
        self.lesson = CourseLesson.objects.create(title="Lesson", module=self.module)
        self.enrollment = Enrollment.objects.create(user=self.student, course=self.course)
        self.path = f"/api/courses/{self.course.pk}/"
        self.admin_path = f"/api/admin/courses/{self.course.pk}/"

    def test_owner_can_archive_and_restore_without_losing_records(self):
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(self.path, {"is_active": False}).status_code, 200)
        archived = self.client.get("/api/courses/?include_archived=true").data
        self.assertEqual([course["id"] for course in archived], [self.course.pk])
        self.assertFalse(archived[0]["is_active"])

        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get(self.path).status_code, 404)
        self.assertEqual(self.client.get("/api/courses/?include_archived=true").data, [])
        self.assertEqual(
            self.client.post("/api/enrollments/", {"course_id": self.course.pk}).status_code,
            400,
        )
        self.assertEqual(self.client.get(f"/api/course-lessons/{self.lesson.pk}/").status_code, 404)

        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(self.path, {"is_active": True}).status_code, 200)
        self.assertTrue(CourseLesson.objects.filter(pk=self.lesson.pk).exists())
        self.assertTrue(Enrollment.objects.filter(pk=self.enrollment.pk).exists())

        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get(self.path).status_code, 200)
        self.assertEqual(self.client.get(f"/api/course-lessons/{self.lesson.pk}/").status_code, 200)

    def test_mutations_require_admin_or_current_owner(self):
        for user in (self.other, self.student):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.patch(self.path, {"is_active": False}).status_code, 404)
            self.assertEqual(self.client.delete(self.path).status_code, 404)
            self.assertEqual(self.client.patch(self.admin_path, {"title": "Replacement"}).status_code, 403)

        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(self.admin_path, {
            "title": "Edited course",
            "category": "General",
            "instructor_email": self.other.email,
            "status": "inactive",
        }).status_code, 200)
        self.course.refresh_from_db()
        self.assertEqual(self.course.title, "Edited course")
        self.assertEqual(self.course.owner, self.other)
        self.assertFalse(self.course.is_active)
        self.assertEqual(self.client.patch(self.admin_path, {"status": "typo"}).status_code, 400)
        self.assertEqual(self.client.patch(self.admin_path, {"instructor_email": "missing@example.invalid"}).status_code, 400)
        self.assertEqual(self.client.patch(self.admin_path, {"status": "active"}).status_code, 200)
        self.assertEqual(self.client.delete(self.admin_path).status_code, 204)
        self.assertTrue(Course.objects.filter(pk=self.course.pk, is_active=False).exists())

        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(self.path, {"is_active": True}).status_code, 404)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.patch(self.path, {"is_active": True}).status_code, 200)
        self.assertEqual(self.client.delete(self.path).status_code, 204)
        self.assertTrue(Course.objects.filter(pk=self.course.pk, is_active=False).exists())


@override_settings(SOCIALACCOUNT_PROVIDERS={"google": {"APP": {
    "client_id": "test-id", "secret": "test-secret", "key": "",
}}})
class GoogleCurrentEmailTests(APITestCase):
    def setUp(self):
        self.teacher = User.objects.create_user(
            username="current@example.invalid", email="current@example.invalid", role=User.ROLE_TEACHER
        )
        self.course = Course.objects.create(title="Owned course", owner=self.teacher)
        SocialAccount.objects.create(user=self.teacher, provider="google", uid="test-google-id")

    def google_login(self, email, *, verified=True, uid="test-google-id"):
        identity = SocialLogin(
            account=SocialAccount(provider="google", uid=uid),
            user=User(email=email),
            email_addresses=[EmailAddress(email=email, verified=verified, primary=True)],
        )
        with patch("api.serializers.GoogleSocialLoginSerializer.get_social_login", return_value=identity):
            return self.client.post("/api/auth/google/", {"access_token": "test-token"})

    def test_previously_linked_google_account_with_old_email_cannot_sign_in(self):
        response = self.google_login("previous@example.invalid")
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("access", response.data)
        self.assertIsNone(self.client.session.get("_auth_user_id"))
        self.assertEqual(self.client.get("/api/me/").status_code, 401)
        self.course.refresh_from_db()
        self.assertEqual(self.course.owner_id, self.teacher.pk)

    def test_current_and_verified_google_email_is_required(self):
        self.assertEqual(self.google_login(self.teacher.email, verified=False).status_code, 401)
        response = self.google_login(self.teacher.email)
        self.assertEqual(response.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        self.assertEqual(self.client.get("/api/me/").data["id"], self.teacher.pk)


    def test_new_google_identity_with_current_email_uses_same_profile(self):
        response = self.google_login(self.teacher.email, uid="replacement-google-id")
        self.assertEqual(response.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        self.assertEqual(self.client.get("/api/me/").data["id"], self.teacher.pk)
        self.assertTrue(SocialAccount.objects.filter(user=self.teacher, uid="replacement-google-id").exists())
