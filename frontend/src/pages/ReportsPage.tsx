import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { api, API_BASE_URL } from "@/api/client";
import { PremiumCard } from "@/components/ui/PremiumCards";
import { Button } from "@/components/ui/primitives";
import type { CandidateListItem, JobDescription } from "@/types";

function downloadWithAuth(url: string, filename: string) {
  const token = localStorage.getItem("tl_access_token");
  fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.blob())
    .then((blob) => {
      const obj = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = obj;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(obj);
    });
}

export function ReportsPage() {
  const jobsQuery = useQuery({
    queryKey: ["jobs-list"],
    queryFn: async () => (await api.get<JobDescription[]>("/jobs/")).data,
  });
  const candsQuery = useQuery({
    queryKey: ["candidates-all"],
    queryFn: async () => (await api.get<CandidateListItem[]>("/candidates/")).data,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Reports & Exports</h1>
        <p className="text-sm text-muted-foreground">
          Download detailed multi-section PDF dossiers, Excel workbooks with math formulas, and OWASP-safe CSV exports.
        </p>
      </div>

      <PremiumCard variant="gradient" hover={false} spotlight={false} className="p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-bold text-white">Full Candidate Roster (CSV)</h3>
          <p className="mt-1 text-xs text-indigo-100/90">
            Exports all candidates in your workspace with formula-injection protection.
          </p>
        </div>
        <Button
          onClick={() => downloadWithAuth(`${API_BASE_URL}/reports/candidates/csv/`, "TalentLens_Candidates.csv")}
          className="rounded-xl bg-white text-[#4F46E5] hover:bg-indigo-50 font-semibold shadow-lg"
        >
          <Download className="h-4 w-4" /> Download CSV
        </Button>
      </PremiumCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <PremiumCard className="p-6 space-y-4" hover={false}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10B981]/12 text-[#10B981]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold">Job Matching Workbooks</h3>
              <p className="text-xs text-muted-foreground">Formatted Excel (.xlsx) with category scores & formula</p>
            </div>
          </div>
          <div className="space-y-2.5">
            {(jobsQuery.data || []).map((j) => (
              <div key={j.id} className="flex items-center justify-between rounded-2xl border border-border/70 bg-muted/30 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{j.title}</div>
                  <div className="font-mono text-[10px] text-muted-foreground">{j.matches_count} matches · v{j.current_version}</div>
                </div>
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => downloadWithAuth(`${API_BASE_URL}/reports/job/${j.id}/excel/`, `TalentLens_${j.title}.xlsx`)}>
                  XLSX
                </Button>
              </div>
            ))}
            {(!jobsQuery.data || jobsQuery.data.length === 0) && (
              <p className="py-6 text-center text-xs text-muted-foreground">No job descriptions yet.</p>
            )}
          </div>
        </PremiumCard>

        <PremiumCard className="p-6 space-y-4" hover={false}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#6366F1]/12 text-[#6366F1]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold">Detailed Candidate Dossiers</h3>
              <p className="text-xs text-muted-foreground">Multi-section PDF with skills evidence, projects & interview Qs</p>
            </div>
          </div>
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {(candsQuery.data || []).slice(0, 20).map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-2xl border border-border/70 bg-muted/30 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{c.full_name}</div>
                  <div className="text-xs text-muted-foreground truncate">{c.email || "Not provided"}</div>
                </div>
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => downloadWithAuth(`${API_BASE_URL}/reports/candidate/${c.id}/pdf/`, `TalentLens_Detailed_Report_${c.full_name}.pdf`)}>
                  PDF Report
                </Button>
              </div>
            ))}
            {(!candsQuery.data || candsQuery.data.length === 0) && (
              <p className="py-6 text-center text-xs text-muted-foreground">No candidates uploaded yet.</p>
            )}
          </div>
        </PremiumCard>
      </div>
    </div>
  );
}
