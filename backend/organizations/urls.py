from django.urls import path
from rest_framework import serializers, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Organization


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = [
            "id", "name", "slug", "is_active", "max_upload_size_mb",
            "max_batch_size", "allow_external_ai", "data_retention_days",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "slug", "created_at", "updated_at"]


class MyOrganizationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        org = request.user.organization
        if not org:
            return Response({"detail": "No organization assigned."}, status=404)
        return Response(OrganizationSerializer(org).data)

    def patch(self, request):
        org = request.user.organization
        if not org:
            return Response({"detail": "No organization assigned."}, status=404)
        serializer = OrganizationSerializer(org, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


urlpatterns = [
    path("me/", MyOrganizationView.as_view(), name="my-organization"),
]
