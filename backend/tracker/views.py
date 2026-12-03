from rest_framework import viewsets

from .models import Issue, Project
from .serializers import IssueSerializer, ProjectSerializer


class ProjectViewSet(viewsets.ModelViewSet):
    """CRUD API endpoints for projects."""

    queryset = Project.objects.all()
    serializer_class = ProjectSerializer


class IssueViewSet(viewsets.ModelViewSet):
    """CRUD API endpoints for issues with optional query-param filtering."""

    serializer_class = IssueSerializer

    def get_queryset(self):
        queryset = Issue.objects.select_related("project").order_by("-created_at")
        project_id = self.request.query_params.get("project")
        status = self.request.query_params.get("status")
        search = self.request.query_params.get("search")

        if project_id:
            queryset = queryset.filter(project_id=project_id)
        if status:
            queryset = queryset.filter(status=status)
        if search:
            queryset = queryset.filter(title__icontains=search)

        return queryset
