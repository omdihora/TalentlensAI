import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Lenis from "lenis";
import { motion, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileJson,
  Layers,
  ShieldCheck,
  Target,
  Upload,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  AuroraBackground,
  CountUp,
  MagneticButton,
  RotatingText,
  SplitBlurText,
  SpotlightCard,
} from "@/components/effects/MotionPrimitives";
import { AmbientParticles } from "@/components/effects/AmbientParticles";
import { ScoreRing } from "@/components/ui/primitives";
import {
  AnimatedOpticsVisual,
  CollaborationVisual,
  DashboardShowcaseFrame,
  TechMarquee,
} from "@/components/visuals/VisualShowcase";
import { useThemeStore } from "@/stores/authStore";

const ResumeScanner3D = lazy(() =>
  import("@/components/three/ResumeScanner3D").then((m) => ({ default: m.ResumeScanner3D }))
);

const STAGES = [
  {
    num: "01",
    title: "Upload",
    desc: "Drag and drop individual or bulk PDF resumes into private encrypted storage with SHA-256 duplicate protection.",
  },
  {
    num: "02",
    title: "Extract",
    desc: "Layout-aware PyMuPDF, pdfplumber, and OpenCV + Tesseract OCR convert raw PDFs into structured JSON profiles.",
  },
  {
    num: "03",
    title: "Match",
    desc: "Skill nodes link deterministically to job requirements with alias normalization, negation checks, and evidence quotes.",
  },
  {
    num: "04",
    title: "Review",
    desc: "Inspect transparent score breakdowns, interview questions, and side-by-side comparisons—humans always decide.",
  },
];

export function LandingPage() {
  const { theme } = useThemeStore();
  const [scrolled, setScrolled] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  useEffect(() => {
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      lenis.destroy();
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      {/* Continuous Scroll Progress Indicator */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-[#6366F1] via-[#A78BFA] to-[#22D3EE]"
      />
      {/* Floating Glass Navbar */}
      <div className="fixed top-4 left-0 right-0 z-40 flex justify-center px-4">
        <motion.header
          animate={{
            paddingLeft: scrolled ? 16 : 22,
            paddingRight: scrolled ? 16 : 22,
            scale: scrolled ? 0.97 : 1,
          }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
          className="glass-nav flex h-14 w-full max-w-6xl items-center justify-between rounded-2xl"
        >
          <a href="#home">
            <AppLogo size={32} />
          </a>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-muted-foreground md:flex">
            {[
              ["Home", "#home"],
              ["Features", "#features"],
              ["How It Works", "#how-it-works"],
              ["Technology", "#technology"],
              ["About", "#about"],
            ].map(([label, href]) => (
              <a
                key={label}
                href={href}
                className="transition-colors hover:text-[#7657FF] dark:hover:text-[#967BFF]"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/candidate/login"
              className="hidden rounded-xl px-3 py-2 text-xs font-semibold text-[#0891B2] dark:text-[#22D3EE] transition-colors hover:bg-[#22D3EE]/10 sm:inline-flex"
            >
              Candidate Login
            </Link>
            <Link
              to="/recruiter/login"
              className="hidden rounded-xl px-3 py-2 text-xs font-semibold text-foreground/85 transition-colors hover:text-foreground sm:inline-flex"
            >
              Recruiter Login
            </Link>
            <Link
              to="/recruiter/register"
              className="rounded-xl bg-[#7657FF] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#7657FF]/25 transition-all hover:bg-[#6645F5] dark:bg-[#967BFF] dark:text-[#08090E]"
            >
              Get Started
            </Link>
          </div>
        </motion.header>
      </div>

      {/* HERO */}
      <section id="home" className="relative overflow-hidden pt-28 pb-16 lg:pt-36 lg:pb-24">
        <AuroraBackground />
        <AmbientParticles density={42} className="opacity-70" />
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#7657FF]/25 bg-[#7657FF]/10 px-3.5 py-1.5 text-xs font-semibold text-[#7657FF] dark:text-[#967BFF]"
            >
              <Layers className="h-3.5 w-3.5" />
              AI-Powered Recruitment Intelligence
            </motion.div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[62px]">
              <SplitBlurText text="Discover Talent" />
              <br />
              <SplitBlurText text="Beyond The Resume." delayOffset={0.18} gradient />
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground sm:text-base">
              <span>Built for</span>
              <RotatingText
                items={[
                  "Intelligent Resume Screening",
                  "Semantic Skill Matching",
                  "Explainable Candidate Insights",
                  "Smarter Recruitment Decisions",
                ]}
              />
            </div>

            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Turn hundreds of resumes into meaningful insights with intelligent parsing,
              contextual skill matching and transparent candidate analysis.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register">
                <MagneticButton className="bg-[#7657FF] text-white shadow-lg shadow-[#7657FF]/30 hover:bg-[#6544F5] dark:bg-[#967BFF] dark:text-[#08090E]">
                  Start Screening
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </MagneticButton>
              </Link>
              <Link to="/login">
                <MagneticButton className="glass-surface text-foreground hover:border-[#7657FF]/40">
                  Explore Live Demo
                </MagneticButton>
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" /> 144+ Normalized Skills
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#22D3EE]" /> PII-Redacted Matching
              </span>
              <span className="flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-[#7657FF]" /> Deterministic Scoring
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Suspense
              fallback={
                <div className="flex h-[420px] items-center justify-center rounded-3xl border border-border/60 bg-card/40 text-xs text-muted-foreground">
                  Initializing 3D Resume Scanner...
                </div>
              }
            >
              <ResumeScanner3D dark={theme === "dark"} />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Infinite Animated Skill Marquee */}
      <TechMarquee />

      {/* Interactive Glass Product Showcase */}
      <section className="relative py-20 px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center mb-12">
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#7657FF] dark:text-[#22D3EE]">
            Product Showcase
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Every insight, illuminated in one workspace
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Real-time candidate scoring, explainable evidence rings, and live screening telemetry.
          </p>
        </div>
        <DashboardShowcaseFrame />
      </section>

      {/* Scroll-Driven How It Works */}
      <section id="how-it-works" className="relative py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#7657FF] dark:text-[#22D3EE]">
              Workflow
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              From raw PDF to explainable insight
            </h2>
          </div>

          <div className="mt-14 grid gap-10 lg:grid-cols-12 items-start">
            <div className="space-y-4 lg:col-span-6">
              {STAGES.map((st, idx) => (
                <motion.div
                  key={st.num}
                  onMouseEnter={() => setActiveStage(idx)}
                  onClick={() => setActiveStage(idx)}
                  onViewportEnter={() => setActiveStage(idx)}
                  viewport={{ amount: 0.6 }}
                  className={`cursor-pointer rounded-3xl border p-6 transition-all duration-300 ${
                    activeStage === idx
                      ? "glass-surface border-[#7657FF]/50 shadow-lg shadow-[#7657FF]/10"
                      : "border-border/50 bg-card/40 opacity-75 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span className="font-mono text-2xl font-bold text-gradient-brand">{st.num}</span>
                    <div>
                      <h3 className="font-display text-lg font-bold">{st.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{st.desc}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Sticky Interactive Stage Visualizer */}
            <div className="lg:sticky lg:top-28 lg:col-span-6">
              <div className="glass-surface relative overflow-hidden rounded-3xl p-8 min-h-[340px] flex flex-col justify-center">
                <div className="absolute right-4 top-4 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Stage 0{activeStage + 1} / 04
                </div>
                {activeStage === 0 && (
                  <motion.div key="s0" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center">
                    <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-dashed border-[#7657FF] bg-[#7657FF]/10 text-[#7657FF]">
                      <Upload className="h-10 w-10 animate-bounce" />
                    </div>
                    <p className="mt-5 font-display text-lg font-bold">Drop PDF Batch</p>
                    <p className="mt-1 text-xs text-muted-foreground">Up to 50 files · SHA-256 deduplicated · Private storage</p>
                  </motion.div>
                )}
                {activeStage === 1 && (
                  <motion.div key="s1" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                    <div className="flex items-center gap-2 font-mono text-xs text-[#22D3EE]">
                      <FileJson className="h-4 w-4" /> structured_profile.json
                    </div>
                    <pre className="rounded-2xl bg-[#0B0D14] p-4 font-mono text-[11px] leading-relaxed text-[#E2E8F0] overflow-x-auto">
{`{
  "skills": ["Python", "Django", "PostgreSQL", "PyTorch"],
  "experience_years": 3.5,
  "overlapping_merged": true,
  "extraction_quality": 94.2
}`}
                    </pre>
                  </motion.div>
                )}
                {activeStage === 2 && (
                  <motion.div key="s2" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                    <p className="font-display text-sm font-bold text-center">Semantic & Exact Skill Linking</p>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      {[
                        ["Python", "Required ✓"],
                        ["DRF → Django REST", "Normalized ✓"],
                        ["PostgreSQL", "Required ✓"],
                        ["AWS", "Missing — Review"],
                      ].map(([l, r], i) => (
                        <div key={l} className="rounded-xl border border-border/70 bg-background/60 p-3 flex justify-between items-center">
                          <span className="font-medium">{l}</span>
                          <span className={`font-mono text-[10px] ${i === 3 ? "text-amber-500" : "text-[#10B981]"}`}>{r}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
                {activeStage === 3 && (
                  <motion.div key="s3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center text-center">
                    <ScoreRing score={88} size={112} strokeWidth={8} />
                    <p className="mt-4 font-display text-lg font-bold">High Documented Alignment</p>
                    <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                      Illustrative dashboard result with evidence citations, interview questions & recruiter review controls.
                    </p>
                  </motion.div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetrical 8-Card Bento Grid */}
      <section id="features" className="relative py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#7657FF] dark:text-[#22D3EE]">
              Capabilities
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              An intelligent suite crafted for precision
            </h2>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-6">
            {/* 1. Parsing */}
            <SpotlightCard className="p-6 md:col-span-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7657FF] dark:text-[#967BFF]">
                <FileJson className="h-4 w-4" /> Intelligent Resume Parsing
              </div>
              <h3 className="mt-2 font-display text-xl font-bold">PDF → Verified Structured JSON</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Layout-aware multi-column extraction with PyMuPDF, pdfplumber fallback, and OpenCV + Tesseract OCR.
              </p>
              <div className="mt-5 grid grid-cols-3 gap-2 font-mono text-[10px]">
                {["Contact & Links", "Normalized Skills", "Merged Experience"].map((item) => (
                  <div key={item} className="rounded-xl border border-border/70 bg-background/60 p-3 text-center">
                    <span className="text-[#10B981]">✓</span> {item}
                  </div>
                ))}
              </div>
            </SpotlightCard>

            {/* 2. Semantic Matching */}
            <SpotlightCard className="p-6 md:col-span-2" spotlightColor="rgba(34,211,238,0.16)">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
                <Target className="h-4 w-4" /> Semantic Matching
              </div>
              <h3 className="mt-2 font-display text-lg font-bold">Context-Aware Skill Graph</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Guards against false positives like Java ≠ JavaScript and excludes negated claims.
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-[10px]">
                <span className="rounded-full bg-[#10B981]/15 px-2 py-1 text-[#10B981]">DRF → Django REST</span>
                <span className="rounded-full bg-[#7657FF]/15 px-2 py-1 text-[#7657FF] dark:text-[#967BFF]">Sklearn → Scikit</span>
              </div>
            </SpotlightCard>

            {/* 3. Bulk Processing */}
            <SpotlightCard className="p-6 md:col-span-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7657FF]">
                <Layers className="h-4 w-4" /> Bulk Processing
              </div>
              <h3 className="mt-2 font-display text-lg font-bold">50 PDFs per batch</h3>
              <p className="mt-1 text-xs text-muted-foreground">SHA-256 duplicate detection and real 10-stage pipeline logs.</p>
              <div className="mt-4 flex -space-x-2">
                {["#7657FF", "#22D3EE", "#10B981", "#967BFF"].map((c, i) => (
                  <div key={i} className="h-9 w-9 rounded-xl border-2 border-card flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: c }}>
                    PDF
                  </div>
                ))}
              </div>
            </SpotlightCard>

            {/* 4. Candidate Analytics */}
            <SpotlightCard className="p-6 md:col-span-2">
              <p className="text-xs font-semibold text-[#22D3EE]">Candidate Analytics</p>
              <div className="mt-2 text-3xl font-extrabold">
                <CountUp value={144} suffix="+" />
              </div>
              <p className="text-xs text-muted-foreground">Curated taxonomy skills tracked in real-time charts.</p>
              <div className="mt-4 flex items-end gap-1.5 h-10">
                {[40, 72, 55, 90, 68, 95].map((h, i) => (
                  <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-[#7657FF] to-[#22D3EE]" style={{ height: `${h}%` }} />
                ))}
              </div>
            </SpotlightCard>

            {/* 5. Explainable Matching */}
            <SpotlightCard className="p-6 md:col-span-2 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#10B981]">Explainable</p>
                <h3 className="mt-1 font-display text-lg font-bold">Deterministic Score</h3>
                <p className="mt-1 text-xs text-muted-foreground">Weighted & auditable. Zero black-box hiring decisions.</p>
              </div>
              <ScoreRing score={88} size={70} strokeWidth={6} />
            </SpotlightCard>

            {/* 6. Candidate Comparison */}
            <SpotlightCard className="p-6 md:col-span-3">
              <h3 className="font-display text-lg font-bold">Side-by-Side Comparison</h3>
              <p className="mt-1 text-xs text-muted-foreground">Compare up to 4 candidates with radar charts & Blind Review Mode.</p>
              <div className="mt-4 space-y-2.5 text-xs">
                {[
                  { label: "Candidate A", pct: 91, color: "#7657FF" },
                  { label: "Candidate B", pct: 76, color: "#22D3EE" },
                ].map((c) => (
                  <div key={c.label}>
                    <div className="flex justify-between font-mono text-[10px]">
                      <span>{c.label}</span>
                      <span>{c.pct}%</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${c.pct}%`, backgroundColor: c.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </SpotlightCard>

            {/* 7. Secure Data */}
            <SpotlightCard className="p-6 md:col-span-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
                <ShieldCheck className="h-4 w-4" /> Security & Fairness
              </div>
              <h3 className="mt-2 font-display text-lg font-bold">Organization-Isolated & PII-Safe</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                JWT rotation, RBAC, private PDF storage, audit trails, and prompt-injection sanitization built in.
              </p>
            </SpotlightCard>
          </div>
        </div>
      </section>

      {/* Technology & About */}
      <section id="technology" className="border-y border-border/60 bg-muted/25 py-16">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Powered By</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 font-mono text-xs">
            {["React 18", "TypeScript", "Three.js", "Framer Motion", "GSAP", "Django REST", "PostgreSQL", "PyMuPDF", "OpenCV", "Scikit-learn", "Google Gemini SDK"].map((t) => (
              <span key={t} className="glass-surface rounded-full px-4 py-1.5 font-medium">{t}</span>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#7657FF] dark:text-[#22D3EE]">
              Human-in-the-Loop
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Human decisions, amplified by intelligence.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              TalentLens AI never auto-rejects, hires, or shortlists candidates. Every matching score reflects
              documented requirement coverage with protected personal characteristics and university prestige excluded.
            </p>
            <div className="mt-6">
              <CollaborationVisual />
            </div>
            <div className="mt-7">
              <Link to="/register">
                <MagneticButton className="bg-[#7657FF] text-white shadow-lg shadow-[#7657FF]/30 hover:bg-[#6544F5] dark:bg-[#967BFF] dark:text-[#08090E]">
                  Create Recruiter Workspace <ArrowRight className="h-4 w-4" />
                </MagneticButton>
              </Link>
            </div>
          </div>

          <div className="relative lg:col-span-6 space-y-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 18 }}
              whileInView={{ opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="group relative overflow-hidden rounded-3xl border border-border/70 shadow-2xl"
            >
              <img
                src="/images/team-collaboration.jpg"
                alt="Diverse recruitment team collaborating in a glass office"
                className="h-[290px] w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08090E]/75 via-[#08090E]/10 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
                <div>
                  <p className="font-display text-sm font-bold">Collaborative Hiring</p>
                  <p className="text-[11px] text-slate-300">Transparent evidence shared across every reviewer.</p>
                </div>
                <span className="rounded-full bg-[#10B981]/20 border border-[#10B981]/40 px-2.5 py-1 font-mono text-[10px] text-[#10B981] backdrop-blur-md">
                  Human Reviewed
                </span>
              </div>
            </motion.div>
            <AnimatedOpticsVisual />
          </div>
        </div>
      </section>

      <footer className="border-t border-border/60 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <AppLogo size={28} animateOnMount={false} />
          <div className="flex gap-6">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#how-it-works" className="hover:text-foreground">How It Works</a>
            <a href="#about" className="hover:text-foreground">Fairness</a>
            <Link to="/login" className="hover:text-foreground">Sign In</Link>
          </div>
          <p>© {new Date().getFullYear()} TalentLens AI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
