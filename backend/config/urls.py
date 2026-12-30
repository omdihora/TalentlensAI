from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "TalentLens AI API"})


urlpatterns = [
    path("", health_check, name="root-health"),
    path("api/health/", health_check, name="health-check"),
    # Protected Django admin for technical maintenance
    path("django-admin/", admin.site.urls),
    # API Documentation
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    # App routes
    path("api/auth/", include("accounts.urls")),
    path("api/organizations/", include("organizations.urls")),
    path("api/resumes/", include("resumes.urls")),
    path("api/candidates/", include("candidates.urls")),
    path("api/portal/candidate/", include("candidates.portal_urls")),
    path("api/jobs/", include("jobs.urls")),
    path("api/matching/", include("matching.urls")),
    path("api/dashboard/", include("analytics.urls")),
    path("api/notifications/", include("notifications.urls")),
    path("api/reports/", include("reports.urls")),
    path("api/admin/", include("administration.urls")),
    path("api/inbox/", include("inbox.urls")),
]
