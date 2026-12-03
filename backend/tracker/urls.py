from rest_framework.routers import DefaultRouter

from .views import IssueViewSet, ProjectViewSet

router = DefaultRouter()
router.register("projects", ProjectViewSet, basename="project")
router.register("issues", IssueViewSet, basename="issue")

urlpatterns = router.urls
