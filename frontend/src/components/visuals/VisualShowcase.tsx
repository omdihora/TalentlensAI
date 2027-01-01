import { motion } from "framer-motion";
import {
  Activity,
  Award,
  CheckCircle2,
  Cpu,
  FileSearch,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { ScoreRing } from "@/components/ui/primitives";

const MARQUEE_ITEMS = [
  "Python", "Machine Learning", "PyTorch", "TensorFlow", "NLP", "React", "Next.js",
  "TypeScript", "Django REST", "FastAPI", "PostgreSQL", "Docker", "Kubernetes",
  "AWS", "OpenCV", "Scikit-learn", "LangChain", "RAG", "Redis", "CI/CD",
];

/** Smooth infinite looping marquee ribbon */
export function TechMarquee() {
  const doubled = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <div className="relative overflow-hidden border-y border-border/60 bg-muted/20 py-4">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-background to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-background to-transparent" />
      <motion.div
        className="flex w-max gap-3"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
      >
        {doubled.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className="glass-surface inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-xs font-medium whitespace-nowrap"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#7657FF] to-[#22D3EE]" />
            {item}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/** Perspective Glass Product Showcase — rich animated visual preview */
export function DashboardShowcaseFrame() {
  const candidates = [
    { name: "Riya Verma", role: "Senior Python Engineer", score: 94, skills: ["Python", "Django", "PostgreSQL"], exp: "4.5y", color: "#7657FF" },
    { name: "Arjun Mehta", role: "ML & NLP Specialist", score: 89, skills: ["PyTorch", "NLP", "Docker"], exp: "3.2y", color: "#22D3EE" },
    { name: "Elena Brooks", role: "Full-Stack Architect", score: 82, skills: ["React", "Node.js", "AWS"], exp: "5.0y", color: "#10B981" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 36, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto max-w-6xl"
    >
      {/* Ambient backlight halos */}
      <div className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-r from-[#7657FF]/25 via-[#22D3EE]/18 to-[#10B981]/18 blur-3xl opacity-80" />

      <div className="relative overflow-hidden rounded-[28px] border border-[#E9EAF0] bg-[#0B0D14] p-4 shadow-2xl sm:p-6">
        {/* Window chrome */}
        <div className="mb-5 flex items-center justify-between border-b border-[#E9EAF0] pb-3.5">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-rose-500/80" />
            <span className="h-3 w-3 rounded-full bg-amber-400/80" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
            <span className="ml-3 rounded-md bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-[#667085]">
              talentlens.ai/dashboard — live illustrative preview
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-2.5 py-0.5 font-mono text-[10px] text-[#10B981]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" /> Engine Active
          </span>
        </div>

        {/* Scanning laser sweep */}
        <motion.div
          animate={{ x: ["-100%", "220%"] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute inset-y-0 w-32 bg-gradient-to-r from-transparent via-[#22D3EE]/10 to-transparent skew-x-[-18deg]"
        />

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left KPI column */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-4">
            {[
              { label: "Resumes Analysed", val: "1,248", icon: FileSearch, c: "#7657FF" },
              { label: "Active Roles", val: "14", icon: Layers, c: "#22D3EE" },
              { label: "Avg Match Score", val: "86.4%", icon: TrendingUp, c: "#10B981" },
              { label: "Shortlisted", val: "92", icon: Award, c: "#F59E0B" },
            ].map((k, idx) => (
              <motion.div
                key={k.label}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 + idx * 0.08 }}
                className="rounded-2xl border border-[#E9EAF0] bg-[#151620]/90 p-3.5 text-white"
              >
                <k.icon className="h-4 w-4 mb-2" style={{ color: k.c }} />
                <div className="font-mono text-lg font-bold">{k.val}</div>
                <div className="text-[10px] text-[#667085]">{k.label}</div>
              </motion.div>
            ))}

            {/* Mini animated bar chart */}
            <div className="col-span-2 rounded-2xl border border-[#E9EAF0] bg-[#151620]/90 p-4">
              <div className="mb-3 flex items-center justify-between text-[11px] text-[#475467]">
                <span className="font-semibold flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-[#22D3EE]" /> Weekly Screening Volume
                </span>
                <span className="font-mono text-[10px] text-[#10B981]">+28%</span>
              </div>
              <div className="flex items-end gap-2 h-20">
                {[38, 62, 48, 82, 70, 96, 88].map((h, i) => (
                  <motion.div
                    key={i}
                    initial={{ height: 0 }}
                    whileInView={{ height: `${h}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.7, delay: 0.2 + i * 0.06 }}
                    className="flex-1 rounded-t-md bg-gradient-to-t from-[#7657FF] to-[#22D3EE]"
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right live candidate cards */}
          <div className="space-y-3 lg:col-span-8">
            {candidates.map((c, idx) => (
              <motion.div
                key={c.name}
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15 + idx * 0.12 }}
                whileHover={{ scale: 1.015, x: 4 }}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E9EAF0] bg-[#151620]/90 p-4 text-white transition-colors hover:border-[#7657FF]/60"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-2xl font-display text-sm font-bold text-white shadow-lg"
                    style={{ background: `linear-gradient(135deg, ${c.color}, #0B0D14)` }}
                  >
                    {c.name.split(" ").map((w) => w[0]).join("")}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold">{c.name}</span>
                      <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 font-mono text-[9px] text-[#10B981]">
                        {c.exp}
                      </span>
                    </div>
                    <p className="text-xs text-[#667085]">{c.role}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {c.skills.map((s) => (
                        <span key={s} className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[9px] text-[#475467]">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <ScoreRing score={c.score} size={56} strokeWidth={5} />
                </div>
              </motion.div>
            ))}

            <p className="text-right font-mono text-[10px] text-[#667085]">
              * Illustrative synthetic dashboard preview for demonstration only.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/** Animated optical neural core illustration */
export function AnimatedOpticsVisual() {
  return (
    <div className="relative mx-auto flex h-[320px] w-full max-w-[440px] items-center justify-center overflow-hidden rounded-3xl border border-[#E9EAF0] bg-[#08090E] p-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(118,87,255,0.3),transparent_55%),radial-gradient(circle_at_75%_70%,rgba(34,211,238,0.25),transparent_50%)]" />

      {/* Rotating concentric optical rings */}
      {[180, 130, 86].map((size, i) => (
        <motion.div
          key={size}
          animate={{ rotate: i % 2 === 0 ? 360 : -360 }}
          transition={{ duration: 18 + i * 7, repeat: Infinity, ease: "linear" }}
          className="absolute rounded-full border border-dashed"
          style={{
            width: size,
            height: size,
            borderColor: i === 0 ? "rgba(118,87,255,0.45)" : i === 1 ? "rgba(34,211,238,0.45)" : "rgba(16,185,129,0.5)",
          }}
        >
          <span
            className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full shadow-lg"
            style={{ backgroundColor: i === 0 ? "#7657FF" : i === 1 ? "#22D3EE" : "#10B981" }}
          />
        </motion.div>
      ))}

      {/* Core glass lens */}
      <motion.div
        animate={{ scale: [1, 1.07, 1] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
        className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7657FF] to-[#22D3EE] shadow-[0_0_40px_rgba(118,87,255,0.6)]"
      >
        <Sparkles className="h-7 w-7 text-white" />
      </motion.div>

      {/* Corner floating chips */}
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 3.8, repeat: Infinity }}
        className="absolute top-4 left-4 flex items-center gap-1.5 rounded-xl border border-[#E9EAF0] bg-[#151620]/85 px-2.5 py-1.5 font-mono text-[10px] text-white backdrop-blur-md"
      >
        <Cpu className="h-3 w-3 text-[#22D3EE]" /> Hybrid NLP
      </motion.div>
      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 4.2, repeat: Infinity }}
        className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-xl border border-[#E9EAF0] bg-[#151620]/85 px-2.5 py-1.5 font-mono text-[10px] text-white backdrop-blur-md"
      >
        <ShieldCheck className="h-3 w-3 text-[#10B981]" /> Zero Auto-Reject
      </motion.div>
      <motion.div
        animate={{ x: [0, 5, 0] }}
        transition={{ duration: 4.5, repeat: Infinity }}
        className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded-xl border border-[#E9EAF0] bg-[#151620]/85 px-2.5 py-1.5 font-mono text-[10px] text-white backdrop-blur-md"
      >
        <Zap className="h-3 w-3 text-[#F59E0B]" /> 1.9ms / Fixture
      </motion.div>
    </div>
  );
}

/** Rich visual team collaboration & human-in-the-loop illustration */
export function CollaborationVisual() {
  const reviewers = [
    { initials: "AM", name: "Aarav M.", role: "Hiring Lead", status: "Approved Match", color: "#7657FF" },
    { initials: "SK", name: "Sofia K.", role: "ML Engineer", status: "Added Tech Qs", color: "#22D3EE" },
    { initials: "DR", name: "David R.", role: "Recruiter", status: "Shortlisted", color: "#10B981" },
  ];

  return (
    <div className="glass-surface relative overflow-hidden rounded-3xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 font-display text-sm font-bold">
          <Users className="h-4 w-4 text-[#7657FF]" /> Human Review Team
        </span>
        <span className="flex items-center gap-1 font-mono text-[10px] text-[#10B981]">
          <GitBranch className="h-3 w-3" /> Audited Decisions
        </span>
      </div>
      <div className="space-y-2.5">
        {reviewers.map((r, i) => (
          <motion.div
            key={r.name}
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.12 }}
            className="flex items-center justify-between rounded-2xl border border-border/60 bg-background/60 p-3"
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white"
                style={{ backgroundColor: r.color }}
              >
                {r.initials}
              </div>
              <div>
                <div className="text-xs font-bold">{r.name}</div>
                <div className="text-[10px] text-muted-foreground">{r.role}</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/10 px-2.5 py-1 font-mono text-[9px] font-semibold text-[#10B981]">
              <CheckCircle2 className="h-3 w-3" /> {r.status}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
