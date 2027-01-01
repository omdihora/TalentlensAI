import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileCheck2,
  FileText,
  Gauge,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Target,
  TrendingUp,
  Upload,
  Wand2,
} from "lucide-react";
import { api, API_BASE_URL } from "@/api/client";
import { Badge, Button, Card, ScoreRing, Textarea } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface CategoryScore {
  key: string;
  label: string;
  score: number;
  max_score: number;
  status: "good" | "warn" | "bad";
}

interface MistakeItem {
  severity: "critical" | "high" | "medium" | "low";
  category: string;
  title: string;
  issue: string;
  why_it_matters?: string;
  found_example?: string;
  after_example?: string;
  score_impact?: number;
  fix: string;
}

interface ImprovementItem {
  priority: string;
  category: string;
  action: string;
  impact_points: number;
}

interface AtsAudit {
  overall_score: number;
  grade: string;
  ats_pass_status: string;
  category_scores: CategoryScore[];
  mistakes: MistakeItem[];
  improvements: ImprovementItem[];
  keyword_analysis: {
    has_job_description: boolean;
    target_keywords: string[];
    matched_keywords: string[];
    missing_keywords: string[];
    match_rate: number;
  };
  stats: {
    word_count: number;
    bullet_count: number;
    quantified_bullets: number;
    strong_verb_count: number;
    weak_phrase_count: number;
    section_count: number;
  };
}

interface ImprovedResumeData {
  full_name?: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedin_url?: string;
  github_url?: string;
  portfolio_url?: string;
  summary?: string;
  skills_grouped?: Record<string, string[]>;
  experience?: {
    title?: string;
    company?: string;
    start_date?: string;
    end_date?: string;
    bullets?: string[];
  }[];
  projects?: {
    name?: string;
    technologies?: string[];
    bullets?: string[];
  }[];
  education?: {
    degree?: string;
    specialization?: string;
    institution?: string;
    year?: string;
    grade?: string;
  }[];
  certifications?: ({ name?: string; issuer?: string; year?: string } | string)[];
  languages?: string[];
  skills_to_confirm?: string[];
}

interface OptimizeResult {
  engine_used: string;
  filename?: string;
  target_job_title?: string;
  before_audit: AtsAudit;
  after_audit: AtsAudit;
  score_delta: number;
  improved_resume: ImprovedResumeData;
  improved_resume_text: string;
  changes_made: string[];
}

const SEVERITY_STYLES: Record<string, { badge: string; border: string; icon: string }> = {
  critical: {
    badge: "bg-rose-500/15 text-rose-400 border border-rose-500/30",
    border: "border-l-4 border-l-rose-500",
    icon: "text-rose-400",
  },
  high: {
    badge: "bg-amber-500/15 text-amber-400 border border-amber-500/30",
    border: "border-l-4 border-l-amber-500",
    icon: "text-amber-400",
  },
  medium: {
    badge: "bg-sky-500/15 text-sky-400 border border-sky-500/30",
    border: "border-l-4 border-l-sky-500",
    icon: "text-sky-400",
  },
  low: {
    badge: "bg-zinc-500/15 text-[#475467] border border-zinc-500/30",
    border: "border-l-4 border-l-zinc-500",
    icon: "text-[#667085]",
  },
};

export function AtsOptimizerPanel({
  mode = "recruiter",
  initialResumeId,
  initialCandidateName,
  embedded = false,
  autoAnalyze = false,
}: {
  mode?: "recruiter" | "candidate";
  initialResumeId?: string;
  initialCandidateName?: string;
  embedded?: boolean;
  autoAnalyze?: boolean;
}) {
  const autoRanRef = useRef<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [inputMode, setInputMode] = useState<"file" | "text" | "stored">(
    initialResumeId ? "stored" : "file"
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [rescoring, setRescoring] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [activeTab, setActiveTab] = useState<"mistakes" | "improvements" | "keywords" | "resume">(
    "mistakes"
  );
  const [editingText, setEditingText] = useState(false);
  const [editedText, setEditedText] = useState("");
  const [copied, setCopied] = useState(false);

  const jobsQuery = useQuery({
    queryKey: ["ats-jobs-list", mode],
    queryFn: async () => {
      if (mode !== "recruiter") return [];
      const resp = await api.get("/jobs/");
      return Array.isArray(resp.data) ? resp.data : resp.data?.results || [];
    },
    enabled: mode === "recruiter",
  });

  const analyzeEndpoint =
    mode === "candidate" ? "/portal/candidate/ats-analyze/" : "/resumes/ats-analyze/";
  const downloadEndpoint =
    mode === "candidate" ? "/portal/candidate/ats-download-pdf/" : "/resumes/ats-download-pdf/";

  useEffect(() => {
    if (!autoAnalyze || !initialResumeId || autoRanRef.current === initialResumeId) return;
    autoRanRef.current = initialResumeId;
    setInputMode("stored");
    setLoading(true);
    api
      .post(analyzeEndpoint, { resume_id: initialResumeId })
      .then((resp) => {
        setResult(resp.data);
        setEditedText(resp.data.improved_resume_text || "");
        setEditingText(false);
        setActiveTab("mistakes");
      })
      .catch(() => {
        // Silent fallback so candidate can still click Analyze manually
      })
      .finally(() => setLoading(false));
  }, [autoAnalyze, initialResumeId, analyzeEndpoint]);

  const handleFileChange = (file?: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please select a valid PDF file.");
      return;
    }
    setSelectedFile(file);
    setInputMode("file");
  };

  const runAnalysis = async () => {
    if (inputMode === "file" && !selectedFile) {
      toast.error("Please upload a PDF resume first.");
      return;
    }
    if (inputMode === "text" && rawText.trim().length < 50) {
      toast.error("Please paste at least 50 characters of resume text.");
      return;
    }
    setLoading(true);
    try {
      let resp;
      if (inputMode === "file" && selectedFile) {
        const fd = new FormData();
        fd.append("file", selectedFile);
        if (selectedJobId) fd.append("job_id", selectedJobId);
        if (jobTitle.trim()) fd.append("job_title", jobTitle.trim());
        if (jobDescription.trim()) fd.append("job_description", jobDescription.trim());
        resp = await api.post(analyzeEndpoint, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        resp = await api.post(analyzeEndpoint, {
          resume_id: inputMode === "stored" ? initialResumeId : undefined,
          raw_text: inputMode === "text" ? rawText.trim() : undefined,
          job_id: selectedJobId || undefined,
          job_title: jobTitle.trim() || undefined,
          job_description: jobDescription.trim() || undefined,
        });
      }
      setResult(resp.data);
      setEditedText(resp.data.improved_resume_text || "");
      setEditingText(false);
      setActiveTab("mistakes");
      toast.success(
        `ATS Audit Complete: ${resp.data.before_audit.overall_score}/100 -> ${resp.data.after_audit.overall_score}/100`
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.error?.message ||
        "Could not analyze resume. Please try again.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const rescoreEditedResume = async () => {
    if (!editedText.trim() || !result) return;
    setRescoring(true);
    try {
      const resp = await api.post(analyzeEndpoint, {
        raw_text: editedText.trim(),
        job_id: selectedJobId || undefined,
        job_title: jobTitle.trim() || result.target_job_title || undefined,
        job_description: jobDescription.trim() || undefined,
        audit_only: true,
      });
      const updatedAfter: AtsAudit = resp.data.before_audit;
      setResult({
        ...result,
        after_audit: updatedAfter,
        score_delta: updatedAfter.overall_score - result.before_audit.overall_score,
        improved_resume_text: editedText.trim(),
      });
      toast.success(`Re-scored! New ATS Score: ${updatedAfter.overall_score}/100`);
    } catch {
      toast.error("Failed to re-score edited resume.");
    } finally {
      setRescoring(false);
    }
  };

  const downloadPdf = async () => {
    if (!result?.improved_resume) return;
    setDownloading(true);
    try {
      const token = localStorage.getItem("tl_access_token");
      const resp = await fetch(`${API_BASE_URL}${downloadEndpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ improved_resume: result.improved_resume }),
      });
      if (!resp.ok) throw new Error("PDF generation failed");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = (result.improved_resume.full_name || initialCandidateName || "Resume")
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, "_");
      a.download = `${safeName}_ATS_Optimized_Resume.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Downloaded ATS-optimized PDF resume!");
    } catch {
      toast.error("Could not generate PDF download.");
    } finally {
      setDownloading(false);
    }
  };

  const copyText = async () => {
    const textToCopy = editingText ? editedText : result?.improved_resume_text || "";
    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    toast.success("Copied ATS-ready resume text!");
    setTimeout(() => setCopied(false), 2000);
  };

  const before = result?.before_audit;
  const after = result?.after_audit;

  return (
    <div className="space-y-6">
      {/* Input Card */}
      <Card className={cn("p-5 md:p-6", embedded && "border-[#E9EAF0] bg-white")}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Gauge className="h-5 w-5 text-indigo-400" />
              {initialCandidateName
                ? `ATS Resume Audit & Optimizer — ${initialCandidateName}`
                : "ATS Resume Analyzer & Optimizer"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Audit any resume on a strict 100-point ATS rubric, spot every mistake, and generate a
              clean, zero-hallucination ATS-optimized resume PDF.
            </p>
          </div>

          <div className="flex rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] p-1 text-xs">
            {initialResumeId && (
              <button
                onClick={() => setInputMode("stored")}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-medium transition-all",
                  inputMode === "stored"
                    ? "bg-[#635BFF] text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Candidate Resume
              </button>
            )}
            <button
              onClick={() => setInputMode("file")}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition-all",
                inputMode === "file"
                  ? "bg-[#635BFF] text-white"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Upload PDF
            </button>
            <button
              onClick={() => setInputMode("text")}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition-all",
                inputMode === "text"
                  ? "bg-[#635BFF] text-white"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Paste Text
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Left: Resume input */}
          <div className="space-y-3">
            {inputMode === "stored" && (
              <div className="flex h-[160px] flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-500/40 bg-emerald-500/5 p-5 text-center">
                <FileCheck2 className="mb-2 h-8 w-8 text-emerald-400" />
                <p className="text-sm font-semibold">
                  Ready to analyze {initialCandidateName ? `${initialCandidateName}'s` : "stored"}{" "}
                  resume
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Uses the extracted text & structured profile from Supabase.
                </p>
              </div>
            )}

            {inputMode === "file" && (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChange(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex h-[160px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-5 text-center transition-all",
                  selectedFile
                    ? "border-emerald-500/50 bg-emerald-500/5"
                    : "border-[#E9EAF0] bg-[#F7F8FC] hover:border-[#635BFF]/40 hover:bg-[#F7F8FC]"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                />
                {selectedFile ? (
                  <>
                    <FileCheck2 className="mb-2 h-8 w-8 text-emerald-400" />
                    <p className="text-sm font-semibold">{selectedFile.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {(selectedFile.size / 1024).toFixed(1)} KB — Click to replace
                    </p>
                  </>
                ) : (
                  <>
                    <Upload className="mb-2 h-8 w-8 text-muted-foreground" />
                    <p className="text-sm font-semibold">Drop your PDF resume here</p>
                    <p className="mt-1 text-xs text-muted-foreground">or click to browse (PDF)</p>
                  </>
                )}
              </div>
            )}

            {inputMode === "text" && (
              <Textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste the full resume text here..."
                className="h-[160px] resize-none text-xs leading-relaxed"
              />
            )}
          </div>

          {/* Right: Optional Job Description */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Target className="h-3.5 w-3.5" />
                Target Job Description (Optional — boosts keyword audit)
              </label>
            </div>
            {mode === "recruiter" && jobsQuery.data && jobsQuery.data.length > 0 && (
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] px-3 py-2 text-xs text-foreground outline-none focus:border-indigo-500/60"
              >
                <option value="">-- Select an active job (or paste JD below) --</option>
                {jobsQuery.data.map((j: any) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Target role title (e.g., Full-Stack Developer Intern)"
              className="w-full rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-white/30"
            />
            <Textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job description to detect missing keywords..."
              className="h-[74px] resize-none text-xs"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Zero-hallucination guarantee: never invents fake companies, degrees, or metrics.
          </p>
          <Button
            onClick={runAnalysis}
            disabled={loading}
            className="gap-2 bg-white px-5 text-black hover:bg-zinc-200"
          >
            {loading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Analyzing & Rewriting...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                Analyze & Generate ATS Resume
              </>
            )}
          </Button>
        </div>
      </Card>

      {/* Results */}
      <AnimatePresence mode="wait">
        {result && before && after && (
          <motion.div
            key="ats-results"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Hero Score Comparison */}
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="flex flex-wrap items-center gap-6">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Original
                    </span>
                    <ScoreRing score={before.overall_score} size={96} strokeWidth={8} />
                    <span className="text-[11px] text-muted-foreground">
                      Grade {before.grade} · {before.ats_pass_status}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <ArrowRight className="h-6 w-6 text-emerald-400" />
                    <Badge
                      className={cn(
                        "font-mono text-xs",
                        result.score_delta >= 0
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                      )}
                    >
                      {result.score_delta >= 0 ? `+${result.score_delta}` : result.score_delta} pts
                    </Badge>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      ATS Optimized
                    </span>
                    <ScoreRing score={after.overall_score} size={96} strokeWidth={8} />
                    <span className="text-[11px] font-medium text-emerald-400">
                      Grade {after.grade} · {after.ats_pass_status}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={downloadPdf}
                      disabled={downloading}
                      className="gap-2 bg-[#635BFF] text-white hover:bg-[#5146E5]"
                    >
                      <Download className="h-4 w-4" />
                      {downloading ? "Generating PDF..." : "Download Improved PDF"}
                    </Button>
                    <Button variant="outline" onClick={copyText} className="gap-2">
                      {copied ? (
                        <ClipboardCheck className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      {copied ? "Copied!" : "Copy ATS Text"}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>
                      {before.mistakes.length} mistake(s) detected ·{" "}
                      {after.mistakes.length} remaining
                    </span>
                    <span>·</span>
                    <span>
                      Engine:{" "}
                      <strong className="text-foreground">
                        {result.engine_used === "gemini" ? "Gemini AI Rewrite" : "Smart Optimizer"}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* 8-Category Breakdown */}
              <div className="mt-6 grid gap-3 border-t border-[#E9EAF0] pt-5 sm:grid-cols-2 lg:grid-cols-4">
                {before.category_scores.map((cat, idx) => {
                  const afterCat = after.category_scores[idx] || cat;
                  const pct = Math.round((afterCat.score / afterCat.max_score) * 100);
                  const beforePct = Math.round((cat.score / cat.max_score) * 100);
                  return (
                    <div
                      key={cat.key}
                      className="rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">{cat.label}</span>
                        <span className="font-mono text-[11px]">
                          <span className="text-muted-foreground">{cat.score}</span>
                          <span className="mx-1 text-muted-foreground/60">→</span>
                          <span
                            className={cn(
                              "font-bold",
                              pct >= 80
                                ? "text-emerald-400"
                                : pct >= 55
                                ? "text-amber-400"
                                : "text-rose-400"
                            )}
                          >
                            {afterCat.score}/{cat.max_score}
                          </span>
                        </span>
                      </div>
                      <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-zinc-500/50"
                          style={{ width: `${beforePct}%` }}
                        />
                        <motion.div
                          initial={{ width: `${beforePct}%` }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.7, ease: "easeOut" }}
                          className={cn(
                            "absolute inset-y-0 left-0 rounded-full",
                            pct >= 80
                              ? "bg-emerald-400"
                              : pct >= 55
                              ? "bg-amber-400"
                              : "bg-rose-400"
                          )}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Tab Switcher */}
            <div className="flex flex-wrap gap-2">
              {[
                {
                  id: "mistakes",
                  label: `Mistakes & Fixes (${before.mistakes.length})`,
                  icon: AlertTriangle,
                },
                {
                  id: "improvements",
                  label: `Improvements (${before.improvements.length})`,
                  icon: TrendingUp,
                },
                {
                  id: "keywords",
                  label: `Keywords (${before.keyword_analysis.match_rate}%)`,
                  icon: Target,
                },
                {
                  id: "resume",
                  label: "Improved Resume (ATS-Ready)",
                  icon: FileText,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as any)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-all",
                    activeTab === t.id
                      ? "border-white bg-[#635BFF] text-white"
                      : "border-[#E9EAF0] bg-[#F7F8FC] text-muted-foreground hover:text-foreground"
                  )}
                >
                  <t.icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {activeTab === "mistakes" && (
              <div className="space-y-3">
                {before.mistakes.length === 0 ? (
                  <Card className="flex items-center gap-3 p-6 text-emerald-400">
                    <CheckCircle2 className="h-6 w-6" />
                    <div>
                      <p className="font-semibold">Zero major mistakes detected!</p>
                      <p className="text-xs text-muted-foreground">
                        This resume already follows best-practice ATS formatting and structure.
                      </p>
                    </div>
                  </Card>
                ) : (
                  before.mistakes.map((m, i) => {
                    const st = SEVERITY_STYLES[m.severity] || SEVERITY_STYLES.medium;
                    return (
                      <Card key={i} className={cn("p-4 space-y-2.5", st.border)}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <AlertCircle className={cn("mt-0.5 h-4 w-4 shrink-0", st.icon)} />
                            <div>
                              <p className="text-sm font-semibold">{m.title}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">{m.issue}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {m.score_impact ? (
                              <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-400">
                                -{m.score_impact} pts
                              </span>
                            ) : null}
                            <span className="rounded-md bg-[#F7F8FC] px-2 py-0.5 text-[10px] text-muted-foreground">
                              {m.category}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                                st.badge
                              )}
                            >
                              {m.severity}
                            </span>
                          </div>
                        </div>

                        {m.why_it_matters && (
                          <div className="ml-6 rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] px-3 py-2 text-xs text-[#475467]">
                            <span className="font-semibold text-white">Why this hurts your score: </span>
                            {m.why_it_matters}
                          </div>
                        )}

                        {m.found_example && (
                          <div className="ml-6 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-1.5 font-mono text-[11px] text-amber-300">
                            <span className="font-sans font-semibold text-amber-400">Found: </span>
                            {m.found_example}
                          </div>
                        )}

                        <div className="ml-6 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
                          <span className="font-semibold text-emerald-400">How to fix it: </span>
                          {m.fix}
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === "improvements" && (
              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
                    <ListChecks className="h-4 w-4 text-emerald-400" />
                    Changes Already Applied in Improved Resume
                  </h3>
                  <ul className="space-y-2.5">
                    {(result.changes_made || []).map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card className="p-5">
                  <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
                    <TrendingUp className="h-4 w-4 text-indigo-400" />
                    Actionable Roadmap to Reach 100/100
                  </h3>
                  {after.improvements.length === 0 ? (
                    <p className="text-xs text-emerald-400">
                      Every rubric check is maxed out! Review any `[add metric]` placeholders before
                      sending.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {after.improvements.map((imp, i) => (
                        <li
                          key={i}
                          className="flex items-start justify-between gap-3 rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] p-3"
                        >
                          <div>
                            <p className="text-xs font-medium text-foreground">{imp.action}</p>
                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                              {imp.category} · {imp.priority} priority
                            </p>
                          </div>
                          <Badge className="shrink-0 bg-emerald-500/15 font-mono text-[10px] text-emerald-400">
                            +{imp.impact_points} pts
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            )}

            {activeTab === "keywords" && (
              <Card className="space-y-5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold">
                      {before.keyword_analysis.has_job_description
                        ? "Target Job Keyword Coverage"
                        : "Detected Technical Skills"}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {before.keyword_analysis.has_job_description
                        ? `${before.keyword_analysis.matched_keywords.length} of ${before.keyword_analysis.target_keywords.length} target JD keywords found (${before.keyword_analysis.match_rate}% match).`
                        : "Tip: Paste a target job description above to run an exact JD keyword gap check."}
                    </p>
                  </div>
                  <Badge className="font-mono text-xs">
                    {before.keyword_analysis.match_rate}% match
                  </Badge>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-emerald-400">
                    Matched / Present ({before.keyword_analysis.matched_keywords.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {before.keyword_analysis.matched_keywords.map((kw, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                {before.keyword_analysis.missing_keywords.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-amber-400">
                      Missing from Resume — Add ONLY if you truly have them (
                      {before.keyword_analysis.missing_keywords.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {before.keyword_analysis.missing_keywords.map((kw, i) => (
                        <span
                          key={i}
                          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {result.improved_resume.skills_to_confirm &&
                  result.improved_resume.skills_to_confirm.length > 0 && (
                    <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-3 text-xs text-sky-200">
                      <strong>Integrity Note:</strong> These keywords were NOT auto-inserted into
                      your improved resume because they weren't verified in the original. Edit your
                      resume to include any you genuinely know, then click{" "}
                      <strong>Re-Score My Edits</strong>.
                    </div>
                  )}
              </Card>
            )}

            {activeTab === "resume" && (
              <Card className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                      ATS-Optimized Single-Column Resume Preview
                      <Badge className="bg-emerald-500/15 text-[10px] text-emerald-400 border border-emerald-500/30">
                        Single-Page PDF Guaranteed
                      </Badge>
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Replace any <code className="font-mono text-amber-400">[add metric]</code>{" "}
                      placeholders with real numbers to push your score closer to 100/100.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingText((v) => !v)}
                    >
                      {editingText ? "Preview Formatted Paper" : "Edit Text & Re-Score"}
                    </Button>
                    {editingText && (
                      <Button
                        size="sm"
                        onClick={rescoreEditedResume}
                        disabled={rescoring}
                        className="bg-emerald-500 text-black hover:bg-emerald-400"
                      >
                        {rescoring ? "Scoring..." : "Re-Score My Edits"}
                      </Button>
                    )}
                    <Button size="sm" onClick={downloadPdf} disabled={downloading}>
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      Download PDF
                    </Button>
                  </div>
                </div>

                {editingText ? (
                  <Textarea
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    className="min-h-[520px] font-mono text-xs leading-relaxed"
                  />
                ) : (
                  <div className="mx-auto max-w-[760px] rounded-xl bg-white p-8 text-[#111827] shadow-2xl">
                    <div className="border-b-2 border-[#111827] pb-3 text-center">
                      <h1 className="text-2xl font-bold uppercase tracking-wide">
                        {result.improved_resume.full_name || "Candidate Name"}
                      </h1>
                      {result.improved_resume.headline && (
                        <p className="mt-0.5 text-sm text-[#374151]">
                          {result.improved_resume.headline}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-[#4B5563]">
                        {[
                          result.improved_resume.email,
                          result.improved_resume.phone,
                          result.improved_resume.location,
                        ]
                          .filter(Boolean)
                          .join("  |  ")}
                      </p>
                      <p className="mt-0.5 text-xs text-[#4B5563]">
                        {[
                          result.improved_resume.linkedin_url,
                          result.improved_resume.github_url,
                          result.improved_resume.portfolio_url,
                        ]
                          .filter(Boolean)
                          .join("  |  ")}
                      </p>
                    </div>

                    {result.improved_resume.summary && (
                      <section className="mt-4">
                        <h2 className="border-b border-[#111827] pb-0.5 text-xs font-bold uppercase tracking-wider">
                          Professional Summary
                        </h2>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#1F2937]">
                          {result.improved_resume.summary}
                        </p>
                      </section>
                    )}

                    {result.improved_resume.skills_grouped &&
                      Object.values(result.improved_resume.skills_grouped).some(
                        (arr) => arr && arr.length > 0
                      ) && (
                        <section className="mt-4">
                          <h2 className="border-b border-[#111827] pb-0.5 text-xs font-bold uppercase tracking-wider">
                            Technical Skills
                          </h2>
                          <div className="mt-1.5 space-y-1 text-xs text-[#1F2937]">
                            {Object.entries(result.improved_resume.skills_grouped).map(
                              ([grp, items]) =>
                                items && items.length > 0 ? (
                                  <p key={grp}>
                                    <strong>{grp}:</strong> {items.join(", ")}
                                  </p>
                                ) : null
                            )}
                          </div>
                        </section>
                      )}

                    {result.improved_resume.experience &&
                      result.improved_resume.experience.length > 0 && (
                        <section className="mt-4">
                          <h2 className="border-b border-[#111827] pb-0.5 text-xs font-bold uppercase tracking-wider">
                            Professional Experience
                          </h2>
                          <div className="mt-2 space-y-3">
                            {result.improved_resume.experience.map((e, i) => (
                              <div key={i}>
                                <div className="flex items-baseline justify-between gap-4">
                                  <p className="text-xs font-bold text-[#111827]">
                                    {e.title}
                                    {e.company && (
                                      <span className="font-normal text-[#374151]">
                                        {" "}
                                        — {e.company}
                                      </span>
                                    )}
                                  </p>
                                  <span className="shrink-0 text-[11px] text-[#4B5563]">
                                    {[e.start_date, e.end_date].filter(Boolean).join(" – ")}
                                  </span>
                                </div>
                                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#1F2937]">
                                  {(e.bullets || []).map((b, bi) => (
                                    <li key={bi}>{b}</li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                    {result.improved_resume.projects &&
                      result.improved_resume.projects.length > 0 && (
                        <section className="mt-4">
                          <h2 className="border-b border-[#111827] pb-0.5 text-xs font-bold uppercase tracking-wider">
                            Projects
                          </h2>
                          <div className="mt-2 space-y-2.5">
                            {result.improved_resume.projects.map((p, i) => (
                              <div key={i}>
                                <p className="text-xs font-bold text-[#111827]">
                                  {[p.name, (p.technologies || []).join(", ")]
                                    .filter(Boolean)
                                    .join("  |  ")}
                                </p>
                                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#1F2937]">
                                  {(p.bullets || []).map((b, bi) => (
                                    <li key={bi}>{b}</li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                    {result.improved_resume.education &&
                      result.improved_resume.education.length > 0 && (
                        <section className="mt-4">
                          <h2 className="border-b border-[#111827] pb-0.5 text-xs font-bold uppercase tracking-wider">
                            Education
                          </h2>
                          <div className="mt-1.5 space-y-1 text-xs text-[#1F2937]">
                            {result.improved_resume.education.map((ed, i) => (
                              <div key={i} className="flex items-baseline justify-between gap-4">
                                <p>
                                  <strong className="text-[#111827]">
                                    {[ed.degree, ed.specialization].filter(Boolean).join(" in ") ||
                                      ed.institution}
                                  </strong>
                                  {ed.degree && ed.institution && (
                                    <span className="text-[#374151]"> — {ed.institution}</span>
                                  )}
                                  {ed.grade && (
                                    <span className="text-[#4B5563]"> ({ed.grade})</span>
                                  )}
                                </p>
                                <span className="shrink-0 text-[11px] text-[#4B5563]">
                                  {ed.year}
                                </span>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                    {result.improved_resume.certifications &&
                      result.improved_resume.certifications.length > 0 && (
                        <section className="mt-4">
                          <h2 className="border-b border-[#111827] pb-0.5 text-xs font-bold uppercase tracking-wider">
                            Certifications
                          </h2>
                          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-[#1F2937]">
                            {result.improved_resume.certifications.map((c, i) => (
                              <li key={i}>
                                {typeof c === "string"
                                  ? c
                                  : [c.name, c.issuer, c.year].filter(Boolean).join(" - ")}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                  </div>
                )}
              </Card>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
