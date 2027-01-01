import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Mail,
  Shield,
  Target,
  UserCheck,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { OtpInput6 } from "@/components/OtpInput6";
import { Button, Input } from "@/components/ui/primitives";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";

function AuthIllustrationPanel({
  variant,
}: {
  variant: "admin" | "recruiter" | "candidate";
}) {
  const copy = {
    admin: {
      pill: "Administrator Console",
      title: "Govern every workspace with confidence.",
      desc: "Monitor platform health, users, organizations, email delivery, and processing telemetry in one white executive console.",
    },
    recruiter: {
      pill: "Recruiter Workspace",
      title: "From inbox to shortlist in minutes.",
      desc: "Parse PDFs, verify skills, run explainable matching, and send editable interview invitations without leaving one tab.",
    },
    candidate: {
      pill: "Candidate Workspace",
      title: "Turn Your Resume Into Offers.",
      desc: "Scan for hidden ATS mistakes, upgrade to a crisp single-page resume, and track every application from one place.",
    },
  }[variant];

  return (
    <div className="relative hidden overflow-hidden border-r border-[#E9EAF0] bg-[#F7F8FC] p-12 lg:col-span-6 lg:flex lg:flex-col lg:justify-between">
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#EDE9FE]/80 blur-[90px]" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#E0E7FF]/70 blur-[90px]" />

      <div className="relative z-10 flex items-center justify-between">
        <Link to="/"><AppLogo size={32} animateOnMount={false} /></Link>
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#667085] hover:text-[#101828]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>
      </div>

      <div className="relative z-10 my-auto max-w-md space-y-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E9EAF0] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#635BFF] shadow-sm">
          {copy.pill}
        </span>
        <h2 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-[#101828]">
          {copy.title}
        </h2>
        <p className="text-sm leading-relaxed text-[#667085]">{copy.desc}</p>

        {/* Distinct Floating White Preview Card */}
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="paper-shadow mt-4 rounded-2xl border border-[#E9EAF0] bg-white p-5"
        >
          {variant === "recruiter" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#635BFF]">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#101828]">Aarav_Patel_Resume.pdf</div>
                    <div className="text-[10px] text-[#667085]">AI/ML Engineer · Demo Preview</div>
                  </div>
                </div>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#059669]">94% Match</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["Python", "PyTorch", "Django", "PostgreSQL"].map((s) => (
                  <span key={s} className="rounded-md bg-[#F7F8FC] px-2 py-0.5 text-[10px] font-medium text-[#475467]">{s}</span>
                ))}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                <div className="h-full w-[94%] rounded-full bg-[#635BFF]" />
              </div>
            </div>
          )}

          {variant === "candidate" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
                    <Target className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#101828]">ATS Health Check</div>
                    <div className="text-[10px] text-[#667085]">Single-page optimizer ready</div>
                  </div>
                </div>
                <span className="rounded-full bg-[#EDE9FE] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#5146E5]">64 → 96</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div className="rounded-xl bg-[#ECFDF5] px-2.5 py-2 font-medium text-[#059669]">
                  <CheckCircle2 className="mr-1 inline h-3 w-3" /> Single-page PDF
                </div>
                <div className="rounded-xl bg-[#F7F8FC] px-2.5 py-2 font-medium text-[#475467]">
                  <Mail className="mr-1 inline h-3 w-3 text-[#635BFF]" /> Live status updates
                </div>
              </div>
            </div>
          )}

          {variant === "admin" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#635BFF]">
                    <Activity className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#101828]">System Telemetry</div>
                    <div className="text-[10px] text-[#667085]">Root authority & RBAC enforced</div>
                  </div>
                </div>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#059669]">Healthy</span>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                <div className="rounded-lg bg-[#F7F8FC] p-2"><div className="text-[#667085]">API</div><div className="font-bold text-[#101828]">200 OK</div></div>
                <div className="rounded-lg bg-[#F7F8FC] p-2"><div className="text-[#667085]">Storage</div><div className="font-bold text-[#101828]">Supabase</div></div>
                <div className="rounded-lg bg-[#F7F8FC] p-2"><div className="text-[#667085]">Security</div><div className="font-bold text-[#10B981]">Strict</div></div>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      <p className="relative z-10 font-mono text-[10.5px] text-[#667085]">
        TALENTLENS AI · HUMAN-IN-THE-LOOP HIRING
      </p>
    </div>
  );
}

/** 1. Exclusive Administrator Login (/admin/login) */
export function AdminLoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/admin/login/", { email, password });
      setSession(data.access, data.refresh, data.user);
      toast.success("Administrator authenticated.");
      navigate("/admin/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || err.response?.data?.detail || "Administrator access denied.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-12">
      <AuthIllustrationPanel variant="admin" />
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md space-y-6"
        >
          <div className="lg:hidden"><AppLogo size={30} animateOnMount={false} /></div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#5146E5]">
              <Shield className="h-3 w-3" /> Administrator Portal
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-[#101828]">Admin Sign In</h1>
            <p className="mt-1 text-sm text-[#667085]">Authorized root credentials required.</p>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Administrator email</label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@company.com" className="h-11 rounded-xl border-[#E9EAF0] bg-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Password</label>
              <div className="relative">
                <Input type={showPw ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="h-11 rounded-xl border-[#E9EAF0] bg-white pr-10" />
                <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-3 text-[#667085] hover:text-[#101828]">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-[#635BFF] text-white font-semibold hover:bg-[#5146E5]">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              Sign In to Admin Console
            </Button>
          </form>
          <div className="flex items-center justify-between border-t border-[#E9EAF0] pt-4 text-xs text-[#667085]">
            <Link to="/forgot-password" className="hover:text-[#101828]">Forgot password?</Link>
            <Link to="/" className="hover:text-[#635BFF]">← Back to home</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/** 2. Recruiter Login (/recruiter/login) — strictly locked to authorized email/password */
export function RecruiterLoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const submitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/recruiter/login/", { email, password });
      setSession(data.access, data.refresh, data.user);
      toast.success(`Welcome back, ${data.user.full_name}.`);
      navigate("/recruiter/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || err.response?.data?.detail || "Recruiter sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-12">
      <AuthIllustrationPanel variant="recruiter" />
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md space-y-6"
        >
          <div className="lg:hidden"><AppLogo size={30} animateOnMount={false} /></div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#5146E5]">
              <Briefcase className="h-3 w-3" /> Recruiter Portal
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-[#101828]">Welcome back</h1>
            <p className="mt-1 text-sm text-[#667085]">Sign in to manage jobs, resumes, and candidate matching.</p>
          </div>

          <form onSubmit={submitCredentials} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Authorized recruiter email</label>
              <Input id="recruiter-email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="recruiter@company.com" className="h-11 rounded-xl border-[#E9EAF0] bg-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Password</label>
              <div className="relative">
                <Input id="recruiter-password" name="password" type={showPw ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="h-11 rounded-xl border-[#E9EAF0] bg-white pr-10" />
                <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-3 text-[#667085] hover:text-[#101828]">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-[#635BFF] text-white font-semibold hover:bg-[#5146E5]">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              Sign In as Recruiter
            </Button>
          </form>

          <div className="rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] px-3.5 py-2.5 text-center text-[11px] text-[#667085]">
            Private portal — restricted to the authorized recruiter account only.
          </div>

          <div className="flex items-center justify-between border-t border-[#E9EAF0] pt-4 text-xs text-[#667085]">
            <Link to="/forgot-password" className="hover:text-[#101828]">Forgot password?</Link>
            <Link to="/candidate/login" className="font-semibold text-[#635BFF] hover:underline">Candidate Portal →</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/** 3. Candidate Login (/candidate/login) */
export function CandidateLoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/candidate/login/", { email, password });
      setSession(data.access, data.refresh, data.user);
      toast.success(`Welcome back, ${data.user.full_name}.`);
      navigate("/candidate/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || err.response?.data?.detail || "Candidate sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-12">
      <AuthIllustrationPanel variant="candidate" />
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md space-y-6"
        >
          <div className="lg:hidden"><AppLogo size={30} animateOnMount={false} /></div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
              <UserCheck className="h-3 w-3" /> Candidate Portal
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-[#101828]">Sign in to your account</h1>
            <p className="mt-1 text-sm text-[#667085]">Analyze your resume mistakes, track applications, and apply faster.</p>
          </div>

          <GoogleSignInButton
            onSuccess={(role) =>
              navigate(
                role === "admin" ? "/admin/dashboard" : role === "recruiter" ? "/recruiter/dashboard" : "/candidate/dashboard"
              )
            }
          />

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E9EAF0]" />
            <span className="mx-3 font-mono text-[10px] uppercase text-[#667085]">or continue with email</span>
            <div className="flex-grow border-t border-[#E9EAF0]" />
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Email address</label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-11 rounded-xl border-[#E9EAF0] bg-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Password</label>
              <div className="relative">
                <Input type={showPw ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="h-11 rounded-xl border-[#E9EAF0] bg-white pr-10" />
                <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-3 text-[#667085] hover:text-[#101828]">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-[#635BFF] text-white font-semibold hover:bg-[#5146E5]">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              Sign In
            </Button>
          </form>

          <div className="flex items-center justify-between border-t border-[#E9EAF0] pt-4 text-xs text-[#667085]">
            <Link to="/forgot-password" className="hover:text-[#101828]">Forgot password?</Link>
            <Link to="/candidate/register" className="font-semibold text-[#635BFF] hover:underline">Create account →</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/** 4. Candidate Register (/candidate/register) */
export function CandidateRegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<{ id: string; masked: string; delivery: string } | null>(null);
  const [otpCode, setOtpCode] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) {
      toast.error("Password must be at least 10 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/candidate/register/", {
        full_name: fullName,
        email,
        password,
        confirm_password: confirmPassword,
        agreed_to_terms: true,
      });
      if (data.otp_required) {
        setOtpChallenge({ id: data.challenge_id, masked: data.email_masked, delivery: data.delivery });
        toast.success("We sent a 6-digit verification code to your email.");
      } else {
        setSession(data.access, data.refresh, data.user);
        navigate("/candidate/dashboard");
      }
    } catch (err: any) {
      const details = err.response?.data?.error?.details || err.response?.data;
      const firstErr =
        details && typeof details === "object"
          ? Object.values(details).flat().find((x) => typeof x === "string")
          : null;
      toast.error(String(firstErr || err.response?.data?.error?.message || "Registration failed."));
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setLoading(true);
    try {
      const { data } = await api.post("/auth/otp/verify/", {
        challenge_id: otpChallenge.id,
        code: otpCode,
      });
      setSession(data.access, data.refresh, data.user);
      toast.success("Email verified! Welcome to TalentLens AI.");
      navigate("/candidate/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Invalid verification code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-12">
      <AuthIllustrationPanel variant="candidate" />
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md space-y-6"
        >
          <div className="lg:hidden"><AppLogo size={30} animateOnMount={false} /></div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
              <UserCheck className="h-3 w-3" /> New Candidate Account
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-[#101828]">
              {otpChallenge ? "Verify Your Email" : "Turn Your Resume Into Offers."}
            </h1>
            <p className="mt-1 text-sm text-[#667085]">
              {otpChallenge
                ? `Enter the 6-digit code sent to ${otpChallenge.masked}. Returning candidates won't need OTP again.`
                : "Create your free Candidate Portal account."}
            </p>
          </div>

          {otpChallenge ? (
            <form onSubmit={verifyOtp} className="space-y-4">
              <OtpInput6
                value={otpCode}
                onChange={setOtpCode}
                disabled={loading}
                onResend={async () => {
                  try {
                    const { data } = await api.post("/auth/otp/resend/", { challenge_id: otpChallenge.id });
                    setOtpChallenge({ id: data.challenge_id, masked: data.email_masked, delivery: data.delivery });
                    setOtpCode("");
                    toast.success("Fresh verification code sent!");
                  } catch (err: any) {
                    toast.error(err.response?.data?.error?.message || "Please wait before resending.");
                  }
                }}
              />
              <Button type="submit" disabled={loading || otpCode.length !== 6} className="h-11 w-full rounded-xl bg-[#635BFF] text-white hover:bg-[#5146E5]">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify & Enter Portal
              </Button>
            </form>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Full name</label>
                <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className="h-11 rounded-xl border-[#E9EAF0] bg-white" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Email address</label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-11 rounded-xl border-[#E9EAF0] bg-white" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Password (10+ chars)</label>
                  <div className="relative">
                    <Input type={showPw ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 10 characters" className="h-11 rounded-xl border-[#E9EAF0] bg-white pr-9" />
                    <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-2.5 top-3 text-[#667085]">
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#344054]">Confirm password</label>
                  <Input type={showPw ? "text" : "password"} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repeat password" className="h-11 rounded-xl border-[#E9EAF0] bg-white" />
                </div>
              </div>
              <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-[#635BFF] text-white font-semibold hover:bg-[#5146E5]">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                Create Free Account
              </Button>
            </form>
          )}

          <p className="border-t border-[#E9EAF0] pt-4 text-center text-xs text-[#667085]">
            Already have an account?{" "}
            <Link to="/candidate/login" className="font-semibold text-[#635BFF] hover:underline">Sign in</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
