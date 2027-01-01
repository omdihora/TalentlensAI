import { useRef, useState } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Layers,
  Mail,
  ScanLine,
  Target,
  Users,
} from "lucide-react";

const SHOWCASE_TABS = [
  { id: "screening", label: "Resume Screening", icon: ScanLine },
  { id: "management", label: "Candidate Management", icon: Users },
  { id: "matching", label: "AI Matching", icon: Target },
  { id: "email", label: "Email Automation", icon: Mail },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export function InteractiveProductShowcase() {
  const [tab, setTab] = useState("screening");
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center center"],
  });
  const rotateX = useTransform(scrollYProgress, [0, 1], [10, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.95, 1]);

  return (
    <section id="features" ref={ref} className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:py-28">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex rounded-full bg-[#EDE9FE] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#5146E5]">
          Product Showcase
        </span>
        <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#101828] sm:text-5xl">
          One workspace for every hiring stage.
        </h2>
        <p className="mt-3 text-base text-[#667085]">
          Switch tabs to explore how TalentLens AI brings parsing, matching, inbox automation, and reporting together.
        </p>
      </div>

      {/* Shared layout tab pills */}
      <div className="mt-10 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#E9EAF0] bg-[#F7F8FC] p-1.5 mx-auto w-fit max-w-full">
        {SHOWCASE_TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                active ? "text-[#101828]" : "text-[#667085] hover:text-[#101828]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="showcase-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-white shadow-sm border border-[#E9EAF0]"
                />
              )}
              <t.icon className={`relative z-10 h-3.5 w-3.5 ${active ? "text-[#635BFF]" : ""}`} />
              <span className="relative z-10 whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Browser Preview Window */}
      <div className="relative mt-10" style={{ perspective: "1400px" }}>
        <div className="pointer-events-none absolute -inset-x-6 -bottom-6 top-8 rounded-[36px] bg-gradient-to-b from-[#EDE9FE]/70 via-[#E0E7FF]/40 to-transparent blur-2xl" />
        <motion.div
          style={{ rotateX, scale }}
          className="relative overflow-hidden rounded-3xl border border-[#E9EAF0] bg-white shadow-[0_24px_80px_-24px_rgba(16,24,40,0.16)]"
        >
          {/* Browser Chrome */}
          <div className="flex h-11 items-center justify-between border-b border-[#E9EAF0] bg-[#F7F8FC] px-4">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FCA5A5]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#FCD34D]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#6EE7B7]" />
            </div>
            <div className="rounded-md border border-[#E9EAF0] bg-white px-4 py-1 font-mono text-[10px] text-[#667085]">
              app.talentlens.ai / {tab}
            </div>
            <span className="rounded-full bg-[#EDE9FE] px-2.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#5146E5]">
              Demo
            </span>
          </div>

          {/* Animated Tab Content */}
          <div className="min-h-[340px] p-6 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="grid gap-5 md:grid-cols-12"
              >
                {tab === "screening" && (
                  <>
                    <div className="md:col-span-5 rounded-2xl border border-[#E9EAF0] bg-[#F7F8FC] p-5 space-y-3">
                      <div className="text-xs font-bold text-[#101828]">Uploaded PDF Document</div>
                      <div className="relative rounded-xl border border-[#E9EAF0] bg-white p-4 space-y-2.5 overflow-hidden">
                        <div className="animate-scan-sweep pointer-events-none absolute inset-x-0 h-[2px] bg-[#635BFF]" />
                        <div className="h-3 w-32 rounded bg-[#101828]/15" />
                        <div className="h-2 w-48 rounded bg-[#667085]/20" />
                        <div className="pt-2 flex flex-wrap gap-1.5">
                          {["Python", "Django", "React", "PostgreSQL"].map((s) => (
                            <span key={s} className="rounded bg-[#EDE9FE] px-2 py-0.5 text-[10px] font-semibold text-[#5146E5]">{s}</span>
                          ))}
                        </div>
                        <div className="space-y-1.5 pt-2">
                          <div className="h-2 w-full rounded bg-[#E9EAF0]" />
                          <div className="h-2 w-5/6 rounded bg-[#E9EAF0]" />
                          <div className="h-2 w-4/6 rounded bg-[#E9EAF0]" />
                        </div>
                      </div>
                    </div>
                    <div className="md:col-span-7 grid gap-3 sm:grid-cols-2">
                      {[
                        { k: "ATS Score", v: "92 / 100", c: "#10B981", bg: "#ECFDF5" },
                        { k: "Experience", v: "3.2 yrs", c: "#635BFF", bg: "#EDE9FE" },
                        { k: "Education", v: "B.Tech CS", c: "#2563EB", bg: "#DBEAFE" },
                        { k: "Mistakes Found", v: "2 minor", c: "#F59E0B", bg: "#FFFBEB" },
                      ].map((m) => (
                        <div key={m.k} className="rounded-2xl border border-[#E9EAF0] bg-white p-4">
                          <span className="inline-block rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold" style={{ backgroundColor: m.bg, color: m.c }}>{m.k}</span>
                          <div className="mt-3 font-mono text-2xl font-bold text-[#101828]">{m.v}</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {tab === "management" && (
                  <div className="md:col-span-12 space-y-2.5">
                    {[
                      { name: "Aarav Patel", role: "AI/ML Engineer", score: 94, status: "Shortlisted", color: "#059669", bg: "#ECFDF5" },
                      { name: "Maya Shah", role: "Full Stack Developer", score: 89, status: "Under Review", color: "#5146E5", bg: "#EDE9FE" },
                      { name: "Rohan Verma", role: "Data Scientist", score: 91, status: "Interview", color: "#2563EB", bg: "#DBEAFE" },
                      { name: "Kabir Desai", role: "Python Developer", score: 87, status: "New", color: "#475467", bg: "#F2F4F7" },
                    ].map((row) => (
                      <div key={row.name} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9EAF0] bg-white px-5 py-3.5 hover:border-[#635BFF]/30">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] font-display text-xs font-bold text-[#5146E5]">
                            {row.name.split(" ").map((x) => x[0]).join("")}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#101828]">{row.name}</div>
                            <div className="text-xs text-[#667085]">{row.role}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-sm font-bold text-[#101828]">{row.score}%</span>
                          <span className="rounded-full px-3 py-1 text-[11px] font-semibold" style={{ backgroundColor: row.bg, color: row.color }}>{row.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "matching" && (
                  <>
                    <div className="md:col-span-6 space-y-3 rounded-2xl border border-[#E9EAF0] bg-[#F7F8FC] p-5">
                      <div className="text-xs font-bold text-[#101828]">Explainable Score Breakdown</div>
                      {[
                        { label: "Required Skills", val: 95, col: "#635BFF" },
                        { label: "Preferred Skills", val: 82, col: "#2563EB" },
                        { label: "Relevant Experience", val: 90, col: "#10B981" },
                        { label: "Projects & Education", val: 88, col: "#7C3AED" },
                      ].map((bar) => (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-[#475467]">{bar.label}</span>
                            <span className="font-mono font-bold text-[#101828]">{bar.val}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${bar.val}%` }}
                              transition={{ duration: 0.7 }}
                              className="h-full rounded-full"
                              style={{ backgroundColor: bar.col }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="md:col-span-6 flex flex-col justify-center items-center rounded-2xl border border-[#E9EAF0] bg-white p-6 text-center">
                      <div className="font-mono text-5xl font-bold text-[#635BFF]">91.4</div>
                      <div className="mt-1 text-sm font-semibold text-[#101828]">High Documented Alignment</div>
                      <p className="mt-2 max-w-xs text-xs text-[#667085]">
                        Every point traces directly to verified evidence inside the resume — zero black-box guessing.
                      </p>
                    </div>
                  </>
                )}

                {tab === "email" && (
                  <div className="md:col-span-12 grid gap-4 md:grid-cols-3">
                    {[
                      { title: "Auto-Synced Gmail", desc: "Incoming applications arrive directly in your Recruitment Inbox with attachments parsed.", badge: "Connected" },
                      { title: "Editable Composer", desc: "Send interview invites or custom updates to one or multiple candidates in seconds.", badge: "Bulk Mail" },
                      { title: "Google Sheets & Excel", desc: "Export styled 37-column workbooks or keep status sheets updated automatically.", badge: "Synced" },
                    ].map((card) => (
                      <div key={card.title} className="rounded-2xl border border-[#E9EAF0] bg-[#F7F8FC] p-5 space-y-2.5">
                        <span className="inline-block rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#635BFF] border border-[#E9EAF0]">{card.badge}</span>
                        <h4 className="font-display text-sm font-bold text-[#101828]">{card.title}</h4>
                        <p className="text-xs leading-relaxed text-[#667085]">{card.desc}</p>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "analytics" && (
                  <div className="md:col-span-12 grid gap-4 md:grid-cols-12 items-end">
                    <div className="md:col-span-8 flex h-52 items-end gap-3 rounded-2xl border border-[#E9EAF0] bg-[#F7F8FC] p-6">
                      {[42, 68, 54, 86, 74, 96, 82, 91].map((h, i) => (
                        <motion.div
                          key={i}
                          initial={{ height: 0 }}
                          animate={{ height: `${h}%` }}
                          transition={{ duration: 0.6, delay: i * 0.05 }}
                          className="flex-1 rounded-t-xl bg-gradient-to-t from-[#635BFF] to-[#A5B4FC]"
                        />
                      ))}
                    </div>
                    <div className="md:col-span-4 space-y-3">
                      <div className="rounded-2xl border border-[#E9EAF0] bg-white p-4">
                        <div className="text-xs text-[#667085]">Avg. Screen Time</div>
                        <div className="mt-1 font-mono text-2xl font-bold text-[#101828]">3.4s</div>
                      </div>
                      <div className="rounded-2xl border border-[#E9EAF0] bg-white p-4">
                        <div className="text-xs text-[#667085]">ATS Accuracy</div>
                        <div className="mt-1 font-mono text-2xl font-bold text-[#10B981]">100%</div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

const STORY_STEPS = [
  {
    num: "01",
    title: "Receive Applications",
    desc: "Emails and PDF uploads flow automatically into your Recruitment Inbox — zero manual downloading.",
    icon: Mail,
    bg: "#EDE9FE",
    accent: "#635BFF",
  },
  {
    num: "02",
    title: "Extract Information",
    desc: "Multi-engine OCR reads text, scanned PDFs, tables, contact details, dates, and education accurately.",
    icon: ScanLine,
    bg: "#DBEAFE",
    accent: "#2563EB",
  },
  {
    num: "03",
    title: "Understand Skills",
    desc: "Normalized skill intelligence separates Java from JavaScript and flags negations cleanly.",
    icon: Layers,
    bg: "#CFFAFE",
    accent: "#0891B2",
  },
  {
    num: "04",
    title: "Match Requirements",
    desc: "Deterministic formulas compare candidates against required & preferred job criteria transparently.",
    icon: Target,
    bg: "#F3E8FF",
    accent: "#7C3AED",
  },
  {
    num: "05",
    title: "Review Candidates",
    desc: "Human-in-the-loop cards with evidence, notes, shortlist controls, and one-click interview emails.",
    icon: CheckCircle2,
    bg: "#D1FAE5",
    accent: "#059669",
  },
];

export function StorytellingSection() {
  const [activeStep, setActiveStep] = useState(0);
  const current = STORY_STEPS[activeStep];

  return (
    <section id="how-it-works" className="border-y border-[#E9EAF0] bg-[#F7F8FC] py-20 lg:py-28">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <span className="inline-flex rounded-full bg-white border border-[#E9EAF0] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#635BFF]">
            How It Works
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#101828] sm:text-5xl">
            From application to insight.
          </h2>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-12 items-start">
          {/* Left: Numbered Steps */}
          <div className="lg:col-span-5 space-y-3">
            {STORY_STEPS.map((st, idx) => {
              const active = idx === activeStep;
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`w-full rounded-2xl border p-5 text-left transition-all ${
                    active
                      ? "border-[#635BFF]/40 bg-white shadow-[0_12px_36px_-14px_rgba(99,91,255,0.2)]"
                      : "border-transparent bg-transparent hover:bg-white/60"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold"
                      style={{
                        backgroundColor: active ? st.accent : "#FFFFFF",
                        color: active ? "#FFFFFF" : "#667085",
                        border: active ? "none" : "1px solid #E9EAF0",
                      }}
                    >
                      {st.num}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#101828]">{st.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#667085]">{st.desc}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Sticky Custom Illustration Canvas */}
          <div className="lg:col-span-7 lg:sticky lg:top-28">
            <div className="relative flex min-h-[380px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-[#E9EAF0] bg-white p-10 shadow-[0_16px_50px_-20px_rgba(16,24,40,0.12)]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.num}
                  initial={{ opacity: 0, scale: 0.94, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -12 }}
                  transition={{ duration: 0.3 }}
                  className="flex w-full max-w-md flex-col items-center text-center"
                >
                  <div
                    className="flex h-20 w-20 items-center justify-center rounded-3xl shadow-sm"
                    style={{ backgroundColor: current.bg, color: current.accent }}
                  >
                    <current.icon className="h-9 w-9" />
                  </div>
                  <span className="mt-6 font-mono text-xs font-bold uppercase tracking-widest" style={{ color: current.accent }}>
                    Step {current.num}
                  </span>
                  <h4 className="mt-2 font-display text-2xl font-bold text-[#101828]">
                    {current.title}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[#667085]">{current.desc}</p>

                  {/* Mini decorative live bar */}
                  <div className="mt-8 w-full rounded-2xl border border-[#E9EAF0] bg-[#F7F8FC] p-4">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#667085]">
                      <span>Pipeline Progress</span>
                      <span className="font-bold text-[#101828]">{(activeStep + 1) * 20}%</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(activeStep + 1) * 20}%` }}
                        transition={{ duration: 0.5 }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: current.accent }}
                      />
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const BENTO_FEATURES = [
  { title: "Intelligent Resume Parsing", desc: "Transforms messy PDFs and scanned pages into clean structured profiles.", icon: FileText, bg: "#EDE9FE", accent: "#635BFF", span: "md:col-span-2" },
  { title: "Email Automation", desc: "Automatically imports incoming Gmail applications and attachments.", icon: Mail, bg: "#DBEAFE", accent: "#2563EB", span: "" },
  { title: "Skill Intelligence", desc: "Normalizes aliases and prevents false keyword matches.", icon: Layers, bg: "#CFFAFE", accent: "#0891B2", span: "" },
  { title: "Candidate Matching", desc: "Side-by-side explainable alignment against any job description.", icon: Target, bg: "#F3E8FF", accent: "#7C3AED", span: "md:col-span-2" },
  { title: "Recruitment Analytics", desc: "Live funnel metrics, skill demand, and hiring velocity charts.", icon: BarChart3, bg: "#D1FAE5", accent: "#059669", span: "" },
  { title: "Spreadsheet Integration", desc: "Sync with Google Sheets or export styled 37-column Excel workbooks.", icon: FileSpreadsheet, bg: "#FEF3C7", accent: "#D97706", span: "" },
  { title: "Candidate Comparison", desc: "Compare top applicants side by side with clear evidence.", icon: GitCompare, bg: "#E0E7FF", accent: "#4F46E5", span: "" },
  { title: "Bulk Resume Processing", desc: "Upload dozens of resumes simultaneously with live progress.", icon: Users, bg: "#FCE7F3", accent: "#DB2777", span: "" },
];

export function BentoGridSection() {
  return (
    <section id="solutions" className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:py-28">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex rounded-full bg-[#EDE9FE] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#5146E5]">
          Capabilities
        </span>
        <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#101828] sm:text-5xl">
          Everything modern recruiting needs.
        </h2>
      </div>

      <div className="mt-12 grid gap-4 md:grid-cols-4">
        {BENTO_FEATURES.map((item) => (
          <motion.div
            key={item.title}
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
            className={`group card-elevated rounded-3xl p-6 ${item.span}`}
          >
            <div className="flex items-start justify-between">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105"
                style={{ backgroundColor: item.bg, color: item.accent }}
              >
                <item.icon className="h-5 w-5" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-[#98A2B3] opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#635BFF] group-hover:opacity-100" />
            </div>
            <h3 className="mt-5 font-display text-lg font-bold text-[#101828]">{item.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#667085]">{item.desc}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
