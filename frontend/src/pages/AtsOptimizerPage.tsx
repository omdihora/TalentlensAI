import { AtsOptimizerPanel } from "@/components/AtsOptimizerPanel";

export function AtsOptimizerPage({ mode = "recruiter" }: { mode?: "recruiter" | "candidate" }) {
  return (
    <div className="space-y-6">
      <AtsOptimizerPanel mode={mode} />
    </div>
  );
}
