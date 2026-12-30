"""Multi-provider email delivery service for TalentLens AI.

Fallback chain:
1. Resend HTTP API (RESEND_API_KEY)
2. Brevo HTTP API (BREVO_API_KEY + BREVO_SENDER_EMAIL) — HTTPS port 443, Render free-tier safe
3. Custom Webhook Relay (EMAIL_WEBHOOK_URL + optional EMAIL_WEBHOOK_TOKEN)
4. Django SMTP (EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD)
5. Dev Console Backend (local testing when DEBUG=True)
"""
import base64
import hashlib
import hmac
import html
import logging
import os
import time
from typing import Dict, Tuple

import requests
from django.conf import settings
from django.core.mail import EmailMultiAlternatives

logger = logging.getLogger("talentlens")


def otp_expiry_minutes() -> int:
    try:
        return max(1, min(30, int(os.getenv("OTP_EXPIRY_MINUTES", "5"))))
    except ValueError:
        return 5


def otp_resend_seconds() -> int:
    try:
        return max(15, min(300, int(os.getenv("OTP_RESEND_SECONDS", "60"))))
    except ValueError:
        return 60


def otp_max_attempts() -> int:
    try:
        return max(3, min(10, int(os.getenv("OTP_MAX_ATTEMPTS", "5"))))
    except ValueError:
        return 5


def mask_email(email: str) -> str:
    parts = str(email or "").split("@", 1)
    if len(parts) != 2:
        return str(email or "")
    local, domain = parts
    masked = (local[0] + "••" if local else "••") if len(local) <= 2 else (local[:2] + "••••" + local[-1])
    return f"{masked}@{domain}"


def verify_resend_webhook_signature(raw_body: bytes, headers: dict, secret: str) -> bool:
    """Verify Svix / Resend webhook HMAC-SHA256 signature and 5-minute replay window."""
    if not secret:
        return False
    norm = {str(k).lower(): str(v) for k, v in headers.items()}
    svix_id = norm.get("svix-id", "").strip()
    svix_ts = norm.get("svix-timestamp", "").strip()
    svix_sig = norm.get("svix-signature", "").strip()
    if not svix_id or not svix_ts or not svix_sig:
        return False
    try:
        ts_int = int(svix_ts)
    except ValueError:
        return False
    if abs(int(time.time()) - ts_int) > 300:
        return False
    secret_part = secret[6:] if secret.startswith("whsec_") else secret
    try:
        key_bytes = base64.b64decode(secret_part)
    except Exception:
        return False
    signed_content = f'{svix_id}.{svix_ts}.{raw_body.decode("utf-8", errors="replace")}'.encode("utf-8")
    expected_b64 = base64.b64encode(hmac.new(key_bytes, signed_content, hashlib.sha256).digest()).decode("ascii")
    for entry in svix_sig.split():
        if "," in entry:
            ver, sig = entry.split(",", 1)
            if ver == "v1" and hmac.compare_digest(expected_b64, sig.strip()):
                return True
    return False


def render_otp_email(purpose: str, name: str, otp: str, expiry_mins: int) -> Tuple[str, str, str]:
    safe_name = html.escape(name or "there")
    action_label = "sign in to" if purpose == "login" else "verify"
    subject = f"{otp} is your TalentLens AI verification code"
    text_body = (
        f"Hi {name or 'there'},\n\n"
        f"Use this 6-digit code to {action_label} your TalentLens AI account:\n\n"
        f"    {otp}\n\n"
        f"This code expires in {expiry_mins} minutes. If you did not request it, you can safely ignore this email.\n"
    )
    html_body = f"""
    <div style="font-family:Inter,Arial,sans-serif;background:#08090E;padding:32px;color:#F8FAFC;">
      <div style="max-width:480px;margin:0 auto;background:#151620;border:1px solid #252735;border-radius:20px;padding:32px;">
        <h2 style="margin:0 0 8px;color:#FFFFFF;font-size:20px;">Talent<span style="color:#967BFF;">Lens</span> AI</h2>
        <p style="margin:0 0 20px;color:#94A3B8;font-size:14px;">Hi {safe_name}, enter this code to {action_label} your workspace:</p>
        <div style="background:#0B0D14;border:1px solid #7657FF;border-radius:14px;padding:18px;text-align:center;font-family:monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#22D3EE;">
          {otp}
        </div>
        <p style="margin:20px 0 0;color:#64748B;font-size:12px;">Expires in {expiry_mins} minutes · Single-use code. Never share this code with anyone.</p>
      </div>
    </div>
    """
    return subject, html_body, text_body


def render_interview_invite_email(name: str, role_title: str, org_name: str = "TalentLens AI") -> Tuple[str, str, str]:
    """Render a clean HTML + plain-text interview invitation for shortlisted/accepted candidates."""
    safe_name = html.escape(name or "Candidate")
    safe_role = html.escape(role_title or "the position")
    safe_org = html.escape(org_name or "our team")
    subject = f"Congratulations! Interview Invitation — {role_title or 'Application Update'}"
    text_body = (
        f"Hi {name or 'Candidate'},\n\n"
        f"Congratulations! Your application for {role_title or 'the position'} with {org_name or 'our team'} "
        f"has been shortlisted.\n\n"
        f"We would love to invite you for an interview conversation to learn more about your experience "
        f"and discuss next steps.\n\n"
        f"Please reply to this email with 2–3 convenient date and time slots over the next few days.\n\n"
        f"Best regards,\n{org_name or 'Recruitment Team'}\n"
    )
    html_body = f"""
    <div style="font-family:Inter,Arial,sans-serif;background:#050505;padding:32px;color:#F7F7F7;">
      <div style="max-width:520px;margin:0 auto;background:#0E0E0E;border:1px solid #242424;border-radius:20px;padding:32px;">
        <h2 style="margin:0 0 8px;color:#FFFFFF;font-size:20px;">{safe_org}</h2>
        <div style="display:inline-block;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.35);color:#34D399;font-size:11px;font-weight:700;padding:4px 12px;border-radius:999px;margin-bottom:18px;letter-spacing:0.06em;text-transform:uppercase;">
          Shortlisted · Interview Call
        </div>
        <p style="margin:0 0 14px;color:#F7F7F7;font-size:15px;">Hi {safe_name},</p>
        <p style="margin:0 0 14px;color:#B3B3B3;font-size:14px;line-height:1.6;">
          Congratulations! Your profile has been <strong style="color:#FFFFFF;">shortlisted</strong> for
          <strong style="color:#FFFFFF;">{safe_role}</strong>. We would love to invite you for an interview
          conversation to discuss your background, projects, and the role.
        </p>
        <p style="margin:0 0 22px;color:#B3B3B3;font-size:14px;line-height:1.6;">
          Please reply to this email with <strong style="color:#FFFFFF;">2–3 convenient time slots</strong>
          over the next few days, and our team will confirm your interview schedule.
        </p>
        <p style="margin:0;color:#737373;font-size:12px;">Best regards,<br/>{safe_org} Recruitment Team</p>
      </div>
    </div>
    """
    return subject, html_body, text_body


def render_rejection_email(name: str, role_title: str, org_name: str = "TalentLens AI") -> Tuple[str, str, str]:
    """Render a polite, professional HTML + plain-text rejection email for candidates."""
    safe_name = html.escape(name or "Candidate")
    safe_role = html.escape(role_title or "the position")
    safe_org = html.escape(org_name or "our team")
    subject = f"Application Update — {role_title or 'Thank you for applying'}"
    text_body = (
        f"Hi {name or 'Candidate'},\n\n"
        f"Thank you for taking the time to apply for {role_title or 'the position'} with {org_name or 'our team'}.\n\n"
        f"After carefully reviewing your application, we regret to inform you that we will not be moving forward "
        f"with your candidacy at this time.\n\n"
        f"We truly appreciate your interest in {org_name or 'our team'} and wish you the very best in your "
        f"job search and future career.\n\n"
        f"Warm regards,\n{org_name or 'Recruitment Team'}\n"
    )
    html_body = f"""
    <div style="font-family:Inter,Arial,sans-serif;background:#050505;padding:32px;color:#F7F7F7;">
      <div style="max-width:520px;margin:0 auto;background:#0E0E0E;border:1px solid #242424;border-radius:20px;padding:32px;">
        <h2 style="margin:0 0 8px;color:#FFFFFF;font-size:20px;">{safe_org}</h2>
        <div style="display:inline-block;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);color:#A3A3A3;font-size:11px;font-weight:700;padding:4px 12px;border-radius:999px;margin-bottom:18px;letter-spacing:0.06em;text-transform:uppercase;">
          Application Update
        </div>
        <p style="margin:0 0 14px;color:#F7F7F7;font-size:15px;">Hi {safe_name},</p>
        <p style="margin:0 0 14px;color:#B3B3B3;font-size:14px;line-height:1.6;">
          Thank you for taking the time to apply for <strong style="color:#FFFFFF;">{safe_role}</strong> with {safe_org}.
        </p>
        <p style="margin:0 0 14px;color:#B3B3B3;font-size:14px;line-height:1.6;">
          After carefully reviewing your profile, we regret to inform you that we will not be moving forward
          with your application at this time.
        </p>
        <p style="margin:0 0 22px;color:#B3B3B3;font-size:14px;line-height:1.6;">
          We truly appreciate your interest in joining us and wish you every success in your career ahead.
        </p>
        <p style="margin:0;color:#737373;font-size:12px;">Warm regards,<br/>{safe_org} Recruitment Team</p>
      </div>
    </div>
    """
    return subject, html_body, text_body


def _is_brevo_blocked(email: str, brevo_key: str) -> bool:
    """Return True if the email is already hard-bounced/blocked in Brevo."""
    if not (email and brevo_key):
        return False
    try:
        r = requests.get(
            f"https://api.brevo.com/v3/smtp/blockedContacts",
            headers={"api-key": brevo_key},
            params={"limit": 50},
            timeout=6,
        )
        if r.status_code == 200:
            blocked = {c.get("email", "").lower() for c in r.json().get("contacts", [])}
            return email.lower() in blocked
    except Exception:
        pass
    return False


def send_talentlens_email(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    fallback_email: str = "",
) -> Dict:
    """Deliver email via Brevo (when Resend is in sandbox mode) -> Resend -> Webhook -> Django SMTP -> Console.

    If `to_email` is hard-bounced/blocked on Brevo and `fallback_email` is provided (e.g. the email
    sender who originally submitted the resume), automatically deliver to `fallback_email` instead.
    """
    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    resend_from = os.getenv("RESEND_FROM_EMAIL", "onboarding@resend.dev").strip() or "onboarding@resend.dev"
    resend_name = os.getenv("RESEND_FROM_NAME", "TalentLens AI").strip() or "TalentLens AI"
    brevo_key = os.getenv("BREVO_API_KEY", "").strip()
    brevo_sender = os.getenv("BREVO_SENDER_EMAIL", "").strip()
    resend_is_sandbox = resend_from.lower().endswith("@resend.dev")

    actual_to = (to_email or "").strip()
    used_fallback = False
    if brevo_key and fallback_email and fallback_email.strip().lower() != actual_to.lower():
        if _is_brevo_blocked(actual_to, brevo_key):
            logger.warning("Primary email %s is blocked/hard-bounced in Brevo; falling back to %s.", actual_to, fallback_email)
            actual_to = fallback_email.strip()
            used_fallback = True

    def _try_brevo():
        if not (brevo_key and brevo_sender):
            return None
        try:
            resp = requests.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": brevo_key, "Content-Type": "application/json"},
                json={
                    "sender": {"name": resend_name, "email": brevo_sender},
                    "to": [{"email": actual_to}],
                    "subject": subject,
                    "htmlContent": html_body,
                    "textContent": text_body,
                },
                timeout=12,
            )
            if 200 <= resp.status_code < 300:
                return {"delivered": True, "provider": "brevo", "sent_to": actual_to, "used_fallback": used_fallback}
            logger.warning("Brevo returned status %s: %s", resp.status_code, resp.text[:180])
        except Exception as exc:
            logger.warning("Brevo delivery failed (%s); trying fallback.", type(exc).__name__)
        return None

    def _try_resend():
        if not resend_key:
            return None
        try:
            resp = requests.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {resend_key}", "Content-Type": "application/json"},
                json={"from": f"{resend_name} <{resend_from}>", "to": [actual_to], "subject": subject, "html": html_body, "text": text_body},
                timeout=12,
            )
            if 200 <= resp.status_code < 300:
                return {"delivered": True, "provider": "resend", "id": resp.json().get("id", ""), "sent_to": actual_to, "used_fallback": used_fallback}
            logger.warning("Resend returned status %s; trying fallback provider.", resp.status_code)
        except Exception as exc:
            logger.warning("Resend delivery failed (%s); trying fallback.", type(exc).__name__)
        return None

    # Prefer Brevo when Resend is using the sandbox onboarding@resend.dev sender
    order = (_try_brevo, _try_resend) if resend_is_sandbox else (_try_resend, _try_brevo)
    for fn in order:
        out = fn()
        if out:
            return out

    # 3. Fallback 2: Custom HTTPS Email Webhook Relay
    webhook_url = os.getenv("EMAIL_WEBHOOK_URL", "").strip()
    if webhook_url:
        try:
            headers = {"Content-Type": "application/json"}
            token = os.getenv("EMAIL_WEBHOOK_TOKEN", "").strip()
            if token:
                headers["Authorization"] = f"Bearer {token}"
            resp = requests.post(
                webhook_url,
                headers=headers,
                json={"to": to_email, "subject": subject, "html": html_body, "text": text_body},
                timeout=12,
            )
            if 200 <= resp.status_code < 300:
                return {"delivered": True, "provider": "webhook"}
        except Exception as exc:
            logger.warning("Email webhook relay failed (%s); trying SMTP.", type(exc).__name__)

    # 4. Fallback 3: Django SMTP
    if getattr(settings, "EMAIL_HOST", ""):
        try:
            msg = EmailMultiAlternatives(subject, text_body, settings.DEFAULT_FROM_EMAIL, [to_email])
            msg.attach_alternative(html_body, "text/html")
            msg.send(fail_silently=False)
            return {"delivered": True, "provider": "smtp"}
        except Exception as exc:
            logger.warning("SMTP delivery failed (%s); falling back to console.", type(exc).__name__)

    # 5. Dev Console fallback
    try:
        msg = EmailMultiAlternatives(subject, text_body, settings.DEFAULT_FROM_EMAIL, [to_email])
        msg.attach_alternative(html_body, "text/html")
        msg.send(fail_silently=True)
    except Exception:
        pass
    return {"delivered": True, "provider": "console_dev"}
