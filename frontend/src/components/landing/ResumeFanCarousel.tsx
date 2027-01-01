import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";

interface DemoResume {
  id: string;
  initials: string;
  name: string;
  role: string;
  location: string;
  email: string;
  phone: string;
  score: number;
  exp: string;
  education: string;
  skills: string[];
  highlighted: string[];
  experience: { title: string; company: string; period: string; note: string }[];
  project: string;
  accent: string;
  tint: string;
}

const DEMO_RESUMES: DemoResume[] = [
  {
    id: "ml",
    initials: "AP",
    name: "Aarav Patel",
    role: "AI / ML Engineer",
    location: "Bengaluru, IN",
    email: "aarav.demo@example.com",
    phone: "+91 90000 01001",
    score: 94,
    exp: "3.2 yrs",
    education: "B.Tech, Computer Science (2023)",
    skills: ["Python", "PyTorch", "LLMs", "FastAPI", "PostgreSQL", "Docker"],
    highlighted: ["Python", "PyTorch", "LLMs", "FastAPI"],
    experience: [
      { title: "ML Engineer", company: "Nova Labs", period: "2023 – Present", note: "Reduced inference latency by 38% across 12M requests/mo." },
      { title: "AI Intern", company: "DataGrid", period: "2022 – 2023", note: "Built document classification pipeline with 96% F1." },
    ],
    project: "Semantic RAG Assistant using embeddings & vector search.",
    accent: "#635BFF",
    tint: "#EDE9FE",
  },
  {
    id: "fs",
    initials: "MS",
    name: "Maya Shah",
    role: "Full Stack Developer",
    location: "Pune, IN",
    email: "maya.demo@example.com",
    phone: "+91 90000 01002",
    score: 89,
    exp: "2.8 yrs",
    education: "B.E., Software Eng. (2023)",
    skills: ["React", "TypeScript", "Node.js", "Django", "PostgreSQL", "AWS"],
    highlighted: ["React", "TypeScript", "PostgreSQL"],
    experience: [
      { title: "Software Engineer", company: "CloudDesk", period: "2023 – Present", note: "Shipped real-time billing dashboard for 4,000+ teams." },
      { title: "Frontend Intern", company: "PixelCraft", period: "2022 – 2023", note: "Cut initial bundle size by 44% via lazy splitting." },
    ],
    project: "Collaborative task platform with role-based permissions.",
    accent: "#2563EB",
    tint: "#DBEAFE",
  },
  {
    id: "ds",
    initials: "RV",
    name: "Rohan Verma",
    role: "Data Scientist",
    location: "Hyderabad, IN",
    email: "rohan.demo@example.com",
    phone: "+91 90000 01003",
    score: 91,
    exp: "3.5 yrs",
    education: "M.Sc., Data Science (2022)",
    skills: ["Python", "SQL", "Scikit-learn", "Pandas", "Tableau", "Spark"],
    highlighted: ["Python", "SQL", "Scikit-learn"],
    experience: [
      { title: "Data Scientist", company: "MetricFlow", period: "2022 – Present", note: "Built churn prediction model saving $420k annually." },
      { title: "Analyst", company: "InsightCo", period: "2021 – 2022", note: "Automated KPI dashboards replacing 10 hrs/wk manual work." },
    ],
    project: "Demand forecasting engine across 180 retail regions.",
    accent: "#0891B2",
    tint: "#CFFAFE",
  },
  {
    id: "ux",
    initials: "IN",
    name: "Ishita Nair",
    role: "UI / UX Designer",
    location: "Mumbai, IN",
    email: "ishita.demo@example.com",
    phone: "+91 90000 01004",
    score: 86,
    exp: "2.5 yrs",
    education: "B.Des, Interaction Design (2023)",
    skills: ["Figma", "Design Systems", "Prototyping", "UX Research", "HTML/CSS"],
    highlighted: ["Figma", "Design Systems", "UX Research"],
    experience: [
      { title: "Product Designer", company: "StudioLoom", period: "2023 – Present", note: "Led unified design system used across 6 SaaS apps." },
      { title: "Design Intern", company: "WaveUI", period: "2022 – 2023", note: "Improved onboarding completion rate by 27%." },
    ],
    project: "Accessible hiring workflow kit with 140+ Figma tokens.",
    accent: "#7C3AED",
    tint: "#F3E8FF",
  },
  {
    id: "py",
    initials: "KD",
    name: "Kabir Desai",
    role: "Python Developer",
    location: "Ahmedabad, IN",
    email: "kabir.demo@example.com",
    phone: "+91 90000 01005",
    score: 92,
    exp: "2.9 yrs",
    education: "MCA, Computer Apps (2023)",
    skills: ["Python", "Django", "DRF", "Celery", "Redis", "PostgreSQL"],
    highlighted: ["Python", "Django", "Redis", "PostgreSQL"],
    experience: [
      { title: "Backend Engineer", company: "CoreStack", period: "2023 – Present", note: "Designed async email & PDF pipelines handling 50k/day." },
      { title: "Python Intern", company: "SoftPeak", period: "2022 – 2023", note: "Built REST APIs with JWT auth & full pytest coverage." },
    ],
    project: "Distributed job queue monitor with retry telemetry.",
    accent: "#059669",
    tint: "#D1FAE5",
  },
];

export function ResumeFanCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [scanCycle, setScanCycle] = useState(0);

  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => {
      setActive((prev) => (prev + 1) % DEMO_RESUMES.length);
      setScanCycle((c) => c + 1);
    }, 4400);
    return () => window.clearInterval(t);
  }, [paused]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setActive((p) => (p + 1) % DEMO_RESUMES.length);
      if (e.key === "ArrowLeft") setActive((p) => (p - 1 + DEMO_RESUMES.length) % DEMO_RESUMES.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const current = DEMO_RESUMES[active];

  const getOffset = (idx: number) => {
    const n = DEMO_RESUMES.length;
    let diff = idx - active;
    if (diff > n / 2) diff -= n;
    if (diff < -n / 2) diff += n;
    return diff;
  };

  return (
    <div className="relative mx-auto mt-14 max-w-[1280px] px-4">
      {/* Subtle Demonstration Data label */}
      <div className="mb-4 flex items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E9EAF0] bg-[#F7F8FC] px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#667085]">
          Interactive Preview · Demonstration Data
        </span>
      </div>

      {/* Curved Fan Stage */}
      <div
        className="relative flex h-[430px] items-center justify-center overflow-hidden sm:h-[460px]"
        style={{ perspective: "1400px" }}
      >
        {DEMO_RESUMES.map((res, idx) => {
          const offset = getOffset(idx);
          const abs = Math.abs(offset);
          const isCenter = offset === 0;
          const xPos = offset * (typeof window !== "undefined" && window.innerWidth < 640 ? 150 : 225);
          const yPos = abs * 22;
          const rotateZ = offset * 6.5;
          const rotateY = offset * -14;
          const scale = isCenter ? 1.03 : Math.max(0.76, 0.9 - abs * 0.08);
          const zIndex = 30 - abs * 10;
          const opacity = abs > 2 ? 0 : isCenter ? 1 : 0.72;

          return (
            <motion.button
              key={res.id}
              type="button"
              onClick={() => {
                setActive(idx);
                setScanCycle((c) => c + 1);
              }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (info.offset.x < -50) setActive((p) => (p + 1) % DEMO_RESUMES.length);
                else if (info.offset.x > 50)
                  setActive((p) => (p - 1 + DEMO_RESUMES.length) % DEMO_RESUMES.length);
              }}
              animate={{
                x: xPos,
                y: yPos,
                rotateZ,
                rotateY,
                scale,
                opacity,
              }}
              transition={{ type: "spring", stiffness: 220, damping: 24 }}
              style={{ zIndex }}
              className={`absolute w-[270px] sm:w-[300px] rounded-2xl border bg-white p-5 text-left transition-colors ${
                isCenter
                  ? "paper-shadow-active border-[#635BFF]/40"
                  : "paper-shadow border-[#E9EAF0] hover:border-[#635BFF]/30"
              }`}
            >
              {/* Soft indigo scan sweep on active center resume */}
              {isCenter && (
                <motion.div
                  key={`scan-${scanCycle}-${res.id}`}
                  initial={{ top: "4%", opacity: 0 }}
                  animate={{ top: ["4%", "92%"], opacity: [0, 0.95, 0.95, 0] }}
                  transition={{ duration: 2.2, ease: "easeInOut" }}
                  className="pointer-events-none absolute inset-x-3 z-20 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#635BFF] to-transparent shadow-[0_0_16px_4px_rgba(99,91,255,0.28)]"
                />
              )}

              {/* Resume Header */}
              <div className="flex items-start justify-between border-b border-[#E9EAF0] pb-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-xs font-bold"
                    style={{ backgroundColor: res.tint, color: res.accent }}
                  >
                    {res.initials}
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold text-[#101828]">{res.name}</div>
                    <div className="text-[11px] font-medium" style={{ color: res.accent }}>
                      {res.role}
                    </div>
                  </div>
                </div>
                {isCenter && (
                  <motion.span
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.35 }}
                    className="rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#059669]"
                  >
                    {res.score}% Match
                  </motion.span>
                )}
              </div>

              {/* Contact */}
              <div className="mt-2.5 flex flex-wrap gap-x-2 text-[9.5px] text-[#667085] font-mono">
                <span>{res.location}</span>
                <span>·</span>
                <span>{res.exp}</span>
              </div>

              {/* Skills */}
              <div className="mt-3">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#98A2B3]">
                  Skills
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {res.skills.map((sk) => {
                    const hl = isCenter && res.highlighted.includes(sk);
                    return (
                      <span
                        key={sk}
                        className="rounded-md px-1.5 py-0.5 text-[9.5px] font-medium transition-colors"
                        style={
                          hl
                            ? { backgroundColor: res.tint, color: res.accent }
                            : { backgroundColor: "#F7F8FC", color: "#475467" }
                        }
                      >
                        {sk}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Experience */}
              <div className="mt-3 space-y-2 border-t border-[#E9EAF0] pt-2.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#98A2B3]">
                  Experience
                </div>
                {res.experience.map((ex) => (
                  <div key={ex.company}>
                    <div className="flex items-baseline justify-between text-[10px]">
                      <span className="font-semibold text-[#101828]">
                        {ex.title} · {ex.company}
                      </span>
                      <span className="font-mono text-[8.5px] text-[#98A2B3]">{ex.period}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-[#667085]">
                      {ex.note}
                    </p>
                  </div>
                ))}
              </div>

              {/* Project + Education */}
              <div className="mt-2.5 border-t border-[#E9EAF0] pt-2">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#98A2B3]">
                  Key Project
                </div>
                <p className="mt-0.5 line-clamp-1 text-[9.5px] text-[#475467]">{res.project}</p>
                <div className="mt-2 font-mono text-[9px] text-[#667085]">{res.education}</div>
              </div>
            </motion.button>
          );
        })}

        {/* Floating Extracted Analysis Card on Desktop */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, x: 24, y: 12 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-6 bottom-8 z-40 hidden w-[235px] rounded-2xl border border-[#E9EAF0] bg-white/95 p-4 backdrop-blur-md lg:block paper-shadow"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#635BFF]">
                Extracted Analysis
              </span>
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            </div>
            <div className="mt-2 font-display text-sm font-bold text-[#101828]">{current.name}</div>
            <div className="text-[11px] text-[#667085]">{current.role}</div>
            <div className="mt-3 space-y-1.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#667085]">Match Score</span>
                <span className="font-mono font-bold text-[#101828]">{current.score}/100</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${current.score}%` }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: current.accent }}
                />
              </div>
              <div className="pt-1 flex flex-wrap gap-1">
                {current.highlighted.slice(0, 3).map((s) => (
                  <span
                    key={s}
                    className="rounded bg-[#EDE9FE] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#5146E5]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setActive((p) => (p - 1 + DEMO_RESUMES.length) % DEMO_RESUMES.length)}
          aria-label="Previous resume"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E9EAF0] bg-white text-[#101828] shadow-sm hover:border-[#635BFF]/40 hover:text-[#635BFF]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-1.5 px-2">
          {DEMO_RESUMES.map((r, idx) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setActive(idx)}
              aria-label={`Show ${r.role}`}
              className={`h-2 rounded-full transition-all ${
                idx === active ? "w-7 bg-[#635BFF]" : "w-2 bg-[#D5D9E2] hover:bg-[#98A2B3]"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setActive((p) => (p + 1) % DEMO_RESUMES.length)}
          aria-label="Next resume"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E9EAF0] bg-white text-[#101828] shadow-sm hover:border-[#635BFF]/40 hover:text-[#635BFF]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="ml-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E9EAF0] bg-white px-3 text-xs font-medium text-[#475467] shadow-sm hover:border-[#635BFF]/40 hover:text-[#635BFF]"
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          {paused ? "Play" : "Pause"}
        </button>
        <button
          type="button"
          onClick={() => {
            setActive(0);
            setScanCycle((c) => c + 1);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E9EAF0] bg-white px-3 text-xs font-medium text-[#475467] shadow-sm hover:border-[#635BFF]/40 hover:text-[#635BFF]"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Replay
        </button>
      </div>
    </div>
  );
}
