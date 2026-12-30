import os
from getpass import getpass
from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import CustomUser, UserProfile
from organizations.models import Organization, OrganizationMembership


class Command(BaseCommand):
    help = "Create or update the initial Administrator account from environment variables or interactive prompts."

    def handle(self, *args, **options):
        email = os.getenv("ADMIN_EMAIL", "").strip().lower()
        password = os.getenv("ADMIN_PASSWORD", "")
        full_name = os.getenv("ADMIN_NAME", "System Administrator").strip()
        org_name = os.getenv("ADMIN_ORG", "TalentLens Administration").strip()

        if not email:
            email = input("Admin email: ").strip().lower()
        if not password:
            password = getpass("Admin password (min 8 chars): ")
        if not email or len(password) < 8:
            self.stderr.write(self.style.ERROR("Valid email and password (min 8 chars) are required."))
            return

        with transaction.atomic():
            org, _ = Organization.objects.get_or_create(name=org_name)
            user, created = CustomUser.objects.get_or_create(
                email=email,
                defaults={
                    "full_name": full_name,
                    "role": CustomUser.ROLE_ADMIN,
                    "organization": org,
                    "is_staff": True,
                    "is_superuser": True,
                    "is_email_verified": True,
                    "agreed_to_terms": True,
                },
            )
            user.set_password(password)
            user.role = CustomUser.ROLE_ADMIN
            user.is_staff = True
            user.is_superuser = True
            user.is_active = True
            user.is_email_verified = True
            if not user.organization:
                user.organization = org
            user.save()
            OrganizationMembership.objects.get_or_create(
                organization=user.organization,
                user=user,
                defaults={"role": OrganizationMembership.ROLE_ADMIN, "is_primary": True},
            )
            UserProfile.objects.get_or_create(user=user)

        action = "Created" if created else "Updated"
        self.stdout.write(self.style.SUCCESS(f"{action} administrator account: {email}"))
