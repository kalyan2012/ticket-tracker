from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Issue, Project


class TrackerAPITests(APITestCase):
    """API tests for Project and Issue endpoints."""

    def setUp(self):
        self.project = Project.objects.create(
            name="Core Platform",
            description="Main backend services",
        )
        self.projects_url = reverse("project-list")
        self.issues_url = reverse("issue-list")

    def test_create_project(self):
        payload = {
            "name": "Mobile App",
            "description": "iOS and Android client",
        }
        response = self.client.post(self.projects_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Project.objects.count(), 2)
        self.assertEqual(response.data["name"], "Mobile App")

    def test_create_issue(self):
        payload = {
            "project": self.project.id,
            "title": "Fix login redirect",
            "description": "Redirect fails after session timeout",
            "status": Issue.Status.TODO,
            "priority": Issue.Priority.HIGH,
        }
        response = self.client.post(self.issues_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Issue.objects.count(), 1)
        self.assertEqual(response.data["title"], "Fix login redirect")
        self.assertEqual(response.data["project_name"], self.project.name)

    def test_filter_issues_by_status_and_search(self):
        Issue.objects.create(
            project=self.project,
            title="Fix auth bug",
            status=Issue.Status.TODO,
            priority=Issue.Priority.HIGH,
        )
        Issue.objects.create(
            project=self.project,
            title="Fix UI alignment",
            status=Issue.Status.IN_PROGRESS,
            priority=Issue.Priority.LOW,
        )
        Issue.objects.create(
            project=self.project,
            title="Deploy auth service",
            status=Issue.Status.IN_PROGRESS,
            priority=Issue.Priority.MEDIUM,
        )

        response = self.client.get(
            self.issues_url,
            {"status": Issue.Status.IN_PROGRESS, "search": "auth"},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["title"], "Deploy auth service")

    def test_update_issue(self):
        issue = Issue.objects.create(
            project=self.project,
            title="Initial title",
            status=Issue.Status.TODO,
            priority=Issue.Priority.LOW,
        )
        detail_url = reverse("issue-detail", args=[issue.id])
        response = self.client.patch(
            detail_url,
            {"status": Issue.Status.DONE, "priority": Issue.Priority.HIGH},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        issue.refresh_from_db()
        self.assertEqual(issue.status, Issue.Status.DONE)
        self.assertEqual(issue.priority, Issue.Priority.HIGH)

    def test_delete_issue(self):
        issue = Issue.objects.create(
            project=self.project,
            title="Obsolete task",
        )
        detail_url = reverse("issue-detail", args=[issue.id])
        response = self.client.delete(detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Issue.objects.filter(id=issue.id).exists())
