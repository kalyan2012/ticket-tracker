from django.contrib import admin

from .models import Issue, Project


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'created_at')
    search_fields = ('name', 'description')


@admin.register(Issue)
class IssueAdmin(admin.ModelAdmin):
    list_display = ('id', 'project', 'title', 'status', 'priority', 'created_at')
    list_filter = ('status', 'priority', 'project')
    search_fields = ('title', 'description')
