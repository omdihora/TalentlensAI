import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, HelpCircle, AlertTriangle, XCircle } from "lucide-react";

export interface NetworkEvidenceItem {
  category: string;
  requirement: string;
  status: string; // matched | related | missing | unverified | partial
  evidence_text?: string;
  page_number?: number | null;
}

/** Signature Interactive Skill Matching Network with animated curved SVG paths & traveling particles. */
export function SkillMatchNetwork({
  matchedRequired = [],
  missingRequired = [],
  matchedPreferred = [],
  relatedSkills = [],
  candidateSkills = [],
  onSelectEvidence,
}: {
  matchedRequired: { name: string; evidence?: string; page_number?: number | null }[];
  missingRequired: { name: string }[];
  matchedPreferred: { name: string; evidence?: string; page_number?: number | null }[];
  relatedSkills: { required: string; related_found: string }[];
  candidateSkills: string[];
  onSelectEvidence?: (item: { skill: string; evidence: string; page?: number | null }) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const { leftNodes, rightNodes, links } = useMemo(() => {
    const rList: { id: string; label: string; kind: "matched" | "related" | "missing" | "preferred"; evidence: string; page?: number | null }[] = [];
    const lSet = new Map<string, { id: string; label: string }>();

    matchedRequired.forEach((m) => {
      rList.push({ id: `req-${m.name}`, label: m.name, kind: "matched", evidence: m.evidence || "Verified in resume", page: m.page_number });
      lSet.set(m.name.toLowerCase(), { id: `cand-${m.name}`, label: m.name });
    });
    matchedPreferred.forEach((m) => {
      rList.push({ id: `pref-${m.name}`, label: m.name, kind: "preferred", evidence: m.evidence || "Preferred match", page: m.page_number });
      lSet.set(m.name.toLowerCase(), { id: `cand-${m.name}`, label: m.name });
    });
    relatedSkills.forEach((rel) => {
      rList.push({ id: `rel-${rel.required}`, label: rel.required, kind: "related", evidence: `Related documented skill: ${rel.related_found}` });
      lSet.set(rel.related_found.toLowerCase(), { id: `cand-${rel.related_found}`, label: rel.related_found });
    });
    missingRequired
      .filter((ms) => !relatedSkills.some((r) => r.required === ms.name))
      .slice(0, 6)
      .forEach((ms) => {
        rList.push({ id: `miss-${ms.name}`, label: ms.name, kind: "missing", evidence: "No explicit documentation found in resume" });
      });

    candidateSkills.slice(0, 4).forEach((cs) => {
      if (!lSet.has(cs.toLowerCase()) && lSet.size < 10) {
        lSet.set(cs.toLowerCase(), { id: `cand-${cs}`, label: cs });
      }
    });

    const lList = Array.from(lSet.values()).slice(0, 10);
    const trimmedR = rList.slice(0, 10);

    const edges: { fromIdx: number; toIdx: number; kind: "matched" | "related" | "preferred"; key: string; evidence: string; page?: number | null; skill: string }[] = [];
    trimmedR.forEach((r, toIdx) => {
      if (r.kind === "matched" || r.kind === "preferred") {
        const fromIdx = lList.findIndex((l) => l.label.toLowerCase() === r.label.toLowerCase());
        if (fromIdx >= 0) {
          edges.push({ fromIdx, toIdx, kind: r.kind, key: `${fromIdx}-${toIdx}`, evidence: r.evidence, page: r.page, skill: r.label });
        }
      } else if (r.kind === "related") {
        const relObj = relatedSkills.find((x) => x.required === r.label);
        if (relObj) {
          const fromIdx = lList.findIndex((l) => l.label.toLowerCase() === relObj.related_found.toLowerCase());
          if (fromIdx >= 0) {
            edges.push({ fromIdx, toIdx, kind: "related", key: `${fromIdx}-${toIdx}`, evidence: r.evidence, skill: r.label });
          }
        }
      }
    });

    return { leftNodes: lList, rightNodes: trimmedR, links: edges };
  }, [matchedRequired, missingRequired, matchedPreferred, relatedSkills, candidateSkills]);

  if (rightNodes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Match this candidate against a job description to visualize the interactive Skill Matching Network.
      </div>
    );
  }

  const rowH = 42;
  const height = Math.max(leftNodes.length, rightNodes.length) * rowH + 40;
  const leftX = 165;
  const rightX = 435;

  const yPos = (idx: number, total: number) => {
    const used = (total - 1) * rowH;
    const start = (height - used) / 2;
    return start + idx * rowH;
  };

  return (
    <div className="space-y-4">
      {/* Desktop SVG Network */}
      <div className="hidden overflow-x-auto rounded-2xl border border-border/70 bg-[#07080D] p-4 sm:block">
        <div className="mb-2 flex items-center justify-between px-2 font-mono text-[10px] uppercase tracking-widest text-slate-400">
          <span>Candidate Skills</span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-[#10B981]" /> Confirmed</span>
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-[#F59E0B]" /> Related</span>
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-[#635BFF]" /> Preferred</span>
          </div>
          <span>Job Requirements</span>
        </div>

        <svg viewBox={`0 0 600 ${height}`} className="w-full min-w-[540px] h-auto">
          {/* Curved glowing connection paths */}
          {links.map((edge) => {
            const y1 = yPos(edge.fromIdx, leftNodes.length);
            const y2 = yPos(edge.toIdx, rightNodes.length);
            const d = `M ${leftX} ${y1} C ${leftX + 110} ${y1}, ${rightX - 110} ${y2}, ${rightX} ${y2}`;
            const color = edge.kind === "matched" ? "#10B981" : edge.kind === "related" ? "#F59E0B" : "#635BFF";
            const isDimmed = hovered !== null && hovered !== edge.skill;
            return (
              <g key={edge.key} opacity={isDimmed ? 0.18 : 1} className="transition-opacity duration-200">
                <motion.path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={hovered === edge.skill ? 2.6 : 1.6}
                  strokeDasharray={edge.kind === "related" ? "6 5" : undefined}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.75, ease: "easeOut" }}
                />
                {/* Traveling particle */}
                <circle r="3" fill={color}>
                  <animateMotion dur="2.6s" repeatCount="indefinite" path={d} />
                </circle>
              </g>
            );
          })}

          {/* Left: Candidate skill pills */}
          {leftNodes.map((node, idx) => {
            const y = yPos(idx, leftNodes.length);
            return (
              <g key={node.id} transform={`translate(12, ${y - 14})`}>
                <rect width="150" height="28" rx="14" fill="#11131C" stroke="rgba(139,131,255,0.45)" strokeWidth="1" />
                <text x="14" y="18" fill="#F8FAFC" fontSize="11" fontWeight="600">
                  {node.label.slice(0, 19)}
                </text>
              </g>
            );
          })}

          {/* Right: Job requirements pills */}
          {rightNodes.map((node, idx) => {
            const y = yPos(idx, rightNodes.length);
            const stroke =
              node.kind === "matched"
                ? "#10B981"
                : node.kind === "related"
                ? "#F59E0B"
                : node.kind === "preferred"
                ? "#635BFF"
                : "#EF4444";
            return (
              <g
                key={node.id}
                transform={`translate(${rightX}, ${y - 14})`}
                onMouseEnter={() => setHovered(node.label)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectEvidence?.({ skill: node.label, evidence: node.evidence, page: node.page })}
                className="cursor-pointer"
              >
                <rect width="152" height="28" rx="14" fill="#11131C" stroke={stroke} strokeWidth="1.2" />
                <circle cx="14" cy="14" r="3.5" fill={stroke} />
                <text x="24" y="18" fill="#F8FAFC" fontSize="11" fontWeight="600">
                  {node.label.slice(0, 17)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Accessible Mobile List Fallback */}
      <div className="grid gap-2 sm:hidden">
        {rightNodes.map((n) => (
          <div key={n.id} className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3.5 py-2.5 text-xs">
            <span className="font-semibold">{n.label}</span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] capitalize">
              {n.kind === "matched" && <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />}
              {n.kind === "related" && <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B]" />}
              {n.kind === "preferred" && <HelpCircle className="h-3.5 w-3.5 text-[#635BFF]" />}
              {n.kind === "missing" && <XCircle className="h-3.5 w-3.5 text-[#EF4444]" />}
              {n.kind}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
