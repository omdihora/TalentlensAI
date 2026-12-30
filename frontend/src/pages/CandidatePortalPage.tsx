import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  Briefcase,
  Calendar,
  CheckCircle2,
  FileText,
  Gauge,
  Send,
  Star,
  Upload,
  User,
} from "lucide-react";
import { api } from "@/api/client";
import { AtsOptimizerPanel } from "@/components/AtsOptimizerPanel";
import { SettingsPage } from "@/pages/SettingsPage";
import { AnimatedProgressBar, PremiumCard, SkillBadge, StatCard } from "@/components/ui/PremiumCards";
import { Badge, Button, Input } from "@/components/ui/primitives";
import { statusLabel } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

export function CandidatePortalDashboard() {
  const { user } = useAuthStore();
  const dashQ = useQuery({
    queryKey: ["cand-portal-dash"],
    queryFn: async () => (await api.get("/portal/candidate/dashboard/")).data,
  });
  const appsQ = useQuery({
    queryKey: ["cand-portal-apps"],
    queryFn: async () => (await api.get("/portal/candidate/applications/")).data,
  });
  const resQ = useQuery({
    queryKey: ["cand-portal-resumes"],
    queryFn: async () => (await api.get("/portal/candidate/resumes/")).data,
  });
  const latestResume = Array.isArray(resQ.data) ? resQ.data[0] : undefined;
  const auditQ = useQuery({
    queryKey: ["cand-resume-quick-audit", latestResume?.id],
    queryFn: async () =>
      (
        await api.post("/portal/candidate/ats-analyze/", {
          resume_id: latestResume.id,
          audit_only: true,
        })
      ).data,
    enabled: Boolean(latestResume?.id),
    staleTime: 5 * 60 * 1000,
  });
  const audit = auditQ.data?.before_audit;
  const d = dashQ.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Welcome back, {(user?.full_name?.split(" ")[0] || "Candidate").replace(/^\w/, (c) => c.toUpperCase())}
          </h1>
          <p className="text-sm text-muted-foreground">Track your resumes, applications, and upcoming interviews.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/candidate/resumes"><Button className="rounded-xl bg-[#06B6D4] text-white"><Upload className="h-4 w-4" /> Upload Resume</Button></Link>
          <Link to="/candidate/jobs"><Button variant="outline" className="rounded-xl">Browse Jobs</Button></Link>
        </div>
      </div>

      {/* 4 Signature KPI Cards above the fold */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="My Resumes" value={d?.my_resumes ?? 0} sublabel="Uploaded PDFs" icon={FileText} tone="indigo" visual="bars" />
        <StatCard label="Jobs Applied" value={d?.jobs_applied ?? 0} sublabel="Submitted applications" icon={Send} tone="blue" visual="bars" />
        <StatCard label="Shortlisted" value={d?.shortlisted ?? 0} sublabel="Released by recruiters" icon={Star} tone="emerald" visual="line" />
        <StatCard label="Interviews" value={d?.interviews ?? 0} sublabel="Confirmed upcoming" icon={Calendar} tone="amber" visual="ring" progressPct={d?.profile_completion ?? 0} />
      </div>

      {/* Profile completion */}
      <PremiumCard className="p-6" hover={false}>
        <div className="flex items-center justify-between mb-2">
          <span className="font-display text-sm font-bold">Profile Completion</span>
          <span className="font-mono text-xs font-bold text-[#06B6D4]">{d?.profile_completion ?? 0}%</span>
        </div>
        <AnimatedProgressBar value={d?.profile_completion ?? 0} color="#06B6D4" />
        {(d?.skills || []).length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {d.skills.map((s: string) => <SkillBadge key={s} tone="matched">{s}</SkillBadge>)}
          </div>
        )}
      </PremiumCard>

      {/* Live Resume ATS Score & Mistakes Summary */}
      {latestResume ? (
        <PremiumCard className="p-6 space-y-4" hover={false}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Resume Health & Mistakes Found
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Latest resume: <span className="font-medium text-foreground">{latestResume.original_filename}</span>
              </p>
            </div>
            <Link to={`/candidate/profile?resume_id=${latestResume.id}`}>
              <Button size="sm" className="gap-1.5 rounded-xl bg-white text-black hover:bg-zinc-200">
                <Gauge className="h-3.5 w-3.5" /> See All Mistakes & Fix Resume
              </Button>
            </Link>
          </div>

          {auditQ.isLoading ? (
            <p className="text-xs text-muted-foreground">Analyzing your resume for ATS mistakes...</p>
          ) : audit ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">ATS Score</div>
                  <div className="font-mono text-xl font-bold text-foreground">
                    {audit.overall_score}<span className="text-xs text-muted-foreground">/100</span>
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Grade</div>
                  <div className="font-mono text-xl font-bold text-[#22D3EE]">{audit.grade}</div>
                </div>
                <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-rose-300">Mistakes Found</div>
                  <div className="font-mono text-xl font-bold text-rose-400">{audit.mistakes?.length ?? 0}</div>
                </div>
              </div>

              {(audit.mistakes || []).length > 0 ? (
                <div className="space-y-2.5">
                  {(audit.mistakes || []).slice(0, 3).map((m: any, idx: number) => (
                    <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">{m.title}</span>
                        <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-400">
                          -{m.score_impact || 2} pts · {m.severity}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{m.issue}</p>
                      <p className="text-xs text-emerald-400"><strong>Fix:</strong> {m.fix}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-emerald-400">Great job — zero major ATS mistakes detected!</p>
              )}
            </div>
          ) : null}
        </PremiumCard>
      ) : (
        <PremiumCard className="flex flex-wrap items-center justify-between gap-3 p-6" hover={false}>
          <div>
            <h3 className="font-display text-base font-bold">Check Your Resume Mistakes</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Upload your PDF resume to see your ATS score, every mistake in detail, and get an improved single-page PDF.
            </p>
          </div>
          <Link to="/candidate/resumes">
            <Button size="sm" className="gap-1.5 rounded-xl bg-white text-black hover:bg-zinc-200">
              <Upload className="h-3.5 w-3.5" /> Upload Resume
            </Button>
          </Link>
        </PremiumCard>
      )}

      {/* Recent applications */}
      <PremiumCard className="p-6" hover={false}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-base font-bold">Recent Applications</h3>
          <Link to="/candidate/applications" className="text-xs font-semibold text-[#06B6D4] hover:underline">View all →</Link>
        </div>
        <div className="space-y-2.5">
          {(appsQ.data || []).slice(0, 5).map((a: any) => (
            <div key={a.id} className="flex items-center justify-between rounded-2xl border border-border/60 bg-muted/30 px-4 py-3 text-sm">
              <div>
                <div className="font-semibold">{a.job_title}</div>
                <div className="text-xs text-muted-foreground">{a.organization_name} · {a.location || a.work_mode}</div>
              </div>
              <Badge variant={a.status === "shortlisted" ? "success" : "default"}>{statusLabel(a.status)}</Badge>
            </div>
          ))}
          {(!appsQ.data || appsQ.data.length === 0) && (
            <p className="py-6 text-center text-xs text-muted-foreground">No applications yet. Browse open roles to apply!</p>
          )}
        </div>
      </PremiumCard>
    </div>
  );
}

export function CandidateJobsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const jobsQ = useQuery({
    queryKey: ["cand-portal-jobs", search],
    queryFn: async () => (await api.get(`/portal/candidate/jobs/?search=${encodeURIComponent(search)}`)).data,
  });

  const apply = async (jobId: string, title: string) => {
    try {
      await api.post("/portal/candidate/apply/", { job_id: jobId });
      toast.success(`Applied to ${title}!`);
      qc.invalidateQueries({ queryKey: ["cand-portal-jobs"] });
      qc.invalidateQueries({ queryKey: ["cand-portal-apps"] });
      qc.invalidateQueries({ queryKey: ["cand-portal-dash"] });
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || err.response?.data?.detail || "Application failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Open Job Opportunities</h1>
        <p className="text-sm text-muted-foreground">Discover active roles published by verified organizations.</p>
      </div>
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title, skill, or location..." className="max-w-md rounded-xl" />
      <div className="grid gap-5 md:grid-cols-2">
        {(jobsQ.data || []).map((j: any) => (
          <PremiumCard key={j.id} className="p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">{j.title}</h3>
                  <p className="text-xs text-muted-foreground">{j.organization_name} · {j.location || j.work_mode}</p>
                </div>
                <Badge variant="info">{j.min_experience_years}y+ exp</Badge>
              </div>
              <p className="mt-3 line-clamp-3 text-xs text-muted-foreground">{j.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(j.required_skills || []).slice(0, 6).map((s: string) => <SkillBadge key={s}>{s}</SkillBadge>)}
              </div>
            </div>
            <div className="flex justify-end border-t border-border/60 pt-3">
              {j.already_applied ? (
                <Badge variant="success"><CheckCircle2 className="h-3 w-3" /> Applied</Badge>
              ) : (
                <Button size="sm" onClick={() => apply(j.id, j.title)} className="rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#6366F1] text-white border-0">
                  <Briefcase className="h-3.5 w-3.5" /> Apply Now
                </Button>
              )}
            </div>
          </PremiumCard>
        ))}
        {(!jobsQ.data || jobsQ.data.length === 0) && (
          <PremiumCard className="md:col-span-2 p-10 text-center text-xs text-muted-foreground" hover={false}>
            No active job openings published yet.
          </PremiumCard>
        )}
      </div>
    </div>
  );
}

export function CandidateApplicationsPage() {
  const qc = useQueryClient();
  const appsQ = useQuery({
    queryKey: ["cand-portal-apps"],
    queryFn: async () => (await api.get("/portal/candidate/applications/")).data,
  });

  const withdraw = async (id: string) => {
    await api.delete(`/portal/candidate/applications/${id}/withdraw/`);
    toast.success("Application withdrawn.");
    qc.invalidateQueries({ queryKey: ["cand-portal-apps"] });
    qc.invalidateQueries({ queryKey: ["cand-portal-dash"] });
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">My Applications</h1>
      <div className="space-y-3">
        {(appsQ.data || []).map((a: any) => (
          <PremiumCard key={a.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold">{a.job_title}</h3>
              <p className="text-xs text-muted-foreground">{a.organization_name} · Applied {new Date(a.applied_at).toLocaleDateString()}</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={a.status === "shortlisted" ? "success" : "default"}>{statusLabel(a.status)}</Badge>
              {a.status !== "selected" && (
                <Button variant="outline" size="sm" onClick={() => withdraw(a.id)} className="rounded-xl text-rose-500">
                  Withdraw
                </Button>
              )}
            </div>
          </PremiumCard>
        ))}
        {(!appsQ.data || appsQ.data.length === 0) && (
          <PremiumCard className="p-10 text-center space-y-3" hover={false}>
            <p className="text-xs text-muted-foreground">You have not submitted any applications yet.</p>
            <Link to="/candidate/jobs">
              <Button size="sm" className="rounded-xl bg-foreground text-background dark:bg-white dark:text-black">
                Browse Open Jobs
              </Button>
            </Link>
          </PremiumCard>
        )}
      </div>
    </div>
  );
}

export function CandidateInterviewsPage() {
  const appsQ = useQuery({
    queryKey: ["cand-portal-apps"],
    queryFn: async () => (await api.get("/portal/candidate/applications/")).data,
  });
  const interviews = (appsQ.data || []).filter((a: any) =>
    ["interview_scheduled", "shortlisted", "selected"].includes(a.status),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">My Interviews</h1>
        <p className="text-sm text-muted-foreground">
          Confirmed interviews and shortlisted applications where recruiters have requested next steps.
        </p>
      </div>
      <div className="space-y-3">
        {interviews.map((a: any) => (
          <PremiumCard key={a.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/12 text-[#10B981]">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display font-bold">{a.job_title}</h3>
                <p className="text-xs text-muted-foreground">
                  {a.organization_name} · Check your email for scheduling details
                </p>
              </div>
            </div>
            <Badge variant="success">{statusLabel(a.status)}</Badge>
          </PremiumCard>
        ))}
        {interviews.length === 0 && (
          <PremiumCard className="p-10 text-center space-y-3" hover={false}>
            <Calendar className="mx-auto h-7 w-7 text-muted-foreground/60" />
            <p className="text-sm font-semibold">No upcoming interviews yet</p>
            <p className="text-xs text-muted-foreground">
              Once a recruiter shortlists you or schedules an interview, it will appear here and in your email.
            </p>
            <Link to="/candidate/jobs">
              <Button size="sm" className="rounded-xl bg-foreground text-background dark:bg-white dark:text-black">
                Browse Open Jobs
              </Button>
            </Link>
          </PremiumCard>
        )}
      </div>
    </div>
  );
}

export function CandidateResumesPage() {
  const qc = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const resQ = useQuery({
    queryKey: ["cand-portal-resumes"],
    queryFn: async () => (await api.get("/portal/candidate/resumes/")).data,
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      await api.post("/portal/candidate/resumes/", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Resume uploaded and skills extracted!");
      qc.invalidateQueries({ queryKey: ["cand-portal-resumes"] });
      qc.invalidateQueries({ queryKey: ["cand-portal-dash"] });
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">My Resumes</h1>
          <p className="text-sm text-muted-foreground">Upload your PDF resume for instant skill parsing.</p>
        </div>
        <label
          role="button"
          tabIndex={0}
          className="cursor-pointer rounded-xl bg-foreground px-4 py-2.5 text-sm font-semibold text-background dark:bg-white dark:text-black"
        >
          <Upload className="mr-2 inline h-4 w-4" />
          {uploading ? "Uploading..." : "Upload PDF"}
          <input type="file" accept=".pdf" onChange={handleUpload} className="hidden" />
        </label>
      </div>
      <div className="space-y-3">
        {(resQ.data || []).map((r: any) => (
          <PremiumCard key={r.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-[#06B6D4]" />
              <div>
                <div className="font-semibold text-sm">{r.original_filename}</div>
                <div className="font-mono text-[11px] text-muted-foreground">{r.page_count}p · Quality: {r.extraction_quality_score ?? "—"}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={r.processing_status === "completed" ? "success" : "warning"}>{statusLabel(r.processing_status)}</Badge>
              <Link to={`/candidate/profile?resume_id=${r.id}`}>
                <Button size="sm" className="gap-1.5 rounded-xl bg-white text-black hover:bg-zinc-200">
                  <Gauge className="h-3.5 w-3.5" /> View Mistakes & ATS
                </Button>
              </Link>
            </div>
          </PremiumCard>
        ))}
        {(!resQ.data || resQ.data.length === 0) && (
          <PremiumCard className="p-10 text-center text-xs text-muted-foreground" hover={false}>
            No resumes uploaded yet.
          </PremiumCard>
        )}
      </div>
    </div>
  );
}

export function CandidateProfilePage() {
  const [searchParams] = useSearchParams();
  const paramResumeId = searchParams.get("resume_id") || "";
  const [tab, setTab] = useState<"ats" | "profile">("ats");
  const resQ = useQuery({
    queryKey: ["cand-portal-resumes"],
    queryFn: async () => (await api.get("/portal/candidate/resumes/")).data,
  });
  const resumes = Array.isArray(resQ.data) ? resQ.data : [];
  const [pickedId, setPickedId] = useState<string>(paramResumeId);
  const activeResumeId = pickedId || paramResumeId || resumes[0]?.id || "";
  const activeResume = resumes.find((r: any) => r.id === activeResumeId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">My Profile & Resume Analysis</h1>
          <p className="text-sm text-muted-foreground">
            Analyze your resume, review every mistake in detail, download an improved single-page ATS PDF, or update your account settings.
          </p>
        </div>
        <div className="flex rounded-xl border border-white/10 bg-black/40 p-1 text-xs">
          <button
            onClick={() => setTab("ats")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition-all ${
              tab === "ats" ? "bg-white text-black" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Gauge className="h-3.5 w-3.5" /> Resume Analyzer & ATS
          </button>
          <button
            onClick={() => setTab("profile")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition-all ${
              tab === "profile" ? "bg-white text-black" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <User className="h-3.5 w-3.5" /> Profile & Security
          </button>
        </div>
      </div>

      {tab === "ats" ? (
        <div className="space-y-4">
          {resumes.length > 0 && (
            <PremiumCard className="flex flex-wrap items-center justify-between gap-3 p-4" hover={false}>
              <div className="flex items-center gap-2.5 text-xs">
                <FileText className="h-4 w-4 text-[#06B6D4]" />
                <span className="text-muted-foreground">Selected uploaded resume:</span>
                <select
                  value={activeResumeId}
                  onChange={(e) => setPickedId(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#0D0D12] px-3 py-1.5 text-xs font-medium text-foreground outline-none"
                >
                  {resumes.map((r: any) => (
                    <option key={r.id} value={r.id}>
                      {r.original_filename} ({r.page_count}p)
                    </option>
                  ))}
                </select>
              </div>
              <Link to="/candidate/resumes" className="text-xs font-medium text-[#22D3EE] hover:underline">
                Manage / Upload Resumes →
              </Link>
            </PremiumCard>
          )}
          <AtsOptimizerPanel
            key={activeResumeId || "upload-new"}
            mode="candidate"
            initialResumeId={activeResumeId || undefined}
            initialCandidateName={activeResume?.candidate_name || undefined}
            autoAnalyze={Boolean(activeResumeId)}
          />
        </div>
      ) : (
        <SettingsPage mode="profile" />
      )}
    </div>
  );
}
