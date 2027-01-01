import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  FileSearch,
  Plus,
  Layers,
  Upload,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";
import {
  AnimatedProgressBar,
  ChartContainer,
  PremiumCard,
  StatCard,
} from "@/components/ui/PremiumCards";
import { RecruitmentFunnel } from "@/components/visuals/RecruitmentFunnel";
import { Badge, Button, EmptyState, ScoreRing, Skeleton } from "@/components/ui/primitives";
import { statusLabel } from "@/lib/utils";
import type { CandidateListItem } from "@/types";

const DONUT_COLORS = ["#6366F1", "#22D3EE", "#10B981", "#F59E0B", "#94A3B8"];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  const { user } = useAuthStore();
  const [range, setRange] = useState("all");

  const statsQ = useQuery({
    queryKey: ["dashboard-stats", range],
    queryFn: async () => (await api.get(`/dashboard/statistics/?range=${range}`)).data,
  });
  const chartsQ = useQuery({
    queryKey: ["dashboard-charts", range],
    queryFn: async () => (await api.get(`/dashboard/charts/?range=${range}`)).data,
  });
  const candidatesQ = useQuery({
    queryKey: ["recent-candidates"],
    queryFn: async () => (await api.get<CandidateListItem[]>("/candidates/")).data,
  });
  const activityQ = useQuery({
    queryKey: ["recent-activity"],
    queryFn: async () => (await api.get("/dashboard/recent-activity/")).data,
  });

  const stats = statsQ.data;
  const charts = chartsQ.data;
  const recent = (candidatesQ.data || []).slice(0, 6);
  const rawFirst = user?.full_name?.split(" ")[0] || "Recruiter";
  const firstName = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);
  const totalCandidates = stats?.total_candidates ?? 0;
  const shortlisted = stats?.shortlisted_candidates ?? 0;
  const shortlistPct = totalCandidates > 0 ? Math.round((shortlisted / totalCandidates) * 100) : 0;
  const maxSkillCount = Math.max(1, ...(charts?.top_skills || []).map((s: any) => s.count));

  return (
    <div className="space-y-6">
      {/* Pure White Editorial Recruiter Cockpit */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E9EAF0] bg-white p-6 lg:px-9 lg:py-8 shadow-[0_2px_6px_rgba(16,24,40,0.03),0_18px_48px_-24px_rgba(99,91,255,0.16)]">
        {/* Soft edge lavender & blue washes */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#EDE9FE]/80 blur-[90px]" />
        <div className="pointer-events-none absolute left-1/3 -bottom-28 h-64 w-64 rounded-full bg-[#E0E7FF]/60 blur-[90px]" />
        <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#EDE9FE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#5146E5]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF]" />
              {user?.organization_name || "Infinite Softtech"}
            </span>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#101828] sm:text-4xl">
              {getGreeting()}, <span className="text-[#635BFF]">{firstName}</span>
            </h1>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#667085]">
              Your recruitment command center — live extraction quality, skill networks, and explainable candidate alignment.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/upload">
                <Button className="h-10 rounded-xl bg-[#635BFF] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(99,91,255,0.65)] hover:bg-[#5146E5] border-0 transition-transform active:scale-95">
                  <Upload className="h-4 w-4" /> Upload Resumes
                </Button>
              </Link>
              <Link to="/jobs">
                <Button
                  variant="outline"
                  className="h-10 rounded-xl border border-[#D5D9E2] bg-white px-5 text-sm font-semibold text-[#101828] shadow-sm hover:border-[#635BFF]/50 hover:bg-[#F7F8FC] hover:text-[#5146E5]"
                >
                  <Plus className="h-4 w-4" /> Create New Job
                </Button>
              </Link>
            </div>
          </div>

          {/* Floating Pure White Paper Resume Illustration */}
          <div className="hidden lg:flex lg:col-span-5 lg:justify-end">
            <div className="relative h-48 w-80">
              <motion.div
                animate={{ y: [0, -6, 0], rotate: [-8, -6, -8] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
                className="absolute left-3 top-3 h-40 w-56 rounded-2xl border border-[#E9EAF0] bg-[#F7F8FC] shadow-md"
              />
              <motion.div
                animate={{ y: [0, 6, 0], rotate: [7, 9, 7] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="absolute right-0 top-5 h-40 w-56 rounded-2xl border border-[#DDD6FE] bg-[#F5F3FF] shadow-md"
              />
              <motion.div
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                className="paper-shadow-active relative z-10 mx-auto h-44 w-72 overflow-hidden rounded-2xl border border-[#E9EAF0] bg-white p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] font-display text-xs font-bold text-[#635BFF]">
                      TL
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-2.5 w-24 rounded-full bg-[#101828]/80" />
                      <div className="h-1.5 w-16 rounded-full bg-[#635BFF]/45" />
                    </div>
                  </div>
                  <span className="rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#059669]">
                    {stats?.average_matching_score != null ? `${stats.average_matching_score}%` : "AI Ready"}
                  </span>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="h-1.5 w-full rounded-full bg-[#E9EAF0]" />
                  <div className="h-1.5 w-5/6 rounded-full bg-[#E9EAF0]" />
                  <div className="h-1.5 w-4/6 rounded-full bg-[#E9EAF0]" />
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {["Python", "Django", "SQL", "React"].map((sk) => (
                    <span
                      key={sk}
                      className="rounded-full border border-[#DDD6FE] bg-[#EDE9FE]/80 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#5146E5]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
                <motion.div
                  animate={{ y: [-12, 172, -12] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                  className="pointer-events-none absolute left-0 right-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#635BFF] to-transparent shadow-[0_0_12px_2px_rgba(99,91,255,0.4)]"
                />
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* Date Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            ["all", "All Time"],
            ["today", "Today"],
            ["7d", "Last 7 Days"],
            ["30d", "Last 30 Days"],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setRange(k)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all ${
                range === k
                  ? "bg-[#6366F1] text-white shadow-sm"
                  : "bg-card border border-border/80 text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          Live workspace metrics
        </span>
      </div>

      {/* 4 Signature Statistics Cards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {statsQ.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-[24px]" />)
        ) : (
          <>
            <StatCard
              label="Total Candidates"
              value={totalCandidates}
              sublabel={`${stats?.total_resumes ?? 0} uploaded PDF resumes`}
              icon={Users}
              tone="indigo"
              visual="bars"
            />
            <StatCard
              label="Active Jobs"
              value={stats?.active_jobs ?? 0}
              sublabel="Open descriptions accepting matches"
              icon={Briefcase}
              tone="blue"
              visual="bars"
            />
            <StatCard
              label="Resumes Analysed"
              value={stats?.completed_analyses ?? 0}
              sublabel={`${stats?.failed_resumes ?? 0} failed processing`}
              icon={FileSearch}
              tone="emerald"
              visual="line"
            />
            <StatCard
              label="Shortlisted"
              value={shortlisted}
              sublabel={`${shortlistPct}% of candidate pool`}
              icon={Bookmark}
              tone="amber"
              visual="ring"
              progressPct={shortlistPct}
            />
          </>
        )}
      </div>

      {/* Asymmetric 12-Column Analytics Bento Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        <ChartContainer
          title="Resume Uploads Over Time"
          subtitle="Daily document ingestion volume"
          className="lg:col-span-8"
        >
          <div className="h-64">
            {charts?.uploads_over_time?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.uploads_over_time}>
                  <defs>
                    <linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#22D3EE" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.14} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="count" stroke="#6366F1" strokeWidth={2.5} fill="url(#dashAreaGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Upload PDF resumes to populate timeline analytics.
              </div>
            )}
          </div>
        </ChartContainer>

        <ChartContainer
          title="Match Score Distribution"
          subtitle="Candidates grouped by alignment band"
          className="lg:col-span-4"
        >
          <div className="relative h-64">
            {charts?.score_distribution?.some((d: any) => d.count > 0) ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.score_distribution}
                      dataKey="count"
                      nameKey="range"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={4}
                      cornerRadius={6}
                    >
                      {charts.score_distribution.map((_: any, i: number) => (
                        <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-bold">{stats?.completed_analyses ?? 0}</span>
                  <span className="text-[10px] text-muted-foreground">Matches</span>
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Run job matching to see score bands.
              </div>
            )}
          </div>
        </ChartContainer>

        <ChartContainer
          title="Frequently Extracted Skills"
          subtitle="Top verified technical competencies"
          className="lg:col-span-5"
        >
          <div className="space-y-3 pr-1">
            {(charts?.top_skills || []).slice(0, 7).map((sk: any, idx: number) => (
              <div key={sk.skill} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{sk.skill}</span>
                  <span className="font-mono text-muted-foreground">{sk.count}</span>
                </div>
                <AnimatedProgressBar
                  value={(sk.count / maxSkillCount) * 100}
                  color={DONUT_COLORS[idx % DONUT_COLORS.length]}
                />
              </div>
            ))}
            {(!charts?.top_skills || charts.top_skills.length === 0) && (
              <p className="py-12 text-center text-xs text-muted-foreground">No extracted skills yet.</p>
            )}
          </div>
        </ChartContainer>

        <ChartContainer title="Recent Activity" subtitle="Latest workspace events" className="lg:col-span-4">
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {(activityQ.data || []).slice(0, 6).map((act: any) => (
              <div key={act.id} className="flex items-start gap-2.5 rounded-xl bg-muted/40 p-2.5 text-xs">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6366F1]" />
                <div className="min-w-0 flex-1">
                  <p className="leading-snug font-medium">{act.summary}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {act.user_name} · {new Date(act.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
            {(!activityQ.data || activityQ.data.length === 0) && (
              <p className="py-12 text-center text-xs text-muted-foreground">No activity recorded yet.</p>
            )}
          </div>
        </ChartContainer>

        <ChartContainer title="Processing Status" subtitle="PDF pipeline breakdown" className="lg:col-span-3">
          <div className="space-y-3">
            {(charts?.processing_breakdown || []).map((p: any) => (
              <div key={p.status} className="flex items-center justify-between rounded-xl border border-border/60 bg-background/60 px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-medium capitalize">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                  {statusLabel(p.status)}
                </span>
                <span className="font-mono font-bold">{p.count}</span>
              </div>
            ))}
            {(!charts?.processing_breakdown || charts.processing_breakdown.length === 0) && (
              <p className="py-12 text-center text-xs text-muted-foreground">No jobs processed yet.</p>
            )}
          </div>
        </ChartContainer>
      </div>

      {/* Real Recruitment Funnel */}
      <RecruitmentFunnel
        uploaded={stats?.total_resumes ?? 0}
        analysed={stats?.completed_analyses ?? 0}
        shortlisted={shortlisted}
        interviewed={(candidatesQ.data || []).filter((c) => c.review_status === "interview_scheduled").length}
        selected={(candidatesQ.data || []).filter((c) => c.review_status === "selected").length}
      />

      {/* Full-Width Recent Candidates Table */}
      <PremiumCard hover={false} spotlight={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/70 px-6 py-4">
          <div>
            <h3 className="font-display text-[16px] font-bold">Recent Candidates</h3>
            <p className="text-xs text-muted-foreground">Latest analysed candidate profiles</p>
          </div>
          <Link to="/candidates" className="text-xs font-semibold text-[#6366F1] hover:underline#818CF8]">
            View all →
          </Link>
        </div>
        {recent.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Upload className="h-5 w-5" />}
              title="No candidates yet"
              description="Upload PDF resumes to populate your candidate intelligence workspace."
              action={<Link to="/upload"><Button size="sm">Upload Resumes</Button></Link>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/35 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">Candidate</th>
                  <th className="px-6 py-3">Skills</th>
                  <th className="px-6 py-3">Experience</th>
                  <th className="px-6 py-3">Match</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {recent.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-accent/30">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1]/15 to-[#22D3EE]/15 font-display text-xs font-bold text-[#4F46E5]#A5B4FC]">
                          {c.full_name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold">{c.full_name}</div>
                          <div className="text-xs text-muted-foreground">{c.email || "Not provided"}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {c.skills.slice(0, 3).map((s) => <Badge key={s} variant="muted">{s}</Badge>)}
                        {c.skills.length > 3 && <Badge variant="muted">+{c.skills.length - 3}</Badge>}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs">{c.total_experience_years} yrs</td>
                    <td className="px-6 py-3.5">
                      {c.best_match ? <ScoreRing score={c.best_match.overall_score} size={42} strokeWidth={4} /> : "—"}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge variant={c.review_status === "shortlisted" ? "success" : "default"}>
                        {statusLabel(c.review_status)}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link to={`/candidates/${c.id}`}>
                        <Button variant="outline" size="sm">Inspect</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PremiumCard>
    </div>
  );
}
