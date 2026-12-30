import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Activity,
  Building2,
  Cpu,
  Database,
  Download,
  FileText,
  Mail,
  Search,
  Server,
  Shield,
  Users,
} from "lucide-react";
import { api, API_BASE_URL } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";
import { CountUp } from "@/components/effects/MotionPrimitives";
import { Badge, Button, Card } from "@/components/ui/primitives";

const ADMIN_TABS = ["Command Overview", "Email Directory", "Users", "Organizations", "Processing Queue", "System Health", "Skill Taxonomy", "Audit Logs"];

function LiveArchitectureMap({ health }: { health: any }) {
  const nodes = [
    { label: "React Frontend", sub: "Vite + R3F", ok: true, x: 86, y: 120 },
    { label: "Django REST API", sub: "JWT + DRF", ok: true, x: 295, y: 120 },
    { label: "Database", sub: health?.db_engine || "postgresql", ok: health?.database === "connected", x: 525, y: 50 },
    { label: "AI / NLP Engine", sub: health?.embedding_model || "TF-IDF", ok: true, x: 525, y: 120 },
    { label: "Gemini API", sub: health?.gemini_enabled ? "Active" : "Local Fallback", ok: health?.gemini_enabled, warn: !health?.gemini_enabled, x: 525, y: 190 },
    { label: "Private Storage", sub: health?.storage_backend || "local", ok: true, x: 745, y: 120 },
  ];

  const links: [number, number][] = [
    [0, 1], [1, 2], [1, 3], [1, 4], [3, 5],
  ];

  const boxW = 158;
  const halfW = boxW / 2;

  return (
    <div className="rounded-3xl border border-border/80 bg-[#0A0A0A] p-5 text-[#F8FAFC] overflow-x-auto">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
          Live Service Architecture
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#10B981]">
          <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" /> Real Backend Health
        </span>
      </div>
      <svg viewBox="0 0 845 240" className="w-full min-w-[700px] h-auto">
        {links.map(([a, b], i) => {
          const n1 = nodes[a];
          const n2 = nodes[b];
          return (
            <g key={i}>
              <line x1={n1.x + halfW} y1={n1.y} x2={n2.x - halfW} y2={n2.y} stroke="#262626" strokeWidth="2" />
              <motion.line
                x1={n1.x + halfW}
                y1={n1.y}
                x2={n2.x - halfW}
                y2={n2.y}
                stroke="#10B981"
                strokeWidth="1.5"
                strokeDasharray="6 10"
                animate={{ strokeDashoffset: [32, 0] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
              />
            </g>
          );
        })}
        {nodes.map((n) => (
          <g key={n.label} transform={`translate(${n.x - halfW}, ${n.y - 24})`}>
            <rect
              width={boxW}
              height="48"
              rx="12"
              fill="#141414"
              stroke={n.warn ? "#F59E0B" : n.ok ? "rgba(255,255,255,0.22)" : "#F43F5E"}
              strokeWidth="1.2"
            />
            <circle cx="15" cy="18" r="3.8" fill={n.warn ? "#F59E0B" : n.ok ? "#10B981" : "#F43F5E"} />
            <text x="26" y="21" fill="#F8FAFC" fontSize="10.5" fontWeight="700">{n.label}</text>
            <text x="15" y="36" fill="#A3A3A3" fontSize="9" fontFamily="monospace">{n.sub}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function AdminDashboardPage() {
  const qc = useQueryClient();
  const currentUser = useAuthStore((st) => st.user);
  const [tab, setTab] = useState("Command Overview");
  const [emailSource, setEmailSource] = useState("all");
  const [emailSearch, setEmailSearch] = useState("");
  const [skillSearch, setSkillSearch] = useState("");

  const statsQ = useQuery({ queryKey: ["admin-stats"], queryFn: async () => (await api.get("/admin/statistics/")).data });
  const emailsQ = useQuery({
    queryKey: ["admin-emails", emailSource],
    queryFn: async () => (await api.get(`/admin/emails/?source=${emailSource}`)).data,
  });
  const usersQ = useQuery({ queryKey: ["admin-users"], queryFn: async () => (await api.get("/admin/users/")).data });
  const orgsQ = useQuery({ queryKey: ["admin-orgs"], queryFn: async () => (await api.get("/admin/organizations/")).data });
  const procQ = useQuery({ queryKey: ["admin-proc"], queryFn: async () => (await api.get("/admin/processing/")).data });
  const healthQ = useQuery({ queryKey: ["admin-health"], queryFn: async () => (await api.get("/admin/system-health/")).data });
  const skillsQ = useQuery({ queryKey: ["admin-skills"], queryFn: async () => (await api.get("/admin/skills/")).data });
  const auditQ = useQuery({ queryKey: ["admin-audit"], queryFn: async () => (await api.get("/admin/audit-logs/")).data });

  const toggleActive = async (u: any) => {
    await api.patch(`/admin/users/${u.id}/`, { is_active: !u.is_active });
    toast.success(`Updated ${u.email}`);
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  };

  const s = statsQ.data;
  const h = healthQ.data;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#252735] bg-[#0B0C14] p-6 text-[#F8FAFC]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7657FF] to-[#22D3EE]">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">Admin Command Center</h1>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                System Telemetry · Governance · Real-Time Health Checks
              </p>
            </div>
          </div>
          <Badge variant="success">RBAC Enforced</Badge>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {ADMIN_TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              tab === t
                ? "bg-gradient-to-r from-[#7657FF] to-[#22D3EE] text-white shadow-md"
                : "bg-card border border-border/70 text-muted-foreground hover:text-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Command Overview" && (
        <div className="space-y-6">
          <LiveArchitectureMap health={h} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Users", val: s?.total_users ?? 0, icon: Users },
              { label: "Organizations", val: s?.total_organizations ?? 0, icon: Building2 },
              { label: "Total Resumes", val: s?.total_resumes ?? 0, icon: FileText },
              { label: "Candidates", val: s?.total_candidates ?? 0, icon: Users },
              { label: "Completed Analyses", val: s?.completed_analyses ?? 0, icon: Activity },
              { label: "Storage (MB)", val: s?.storage_usage_mb ?? 0, dec: 2, icon: Database },
              { label: "Avg Proc (ms)", val: s?.avg_processing_ms ?? 0, icon: Cpu },
              { label: "Active Queue", val: s?.queue_size ?? 0, icon: Server },
            ].map((c) => (
              <Card key={c.label} className="glass-surface p-5 flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{c.label}</p>
                  <p className="mt-1 font-display text-2xl font-extrabold">
                    <CountUp value={Number(c.val)} decimals={c.dec || 0} />
                  </p>
                </div>
                <c.icon className="h-5 w-5 text-[#7657FF] dark:text-[#22D3EE]" />
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "Email Directory" && (
        <Card className="glass-surface overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: "all", label: "All Emails" },
                { id: "registered_account", label: "Registered Users" },
                { id: "resume_extracted", label: "From Resumes" },
                { id: "inbox_sender", label: "From Inbox" },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setEmailSource(s.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    emailSource === s.id
                      ? "bg-foreground text-background dark:bg-white dark:text-black"
                      : "border border-border/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={emailSearch}
                  onChange={(e) => setEmailSearch(e.target.value)}
                  placeholder="Search email or name..."
                  className="h-9 w-52 rounded-xl border border-border/70 bg-background pl-8 pr-3 text-xs outline-none focus:border-foreground/40"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-xl"
                onClick={() => {
                  const token = localStorage.getItem("tl_access_token");
                  fetch(`${API_BASE_URL}/admin/emails/?source=${emailSource}&format=csv`, {
                    headers: { Authorization: `Bearer ${token}` },
                  })
                    .then((r) => r.blob())
                    .then((blob) => {
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "TalentLens_All_Emails.csv";
                      a.click();
                      URL.revokeObjectURL(url);
                    });
                }}
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/30 font-mono text-[10px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Email Address</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Sources</th>
                  <th className="px-5 py-3">Role / Status</th>
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-5 py-3 text-right">Date Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {((emailsQ.data?.emails || []) as any[])
                  .filter((e) => {
                    const q = emailSearch.trim().toLowerCase();
                    if (!q) return true;
                    return e.email.toLowerCase().includes(q) || (e.name || "").toLowerCase().includes(q);
                  })
                  .map((e) => (
                    <tr key={e.email} className="hover:bg-accent/25">
                      <td className="px-5 py-3 font-mono font-semibold text-foreground">
                        <Mail className="mr-2 inline h-3.5 w-3.5 text-muted-foreground" />
                        {e.email}
                      </td>
                      <td className="px-5 py-3">{e.name}</td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(e.sources || []).map((src: string) => (
                            <Badge
                              key={src}
                              variant={
                                src === "registered_account"
                                  ? "info"
                                  : src === "resume_extracted"
                                    ? "success"
                                    : "muted"
                              }
                            >
                              {src.replace("_", " ")}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3 capitalize text-xs font-medium">
                        {e.status === "full_time"
                          ? "Applicant (Full-Time)"
                          : e.status === "internship"
                            ? "Applicant (Internship)"
                            : String(e.status || "—").replace(/_/g, " ")}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">{e.org}</td>
                      <td className="px-5 py-3 text-right font-mono text-muted-foreground">
                        {e.created_at ? new Date(e.created_at).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "Users" && (
        <Card className="glass-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/30 font-mono text-[10px] uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Organization</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {(usersQ.data || []).map((u: any) => {
                const isSelf = currentUser?.email?.toLowerCase() === u.email?.toLowerCase();
                return (
                <tr key={u.id}>
                  <td className="px-5 py-3">
                    <div className="font-semibold">
                      {u.full_name}{" "}
                      {isSelf && <Badge variant="info">You</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="px-5 py-3"><Badge variant={u.role === "admin" ? "info" : "muted"}>{u.role}</Badge></td>
                  <td className="px-5 py-3 text-xs">{u.organization_name || "—"}</td>
                  <td className="px-5 py-3"><Badge variant={u.is_active ? "success" : "danger"}>{u.is_active ? "Active" : "Disabled"}</Badge></td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isSelf}
                      title={isSelf ? "You cannot disable your own admin account" : undefined}
                      onClick={() => toggleActive(u)}
                    >
                      {u.is_active ? "Disable" : "Activate"}
                    </Button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Organizations" && (
        <Card className="glass-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/30 font-mono text-[10px] uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Organization</th>
                <th className="px-5 py-3">Users</th>
                <th className="px-5 py-3">Resumes</th>
                <th className="px-5 py-3">Candidates</th>
                <th className="px-5 py-3">Limits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {(orgsQ.data || []).map((o: any) => (
                <tr key={o.id}>
                  <td className="px-5 py-3 font-semibold">{o.name}</td>
                  <td className="px-5 py-3 font-mono text-xs">{o.users_count}</td>
                  <td className="px-5 py-3 font-mono text-xs">{o.resumes_count}</td>
                  <td className="px-5 py-3 font-mono text-xs">{o.candidates_count}</td>
                  <td className="px-5 py-3 font-mono text-xs">{o.max_upload_size_mb}MB / {o.max_batch_size} batch</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Processing Queue" && (
        <Card className="glass-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/30 font-mono text-[10px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">File</th>
                <th className="px-4 py-3">Org</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {(procQ.data || []).map((p: any) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-medium">{p.filename}</td>
                  <td className="px-4 py-2.5">{p.organization}</td>
                  <td className="px-4 py-2.5 font-mono">{p.stage_number}/10 · {p.current_stage}</td>
                  <td className="px-4 py-2.5"><Badge variant={p.status === "completed" ? "success" : p.status === "failed" ? "danger" : "warning"}>{p.status}</Badge></td>
                  <td className="px-4 py-2.5 font-mono">
                    {p.duration_ms ? `${(p.duration_ms / 1000).toFixed(1)} s` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "System Health" && h && (
        <Card className="glass-surface grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {Object.entries(h).map(([k, v]) => {
            const sv = String(v);
            const isBad = sv === "false" || sv === "not_installed" || sv === "not_configured";
            const isGood = sv === "true" || sv === "connected" || sv === "ok";
            return (
              <div
                key={k}
                className={`rounded-2xl border p-4 ${
                  isBad
                    ? "border-amber-500/40 bg-amber-500/5"
                    : isGood
                      ? "border-[#10B981]/35 bg-[#10B981]/5"
                      : "border-border/70 bg-background/50"
                }`}
              >
                <div className="font-mono text-[10px] uppercase text-muted-foreground">{k.replace(/_/g, " ")}</div>
                <div
                  className={`mt-1 font-display text-sm font-bold capitalize ${
                    isBad ? "text-amber-500" : isGood ? "text-[#10B981]" : "text-foreground"
                  }`}
                >
                  {sv.replace(/_/g, " ")}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {tab === "Skill Taxonomy" && (
        <Card className="glass-surface space-y-4 p-6">
          <div className="relative max-w-xs">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={skillSearch}
              onChange={(e) => setSkillSearch(e.target.value)}
              placeholder="Search 144+ skills..."
              className="h-9 w-full rounded-xl border border-border/70 bg-background pl-8 pr-3 text-xs outline-none focus:border-foreground/40"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(skillsQ.data || [])
              .filter((sk: any) => !skillSearch.trim() || sk.name.toLowerCase().includes(skillSearch.toLowerCase()) || sk.category.toLowerCase().includes(skillSearch.toLowerCase()))
              .map((sk: any) => (
                <Badge key={sk.id} variant="muted">
                  {sk.name} · {String(sk.category || "").replace(/_/g, " / ").toUpperCase()}
                </Badge>
              ))}
          </div>
        </Card>
      )}

      {tab === "Audit Logs" && (
        <Card className="glass-surface divide-y divide-border/50">
          {(auditQ.data || []).map((l: any) => (
            <div key={l.id} className="flex justify-between px-5 py-3 text-xs">
              <span><strong>{l.actor}</strong> — {l.action} ({l.resource_type})</span>
              <span className="font-mono text-muted-foreground">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))}
          {(!auditQ.data || auditQ.data.length === 0) && (
            <div className="p-8 text-center text-xs text-muted-foreground">No audit events recorded yet.</div>
          )}
        </Card>
      )}
    </div>
  );
}
