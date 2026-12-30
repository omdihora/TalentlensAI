import { lazy, Suspense, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  Target,
  UserCheck,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { OtpInput6 } from "@/components/OtpInput6";
import { AmbientParticles } from "@/components/effects/AmbientParticles";
import { Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";

const IntelligentOrb3D = lazy(() =>
  import("@/components/three/IntelligentOrb3D").then((m) => ({ default: m.IntelligentOrb3D }))
);

/** 1. Exclusive Administrator Login (/admin/login) — midnight black + violet shield */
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#05060A] p-4 text-[#F8FAFC]">
      <AmbientParticles density={32} className="opacity-65" />
      <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-45" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#7657FF]/25 blur-[120px]" />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative z-10 w-full max-w-md rounded-3xl border border-[#7657FF]/35 bg-[#0D0E17]/85 p-8 shadow-2xl backdrop-blur-xl"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7657FF] to-[#22D3EE] shadow-lg shadow-[#7657FF]/40">
            <Shield className="h-7 w-7 text-white" />
          </div>
          <AppLogo size={30} onDark animateOnMount={false} />
          <h1 className="mt-5 font-display text-2xl font-bold">Administrator Access</h1>
          <p className="mt-1 text-xs text-slate-400">Manage your recruitment intelligence platform.</p>
        </div>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Administrator email</label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@company.com"
              className="h-11 rounded-xl border-white/15 bg-white/5 text-white placeholder:text-slate-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
            <div className="relative">
              <Input
                type={showPw ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 rounded-xl border-white/15 bg-white/5 pr-10 text-white placeholder:text-slate-500"
              />
              <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-3 text-slate-400 hover:text-white">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-xl bg-gradient-to-r from-[#7657FF] to-[#22D3EE] text-white font-semibold shadow-lg shadow-[#7657FF]/30 border-0"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Secure Admin Sign In
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between text-[11px] text-slate-500">
          <Link to="/forgot-password" className="hover:text-slate-300">Forgot password?</Link>
          <Link to="/" className="hover:text-slate-300">← Back to home</Link>
        </div>
      </motion.div>
    </div>
  );
}

/** 2. Recruiter Login (/recruiter/login) — split-screen indigo aurora + OTP 2FA + Google Sign-In */
export function RecruiterLoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<{ id: string; masked: string; delivery: string } | null>(null);
  const [otpCode, setOtpCode] = useState("");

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

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setLoading(true);
    try {
      const { data } = await api.post("/auth/otp/verify/", { challenge_id: otpChallenge.id, code: otpCode });
      setSession(data.access, data.refresh, data.user);
      toast.success(`Verified! Welcome back, ${data.user.full_name}.`);
      navigate("/recruiter/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || err.response?.data?.detail || "Invalid verification code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-12 bg-background">
      <div className="relative hidden overflow-hidden bg-[#030303] border-r border-white/10 text-white lg:col-span-7 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <AmbientParticles density={36} className="opacity-70" />
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/"><AppLogo size={36} onDark /></Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>
        <div className="relative z-10 my-auto text-center">
          <Suspense fallback={<div className="h-[320px]" />}>
            <IntelligentOrb3D />
          </Suspense>
          <h2 className="mt-2 font-display text-2xl font-bold">Recruiter Intelligence Portal</h2>
          <p className="mt-2 text-xs text-slate-400">Screen PDFs, verify skills, and shortlist top talent with explainable AI.</p>
        </div>
        <p className="relative z-10 font-mono text-[10px] text-slate-500">ORGANIZATION-ISOLATED WORKSPACE</p>
      </div>

      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-5">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden"><AppLogo size={32} /></div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 font-mono text-[10px] font-semibold uppercase text-foreground">
              <Briefcase className="h-3 w-3" /> Recruiter Portal
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold">Welcome back, Recruiter</h1>
            <p className="mt-1 text-sm text-muted-foreground">Sign in to manage jobs, resumes, and candidate matching.</p>
          </div>
          {otpChallenge ? (
            <form onSubmit={verifyOtp} className="space-y-4">
              <div className="rounded-2xl border border-[#6366F1]/30 bg-[#6366F1]/8 p-3.5 text-xs">
                <p className="font-semibold">Enter 6-digit OTP</p>
                <p className="mt-0.5 text-muted-foreground">
                  {otpChallenge.delivery === "smtp"
                    ? `Sent to ${otpChallenge.masked}. Expires in 10 minutes.`
                    : "Dev mode: check your Django backend terminal output for the 6-digit code."}
                </p>
              </div>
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
              <Button type="submit" disabled={loading || otpCode.length !== 6} className="h-11 w-full rounded-xl bg-[#6366F1] text-white hover:bg-[#4F46E5]">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify OTP & Sign In
              </Button>
              <button type="button" onClick={() => { setOtpChallenge(null); setOtpCode(""); }} className="w-full text-xs text-muted-foreground hover:text-foreground">
                ← Use a different email
              </button>
            </form>
          ) : (
            <>
              <GoogleSignInButton onSuccess={(role) => navigate(role === "admin" ? "/admin/dashboard" : role === "candidate" ? "/candidate/dashboard" : "/recruiter/dashboard")} />
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-border" />
                <span className="mx-3 font-mono text-[10px] uppercase text-muted-foreground">or continue with email</span>
                <div className="flex-grow border-t border-border" />
              </div>
              <form onSubmit={submitCredentials} className="space-y-4">
                <Input id="recruiter-email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="recruiter@company.com" className="h-11 rounded-xl" />
                <div className="relative">
                  <Input id="recruiter-password" name="password" type={showPw ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="h-11 rounded-xl pr-10" />
                  <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-3 text-muted-foreground hover:text-foreground">
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-foreground text-background hover:opacity-90 dark:bg-white dark:text-black font-semibold">
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign In as Recruiter
                </Button>
              </form>
            </>
          )}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <Link to="/forgot-password" className="hover:text-foreground">Forgot password?</Link>
            <Link to="/recruiter/register" className="font-semibold text-[#6366F1] hover:underline dark:text-[#818CF8]">Create recruiter account</Link>
          </div>
          <p className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
            Looking for a job? <Link to="/candidate/login" className="font-semibold text-[#22D3EE] hover:underline">Candidate Login →</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/** 3. Candidate Login (/candidate/login) — soft blue, cyan & lavender career design */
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
      toast.success(`Welcome back, ${data.user.full_name}!`);
      navigate("/candidate/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || err.response?.data?.detail || "Candidate sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-12 bg-background">
      <div className="relative hidden overflow-hidden bg-[#030303] border-r border-white/10 text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <AmbientParticles density={28} className="opacity-65" />
        <Link to="/" className="relative z-10"><AppLogo size={36} onDark /></Link>
        <div className="relative z-10 space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22D3EE]/20 px-3 py-1 font-mono text-[10px] font-semibold uppercase text-[#67E8F9]">
            Candidate Career Hub
          </span>
          <h2 className="font-display text-4xl font-extrabold leading-tight">
            Your Next Opportunity Starts Here.
          </h2>
          <p className="max-w-md text-sm text-sky-100/85">
            Upload your resume, discover published job openings, apply in one click, and track your application progress cleanly.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {["Resume Vault", "One-Click Apply", "Status Tracking", "Skill Insights"].map((t) => (
              <span key={t} className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                <CheckCircle2 className="mr-1 inline h-3 w-3 text-[#22D3EE]" /> {t}
              </span>
            ))}
          </div>
        </div>
        <p className="relative z-10 font-mono text-[10px] text-sky-200/60">PRIVATE & SECURE CANDIDATE PROFILE</p>
      </div>

      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-6">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden"><AppLogo size={32} /></div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#06B6D4]/12 px-3 py-1 font-mono text-[10px] font-semibold uppercase text-[#0891B2] dark:text-[#22D3EE]">
              <UserCheck className="h-3 w-3" /> Candidate Portal
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold">Sign in to your career hub</h1>
            <p className="mt-1 text-sm text-muted-foreground">Track applications, manage resumes, and explore open roles.</p>
          </div>
          <GoogleSignInButton onSuccess={(role) => navigate(role === "admin" ? "/admin/dashboard" : role === "recruiter" ? "/recruiter/dashboard" : "/candidate/dashboard")} />
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="mx-3 font-mono text-[10px] uppercase text-muted-foreground">or continue with email</span>
            <div className="flex-grow border-t border-border" />
          </div>
          <form onSubmit={submit} className="space-y-4">
            <Input id="candidate-email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" className="h-11 rounded-xl" />
            <div className="relative">
              <Input id="candidate-password" name="password" type={showPw ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="h-11 rounded-xl pr-10" />
              <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-3 text-muted-foreground hover:text-foreground">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-foreground text-background hover:opacity-90 dark:bg-white dark:text-black font-semibold border-0">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In as Candidate
            </Button>
          </form>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <Link to="/forgot-password" className="hover:text-foreground">Forgot password?</Link>
            <Link to="/candidate/register" className="font-semibold text-[#0891B2] dark:text-[#22D3EE] hover:underline">Create candidate account</Link>
          </div>
          <p className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
            Hiring for your team? <Link to="/recruiter/login" className="font-semibold text-[#6366F1] hover:underline">Recruiter Login →</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/** 4. Candidate Registration (/candidate/register) */
export function CandidateRegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<{ id: string; masked: string; delivery: string } | null>(null);
  const [otpCode, setOtpCode] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      toast.error("Please accept the terms and privacy policy.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/candidate/register/", {
        full_name: fullName,
        email,
        phone,
        password,
        confirm_password: confirmPassword,
        agreed_to_terms: agreed,
      });
      if (data.otp_required) {
        setOtpChallenge({ id: data.challenge_id, masked: data.email_masked, delivery: data.delivery });
        toast.success(
          data.delivery === "smtp" || data.delivery === "resend" || data.delivery === "brevo"
            ? `Verification OTP sent to ${data.email_masked}`
            : "Account created! Check the backend console for your 6-digit OTP code.",
        );
        return;
      }
      setSession(data.access, data.refresh, data.user);
      toast.success("Candidate account created!");
      navigate("/candidate/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setLoading(true);
    try {
      const { data } = await api.post("/auth/otp/verify/", { challenge_id: otpChallenge.id, code: otpCode });
      setSession(data.access, data.refresh, data.user);
      toast.success("Email verified! Welcome to TalentLens AI.");
      navigate("/candidate/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || err.response?.data?.detail || "Invalid verification code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="glass-surface w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 text-center">
          <AppLogo size={34} className="justify-center" />
          <h1 className="mt-4 font-display text-2xl font-bold">
            {otpChallenge ? "Verify Your Email" : "Your Next Opportunity Starts Here."}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {otpChallenge
              ? `Enter the 6-digit code sent to ${otpChallenge.masked}. Returning candidates won't need OTP again.`
              : "Create your free Candidate Portal account."}
          </p>
        </div>
        {otpChallenge ? (
          <form onSubmit={verifyOtp} className="space-y-4">
            <OtpInput6 value={otpCode} onChange={setOtpCode} disabled={loading} />
            <Button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="h-11 w-full rounded-xl bg-foreground text-background font-semibold dark:bg-white dark:text-black"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify & Continue
            </Button>
          </form>
        ) : (
        <form onSubmit={submit} className="space-y-3.5">
          <Input required placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="rounded-xl" />
          <Input type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl" />
          <Input placeholder="Phone number (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl" />
          <div className="grid grid-cols-2 gap-3">
            <Input type="password" required minLength={8} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-xl" />
            <Input type="password" required minLength={8} placeholder="Confirm" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="rounded-xl" />
          </div>
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 rounded" />
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </label>
          <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#6366F1] text-white font-semibold border-0">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Candidate Account
          </Button>
        </form>
        )}
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Already registered? <Link to="/candidate/login" className="font-semibold text-[#0891B2] dark:text-[#22D3EE] hover:underline">Sign in</Link>
        </p>
      </Card>
    </div>
  );
}
