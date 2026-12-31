import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  DndContext,
  DragEndEvent,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import { Download, Kanban, LayoutGrid, List, Mail, Search, Send, Star, Trash2, Users, XCircle } from "lucide-react";
import { api, API_BASE_URL } from "@/api/client";
import { EmailComposerModal, type EmailRecipient } from "@/components/EmailComposerModal";
import { Badge, Button, Card, EmptyState, Input, ScoreRing } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/authStore";
import { formatScore, statusLabel } from "@/lib/utils";
import type { CandidateListItem } from "@/types";

const KANBAN_COLUMNS = [
  { key: "new", title: "New" },
  { key: "under_review", title: "Under Review" },
  { key: "shortlisted", title: "Shortlisted" },
  { key: "interview_scheduled", title: "Interview" },
  { key: "selected", title: "Selected" },
  { key: "rejected", title: "Rejected" },
];

function KanbanCard({ c }: { c: CandidateListItem }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: c.id,
    data: { status: c.review_status, name: c.full_name },
  });
  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.55 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className="cursor-grab active:cursor-grabbing rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm hover:border-[#7657FF]/45 transition-colors"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            to={`/candidates/${c.id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-xs font-bold hover:text-[#7657FF] truncate block"
          >
            {c.full_name}
          </Link>
          <p className="font-mono text-[10px] text-muted-foreground">{c.total_experience_years} yrs exp</p>
        </div>
        {c.best_match && <ScoreRing score={c.best_match.overall_score} size={36} strokeWidth={3.5} />}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1">
        {c.skills.slice(0, 3).map((s) => (
          <span key={s} className="rounded-full bg-muted px-2 py-0.5 font-mono text-[9px] text-muted-foreground">
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}

function KanbanColumn({ col, items }: { col: { key: string; title: string }; items: CandidateListItem[] }) {
  const { isOver, setNodeRef } = useDroppable({ id: col.key });
  return (
    <div
      ref={setNodeRef}
      className={`min-w-[235px] flex-1 rounded-3xl border p-3 transition-colors ${
        isOver
          ? "border-[#7657FF] bg-[#7657FF]/10"
          : "border-border/60 bg-muted/30"
      }`}
    >
      <div className="mb-3 flex items-center justify-between px-2">
        <span className="font-display text-xs font-bold">{col.title}</span>
        <span className="rounded-full bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          {items.length}
        </span>
      </div>
      <div className="space-y-2.5 min-h-[200px]">
        {items.map((c) => <KanbanCard key={c.id} c={c} />)}
      </div>
    </div>
  );
}

export function CandidatesPage({ shortlistedOnly = false }: { shortlistedOnly?: boolean }) {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(shortlistedOnly ? "shortlisted" : "");
  const [viewMode, setViewMode] = useState<"table" | "grid" | "kanban">(shortlistedOnly ? "grid" : "table");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerRecipients, setComposerRecipients] = useState<EmailRecipient[]>([]);
  const [composerTemplate, setComposerTemplate] = useState("interview");
  const [sendingMailId, setSendingMailId] = useState<string | null>(null);

  const sendDirectMail = async (c: CandidateListItem) => {
    setSendingMailId(c.id);
    try {
      const { data } = await api.post(`/candidates/${c.id}/send-interview-mail/`, {
        role_title: c.best_match?.job_title || "the open role",
      });
      toast.success(`Mail sent directly to ${data.email} (via ${data.provider})!`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Could not send email.");
    } finally {
      setSendingMailId(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openComposerFor = (candidates: CandidateListItem[], tpl = "interview") => {
    const recs = candidates
      .filter((c) => c.email && c.email.includes("@"))
      .map((c) => ({
        id: c.id,
        name: c.full_name,
        email: c.email,
        role: c.best_match?.job_title || "the open role",
      }));
    setComposerRecipients(recs);
    setComposerTemplate(tpl);
    setComposerOpen(true);
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const query = useQuery({
    queryKey: ["candidates", search, statusFilter, shortlistedOnly],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const effStatus = shortlistedOnly ? "shortlisted" : statusFilter;
      if (effStatus) params.set("status", effStatus);
      return (await api.get<CandidateListItem[]>(`/candidates/?${params.toString()}`)).data;
    },
  });

  const list = query.data || [];

  const updateCandidateStatus = async (id: string, nextStatus: string, prevStatus?: string) => {
    try {
      await api.patch(`/candidates/${id}/`, { review_status: nextStatus });
      qc.invalidateQueries({ queryKey: ["candidates"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      toast.success(
        nextStatus === "rejected"
          ? "Candidate rejected & rejection email sent!"
          : nextStatus === "shortlisted" || nextStatus === "selected"
            ? `Moved to ${statusLabel(nextStatus)} & interview invite sent!`
            : `Moved to ${statusLabel(nextStatus)}`,
        prevStatus
          ? {
              action: {
                label: "Undo",
                onClick: async () => {
                  await api.patch(`/candidates/${id}/`, { review_status: prevStatus });
                  qc.invalidateQueries({ queryKey: ["candidates"] });
                },
              },
            }
          : undefined,
      );
    } catch {
      toast.error("Failed to update status — rolled back.");
    }
  };

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over) return;
    const newStatus = String(over.id);
    const oldStatus = active.data.current?.status;
    if (oldStatus && newStatus !== oldStatus) {
      updateCandidateStatus(String(active.id), newStatus, oldStatus);
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/candidates/${id}/`);
    toast.success("Candidate removed");
    qc.invalidateQueries({ queryKey: ["candidates"] });
  };

  const exportCsv = () => {
    const token = localStorage.getItem("tl_access_token");
    fetch(`${API_BASE_URL}/reports/candidates/csv/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "TalentLens_Candidates.csv";
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            {shortlistedOnly ? "Shortlisted Candidates" : "Candidates Pipeline"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {list.length} candidate{list.length === 1 ? "" : "s"} · Switch between Table, Card, and Drag-and-Drop Kanban views.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={selectedIds.length > 0 ? "primary" : "outline"}
            onClick={() =>
              openComposerFor(
                selectedIds.length > 0 ? list.filter((c) => selectedIds.includes(c.id)) : [],
                shortlistedOnly ? "interview" : "followup"
              )
            }
            className="gap-1.5 rounded-xl"
          >
            <Mail className="h-3.5 w-3.5" />
            {selectedIds.length > 0 ? `Send Mail (${selectedIds.length})` : "Compose Mail"}
          </Button>
          {shortlistedOnly && list.length > 0 && (
            <Button
              size="sm"
              onClick={() => openComposerFor(list, "interview")}
              className="rounded-xl bg-[#10B981] text-white hover:bg-[#059669]"
            >
              <Send className="h-3.5 w-3.5" />
              Edit & Mail All Shortlisted
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <div className="flex rounded-xl border border-border bg-card p-1">
            {[
              { id: "table", icon: List, title: "Table View" },
              { id: "grid", icon: LayoutGrid, title: "Card View" },
              { id: "kanban", icon: Kanban, title: "Kanban Pipeline" },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setViewMode(m.id as any)}
                title={m.title}
                className={`rounded-lg p-1.5 transition-colors ${
                  viewMode === m.id ? "bg-[#7657FF] text-white" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <m.icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row glass-surface">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by candidate name, email, or skill..."
            className="pl-9 rounded-xl"
          />
        </div>
        {!shortlistedOnly && viewMode !== "kanban" && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="">All Statuses</option>
            {KANBAN_COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.title}</option>)}
            <option value="on_hold">On Hold</option>
          </select>
        )}
      </Card>

      {list.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No candidates yet"
          description="Upload PDF resumes to populate your recruitment pipeline."
          action={<Link to="/upload"><Button size="sm">Upload Resumes</Button></Link>}
        />
      ) : viewMode === "kanban" ? (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-4">
            {KANBAN_COLUMNS.map((col) => (
              <KanbanColumn
                key={col.key}
                col={col}
                items={list.filter((c) => c.review_status === col.key)}
              />
            ))}
          </div>
        </DndContext>
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <Card key={c.id} className="glass-surface p-5 flex flex-col justify-between gap-4 hover:border-[#7657FF]/45 transition-all">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(c.id)}
                    onChange={() => toggleSelect(c.id)}
                    aria-label={`Select ${c.full_name}`}
                    className="mt-1 h-4 w-4 shrink-0 rounded accent-indigo-500"
                  />
                  <div className="min-w-0">
                    <Link to={`/candidates/${c.id}`} className="font-display text-base font-bold hover:text-[#7657FF] truncate block">
                      {c.full_name}
                    </Link>
                    <p className="text-xs text-muted-foreground truncate">{c.email || "Not provided"}</p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">{c.total_experience_years}y · {c.top_education}</p>
                  </div>
                </div>
                {c.best_match && <ScoreRing score={c.best_match.overall_score} size={56} strokeWidth={5} />}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {c.skills.slice(0, 5).map((s) => <Badge key={s} variant="muted">{s}</Badge>)}
              </div>
              <div className="flex items-center justify-between border-t border-border/50 pt-3">
                <Badge variant={c.review_status === "shortlisted" ? "success" : "default"}>
                  {statusLabel(c.review_status)}
                </Badge>
                <div className="flex flex-wrap items-center gap-1.5">
                  {c.email && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openComposerFor([c], c.review_status === "rejected" ? "rejection" : "interview")}
                        className="h-8 rounded-lg border-indigo-500/35 bg-indigo-500/10 px-2.5 text-[11px] font-semibold text-indigo-400 hover:bg-indigo-500 hover:text-white"
                        title="Edit subject & message before sending"
                      >
                        <Mail className="h-3.5 w-3.5" /> Edit Mail
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={sendingMailId === c.id}
                        onClick={() => sendDirectMail(c)}
                        className="h-8 rounded-lg border-[#10B981]/35 bg-[#10B981]/10 px-2.5 text-[11px] font-semibold text-[#10B981] hover:bg-[#10B981] hover:text-white"
                        title="Send interview invite directly in one click"
                      >
                        <Send className="h-3.5 w-3.5" /> {sendingMailId === c.id ? "Sending..." : "Send Mail"}
                      </Button>
                    </>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={c.review_status === "rejected"}
                    onClick={() => updateCandidateStatus(c.id, "rejected", c.review_status)}
                    className={`h-8 rounded-lg px-2.5 text-[11px] font-semibold ${
                      c.review_status === "rejected"
                        ? "border-[#EF4444] bg-[#EF4444] text-white"
                        : "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444] hover:text-white"
                    }`}
                    title="Reject & send rejection email"
                  >
                    <XCircle className="h-3.5 w-3.5" /> {c.review_status === "rejected" ? "Rejected" : "Reject"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => updateCandidateStatus(c.id, c.review_status === "shortlisted" ? "under_review" : "shortlisted", c.review_status)}
                  >
                    <Star className={`h-4 w-4 ${c.review_status === "shortlisted" ? "fill-amber-400 text-amber-400" : ""}`} />
                  </Button>
                  <Link to={`/candidates/${c.id}`}><Button variant="outline" size="sm" className="h-8 rounded-lg px-2.5 text-[11px]">Open</Button></Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="glass-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/30 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={list.length > 0 && selectedIds.length === list.length}
                      onChange={(e) => setSelectedIds(e.target.checked ? list.map((x) => x.id) : [])}
                      aria-label="Select all candidates"
                      className="h-4 w-4 rounded accent-indigo-500"
                    />
                  </th>
                  <th className="px-5 py-3">Candidate</th>
                  <th className="px-5 py-3">Exp</th>
                  <th className="px-5 py-3">Skills</th>
                  <th className="px-5 py-3">Best Match</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {list.map((c) => (
                  <tr key={c.id} className="hover:bg-accent/25 transition-colors">
                    <td className="px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleSelect(c.id)}
                        aria-label={`Select ${c.full_name}`}
                        className="h-4 w-4 rounded accent-indigo-500"
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <Link to={`/candidates/${c.id}`} className="font-semibold hover:text-[#7657FF]">{c.full_name}</Link>
                      <div className="text-xs text-muted-foreground">{c.email || "Not provided"}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">{c.total_experience_years}y</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {c.skills.slice(0, 4).map((s) => <Badge key={s} variant="muted">{s}</Badge>)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold">
                      {c.best_match ? formatScore(c.best_match.overall_score) : "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={c.review_status === "shortlisted" ? "success" : "default"}>
                        {statusLabel(c.review_status)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                        {c.email && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openComposerFor([c], c.review_status === "rejected" ? "rejection" : "interview")}
                              className="h-8 rounded-lg border-indigo-500/35 bg-indigo-500/10 px-2.5 text-[11px] font-semibold text-indigo-400 hover:bg-indigo-500 hover:text-white"
                              title="Edit subject & message before sending"
                            >
                              <Mail className="h-3.5 w-3.5" /> Edit Mail
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={sendingMailId === c.id}
                              onClick={() => sendDirectMail(c)}
                              className="h-8 rounded-lg border-[#10B981]/35 bg-[#10B981]/10 px-2.5 text-[11px] font-semibold text-[#10B981] hover:bg-[#10B981] hover:text-white"
                              title="Send interview invite directly in one click"
                            >
                              <Send className="h-3.5 w-3.5" /> {sendingMailId === c.id ? "Sending..." : "Send Mail"}
                            </Button>
                          </>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={c.review_status === "rejected"}
                          onClick={() => updateCandidateStatus(c.id, "rejected", c.review_status)}
                          className={`h-8 rounded-lg px-2.5 text-[11px] font-semibold ${
                            c.review_status === "rejected"
                              ? "border-[#EF4444] bg-[#EF4444] text-white"
                              : "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444] hover:text-white"
                          }`}
                          title="Reject & send rejection email"
                        >
                          <XCircle className="h-3.5 w-3.5" /> {c.review_status === "rejected" ? "Rejected" : "Reject"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => updateCandidateStatus(c.id, c.review_status === "shortlisted" ? "under_review" : "shortlisted", c.review_status)}
                        >
                          <Star className={`h-4 w-4 ${c.review_status === "shortlisted" ? "fill-amber-400 text-amber-400" : ""}`} />
                        </Button>
                        <Link to={`/candidates/${c.id}`}><Button variant="outline" size="sm" className="h-8 rounded-lg px-2.5 text-[11px]">View</Button></Link>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(c.id)}>
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <EmailComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        initialRecipients={composerRecipients}
        defaultTemplate={composerTemplate}
        companyName="Infinite Softtech"
        onSent={() => setSelectedIds([])}
      />
    </div>
  );
}
