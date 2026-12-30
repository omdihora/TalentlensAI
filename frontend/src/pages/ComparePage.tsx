import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { EyeOff, GitCompare } from "lucide-react";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { api } from "@/api/client";
import { Badge, Button, Card, ScoreRing } from "@/components/ui/primitives";
import type { CandidateListItem, JobDescription } from "@/types";

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899"];

export function ComparePage() {
  const [jobId, setJobId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [blindMode, setBlindMode] = useState(false);
  const [comparison, setComparison] = useState<any>(null);

  const jobsQuery = useQuery({
    queryKey: ["jobs-list"],
    queryFn: async () => (await api.get<JobDescription[]>("/jobs/")).data,
  });

  const candsQuery = useQuery({
    queryKey: ["candidates-all"],
    queryFn: async () => (await api.get<CandidateListItem[]>("/candidates/")).data,
  });

  const toggleCandidate = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };

  const runCompare = async () => {
    if (!jobId || selectedIds.length < 2) {
      toast.error("Select 1 job and 2–4 candidates.");
      return;
    }
    const { data } = await api.post("/candidates/compare/", {
      job_id: jobId,
      candidate_ids: selectedIds,
      blind_mode: blindMode,
    });
    setComparison(data);
  };

  const radarData = comparison
    ? [
        "required_skill_score",
        "preferred_skill_score",
        "experience_score",
        "project_responsibility_score",
        "education_cert_score",
      ].map((key) => {
        const row: Record<string, any> = {
          metric: key.replace(/_score$/, "").replace(/_/g, " ").toUpperCase(),
        };
        comparison.candidates.forEach((c: any) => {
          row[c.display_name] = c[key] ?? 0;
        });
        return row;
      })
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Candidate Comparison</h1>
          <p className="text-sm text-muted-foreground">
            Compare 2–4 candidates side-by-side on the exact same job description version.
          </p>
        </div>
        <button
          onClick={() => setBlindMode((b) => !b)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            blindMode ? "border-indigo-500 bg-indigo-500/10 text-indigo-600" : "border-border text-muted-foreground"
          }`}
        >
          <EyeOff className="h-4 w-4" /> Blind Review Mode: {blindMode ? "ON" : "OFF"}
        </button>
      </div>

      <Card className="p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">Select Job Description...</option>
            {(jobsQuery.data || []).map((j) => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
          <Button onClick={runCompare} disabled={!jobId || selectedIds.length < 2}>
            <GitCompare className="h-4 w-4" /> Compare ({selectedIds.length}/4)
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(candsQuery.data || []).map((c) => {
            const active = selectedIds.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => toggleCandidate(c.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-indigo-500 bg-indigo-600 text-white"
                    : "border-border bg-muted/40 hover:border-indigo-400"
                }`}
              >
                {c.full_name}
              </button>
            );
          })}
        </div>
      </Card>

      {comparison && (
        <>
          <Card className="p-6">
            <h3 className="text-sm font-bold mb-3">Category Radar Comparison — {comparison.job.title} (v{comparison.job.version})</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10 }} />
                  <PolarRadiusAxis domain={[0, 100]} />
                  {comparison.candidates.map((c: any, idx: number) => (
                    <Radar
                      key={c.candidate_id}
                      name={c.display_name}
                      dataKey={c.display_name}
                      stroke={COLORS[idx % COLORS.length]}
                      fill={COLORS[idx % COLORS.length]}
                      fillOpacity={0.18}
                    />
                  ))}
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {comparison.candidates.map((c: any) => (
              <Card key={c.candidate_id} className="p-5 space-y-3">
                <div className="flex flex-col items-center text-center">
                  <ScoreRing score={c.overall_score} size={72} />
                  <h4 className="mt-2 font-bold">{c.display_name}</h4>
                  <p className="text-xs text-muted-foreground">{c.total_experience_years} yrs · {c.project_count} projects</p>
                </div>
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-emerald-600">Matched Required</p>
                  <div className="flex flex-wrap gap-1">
                    {c.matched_required_skills.map((s: string) => <Badge key={s} variant="success">{s}</Badge>)}
                  </div>
                </div>
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-amber-600">Missing Required</p>
                  <div className="flex flex-wrap gap-1">
                    {c.missing_required_skills.map((s: string) => <Badge key={s} variant="warning">{s}</Badge>)}
                    {c.missing_required_skills.length === 0 && <span className="text-muted-foreground">None</span>}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
