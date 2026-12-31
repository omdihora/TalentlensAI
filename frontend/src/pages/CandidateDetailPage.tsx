import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Mail,
  Target,
  Star,
  AlertTriangle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, API_BASE_URL } from "@/api/client";
import { Badge, Button, Card, ScoreRing, Skeleton, Textarea } from "@/components/ui/primitives";
import { SkillMatchNetwork } from "@/components/visuals/SkillMatchNetwork";
import { InterviewCopilotCard } from "@/components/InterviewCopilotCard";
import { AtsOptimizerPanel } from "@/components/AtsOptimizerPanel";
import { EmailComposerModal } from "@/components/EmailComposerModal";
import { useAuthStore } from "@/stores/authStore";
import { statusLabel } from "@/lib/utils";

const TABS = [
  "Overview",
  "ATS Optimizer",
  "Interview Copilot",
  "Skill Network",
  "Skills Analysis",
  "Experience",
  "Education",
  "Projects",
  "Matching Breakdown",
  "AI Insights",
  "Recruiter Notes",
  "Activity History",
];

export function CandidateDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [activeTab, setActiveTab] = useState("Overview");
  const [composerOpen, setComposerOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfStatus, setPdfStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [whyOpen, setWhyOpen] = useState(false);

  const query = useQuery({
    queryKey: ["candidate-detail", id],
    queryFn: async () => (await api.get(`/candidates/${id}/`)).data,
    enabled: Boolean(id),
  });

  const cand = query.data;
  const activeMatch = cand?.matches?.[0];

  // Fetch authenticated PDF blob for secure inline preview
  const fetchPdfPreview = () => {
    if (!cand?.resume_id) {
      setPdfStatus("unavailable");
      return;
    }
    setPdfStatus("loading");
    setPdfUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    const token = localStorage.getItem("tl_access_token");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    fetch(`${API_BASE_URL}/resumes/${cand.resume_id}/preview/`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        window.clearTimeout(timer);
        if (blob && blob.size > 0) {
          setPdfUrl(URL.createObjectURL(blob));
          setPdfStatus("ready");
        } else {
          setPdfStatus("unavailable");
        }
      })
      .catch(() => {
        window.clearTimeout(timer);
        setPdfStatus("unavailable");
      });
  };

  useEffect(() => {
    fetchPdfPreview();
    return () => {
      setPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [cand?.resume_id]);

  const updateStatus = async (newStatus: string) => {
    await api.patch(`/candidates/${id}/`, { review_status: newStatus });
    toast.success(`Status updated to ${statusLabel(newStatus)}`);
    qc.invalidateQueries({ queryKey: ["candidate-detail", id] });
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    await api.post(`/candidates/${id}/notes/`, { content: noteText });
    setNoteText("");
    toast.success("Note added");
    qc.invalidateQueries({ queryKey: ["candidate-detail", id] });
  };

  const downloadReport = () => {
    const token = localStorage.getItem("tl_access_token");
    fetch(`${API_BASE_URL}/reports/candidate/${id}/pdf/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `TalentLens_Report_${cand?.full_name || id}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (!cand) {
    return <Card className="p-8 text-center text-sm text-muted-foreground">Candidate not found.</Card>;
  }

  const breakdownChartData = (activeMatch?.breakdowns || [])
    .filter((b: any) => b.included)
    .map((b: any) => ({
      name: b.category.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase()),
      score: b.raw_score ?? 0,
    }));

  return (
    <div className="space-y-6">
      <Link to="/candidates" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Candidates
      </Link>

      {/* Header card */}
      <Card className="p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <ScoreRing score={activeMatch?.overall_score} size={84} />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{cand.full_name}</h1>
              <p className="text-sm text-muted-foreground">
                {cand.email || "Email not provided"} · {cand.phone || "Phone not provided"}
                {cand.location ? ` · ${cand.location}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant={cand.review_status === "shortlisted" ? "success" : "default"}>
                  {statusLabel(cand.review_status)}
                </Badge>
                <Badge variant="muted">{cand.total_experience_years} yrs full-time</Badge>
                {cand.extraction_quality != null && (
                  <Badge variant={cand.extraction_quality >= 60 ? "success" : "warning"}>
                    Extraction quality: {cand.extraction_quality.toFixed(0)}/100
                  </Badge>
                )}
                <Badge variant="info">Mode: {cand.processing_mode}</Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cand.review_status}
              onChange={(e) => updateStatus(e.target.value)}
              className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
            >
              <option value="new">New</option>
              <option value="under_review">Under Review</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="interview_scheduled">Interview Scheduled</option>
              <option value="selected">Selected</option>
              <option value="on_hold">On Hold</option>
              <option value="rejected">Rejected</option>
            </select>
            <Button
              variant={cand.review_status === "shortlisted" ? "secondary" : "primary"}
              size="sm"
              onClick={() => updateStatus("shortlisted")}
            >
              <Star className="h-3.5 w-3.5" /> Shortlist
            </Button>
            {cand.email && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setComposerOpen(true)}
                className="border-[#10B981]/35 text-[#10B981] hover:bg-[#10B981]/10"
              >
                <Mail className="h-3.5 w-3.5" /> Edit & Send Mail
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setWhyOpen(true)} disabled={!activeMatch}>
              Why this score?
            </Button>
            <Button variant="outline" size="sm" onClick={downloadReport}>
              <Download className="h-3.5 w-3.5" /> PDF Report
            </Button>
          </div>
        </div>
      </Card>

      {/* Split screen: PDF left + Tabbed Analysis right */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* PDF Preview */}
        <Card className="xl:col-span-5 overflow-hidden flex flex-col min-h-[600px]">
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <FileText className="h-4 w-4 text-indigo-500" />
              <span className="truncate max-w-[260px]">{cand.resume_filename || "Original Resume"}</span>
            </div>
          </div>
          {pdfStatus === "ready" && pdfUrl ? (
            <iframe src={pdfUrl} title="Resume PDF preview" className="h-[640px] w-full flex-1 bg-muted/20" />
          ) : pdfStatus === "unavailable" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <FileText className="h-10 w-10 text-muted-foreground/60" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Original PDF preview is unavailable
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  This resume file wasn't found in cloud storage (for example, it was uploaded from local storage before deployment). All extracted data is still available.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={fetchPdfPreview}>
                  Retry Preview
                </Button>
                <Button
                  size="sm"
                  onClick={() => setActiveTab("ATS Optimizer")}
                  className="bg-white text-black hover:bg-zinc-200"
                >
                  Open ATS Optimizer
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-xs text-muted-foreground">
              Secure PDF preview loading...
            </div>
          )}
        </Card>

        {/* Tabbed Structured Analysis */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === t
                    ? "bg-indigo-600 text-white"
                    : "bg-muted/70 text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <Card className="p-6 min-h-[540px]">
            {activeTab === "Overview" && (
              <div className="space-y-5">
                {activeMatch && (
                  <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        Matched Job: {activeMatch.job_title} (v{activeMatch.job_version})
                      </span>
                      <Badge variant="default">{activeMatch.score_label}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{activeMatch.explanation?.summary}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground italic">{activeMatch.explanation?.disclaimer}</p>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-bold">Professional Summary</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {cand.summary || "Not provided in resume."}
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-bold">Extracted Skills ({cand.skills.length})</h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {cand.skills.map((s: any) => (
                      <Badge key={s.id} variant={s.is_negated ? "danger" : "success"}>
                        {s.name}
                      </Badge>
                    ))}
                  </div>
                </div>

                {activeMatch && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Matched Required Skills
                      </h4>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeMatch.matched_required_skills.map((s: any) => (
                          <Badge key={s.name} variant="success">{s.name}</Badge>
                        ))}
                        {activeMatch.matched_required_skills.length === 0 && <span className="text-xs text-muted-foreground">None</span>}
                      </div>
                    </div>
                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5" /> Missing Documented Required
                      </h4>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeMatch.missing_required_skills.map((s: any) => (
                          <Badge key={s.name} variant="warning">{s.name}</Badge>
                        ))}
                        {activeMatch.missing_required_skills.length === 0 && <span className="text-xs text-muted-foreground">None missing</span>}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "ATS Optimizer" && (
              <AtsOptimizerPanel
                mode="recruiter"
                initialResumeId={cand.resume_id}
                initialCandidateName={cand.full_name}
                embedded
              />
            )}

            {activeTab === "Skill Network" && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-sm font-bold">Interactive Skill Matching Network</h3>
                  <p className="text-xs text-muted-foreground">
                    Hover any job requirement to highlight connections. Click a node to inspect supporting evidence.
                  </p>
                </div>
                <SkillMatchNetwork
                  matchedRequired={activeMatch?.matched_required_skills || []}
                  missingRequired={activeMatch?.missing_required_skills || []}
                  matchedPreferred={activeMatch?.matched_preferred_skills || []}
                  relatedSkills={activeMatch?.related_skills_to_verify || []}
                  candidateSkills={(cand.skills || []).filter((s: any) => !s.is_negated).map((s: any) => s.name)}
                  onSelectEvidence={(item) =>
                    toast.info(`${item.skill}${item.page ? ` (p.${item.page})` : ""}: ${item.evidence}`)
                  }
                />
              </div>
            )}

            {activeTab === "Skills Analysis" && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold">Skill Evidence & Provenance</h3>
                {cand.skills.map((s: any) => (
                  <div key={s.id} className="rounded-xl border border-border/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{s.name}</span>
                        <Badge variant="muted">{s.category}</Badge>
                        <Badge variant="info">{s.context.replace("_", " ")}</Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">{Math.round(s.confidence * 100)}%</span>
                    </div>
                    {s.evidence?.[0] && (
                      <p className="mt-2 rounded-lg bg-muted/50 p-2 text-xs italic text-muted-foreground">
                        Page {s.evidence[0].page_number}: &ldquo;{s.evidence[0].source_text}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {activeTab === "Experience" && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold">
                  Work Experience ({cand.total_experience_years} yrs full-time · {cand.internship_experience_years} yrs internship)
                </h3>
                {cand.experiences.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No employment history documented.</p>
                ) : (
                  cand.experiences.map((exp: any) => (
                    <div key={exp.id} className="rounded-xl border border-border/70 p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-sm">{exp.title || "Role"}</div>
                          <div className="text-xs text-muted-foreground">{exp.company || "Company not listed"}</div>
                        </div>
                        <div className="text-right">
                          <Badge variant="muted">{statusLabel(exp.employment_type)}</Badge>
                          <div className="mt-1 text-xs text-muted-foreground">{exp.start_date} – {exp.end_date}</div>
                        </div>
                      </div>
                      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                        {(exp.responsibilities || []).map((r: string, i: number) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === "Education" && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold">Education & Certifications</h3>
                {cand.education.map((e: any) => (
                  <div key={e.id} className="rounded-xl border border-border/70 p-4">
                    <div className="font-semibold text-sm">{e.degree} {e.specialization}</div>
                    <div className="text-xs text-muted-foreground">{e.institution || "Institution not specified"} · {e.start_year}–{e.end_year}</div>
                    {e.grade && <Badge variant="success" className="mt-2">{e.grade}</Badge>}
                  </div>
                ))}
                {cand.education.length === 0 && <p className="text-xs text-muted-foreground">No education documented.</p>}
                {cand.certifications.length > 0 && (
                  <div className="pt-3 space-y-2">
                    <h4 className="text-xs font-bold uppercase text-muted-foreground">Certifications</h4>
                    {cand.certifications.map((ct: any) => (
                      <div key={ct.id} className="rounded-lg bg-muted/40 p-3 text-xs">{ct.name} {ct.issuer ? `— ${ct.issuer}` : ""}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "Projects" && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold">Documented Projects</h3>
                {cand.projects.map((p: any) => (
                  <div key={p.id} className="rounded-xl border border-border/70 p-4">
                    <div className="font-semibold text-sm">{p.name}</div>
                    <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(p.technologies || []).map((t: string) => <Badge key={t} variant="muted">{t}</Badge>)}
                    </div>
                  </div>
                ))}
                {cand.projects.length === 0 && <p className="text-xs text-muted-foreground">No projects documented.</p>}
              </div>
            )}

            {activeTab === "Matching Breakdown" && (
              <div className="space-y-5">
                {!activeMatch ? (
                  <p className="text-xs text-muted-foreground">Match this candidate against a job description to view category breakdowns.</p>
                ) : (
                  <>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={breakdownChartData}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2">
                      {activeMatch.breakdowns.map((b: any) => (
                        <div key={b.category} className="flex items-center justify-between rounded-lg border border-border/60 px-3.5 py-2.5 text-xs">
                          <span className="font-medium capitalize">{b.category.replace(/_/g, " ")}</span>
                          <div className="flex gap-4">
                            <span className="text-muted-foreground">Weight: {b.normalized_weight}%</span>
                            <span className="font-bold">{b.raw_score != null ? `${b.raw_score}%` : "Excluded"}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "AI Insights" && (
              <div className="space-y-4">
                {!activeMatch?.ai_insights ? (
                  <p className="text-xs text-muted-foreground">Run matching against a job description to generate grounded insights and interview questions.</p>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-indigo-500" />
                      <h3 className="text-sm font-bold">Evidence-Grounded Insights</h3>
                      <Badge variant="info">{activeMatch.ai_insights.processing_mode}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{activeMatch.ai_insights.professional_summary}</p>
                    <div>
                      <h4 className="text-xs font-bold uppercase text-emerald-600">Documented Strengths</h4>
                      <ul className="mt-1.5 list-disc pl-4 text-xs space-y-1">
                        {(activeMatch.ai_insights.documented_strengths || []).map((s: string, i: number) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase text-amber-600">Missing Documented Competencies</h4>
                      <ul className="mt-1.5 list-disc pl-4 text-xs space-y-1">
                        {(activeMatch.ai_insights.missing_competencies || []).map((s: string, i: number) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase text-indigo-600">Suggested Technical Interview Questions</h4>
                      <ol className="mt-1.5 list-decimal pl-4 text-xs space-y-1.5">
                        {(activeMatch.ai_insights.suggested_interview_questions || []).map((q: string, i: number) => <li key={i}>{q}</li>)}
                      </ol>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "Interview Copilot" && (
              <InterviewCopilotCard candidate={cand} activeMatch={activeMatch} />
            )}

            {activeTab === "Recruiter Notes" && (
              <div className="space-y-4">
                <Textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add an internal recruiter note..."
                />
                <Button size="sm" onClick={addNote}>Save Note</Button>
                <div className="space-y-2.5 pt-2">
                  {(cand.notes || []).map((n: any) => (
                    <div key={n.id} className="rounded-xl border border-border/70 p-3.5 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{n.author_name}</span>
                        <span className="text-muted-foreground">{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      <p className="mt-1.5 text-muted-foreground">{n.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "Activity History" && (
              <div className="space-y-2.5">
                {(cand.status_history || []).map((h: any) => (
                  <div key={h.id} className="flex items-center justify-between rounded-lg border border-border/70 px-3.5 py-2.5 text-xs">
                    <span>
                      <strong>{h.changed_by_name}</strong> changed status from{" "}
                      <Badge variant="muted">{statusLabel(h.old_status || "new")}</Badge> to{" "}
                      <Badge variant="default">{statusLabel(h.new_status)}</Badge>
                    </span>
                    <span className="text-muted-foreground">{new Date(h.created_at).toLocaleString()}</span>
                  </div>
                ))}
                {(!cand.status_history || cand.status_history.length === 0) && (
                  <p className="text-xs text-muted-foreground">No status changes recorded yet.</p>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
      {/* "Why this score?" Mathematical Transparency Modal */}
      {whyOpen && activeMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#08090E]/65 backdrop-blur-sm" onClick={() => setWhyOpen(false)} />
          <Card className="glass-surface relative z-10 w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold">Why this score? ({activeMatch.overall_score ?? "Review"}%)</h2>
                <p className="text-xs text-muted-foreground">{activeMatch.job_title} (v{activeMatch.job_version}) · Engine v{activeMatch.engine_version}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setWhyOpen(false)}>Close</Button>
            </div>

            {activeMatch.explanation?.math_formula && (
              <div className="rounded-2xl border border-[#7657FF]/30 bg-[#7657FF]/5 p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#7657FF] dark:text-[#22D3EE]">Exact Formula</p>
                <p className="mt-1 font-mono text-xs break-words">{activeMatch.explanation.math_formula}</p>
              </div>
            )}

            <div className="space-y-2">
              {(activeMatch.breakdowns || []).map((b: any) => (
                <div key={b.category} className="flex items-center justify-between rounded-xl border border-border/60 px-4 py-2.5 text-xs">
                  <span className="font-semibold capitalize">{b.category.replace(/_/g, " ")}</span>
                  <div className="flex gap-4 font-mono">
                    <span className="text-muted-foreground">Raw: {b.raw_score != null ? `${b.raw_score}%` : "Excluded"}</span>
                    <span className="text-muted-foreground">Weight: {b.normalized_weight}%</span>
                    <span className="font-bold text-[#7657FF] dark:text-[#22D3EE]">+{b.weighted_contribution}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-muted/40 p-3 text-[11px] text-muted-foreground">
              {activeMatch.explanation?.disclaimer || "Scores measure documented requirement alignment only and never replace human judgement."}
            </div>
          </Card>
        </div>
      )}

      <EmailComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        initialRecipients={
          cand.email
            ? [
                {
                  id: cand.id,
                  name: cand.full_name,
                  email: cand.email,
                  role: activeMatch?.job_title || "the open role",
                },
              ]
            : []
        }
        defaultTemplate={cand.review_status === "rejected" ? "rejection" : "interview"}
        companyName={user?.organization_name || "TalentLens AI"}
      />
    </div>
  );
}
