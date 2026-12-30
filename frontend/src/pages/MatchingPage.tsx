import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2, Target, AlertTriangle } from "lucide-react";
import { api } from "@/api/client";
import {
  AnimatedProgressBar,
  PremiumCard,
  SkillBadge,
} from "@/components/ui/PremiumCards";
import { Button, EmptyState, ScoreRing } from "@/components/ui/primitives";
import type { JobDescription, MatchingResultItem } from "@/types";

export function MatchingPage() {
  const qc = useQueryClient();
  const [selectedJob, setSelectedJob] = useState("");
  const [running, setRunning] = useState(false);

  const jobsQuery = useQuery({
    queryKey: ["jobs-list"],
    queryFn: async () => (await api.get<JobDescription[]>("/jobs/")).data,
  });

  const resultsQuery = useQuery({
    queryKey: ["matching-results", selectedJob],
    queryFn: async () => {
      const qs = selectedJob ? `?job_id=${selectedJob}` : "";
      return (await api.get<MatchingResultItem[]>(`/matching/results/${qs}`)).data;
    },
  });

  const runBulk = async () => {
    if (!selectedJob) {
      toast.error("Select a job description first.");
      return;
    }
    setRunning(true);
    try {
      await api.post("/matching/bulk/", { job_id: selectedJob });
      toast.success("Bulk matching completed!");
      qc.invalidateQueries({ queryKey: ["matching-results"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    } catch {
      toast.error("Matching failed.");
    } finally {
      setRunning(false);
    }
  };

  const results = resultsQuery.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">AI Matching Results</h1>
          <p className="text-sm text-muted-foreground">
            Deterministic weighted alignment: Required (45%) · Preferred (15%) · Experience (15%) · Projects (15%) · Education (10%).
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={selectedJob}
            onChange={(e) => setSelectedJob(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="">All Job Descriptions</option>
            {(jobsQuery.data || []).map((j) => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
          <Button
            onClick={runBulk}
            disabled={running || !selectedJob}
            className="rounded-xl bg-[#6366F1] text-white shadow-md shadow-[#6366F1]/25 hover:bg-[#4F46E5]"
          >
            <Target className="h-4 w-4" /> {running ? "Matching..." : "Run Matching"}
          </Button>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={<Target className="h-6 w-6" />}
          title="No matching results yet"
          description="Select a job description above and click Run Matching to compute transparent, evidence-backed scores."
        />
      ) : (
        <div className="space-y-4">
          {results.map((mr) => (
            <PremiumCard key={mr.id} className="p-6">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-5">
                  <ScoreRing score={mr.overall_score} size={78} strokeWidth={7} />
                  <div>
                    <Link to={`/candidates/${mr.candidate}`} className="font-display text-lg font-bold hover:text-[#6366F1]">
                      {mr.candidate_name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {mr.job_title} (v{mr.job_version}) · <span className="font-medium text-foreground">{mr.score_label}</span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {mr.matched_required_skills.slice(0, 5).map((s) => (
                        <SkillBadge key={s.name} tone="matched">
                          <CheckCircle2 className="h-3 w-3" /> {s.name}
                        </SkillBadge>
                      ))}
                      {mr.missing_required_skills.slice(0, 3).map((s) => (
                        <SkillBadge key={s.name} tone="missing">
                          <AlertTriangle className="h-3 w-3" /> {s.name}
                        </SkillBadge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid min-w-[260px] grid-cols-3 gap-4 lg:border-l lg:border-border/60 lg:pl-6">
                  {[
                    { label: "Required", val: mr.required_skill_score, color: "#10B981" },
                    { label: "Preferred", val: mr.preferred_skill_score, color: "#6366F1" },
                    { label: "Experience", val: mr.experience_score, color: "#22D3EE" },
                  ].map((cat) => (
                    <div key={cat.label} className="space-y-1.5">
                      <div className="flex justify-between font-mono text-[10px]">
                        <span className="text-muted-foreground">{cat.label}</span>
                        <span className="font-bold">{cat.val != null ? `${Math.round(cat.val)}%` : "—"}</span>
                      </div>
                      <AnimatedProgressBar value={cat.val ?? 0} color={cat.color} />
                    </div>
                  ))}
                  <div className="col-span-3 flex justify-end pt-1">
                    <Link to={`/candidates/${mr.candidate}`}>
                      <Button variant="outline" size="sm" className="rounded-xl">
                        Inspect Full Breakdown & Evidence →
                      </Button>
                    </Link>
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
