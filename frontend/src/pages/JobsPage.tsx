import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Briefcase,
  Copy,
  FileSpreadsheet,
  MapPin,
  Play,
  Plus,
  Wand2,
  Trash2,
} from "lucide-react";
import { api, API_BASE_URL } from "@/api/client";
import { PremiumCard, SkillBadge } from "@/components/ui/PremiumCards";
import { Badge, Button, EmptyState, Input, Textarea } from "@/components/ui/primitives";
import type { JobDescription } from "@/types";

export function JobsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("");
  const [workMode, setWorkMode] = useState("hybrid");
  const [description, setDescription] = useState("");
  const [requiredSkillsText, setRequiredSkillsText] = useState("");
  const [preferredSkillsText, setPreferredSkillsText] = useState("");
  const [minExp, setMinExp] = useState("0");
  const [extracting, setExtracting] = useState(false);

  const jobsQuery = useQuery({
    queryKey: ["jobs-list"],
    queryFn: async () => (await api.get<JobDescription[]>("/jobs/")).data,
  });

  const handleAutoExtract = async () => {
    if (!description.trim()) {
      toast.error("Paste a job description first.");
      return;
    }
    setExtracting(true);
    try {
      const { data } = await api.post("/jobs/extract-requirements/", { description });
      setRequiredSkillsText((data.required_skills || []).map((s: any) => s.name).join(", "));
      setPreferredSkillsText((data.preferred_skills || []).map((s: any) => s.name).join(", "));
      setMinExp(String(data.min_experience_years || 0));
      toast.success(`Requirements extracted (${data.extraction_mode || "ai"})!`);
    } catch {
      toast.error("Requirement extraction failed.");
    } finally {
      setExtracting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parseSkillList = (txt: string) =>
      txt
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name, weight: 1.0 }));
    try {
      await api.post("/jobs/", {
        title,
        department,
        location,
        work_mode: workMode,
        description,
        required_skills: parseSkillList(requiredSkillsText),
        preferred_skills: parseSkillList(preferredSkillsText),
        min_experience_years: parseFloat(minExp) || 0,
      });
      toast.success("Job description created!");
      setShowForm(false);
      setTitle("");
      setDepartment("");
      setLocation("");
      setDescription("");
      setRequiredSkillsText("");
      setPreferredSkillsText("");
      setMinExp("0");
      qc.invalidateQueries({ queryKey: ["jobs-list"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Failed to create job.");
    }
  };

  const handleAnalyseAll = async (jobId: string) => {
    try {
      const { data } = await api.post(`/jobs/${jobId}/analyse/`, {});
      toast.success(`Analysed ${data.analysed_count} candidate(s)!`);
      qc.invalidateQueries({ queryKey: ["jobs-list"] });
      qc.invalidateQueries({ queryKey: ["matching-results"] });
    } catch {
      toast.error("Analysis failed.");
    }
  };

  const handleDuplicate = async (jobId: string) => {
    await api.post(`/jobs/${jobId}/duplicate/`);
    toast.success("Job duplicated");
    qc.invalidateQueries({ queryKey: ["jobs-list"] });
  };

  const handleDelete = async (jobId: string) => {
    await api.delete(`/jobs/${jobId}/`);
    toast.success("Job deleted");
    qc.invalidateQueries({ queryKey: ["jobs-list"] });
  };

  const exportExcel = (jobId: string, jobTitle: string) => {
    const token = localStorage.getItem("tl_access_token");
    fetch(`${API_BASE_URL}/reports/job/${jobId}/excel/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `TalentLens_${jobTitle.replace(/\s+/g, "_")}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const jobs = jobsQuery.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Job Descriptions</h1>
          <p className="text-sm text-muted-foreground">
            Versioned roles with intelligent requirement extraction and deterministic matching weights.
          </p>
        </div>
        <Button
          onClick={() => setShowForm((s) => !s)}
          className="rounded-xl bg-[#6366F1] text-white shadow-md shadow-[#6366F1]/25 hover:bg-[#4F46E5]"
        >
          <Plus className="h-4 w-4" /> {showForm ? "Close Form" : "Create New Job"}
        </Button>
      </div>

      {showForm && (
        <PremiumCard className="p-6" hover={false}>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-4">
              <Input required placeholder="Job Title (e.g. ML Engineer)" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl" />
              <Input placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="rounded-xl" />
              <Input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-xl" />
              <select value={workMode} onChange={(e) => setWorkMode(e.target.value)} className="h-10 rounded-xl border border-input bg-background px-3 text-sm">
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
                <option value="onsite">On-site</option>
              </select>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium">Job Description Text</label>
                <Button type="button" variant="outline" size="sm" onClick={handleAutoExtract} disabled={extracting}>
                  <Wand2 className="h-3.5 w-3.5 text-[#6366F1]" /> {extracting ? "Extracting with AI..." : "Auto-Extract Requirements"}
                </Button>
              </div>
              <Textarea
                required
                rows={6}
                className="rounded-xl"
                placeholder="Paste the full job description including required skills, preferred skills, responsibilities, and minimum experience..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Required Skills (comma-separated)</label>
                <Input placeholder="Python, Django, PostgreSQL" value={requiredSkillsText} onChange={(e) => setRequiredSkillsText(e.target.value)} className="rounded-xl" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Preferred Skills (comma-separated)</label>
                <Input placeholder="Docker, AWS, Redis" value={preferredSkillsText} onChange={(e) => setPreferredSkillsText(e.target.value)} className="rounded-xl" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Min Experience (years)</label>
                <Input type="number" step="0.5" min="0" value={minExp} onChange={(e) => setMinExp(e.target.value)} className="rounded-xl" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" className="rounded-xl bg-[#6366F1] text-white">Save Job Description</Button>
            </div>
          </form>
        </PremiumCard>
      )}

      {jobs.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title="No job descriptions yet"
          description="Create your first job description to unlock AI requirement extraction and candidate matching."
          action={<Button size="sm" onClick={() => setShowForm(true)}>Create Job</Button>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {jobs.map((job) => (
            <PremiumCard key={job.id} className="flex flex-col justify-between overflow-hidden">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#6366F1] via-[#A78BFA] to-[#22D3EE]" />
              <div className="flex flex-1 flex-col justify-between p-6 gap-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#6366F1]/12 text-[#6366F1] dark:text-[#818CF8]">
                        <Briefcase className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-bold leading-tight">{job.title}</h3>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span>{job.department || "General"}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" />{job.location || "Flexible"}</span>
                          <span>·</span>
                          <span className="capitalize">{job.work_mode}</span>
                        </p>
                      </div>
                    </div>
                    <Badge variant={job.status === "active" ? "success" : "muted"}>
                      {job.status} · v{job.current_version}
                    </Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {(job.required_skills || []).slice(0, 6).map((s) => (
                      <SkillBadge key={s.name} tone="default">{s.name}</SkillBadge>
                    ))}
                    {(job.preferred_skills || []).slice(0, 3).map((s) => (
                      <SkillBadge key={s.name} tone="unverified">{s.name}</SkillBadge>
                    ))}
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-2xl bg-muted/45 p-3.5 text-center text-xs">
                    <div>
                      <div className="font-mono text-base font-bold">{job.matches_count}</div>
                      <div className="text-[11px] text-muted-foreground">Matched</div>
                    </div>
                    <div>
                      <div className="font-mono text-base font-bold">{job.avg_score != null ? `${job.avg_score}%` : "—"}</div>
                      <div className="text-[11px] text-muted-foreground">Avg Match</div>
                    </div>
                    <div>
                      <div className="font-mono text-base font-bold">{job.min_experience_years}y</div>
                      <div className="text-[11px] text-muted-foreground">Min Exp</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleAnalyseAll(job.id)} className="rounded-xl bg-[#6366F1] text-white hover:bg-[#4F46E5]">
                      <Play className="h-3.5 w-3.5" /> Match All
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => exportExcel(job.id, job.title)} className="rounded-xl">
                      <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                    </Button>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => handleDuplicate(job.id)} title="Duplicate">
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(job.id)} title="Delete">
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>
              </div>
            </PremiumCard>
          ))}
        </div>
      )}
    </div>
  );
}
