import { motion } from "framer-motion";
import { ChartContainer } from "@/components/ui/PremiumCards";

/** Real database-driven Recruitment Funnel visualization. */
export function RecruitmentFunnel({
  uploaded = 0,
  analysed = 0,
  shortlisted = 0,
  interviewed = 0,
  selected = 0,
}: {
  uploaded: number;
  analysed: number;
  shortlisted: number;
  interviewed?: number;
  selected?: number;
}) {
  const stages = [
    { label: "Uploaded Resumes", count: uploaded, color: "#635BFF" },
    { label: "Analysed & Matched", count: analysed, color: "#3B82F6" },
    { label: "Shortlisted", count: shortlisted, color: "#06B6D4" },
    { label: "Interview Scheduled", count: interviewed, color: "#A78BFA" },
    { label: "Selected", count: selected, color: "#10B981" },
  ];
  const maxVal = Math.max(1, ...stages.map((s) => s.count));

  return (
    <ChartContainer title="Recruitment Funnel" subtitle="Live pipeline conversion metrics">
      <div className="space-y-3">
        {stages.map((st, idx) => {
          const pct = st.count > 0 ? Math.max(12, (st.count / maxVal) * 100) : 0;
          return (
            <div key={st.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium">{st.label}</span>
                <span className="font-mono font-bold">{st.count}</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-muted">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.65, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: st.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ChartContainer>
  );
}
