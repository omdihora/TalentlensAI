import hashlib
import logging
import secrets
from datetime import timedelta
from django.conf import settings
from django.core import signing
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from organizations.models import Organization, OrganizationMembership
from .email_service import (
    mask_email,
    otp_expiry_minutes,
    otp_max_attempts,
    otp_resend_seconds,
    render_otp_email,
    send_talentlens_email,
    verify_resend_webhook_signature,
)
from .models import CustomUser, LoginOTP, UserProfile
from .serializers import (
    CandidateRegisterSerializer,
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    ForgotPasswordSerializer,
    GoogleAuthSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    ResetPasswordSerializer,
    UserSerializer,
)

logger = logging.getLogger("talentlens")


def _issue_tokens(user: CustomUser) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user).data,
    }


def _send_verification_email(user: CustomUser):
    token = signing.dumps({"user_id": str(user.id), "purpose": "verify_email"}, salt="talentlens-email")
    verify_url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    try:
        send_mail(
            subject="Verify your TalentLens AI email",
            message=f"Welcome to TalentLens AI!\n\nVerify your email address by visiting:\n{verify_url}\n\nThis link expires in 24 hours.",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except Exception:
        logger.warning("Failed to send verification email.")


class RegisterView(APIView):
    """Public recruiter registration is disabled so recruiter/admin access stays strictly locked."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        return Response(
            {
                "detail": (
                    "Public recruiter registration is disabled. "
                    "Recruiter and Administrator portals require authorized unique credentials. "
                    "If you are a job seeker, please register at /candidate/register."
                )
            },
            status=status.HTTP_403_FORBIDDEN,
        )


class CandidateRegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = CandidateRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # New candidate: send 6-digit OTP verification once
        LoginOTP.objects.filter(user=user, is_used=False).update(is_used=True)
        expiry_mins = otp_expiry_minutes()
        cooldown = otp_resend_seconds()
        code = f"{secrets.randbelow(1_000_000):06d}"
        otp = LoginOTP.objects.create(
            user=user,
            code_hash=_hash_otp(code),
            expected_role="candidate",
            expires_at=timezone.now() + timedelta(minutes=expiry_mins),
        )
        subject, html_body, text_body = render_otp_email("registration", user.full_name, code, expiry_mins)
        res = send_talentlens_email(user.email, subject, html_body, text_body)

        return Response(
            {
                "otp_required": True,
                "challenge_id": str(otp.id),
                "email_masked": mask_email(user.email),
                "expires_in_seconds": expiry_mins * 60,
                "resend_cooldown_seconds": cooldown,
                "delivery": res.get("provider", "console_dev"),
            },
            status=status.HTTP_201_CREATED,
        )


class RoleLockedLoginView(TokenObtainPairView):
    """Portal-specific login view enforcing strict role verification on the server."""
    permission_classes = [permissions.AllowAny]
    serializer_class = CustomTokenObtainPairSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"
    expected_role = None

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.user
        if self.expected_role == "admin" and not user.is_admin_role:
            return Response(
                {"detail": "This portal is restricted to authorized Administrators only."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if self.expected_role == "recruiter" and user.role != CustomUser.ROLE_RECRUITER:
            return Response(
                {"detail": "Please use the portal matching your account role."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if self.expected_role == "candidate" and user.role != CustomUser.ROLE_CANDIDATE:
            return Response(
                {"detail": "Please use the portal matching your account role."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


def _hash_otp(code: str) -> str:
    return hashlib.sha256(f"{settings.SECRET_KEY}:{code}".encode("utf-8")).hexdigest()


class RequestLoginOTPView(APIView):
    """Step 1 of 2-step login: verify credentials + role, generate & email a 6-digit OTP."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        email = (request.data.get("email") or "").lower().strip()
        password = request.data.get("password") or ""
        expected_role = (request.data.get("expected_role") or "").lower().strip()

        user = CustomUser.objects.filter(email=email, is_active=True).first()
        if not user or not user.check_password(password):
            return Response({"detail": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)

        if expected_role == "admin" and not user.is_admin_role:
            return Response({"detail": "Restricted to authorized Administrators."}, status=status.HTTP_403_FORBIDDEN)
        if expected_role in ("recruiter", "candidate") and user.role != expected_role:
            return Response({"detail": f"Please use the login portal for your account role ({user.role})."}, status=status.HTTP_403_FORBIDDEN)

        # Returning verified candidates skip OTP and sign in directly
        if user.role == CustomUser.ROLE_CANDIDATE and user.is_email_verified:
            return Response({"otp_required": False, **_issue_tokens(user)}, status=status.HTTP_200_OK)

        # Invalidate previous unused OTPs for this user
        LoginOTP.objects.filter(user=user, is_used=False).update(is_used=True)

        expiry_mins = otp_expiry_minutes()
        cooldown = otp_resend_seconds()
        code = f"{secrets.randbelow(1_000_000):06d}"
        otp = LoginOTP.objects.create(
            user=user,
            code_hash=_hash_otp(code),
            expected_role=expected_role,
            expires_at=timezone.now() + timedelta(minutes=expiry_mins),
        )

        subject, html_body, text_body = render_otp_email("login", user.full_name, code, expiry_mins)
        res = send_talentlens_email(user.email, subject, html_body, text_body)

        payload = {
            "otp_required": True,
            "challenge_id": str(otp.id),
            "email_masked": mask_email(user.email),
            "expires_in_seconds": expiry_mins * 60,
            "resend_cooldown_seconds": cooldown,
            "delivery": res.get("provider", "console_dev"),
        }
        return Response(payload, status=status.HTTP_200_OK)


class ResendLoginOTPView(APIView):
    """Resend a fresh 6-digit OTP enforcing a configurable cooldown window."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        challenge_id = request.data.get("challenge_id") or ""
        old = LoginOTP.objects.select_related("user").filter(id=challenge_id).first()
        if not old or not old.user.is_active:
            return Response({"detail": "Challenge not found. Please sign in again."}, status=status.HTTP_404_NOT_FOUND)

        cooldown = otp_resend_seconds()
        elapsed = (timezone.now() - old.created_at).total_seconds()
        if elapsed < cooldown:
            wait_s = int(cooldown - elapsed) + 1
            return Response({"detail": f"Please wait {wait_s}s before requesting another code.", "retry_after": wait_s}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        LoginOTP.objects.filter(user=old.user, is_used=False).update(is_used=True)
        expiry_mins = otp_expiry_minutes()
        code = f"{secrets.randbelow(1_000_000):06d}"
        new_otp = LoginOTP.objects.create(
            user=old.user,
            code_hash=_hash_otp(code),
            expected_role=old.expected_role,
            expires_at=timezone.now() + timedelta(minutes=expiry_mins),
        )
        subject, html_body, text_body = render_otp_email("login", old.user.full_name, code, expiry_mins)
        res = send_talentlens_email(old.user.email, subject, html_body, text_body)
        return Response({
            "challenge_id": str(new_otp.id),
            "email_masked": mask_email(old.user.email),
            "expires_in_seconds": expiry_mins * 60,
            "resend_cooldown_seconds": cooldown,
            "delivery": res.get("provider", "console_dev"),
        })


class ResendWebhookView(APIView):
    """Verify Svix HMAC-SHA256 webhook signatures from Resend."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        import os
        secret = os.getenv("RESEND_WEBHOOK_SECRET", "").strip()
        if not verify_resend_webhook_signature(request.body, request.headers, secret):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_401_UNAUTHORIZED)
        event_type = request.data.get("type", "")
        logger.info("Resend webhook received: %s", event_type)
        return Response({"received": True, "type": event_type})


class VerifyLoginOTPView(APIView):
    """Step 2 of 2-step login: verify hashed 6-digit OTP and issue JWT tokens."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        challenge_id = request.data.get("challenge_id") or ""
        code = (request.data.get("code") or "").strip()
        if not challenge_id or len(code) != 6 or not code.isdigit():
            return Response({"detail": "Enter a valid 6-digit verification code."}, status=status.HTTP_400_BAD_REQUEST)

        otp = LoginOTP.objects.select_related("user").filter(id=challenge_id, is_used=False).first()
        if not otp:
            return Response({"detail": "Invalid or already used verification challenge."}, status=status.HTTP_400_BAD_REQUEST)
        if otp.expires_at < timezone.now():
            otp.is_used = True
            otp.save(update_fields=["is_used"])
            return Response({"detail": "Verification code expired. Please sign in again."}, status=status.HTTP_400_BAD_REQUEST)
        if otp.attempts >= 5:
            otp.is_used = True
            otp.save(update_fields=["is_used"])
            return Response({"detail": "Too many failed attempts. Please request a new code."}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        if not secrets.compare_digest(otp.code_hash, _hash_otp(code)):
            otp.attempts += 1
            otp.save(update_fields=["attempts"])
            return Response({"detail": "Incorrect verification code."}, status=status.HTTP_400_BAD_REQUEST)

        otp.is_used = True
        otp.save(update_fields=["is_used"])
        if not otp.user.is_email_verified:
            otp.user.is_email_verified = True
            otp.user.save(update_fields=["is_email_verified"])
        return Response(_issue_tokens(otp.user), status=status.HTTP_200_OK)


class LoginView(TokenObtainPairView):
    permission_classes = [permissions.AllowAny]
    serializer_class = CustomTokenObtainPairSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class RefreshView(TokenRefreshView):
    permission_classes = [permissions.AllowAny]


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        return Response({"detail": "Logged out successfully."})


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        UserProfile.objects.get_or_create(user=request.user)
        return Response(UserSerializer(request.user).data)


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request):
        serializer = ProfileUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if "full_name" in data:
            request.user.full_name = data.pop("full_name").strip()
            request.user.save(update_fields=["full_name", "updated_at"])
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        for key, value in data.items():
            setattr(profile, key, value)
        profile.save()
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data["current_password"]):
            return Response({"detail": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password", "updated_at"])
        return Response({"detail": "Password updated successfully."})


class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower().strip()
        user = CustomUser.objects.filter(email=email, is_active=True).first()
        if user:
            token = signing.dumps({"user_id": str(user.id), "purpose": "reset_password"}, salt="talentlens-reset")
            reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
            try:
                send_mail(
                    subject="Reset your TalentLens AI password",
                    message=f"Reset your password using this expiring link:\n{reset_url}\n\nThis link expires in 1 hour.",
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=True,
                )
            except Exception:
                logger.warning("Failed to send password reset email.")
        # Always return generic success message to prevent email enumeration
        return Response({"detail": "If an account exists for that email, a password reset link has been sent."})


class ResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payload = signing.loads(serializer.validated_data["token"], salt="talentlens-reset", max_age=3600)
        except signing.BadSignature:
            return Response({"detail": "Invalid or expired reset link."}, status=status.HTTP_400_BAD_REQUEST)
        if payload.get("purpose") != "reset_password":
            return Response({"detail": "Invalid reset token."}, status=status.HTTP_400_BAD_REQUEST)
        user = CustomUser.objects.filter(id=payload.get("user_id"), is_active=True).first()
        if not user:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        return Response({"detail": "Password has been reset. You may now sign in."})


class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get("token", "")
        if not token:
            return Response({"detail": "Verification token is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            payload = signing.loads(token, salt="talentlens-email", max_age=86400)
        except signing.BadSignature:
            return Response({"detail": "Invalid or expired verification link."}, status=status.HTTP_400_BAD_REQUEST)
        user = CustomUser.objects.filter(id=payload.get("user_id")).first()
        if not user:
            return Response({"detail": "Account not found."}, status=status.HTTP_404_NOT_FOUND)
        user.is_email_verified = True
        user.save(update_fields=["is_email_verified", "updated_at"])
        return Response({"detail": "Email verified successfully."})


class GoogleAuthView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        if not settings.GOOGLE_CLIENT_ID:
            return Response(
                {"detail": "Google Sign-In is not configured on this server. Set GOOGLE_CLIENT_ID in backend .env."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        id_token_str = serializer.validated_data["id_token"]

        from google.oauth2 import id_token as google_id_token
        from google.auth.transport import requests as google_requests
        try:
            info = google_id_token.verify_oauth2_token(
                id_token_str,
                google_requests.Request(),
                settings.GOOGLE_CLIENT_ID,
            )
        except Exception:
            return Response({"detail": "Invalid or expired Google ID token."}, status=status.HTTP_401_UNAUTHORIZED)
        if info.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
            return Response({"detail": "Invalid Google token issuer."}, status=status.HTTP_401_UNAUTHORIZED)
        email = info.get("email", "").lower().strip()
        if not email or not info.get("email_verified"):
            return Response({"detail": "Google account email is not verified."}, status=status.HTTP_401_UNAUTHORIZED)

        with transaction.atomic():
            user = CustomUser.objects.filter(email=email).first()
            if user and user.role != CustomUser.ROLE_CANDIDATE:
                return Response(
                    {
                        "detail": (
                            "Google Sign-In is disabled for Administrator and Recruiter accounts. "
                            "Please sign in with your unique email and password on the dedicated portal."
                        )
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            if not user:
                org = Organization.objects.order_by("created_at").first() or Organization.objects.create(
                    name="TalentLens Candidate Network"
                )
                user = CustomUser.objects.create_user(
                    email=email,
                    full_name=info.get("name", email.split("@")[0]),
                    role=CustomUser.ROLE_CANDIDATE,
                    organization=org,
                    is_email_verified=True,
                    auth_provider="google",
                    google_sub=info.get("sub", ""),
                    agreed_to_terms=True,
                )
                OrganizationMembership.objects.create(
                    organization=org, user=user, role=OrganizationMembership.ROLE_CANDIDATE, is_primary=True
                )
                UserProfile.objects.create(user=user)
            if not user.is_active:
                return Response({"detail": "This account is deactivated."}, status=status.HTTP_403_FORBIDDEN)
        return Response(_issue_tokens(user))
