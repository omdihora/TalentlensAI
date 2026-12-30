import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  ScanLine,
  Trash2,
} from "lucide-react";
import { api } from "@/api/client";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { formatBytes, statusLabel } from "@/lib/utils";
import type { JobDescription, ResumeItem } from "@/types";

interface UploadResultItem {
  filename: string;
  status: "uploading" | "completed" | "failed";
  duplicate?: boolean;
  error?: string;
  stages?: { stage: number; label: string; status?: string }[];
  candidateId?: string | null;
}

export function UploadPage() {
  const qc = useQueryClient();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [results, setResults] = useState<UploadResultItem[]>([]);
  const [uploading, setUploading] = useState(false);

  const jobsQuery = useQuery({
    queryKey: ["jobs-list"],
    queryFn: async () => (await api.get<JobDescription[]>("/jobs/")).data,
  });

  const resumesQuery = useQuery({
    queryKey: ["resumes-list"],
    queryFn: async () => (await api.get<ResumeItem[]>("/resumes/")).data,
  });

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (!acceptedFiles.length) return;
      setUploading(true);
      const initial: UploadResultItem[] = acceptedFiles.map((f) => ({
        filename: f.name,
        status: "uploading",
      }));
      setResults((prev) => [...initial, ...prev]);

      for (const file of acceptedFiles) {
        const fd = new FormData();
        fd.append("file", file);
        if (selectedJobId) fd.append("job_id", selectedJobId);
        try {
          const { data } = await api.post("/resumes/upload/", fd, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          setResults((prev) =>
            prev.map((r) =>
              r.filename === file.name && r.status === "uploading"
                ? {
                    ...r,
                    status: data.resume.processing_status === "failed" ? "failed" : "completed",
                    duplicate: data.duplicate_detected,
                    error: data.resume.error_message || undefined,
                    stages: data.processing_job?.events_log || [],
                    candidateId: data.resume.candidate_id,
                  }
                : r
            )
          );
          if (data.duplicate_detected) {
            toast.warning(`Duplicate detected (SHA-256): ${file.name}`);
          } else {
            toast.success(`Analysed: ${file.name}`);
          }
        } catch (err: any) {
          const msg = err.response?.data?.error?.message || "Upload failed";
          setResults((prev) =>
            prev.map((r) =>
              r.filename === file.name && r.status === "uploading"
                ? { ...r, status: "failed", error: msg }
                : r
            )
          );
          toast.error(`${file.name}: ${msg}`);
        }
      }

      setUploading(false);
      qc.invalidateQueries({ queryKey: ["resumes-list"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      qc.invalidateQueries({ queryKey: ["recent-candidates"] });
    },
    [selectedJobId, qc]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxSize: 10 * 1024 * 1024,
    maxFiles: 50,
  });

  const handleDelete = async (id: string) => {
    await api.delete(`/resumes/${id}/`);
    toast.success("Resume deleted");
    qc.invalidateQueries({ queryKey: ["resumes-list"] });
  };

  const handleReprocess = async (id: string) => {
    await api.post(`/resumes/${id}/reprocess/`, { job_id: selectedJobId || undefined });
    toast.success("Resume reprocessed");
    qc.invalidateQueries({ queryKey: ["resumes-list"] });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Intelligent Glass Upload Container */}
        <div
          {...getRootProps()}
          className={`lg:col-span-8 glass-surface relative cursor-pointer overflow-hidden rounded-3xl border-2 border-dashed p-12 text-center transition-all duration-300 ${
            isDragActive
              ? "border-[#7657FF] bg-[#7657FF]/10 shadow-[0_0_50px_-10px_rgba(118,87,255,0.45)] scale-[1.01]"
              : "border-border hover:border-[#7657FF]/55"
          }`}
        >
          <input {...getInputProps()} />
          <div className="pointer-events-none absolute -top-24 left-1/2 h-52 w-80 -translate-x-1/2 rounded-full bg-[#7657FF]/18 blur-3xl" />

          {/* Floating folder + stacked PDF cards */}
          <motion.div
            animate={{ y: isDragActive ? -10 : [0, -6, 0], scale: isDragActive ? 1.08 : 1 }}
            transition={{ duration: isDragActive ? 0.25 : 4, repeat: isDragActive ? 0 : Infinity, ease: "easeInOut" }}
            className="relative mx-auto mb-6 flex h-24 w-28 items-center justify-center"
          >
            <motion.div
              animate={{ rotate: isDragActive ? -14 : -8, y: isDragActive ? -12 : 0 }}
              className="absolute left-2 top-1 h-16 w-12 rounded-lg border border-border bg-white/90 dark:bg-[#1E2030] shadow-md flex items-center justify-center font-mono text-[9px] font-bold text-[#7657FF]"
            >
              PDF
            </motion.div>
            <motion.div
              animate={{ rotate: isDragActive ? 14 : 8, y: isDragActive ? -12 : 0 }}
              className="absolute right-2 top-1 h-16 w-12 rounded-lg border border-border bg-white/90 dark:bg-[#1E2030] shadow-md flex items-center justify-center font-mono text-[9px] font-bold text-[#22D3EE]"
            >
              PDF
            </motion.div>
            <div className="relative z-10 flex h-16 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7657FF] to-[#22D3EE] text-white shadow-xl shadow-[#7657FF]/30">
              {uploading ? (
                <Loader2 className="h-8 w-8 animate-spin" />
              ) : (
                <FolderOpen className="h-8 w-8" />
              )}
            </div>
          </motion.div>

          <h2 className="font-display text-xl font-bold tracking-tight">
            {isDragActive ? "Release to upload PDFs" : "Drop resumes into TalentLens Vault"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs text-muted-foreground">
            Drag & drop up to 50 PDFs (max 10 MB each). Supports multi-column, table-heavy, and scanned PDFs with SHA-256 duplicate protection.
          </p>

          {uploading && (
            <div className="mx-auto mt-5 flex w-48 items-center justify-center gap-2 rounded-full bg-[#7657FF]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#7657FF] dark:text-[#22D3EE]">
              <ScanLine className="h-3.5 w-3.5 animate-pulse" /> Scanning & Parsing...
            </div>
          )}
        </div>

        {/* Target Job Description Selector */}
        <Card className="lg:col-span-4 glass-surface rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#7657FF] dark:text-[#22D3EE]">
              Pipeline Target
            </p>
            <h3 className="mt-1 font-display text-lg font-bold">Auto-Match Job</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Optionally select a job description to score each uploaded resume immediately after extraction.
            </p>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="mt-4 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">Parse only (match later)</option>
              {(jobsQuery.data || []).map((j) => (
                <option key={j.id} value={j.id}>{j.title}</option>
              ))}
            </select>
          </div>
          <div className="mt-6 rounded-2xl border border-border/60 bg-muted/40 p-3.5 text-[11px] text-muted-foreground">
            <strong className="text-foreground">Live 10-Stage Pipeline:</strong> PDF Validation → Layout Extraction → OCR (when required) → Section Split → Skill Normalization → Evidence Verification → Matching.
          </div>
        </Card>
      </div>

      {/* Live Processing Timeline Cards */}
      {results.length > 0 && (
        <Card className="glass-surface rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-sm font-bold">Live Processing Feed</h3>
          {results.map((r, i) => (
            <div key={`${r.filename}-${i}`} className="rounded-2xl border border-border/70 bg-background/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {r.status === "uploading" && <Loader2 className="h-4 w-4 animate-spin text-[#7657FF]" />}
                  {r.status === "completed" && <CheckCircle2 className="h-4 w-4 text-[#10B981]" />}
                  {r.status === "failed" && <AlertCircle className="h-4 w-4 text-rose-500" />}
                  <span>{r.filename}</span>
                  {r.duplicate && <Badge variant="warning">Duplicate SHA-256</Badge>}
                </div>
                {r.candidateId && (
                  <Link to={`/candidates/${r.candidateId}`}>
                    <Button size="sm" className="rounded-xl bg-[#7657FF] text-white">Inspect Results</Button>
                  </Link>
                )}
              </div>
              {r.error && <p className="mt-2 text-xs text-rose-500">{r.error}</p>}
              {r.stages && r.stages.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.stages.slice(-6).map((st, idx) => (
                    <Badge key={idx} variant="success">
                      {st.stage}. {st.label}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </Card>
      )}

      {/* Resume Library */}
      <Card className="glass-surface overflow-hidden rounded-3xl">
        <div className="border-b border-border/60 px-6 py-4">
          <h3 className="font-display text-sm font-bold">Resume Vault ({resumesQuery.data?.length || 0})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/30 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-6 py-3">Document</th>
                <th className="px-6 py-3">Candidate</th>
                <th className="px-6 py-3">Pages / Size</th>
                <th className="px-6 py-3">Quality</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {(resumesQuery.data || []).map((r) => (
                <tr key={r.id} className="hover:bg-accent/25">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-2 font-medium">
                      <FileText className="h-4 w-4 text-[#7657FF]" />
                      <span className="max-w-[240px] truncate">{r.original_filename}</span>
                      {r.is_duplicate && <Badge variant="warning">Dup</Badge>}
                    </div>
                  </td>
                  <td className="px-6 py-3.5 text-xs">
                    {r.candidate_id ? (
                      <Link to={`/candidates/${r.candidate_id}`} className="font-semibold text-[#7657FF] hover:underline dark:text-[#967BFF]">
                        {r.candidate_name}
                      </Link>
                    ) : "—"}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs text-muted-foreground">
                    {r.page_count}p · {formatBytes(r.file_size_bytes)}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs">
                    {r.extraction_quality_score != null ? `${r.extraction_quality_score.toFixed(0)}/100` : "—"}
                  </td>
                  <td className="px-6 py-3.5">
                    <Badge variant={r.processing_status === "completed" ? "success" : r.processing_status === "failed" ? "danger" : "warning"}>
                      {statusLabel(r.processing_status)}
                    </Badge>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleReprocess(r.id)} title="Reprocess">
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(r.id)} title="Delete">
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {(!resumesQuery.data || resumesQuery.data.length === 0) && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-xs text-muted-foreground">
                    No resumes uploaded yet. Drop PDF files above to begin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
