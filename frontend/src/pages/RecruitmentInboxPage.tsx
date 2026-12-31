import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Inbox,
  LayoutList,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Settings,
  Table2,
  X,
  XCircle,
} from "lucide-react";
import { EmailComposerModal, type EmailRecipient } from "@/components/EmailComposerModal";
import { useAuthStore } from "@/stores/authStore";
import { api, API_BASE_URL } from "@/api/client";
import { PremiumCard, StatCard } from "@/components/ui/PremiumCards";
import { Badge, Button, EmptyState } from "@/components/ui/primitives";

const PRIMARY_FILTERS = [
  { id: "internship", label: "Internship Only" },
  { id: "all", label: "All Applications" },
  { id: "full_time", label: "Full-Time" },
  { id: "with_resume", label: "With Resume" },
  { id: "resume_missing", label: "Resume Missing" },
];

const SECONDARY_FILTERS = [
  { id: "unread", label: "Unread" },
  { id: "processed", label: "Processed" },
  { id: "pending", label: "Pending" },
  { id: "failed", label: "Failed" },
  { id: "duplicates", label: "Duplicates" },
];

function getDisplayName(item: any): string {
  const n = (item.candidate_name || "").trim();
  if (n && n.toLowerCase() !== "not provided") return n;
  const sender = (item.sender_email || "").trim();
  if (sender.includes("<")) return sender.split("<")[0].trim() || sender;
  return sender || "Unknown Sender";
}

function getInitials(name: string): string {
  const parts = name.replace(/[^A-Za-z0-9\s]/g, "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_GRADIENTS = [
  "from-[#6366F1] to-[#8B5CF6]",
  "from-[#0EA5E9] to-[#22D3EE]",
  "from-[#10B981] to-[#059669]",
  "from-[#F59E0B] to-[#EA580C]",
  "from-[#EC4899] to-[#8B5CF6]",
];

function avatarColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
}

function formatType(type: string): string {
  return (type || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function RecruitmentInboxPage() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [filter, setFilter] = useState("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerRecipients, setComposerRecipients] = useState<EmailRecipient[]>([]);

  const extractEmailAddr = (raw: string) => {
    const m = (raw || "").match(/<([^>]+@[^>]+)>/);
    return (m ? m[1] : raw || "").trim();
  };

  const openMailComposer = (item: any) => {
    const email = extractEmailAddr(item.candidate_email || item.sender_email || "");
    if (!email || !email.includes("@")) {
      toast.error("No valid email address found for this message.");
      return;
    }
    setComposerRecipients([
      {
        id: item.candidate_id || undefined,
        name: getDisplayName(item),
        email,
        role: item.applied_role || "the open role",
      },
    ]);
    setComposerOpen(true);
  };
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState<"table" | "inbox">("table");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);

  const statsQ = useQuery({
    queryKey: ["inbox-stats"],
    queryFn: async () => (await api.get("/inbox/stats/")).data,
  });

  const listQ = useQuery({
    queryKey: ["inbox-list", filter, dateFilter, sortBy],
    queryFn: async () =>
      (await api.get(`/inbox/applications/?filter=${filter}&date=${dateFilter}&sort=${sortBy}`)).data,
  });

  const syncNow = async () => {
    setSyncing(true);
    try {
      const { data } = await api.post("/inbox/sync-now/", { internship_only: false });
      const runs = data.email_runs || [];
      const failedRun = runs.find((r: any) => r.status === "failed");
      if (failedRun) {
        toast.error(
          `Sync failed: ${failedRun.error || "OAuth token expired. Reconnect Gmail in Automation Settings."}`,
        );
      } else {
        const scanned = runs.reduce((acc: number, r: any) => acc + (r.scanned || 0), 0);
        const imported = runs.reduce((acc: number, r: any) => acc + (r.imported || 0), 0);
        toast.success(
          `Synced! Scanned ${scanned} email(s), imported ${imported} new application(s).`,
        );
      }
      qc.invalidateQueries({ queryKey: ["inbox-stats"] });
      qc.invalidateQueries({ queryKey: ["inbox-list"] });
    } catch {
      toast.error("Sync failed — check connected account in Automation Settings.");
    } finally {
      setSyncing(false);
    }
  };

  const downloadExcel = () => {
    const token = localStorage.getItem("tl_access_token");
    const typeParam = filter === "internship" || filter === "full_time" ? `?type=${filter}` : "";
    const outName =
      filter === "internship"
        ? "TalentLens_Internship_Applications.xlsx"
        : "TalentLens_Recruitment_Database.xlsx";
    fetch(`${API_BASE_URL}/inbox/export/excel/${typeParam}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = outName;
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const markReadAndSelect = async (item: any) => {
    setSelected(item);
    if (!item.is_read) {
      try {
        await api.post(`/inbox/applications/${item.id}/read/`);
        qc.invalidateQueries({ queryKey: ["inbox-list"] });
      } catch {
        // non-blocking
      }
    }
  };

  const decideApplication = async (item: any, decision: "accepted" | "rejected") => {
    try {
      const { data } = await api.post(`/inbox/applications/${item.id}/decision/`, { decision });
      if (selected?.id === item.id) {
        setSelected({
          ...selected,
          processing_status: data.processing_status,
          review_status: data.review_status,
          is_read: true,
        });
      }
      qc.invalidateQueries({ queryKey: ["inbox-list"] });
      qc.invalidateQueries({ queryKey: ["inbox-stats"] });
      toast.success(
        decision === "accepted"
          ? data.email_sent
            ? `${getDisplayName(item)} accepted! Interview invite sent to ${data.email_to}`
            : `${getDisplayName(item)} accepted!`
          : data.email_sent
            ? `${getDisplayName(item)} rejected! Rejection email sent to ${data.email_to}`
            : `${getDisplayName(item)} rejected.`,
      );
    } catch {
      toast.error("Could not save decision. Please try again.");
    }
  };

  const s = statsQ.data;
  const rawItems = listQ.data || [];
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawItems;
    return rawItems.filter((item: any) =>
      [
        item.candidate_name,
        item.candidate_email,
        item.candidate_phone,
        item.candidate_location,
        item.sender_email,
        item.subject,
        item.body_snippet,
        item.applied_role,
        item.job_title,
        ...(item.skills || []),
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [rawItems, search]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Recruitment Inbox</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Review incoming applications, extracted resume details, and export filtered lists to Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={downloadExcel}
            className="h-9 rounded-xl border-[#10B981]/30 bg-[#10B981]/5 text-[#059669] hover:bg-[#10B981]/10 dark:text-[#34D399]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {filter === "internship" ? "Export Internships (.xlsx)" : "Download Excel (.xlsx)"}
          </Button>
          <Button variant="outline" size="sm" onClick={syncNow} disabled={syncing} className="h-9 rounded-xl">
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} /> Sync Now
          </Button>
          <Link to="/recruiter/automation">
            <Button size="sm" className="h-9 rounded-xl bg-foreground text-background hover:opacity-90 dark:bg-white dark:text-black">
              <Settings className="h-4 w-4" /> Automation
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Primary Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Received" value={s?.total_received ?? 0} sublabel={`${s?.today_applications ?? 0} received today`} icon={Mail} tone="indigo" visual="bars" />
        <StatCard label="Internship Apps" value={s?.internship_count ?? 0} sublabel={`${s?.full_time_count ?? 0} full-time apps`} icon={Inbox} tone="blue" visual="bars" />
        <StatCard label="Processed" value={s?.processed_count ?? 0} sublabel={`${s?.pending_review ?? 0} pending review`} icon={CheckCircle2} tone="emerald" visual="line" />
        <StatCard label="Needs Attention" value={(s?.resume_missing ?? 0) + (s?.sheet_errors ?? 0)} sublabel={`${s?.resume_missing ?? 0} missing resume · ${s?.sheet_errors ?? 0} sheet errs`} icon={AlertTriangle} tone="amber" visual="ring" />
      </div>

      {/* Clean Unified Filter Toolbar */}
      <PremiumCard className="p-3.5" hover={false} spotlight={false}>
        <div className="flex flex-col gap-3">
          {/* Top Row: Primary Tabs + View Switcher */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-muted/60 p-1">
              {PRIMARY_FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setFilter(f.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? "bg-foreground text-background shadow-sm dark:bg-white dark:text-black"
                        : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 self-start rounded-xl border border-border/70 bg-muted/40 p-1 lg:self-auto">
              <button
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  viewMode === "table"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Full List
              </button>
              <button
                onClick={() => setViewMode("inbox")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  viewMode === "inbox"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" /> Split Inbox
              </button>
            </div>
          </div>

          {/* Bottom Row: Search + Date + Sort + Quick Status Chips */}
          <div className="flex flex-col gap-2.5 border-t border-border/50 pt-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[230px] flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, skill, email, subject..."
                  className="h-9 w-full rounded-xl border border-border/70 bg-background pl-8 pr-3 text-xs outline-none transition-colors focus:border-[#6366F1] sm:w-72"
                />
              </div>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-9 rounded-xl border border-border/70 bg-background px-3 text-xs font-medium outline-none transition-colors focus:border-[#6366F1]"
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-9 rounded-xl border border-border/70 bg-background px-3 text-xs font-medium outline-none transition-colors focus:border-[#6366F1]"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="score">Highest Match</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SECONDARY_FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setFilter(active ? "all" : f.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                      active
                        ? "border-foreground bg-foreground/10 text-foreground dark:border-white dark:bg-white/15 dark:text-white"
                        : "border-border/60 bg-background text-muted-foreground hover:border-border hover:text-foreground"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </PremiumCard>

      {/* Main Content */}
      {items.length === 0 ? (
        <PremiumCard className="p-10" hover={false} spotlight={false}>
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title={filter === "internship" ? "No internship emails match this filter" : "No applications found"}
            description="Try clicking Sync Now to check your connected Gmail inbox, or switch to All Applications to view every imported email."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button size="sm" onClick={syncNow} disabled={syncing} className="rounded-xl bg-foreground text-background dark:bg-white dark:text-black">
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} /> Sync Now
                </Button>
                {filter !== "all" && (
                  <Button variant="outline" size="sm" onClick={() => setFilter("all")} className="rounded-xl">
                    Show All Applications
                  </Button>
                )}
              </div>
            }
          />
        </PremiumCard>
      ) : viewMode === "table" ? (
        <PremiumCard className="overflow-hidden" hover={false} spotlight={false}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/20 px-5 py-3">
            <span className="text-xs font-medium text-muted-foreground">
              Showing <span className="font-mono font-bold text-foreground">{items.length}</span>{" "}
              {filter === "internship" ? "internship email(s)" : "application(s)"} · Click any row to inspect full details
            </span>
            <button
              onClick={downloadExcel}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:underline dark:text-[#34D399]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Candidate</th>
                  <th className="px-4 py-3">Role & Type</th>
                  <th className="px-4 py-3">Education & Experience</th>
                  <th className="px-4 py-3">Skills</th>
                  <th className="px-4 py-3">Email & Preview</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-center">Decision</th>
                  <th className="px-5 py-3 text-right">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 text-xs">
                {items.map((item: any) => {
                  const displayName = getDisplayName(item);
                  const edu = item.education?.[0];
                  const exp = item.experiences?.[0];
                  const skills = item.skills || [];
                  const isSelected = selected?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => markReadAndSelect(item)}
                      className={`group cursor-pointer align-middle transition-colors ${
                        isSelected ? "bg-[#6366F1]/8" : "hover:bg-accent/35"
                      }`}
                    >
                      {/* Candidate */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${avatarColor(displayName)} text-[11px] font-bold text-white shadow-sm`}
                          >
                            {getInitials(displayName)}
                            {!item.is_read && (
                              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-[#6366F1]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-foreground">{displayName}</div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {item.candidate_email || item.sender_email.match(/<(.+)>/)?.[1] || item.sender_email}
                            </div>
                            {item.candidate_phone && (
                              <div className="font-mono text-[10px] text-muted-foreground/80">
                                {item.candidate_phone}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Role & Type */}
                      <td className="px-4 py-4">
                        <div className="max-w-[175px] truncate font-medium text-foreground">
                          {item.job_title || item.applied_role || "General Application"}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant={item.application_type === "internship" ? "info" : "default"}>
                            {formatType(item.application_type)}
                          </Badge>
                        </div>
                      </td>

                      {/* Education & Experience */}
                      <td className="px-4 py-4 max-w-[200px]">
                        {edu ? (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                            <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
                            <span className="truncate">
                              {edu.degree || edu.institution}
                              {edu.end_year ? ` · ${edu.end_year}` : ""}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[11px] text-muted-foreground/70">No degree listed</div>
                        )}
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Briefcase className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          <span className="truncate">
                            {exp
                              ? `${exp.title}${exp.company ? ` @ ${exp.company}` : ""}`
                              : item.internship_experience_years > 0
                                ? `${item.internship_experience_years} yrs Intern`
                                : item.total_experience_years > 0
                                  ? `${item.total_experience_years} yrs Exp`
                                  : "Fresher / 0 yrs"}
                          </span>
                        </div>
                      </td>

                      {/* Skills */}
                      <td className="px-4 py-4 max-w-[210px]">
                        {skills.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {skills.slice(0, 3).map((sk: string) => (
                              <span
                                key={sk}
                                className="rounded-md border border-[#6366F1]/20 bg-[#6366F1]/8 px-2 py-0.5 text-[10px] font-semibold text-[#6366F1]"
                              >
                                {sk}
                              </span>
                            ))}
                            {skills.length > 3 && (
                              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                +{skills.length - 3}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground/60">—</span>
                        )}
                      </td>

                      {/* Email & Preview */}
                      <td className="px-4 py-4 max-w-[230px]">
                        <div className="truncate font-medium text-foreground">{item.subject}</div>
                        <div className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                          {item.body_snippet || item.sender_email}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {item.processing_status === "accepted" || item.review_status === "selected" ? (
                            <Badge variant="success">Accepted</Badge>
                          ) : item.processing_status === "rejected" || item.review_status === "rejected" ? (
                            <Badge variant="danger">Rejected</Badge>
                          ) : item.resume_missing ? (
                            <Badge variant="warning">Resume Missing</Badge>
                          ) : (
                            <Badge variant={item.processing_status === "processed" ? "success" : "muted"}>
                              {formatType(item.processing_status)}
                            </Badge>
                          )}
                          {item.match_score != null && (
                            <span className="font-mono text-[10px] font-bold text-[#10B981]">
                              {item.match_score}% match
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Accept / Reject Quick Actions */}
                      <td className="px-4 py-4 whitespace-nowrap text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openMailComposer(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-400 transition-all hover:bg-indigo-500 hover:text-white"
                            title="Edit & send / re-send email"
                          >
                            <Mail className="h-3 w-3" /> Mail
                          </button>
                          <button
                            onClick={() => decideApplication(item, "accepted")}
                            disabled={item.processing_status === "accepted" || item.review_status === "selected"}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                              item.processing_status === "accepted" || item.review_status === "selected"
                                ? "border-[#10B981] bg-[#10B981] text-white"
                                : "border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981] hover:text-white"
                            }`}
                            title="Accept application"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Accept
                          </button>
                          <button
                            onClick={() => decideApplication(item, "rejected")}
                            disabled={item.processing_status === "rejected" || item.review_status === "rejected"}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                              item.processing_status === "rejected" || item.review_status === "rejected"
                                ? "border-[#EF4444] bg-[#EF4444] text-white"
                                : "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444] hover:text-white"
                            }`}
                            title="Reject application"
                          >
                            <XCircle className="h-3 w-3" /> Reject
                          </button>
                        </div>
                      </td>

                      {/* Received */}
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="font-mono text-[11px] font-medium text-foreground">
                          {new Date(item.received_at).toLocaleDateString()}
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                          {new Date(item.received_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </PremiumCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <PremiumCard className="lg:col-span-7 overflow-hidden" hover={false} spotlight={false}>
            <div className="divide-y divide-border/50">
              {items.map((item: any) => {
                const displayName = getDisplayName(item);
                return (
                  <button
                    key={item.id}
                    onClick={() => markReadAndSelect(item)}
                    className={`flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-accent/30 ${
                      selected?.id === item.id ? "bg-[#6366F1]/8" : ""
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${avatarColor(displayName)} text-[11px] font-bold text-white`}
                    >
                      {getInitials(displayName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {!item.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-[#6366F1]" />}
                        <span className="truncate text-sm font-semibold">{displayName}</span>
                        <Badge variant={item.application_type === "internship" ? "info" : "default"}>
                          {formatType(item.application_type)}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.subject}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-xs font-bold">
                        {item.match_score != null ? `${item.match_score}%` : "—"}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {new Date(item.received_at).toLocaleDateString()}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </PremiumCard>

          <PremiumCard className="lg:col-span-5 p-6" hover={false}>
            {selected ? (
              <DetailContent
                item={selected}
                onStatusUpdated={(newStatus) => {
                  setSelected({ ...selected, review_status: newStatus });
                  qc.invalidateQueries({ queryKey: ["inbox-list"] });
                }}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-16 text-center text-xs text-muted-foreground">
                <Clock className="mb-2 h-6 w-6 opacity-50" />
                Select an application on the left to inspect all extracted resume details.
              </div>
            )}
          </PremiumCard>
        </div>
      )}

      {/* Slide-Over Detail Drawer (for Full List View) */}
      <AnimatePresence>
        {viewMode === "table" && selected && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed right-0 top-0 z-50 flex h-full w-full max-w-lg flex-col border-l border-border/70 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Application Details
                </span>
                <button
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <DetailContent
                  item={selected}
                  onStatusUpdated={(newStatus) => {
                    setSelected({ ...selected, review_status: newStatus });
                    qc.invalidateQueries({ queryKey: ["inbox-list"] });
                  }}
                />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <EmailComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        initialRecipients={composerRecipients}
        defaultTemplate="interview"
        companyName={user?.organization_name || "TalentLens AI"}
      />
    </div>
  );
}

function DetailContent({
  item,
  onStatusUpdated,
}: {
  item: any;
  onStatusUpdated?: (newStatus: string) => void;
}) {
  const displayName = getDisplayName(item);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const copyField = (val: string, label: string) => {
    navigator.clipboard.writeText(val);
    toast.success(`${label} copied!`);
  };

  const updateCandidateStatus = async (decision: "accepted" | "rejected") => {
    setUpdatingStatus(true);
    try {
      const { data } = await api.post(`/inbox/applications/${item.id}/decision/`, { decision });
      onStatusUpdated?.(data.review_status);
      toast.success(
        decision === "accepted"
          ? `${displayName} accepted!`
          : `${displayName} rejected.`,
      );
    } catch {
      toast.error("Could not update status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-5 text-sm">
      {/* Header */}
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${avatarColor(displayName)} text-sm font-bold text-white shadow-md`}
        >
          {getInitials(displayName)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold leading-tight">{displayName}</h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.subject}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge variant={item.application_type === "internship" ? "info" : "default"}>
              {formatType(item.application_type)}
            </Badge>
            <Badge variant={item.resume_missing ? "warning" : "success"}>
              {item.resume_missing ? "Resume Missing" : formatType(item.processing_status)}
            </Badge>
            {item.match_score != null && (
              <Badge variant="success">{item.match_score}% Match</Badge>
            )}
          </div>
        </div>
      </div>

      {/* Contact Info */}
      <div className="grid gap-2 rounded-2xl border border-border/60 bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2 text-foreground">
          <span className="flex min-w-0 items-center gap-2">
            <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{item.candidate_email || item.sender_email}</span>
          </span>
          <button
            onClick={() => copyField(item.candidate_email || item.sender_email, "Email")}
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Copy email"
          >
            <ClipboardCopy className="h-3 w-3" />
          </button>
        </div>
        {item.candidate_phone && (
          <div className="flex items-center justify-between gap-2 font-mono text-foreground">
            <span className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>{item.candidate_phone}</span>
            </span>
            <button
              onClick={() => copyField(item.candidate_phone, "Phone")}
              className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Copy phone"
            >
              <ClipboardCopy className="h-3 w-3" />
            </button>
          </div>
        )}
        {item.candidate_location && (
          <div className="flex items-center gap-2 text-foreground">
            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{item.candidate_location}</span>
          </div>
        )}
        {item.resume_filename && (
          <div className="flex items-center gap-2 text-foreground">
            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="truncate">{item.resume_filename}</span>
          </div>
        )}
      </div>

      {/* Summary / Email Message */}
      {(item.candidate_summary || item.body_snippet) && (
        <div>
          <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {item.candidate_summary ? "Candidate Summary" : "Email Message"}
          </h4>
          <p className="rounded-xl bg-muted/30 p-3 text-xs leading-relaxed text-foreground/85 whitespace-pre-line">
            {item.candidate_summary || item.body_snippet}
          </p>
        </div>
      )}

      {/* Skills */}
      {item.skills?.length > 0 && (
        <div>
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Technical Skills ({item.skills.length})
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {item.skills.map((sk: string) => (
              <span
                key={sk}
                className="rounded-lg border border-[#6366F1]/20 bg-[#6366F1]/8 px-2.5 py-1 text-[11px] font-semibold text-[#6366F1]"
              >
                {sk}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Education */}
      {item.education?.length > 0 && (
        <div>
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Education</h4>
          <div className="space-y-2">
            {item.education.map((e: any, idx: number) => (
              <div key={idx} className="rounded-xl border border-border/60 bg-background p-3 text-xs">
                <div className="font-semibold text-foreground">{e.degree || e.institution}</div>
                <div className="mt-0.5 text-muted-foreground">
                  {[e.degree && e.institution ? e.institution : "", e.specialization, e.end_year, e.grade]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Experience */}
      {item.experiences?.length > 0 && (
        <div>
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Experience</h4>
          <div className="space-y-2">
            {item.experiences.map((e: any, idx: number) => (
              <div key={idx} className="rounded-xl border border-border/60 bg-background p-3 text-xs">
                <div className="font-semibold text-foreground">
                  {e.title}
                  {e.company ? ` @ ${e.company}` : ""}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  {e.start_date} – {e.end_date}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Projects */}
      {item.projects?.length > 0 && (
        <div>
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Projects ({item.projects.length})
          </h4>
          <div className="space-y-2">
            {item.projects.map((p: any, idx: number) => (
              <div key={idx} className="rounded-xl border border-border/60 bg-background p-3 text-xs">
                <div className="font-semibold text-foreground">{p.name}</div>
                {p.description && <p className="mt-0.5 text-[11px] text-muted-foreground">{p.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* External Links */}
      {(item.linkedin_url || item.github_url || item.portfolio_url) && (
        <div className="flex flex-wrap gap-2">
          {item.linkedin_url && (
            <a
              href={item.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-border/70 px-3 py-1.5 text-xs font-medium text-[#3B82F6] hover:bg-muted"
            >
              LinkedIn <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {item.github_url && (
            <a
              href={item.github_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-border/70 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {item.portfolio_url && (
            <a
              href={item.portfolio_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-border/70 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              Portfolio <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      <div className="space-y-2.5 pt-1">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={updatingStatus || item.processing_status === "accepted" || item.review_status === "selected"}
            onClick={() => updateCandidateStatus("accepted")}
            className={`rounded-xl ${
              item.processing_status === "accepted" || item.review_status === "selected"
                ? "border-[#10B981] bg-[#10B981] text-white"
                : "border-[#10B981]/35 text-[#10B981] hover:bg-[#10B981]/10"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {item.processing_status === "accepted" || item.review_status === "selected" ? "Accepted" : "Accept"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={updatingStatus || item.processing_status === "rejected" || item.review_status === "rejected"}
            onClick={() => updateCandidateStatus("rejected")}
            className={`rounded-xl ${
              item.processing_status === "rejected" || item.review_status === "rejected"
                ? "border-[#EF4444] bg-[#EF4444] text-white"
                : "border-[#EF4444]/35 text-[#EF4444] hover:bg-[#EF4444]/10"
            }`}
          >
            <XCircle className="h-3.5 w-3.5" />
            {item.processing_status === "rejected" || item.review_status === "rejected" ? "Rejected" : "Reject"}
          </Button>
        </div>
        {item.candidate && (
          <Link to={`/recruiter/candidates/${item.candidate}`} className="block">
            <Button className="w-full rounded-xl bg-foreground text-background hover:opacity-90 dark:bg-white dark:text-black">
              Open Full Candidate Profile <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}
