from rest_framework import serializers

from .models import Issue, Project


class ProjectSerializer(serializers.ModelSerializer):
    """Serializer for Project CRUD operations."""

    class Meta:
        model = Project
        fields = "__all__"


class IssueSerializer(serializers.ModelSerializer):
    """Serializer for Issue CRUD operations with read-only project name."""

    project_name = serializers.ReadOnlyField(source="project.name")

    class Meta:
        model = Issue
        fields = "__all__"
