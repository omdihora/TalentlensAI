import { lazy, Suspense, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { AuroraBackground, RotatingText } from "@/components/effects/MotionPrimitives";
import { Button, Card, Input } from "@/components/ui/primitives";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";

const IntelligentOrb3D = lazy(() =>
  import("@/components/three/IntelligentOrb3D").then((m) => ({ default: m.IntelligentOrb3D }))
);

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z
  .object({
    full_name: z.string().min(2, "Full name is required"),
    email: z.string().email("Valid email required"),
    organization_name: z.string().min(2, "Organization name is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string(),
    agreed_to_terms: z.boolean().refine((v) => v, "You must agree to the terms"),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

function passwordStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

function SplitAuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-12 bg-background">
      {/* Left 55% immersive dark animated panel */}
      <div className="relative hidden overflow-hidden bg-[#08090E] text-[#F8FAFC] lg:col-span-7 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <AuroraBackground />
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/">
            <AppLogo size={38} onDark />
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <div className="relative z-10 my-auto text-center">
          <Suspense fallback={<div className="h-[340px]" />}>
            <IntelligentOrb3D />
          </Suspense>
          <div className="mt-4 font-display text-2xl font-bold tracking-tight text-white">
            <RotatingText
              items={[
                "Every resume tells a story.",
                "Discover skills beyond keywords.",
                "Make recruitment more intelligent.",
              ]}
              className="[&_span]:text-[#22D3EE]"
            />
          </div>
          <p className="mx-auto mt-3 max-w-md text-xs text-slate-400">
            Explainable candidate matching, PII-redacted processing, and strict organization-level isolation.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between font-mono text-[10px] text-slate-500">
          <span>INTELLIGENT GLASS UI</span>
          <span>HUMAN-IN-THE-LOOP AI</span>
        </div>
      </div>

      {/* Right 45% clean form */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-5">
        <div className="mb-6 lg:hidden">
          <Link to="/"><AppLogo size={34} /></Link>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="w-full max-w-md"
        >
          <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </motion.div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [success, setSuccess] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setSubmitting(true);
    try {
      const { data } = await api.post("/auth/login/", values);
      setSession(data.access, data.refresh, data.user);
      setSuccess(true);
      toast.success(`Welcome back, ${data.user.full_name}!`);
      setTimeout(() => {
        navigate(data.user.role === "admin" ? "/admin/dashboard" : "/dashboard");
      }, 450);
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SplitAuthShell
      title="Welcome back, Recruiter"
      subtitle="Sign in to access your candidate intelligence workspace."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium">Email address</label>
          <Input type="email" placeholder="recruiter@company.com" className="h-11 rounded-xl" {...register("email")} />
          {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium">Password</label>
            <Link to="/forgot-password" className="text-xs font-medium text-[#7657FF] hover:underline dark:text-[#967BFF]">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              type={showPw ? "text" : "password"}
              placeholder="••••••••"
              className="h-11 rounded-xl pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
              aria-label="Toggle password visibility"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password.message}</p>}
        </div>

        <Button
          type="submit"
          className="h-11 w-full rounded-xl bg-[#7657FF] text-white shadow-lg shadow-[#7657FF]/25 hover:bg-[#6544F5] dark:bg-[#967BFF] dark:text-[#08090E]"
          disabled={submitting || success}
        >
          {success ? (
            <>
              <CheckCircle2 className="h-4 w-4" /> Signed In
            </>
          ) : submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Sign In"
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        New to TalentLens AI?{" "}
        <Link to="/register" className="font-semibold text-[#7657FF] hover:underline dark:text-[#967BFF]">
          Create recruiter account
        </Link>
      </p>
    </SplitAuthShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { agreed_to_terms: false },
  });

  const pw = watch("password") || "";
  const strength = passwordStrength(pw);

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setSubmitting(true);
    try {
      const { data } = await api.post("/auth/register/", values);
      setSession(data.access, data.refresh, data.user);
      toast.success("Workspace created! Welcome to TalentLens AI.");
      navigate("/dashboard");
    } catch (err: any) {
      const data = err.response?.data;
      const details = data?.error?.details || data;
      let msg = data?.error?.message || data?.detail || "";
      if (!msg && details && typeof details === "object") {
        const firstVal = Object.values(details)[0];
        msg = Array.isArray(firstVal) ? String(firstVal[0]) : String(firstVal || "");
      }
      toast.error(msg || "Registration failed. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SplitAuthShell
      title="Create your workspace"
      subtitle="Start screening resumes with explainable AI matching."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-medium">Full name</label>
          <Input placeholder="Alex Rivera" className="h-10 rounded-xl" {...register("full_name")} />
          {errors.full_name && <p className="mt-1 text-xs text-rose-500">{errors.full_name.message}</p>}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Work email</label>
          <Input type="email" placeholder="alex@company.com" className="h-10 rounded-xl" {...register("email")} />
          {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Organization name</label>
          <Input placeholder="Acme Talent Labs" className="h-10 rounded-xl" {...register("organization_name")} />
          {errors.organization_name && <p className="mt-1 text-xs text-rose-500">{errors.organization_name.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium">Password</label>
            <Input type="password" placeholder="Min 8 chars" className="h-10 rounded-xl" {...register("password")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Confirm</label>
            <Input type="password" placeholder="Repeat" className="h-10 rounded-xl" {...register("confirm_password")} />
          </div>
        </div>
        {pw.length > 0 && (
          <div className="space-y-1">
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((lvl) => (
                <div
                  key={lvl}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    strength >= lvl
                      ? lvl <= 1
                        ? "bg-rose-500"
                        : lvl === 2
                        ? "bg-amber-500"
                        : "bg-[#10B981]"
                      : "bg-muted"
                  }`}
                />
              ))}
            </div>
            <p className="font-mono text-[10px] text-muted-foreground">
              Strength: {["Weak", "Fair", "Good", "Strong"][Math.max(0, strength - 1)] || "Too short"}
            </p>
          </div>
        )}
        {(errors.password || errors.confirm_password) && (
          <p className="text-xs text-rose-500">{errors.password?.message || errors.confirm_password?.message}</p>
        )}
        <label className="flex items-start gap-2 text-xs text-muted-foreground">
          <input type="checkbox" className="mt-0.5 rounded" {...register("agreed_to_terms")} />
          <span>I agree to the Terms of Service and Privacy Policy.</span>
        </label>
        {errors.agreed_to_terms && <p className="text-xs text-rose-500">{errors.agreed_to_terms.message}</p>}
        <Button
          type="submit"
          className="h-11 w-full rounded-xl bg-[#7657FF] text-white shadow-lg shadow-[#7657FF]/25 hover:bg-[#6544F5] dark:bg-[#967BFF] dark:text-[#08090E]"
          disabled={submitting}
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create Workspace
        </Button>
      </form>
      <p className="mt-5 text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-[#7657FF] hover:underline dark:text-[#967BFF]">
          Sign in
        </Link>
      </p>
    </SplitAuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/auth/forgot-password/", { email });
      setSent(true);
    } catch {
      toast.error("Unable to process request.");
    }
  };

  return (
    <SplitAuthShell title="Reset your password" subtitle="Receive a secure expiring password reset link.">
      {sent ? (
        <Card className="p-6 text-center space-y-4">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
          <p className="text-sm text-muted-foreground">
            If an account exists for <strong>{email}</strong>, a reset link has been sent.
          </p>
          <Link to="/login"><Button variant="outline" className="w-full">Back to Sign In</Button></Link>
        </Card>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="h-11 rounded-xl" />
          <Button type="submit" className="h-11 w-full rounded-xl bg-[#7657FF] text-white">Send Reset Link</Button>
        </form>
      )}
    </SplitAuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/auth/reset-password/", {
        token: params.get("token") || "",
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      toast.success("Password reset successfully!");
      navigate("/login");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Invalid or expired reset link.");
    }
  };

  return (
    <SplitAuthShell title="Set a new password" subtitle="Choose a strong password for your account.">
      <form onSubmit={submit} className="space-y-4">
        <Input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" className="h-11 rounded-xl" />
        <Input type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm password" className="h-11 rounded-xl" />
        <Button type="submit" className="h-11 w-full rounded-xl bg-[#7657FF] text-white">Update Password</Button>
      </form>
    </SplitAuthShell>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState<"idle" | "done" | "error">("idle");

  const verify = async () => {
    try {
      await api.post("/auth/verify-email/", { token: params.get("token") || "" });
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  return (
    <SplitAuthShell title="Email verification" subtitle="Confirm your TalentLens AI email address.">
      {status === "idle" && <Button onClick={verify} className="h-11 w-full rounded-xl bg-[#7657FF] text-white">Verify Email Address</Button>}
      {status === "done" && (
        <div className="space-y-3 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
          <p className="text-sm">Your email is verified!</p>
          <Link to="/dashboard"><Button className="w-full">Go to Dashboard</Button></Link>
        </div>
      )}
      {status === "error" && <p className="text-center text-sm text-rose-500">Verification link is invalid or expired.</p>}
    </SplitAuthShell>
  );
}
