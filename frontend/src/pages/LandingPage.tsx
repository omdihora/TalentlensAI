import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Menu, ShieldCheck, X } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { ResumeFanCarousel } from "@/components/landing/ResumeFanCarousel";
import {
  BentoGridSection,
  InteractiveProductShowcase,
  StorytellingSection,
} from "@/components/landing/StorytellingAndBento";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Solutions", href: "#solutions" },
  { label: "About", href: "#about" },
];

export function LandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div id="home" className="min-h-screen bg-white text-[#101828] overflow-x-clip">
      {/* Premium White Navigation Bar — morphs into floating glass bar on scroll */}
      <div className="fixed inset-x-0 top-0 z-50 transition-all duration-300">
        <div
          className={`mx-auto transition-all duration-300 ${
            scrolled
              ? "mt-3 max-w-[1200px] px-3 sm:px-4"
              : "max-w-[1440px] px-0"
          }`}
        >
          <header
            className={`flex h-16 items-center justify-between transition-all duration-300 ${
              scrolled
                ? "rounded-2xl border border-[#E9EAF0] bg-white/88 px-5 shadow-[0_10px_34px_-14px_rgba(16,24,40,0.14)] backdrop-blur-xl"
                : "border-b border-[#E9EAF0]/80 bg-white/95 px-5 sm:px-8 backdrop-blur-md"
            }`}
          >
            {/* Left: Logo */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <AppLogo size={30} animateOnMount={false} />
            </Link>

            {/* Center: Navigation Links */}
            <nav className="hidden items-center gap-7 lg:flex">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="group relative py-1 text-sm font-medium text-[#475467] transition-colors hover:text-[#101828]"
                >
                  {item.label}
                  <span className="absolute inset-x-0 -bottom-0.5 h-[2px] origin-left scale-x-0 rounded-full bg-[#635BFF] transition-transform duration-200 group-hover:scale-x-100" />
                </a>
              ))}
            </nav>

            {/* Right: Portal Links + Get Started */}
            <div className="hidden items-center gap-3 md:flex">
              <Link
                to="/candidate/login"
                className="rounded-lg px-3 py-2 text-xs font-semibold text-[#475467] transition-colors hover:bg-[#F7F8FC] hover:text-[#101828]"
              >
                Candidate Login
              </Link>
              <Link
                to="/recruiter/login"
                className="rounded-lg px-3 py-2 text-xs font-semibold text-[#475467] transition-colors hover:bg-[#F7F8FC] hover:text-[#101828]"
              >
                Recruiter Login
              </Link>
              <Link
                to="/candidate/register"
                className="group inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#635BFF] px-4 text-xs font-semibold text-white shadow-[0_6px_20px_-6px_rgba(99,91,255,0.65)] transition-all hover:bg-[#5146E5] active:scale-[0.98]"
              >
                Get Started
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E9EAF0] text-[#101828] md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </header>
        </div>

        {/* Mobile Dropdown Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mx-3 mt-2 rounded-2xl border border-[#E9EAF0] bg-white p-4 shadow-xl md:hidden"
            >
              <div className="flex flex-col gap-1">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#475467] hover:bg-[#F7F8FC] hover:text-[#101828]"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
              <div className="mt-3 grid gap-2 border-t border-[#E9EAF0] pt-3">
                <Link
                  to="/candidate/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-[#E9EAF0] px-4 py-2.5 text-center text-sm font-semibold text-[#101828]"
                >
                  Candidate Login
                </Link>
                <Link
                  to="/recruiter/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-[#E9EAF0] px-4 py-2.5 text-center text-sm font-semibold text-[#101828]"
                >
                  Recruiter Login
                </Link>
                <Link
                  to="/candidate/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#635BFF] px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Get Started →
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Centered Editorial Hero Section */}
      <section className="relative overflow-hidden bg-white pt-28 pb-10 sm:pt-36">
        {/* Ultra-soft lavender radial glows near edges only */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full bg-[#EDE9FE]/60 blur-[110px]" />
        <div className="pointer-events-none absolute top-16 -right-24 h-[380px] w-[380px] rounded-full bg-[#E0E7FF]/55 blur-[110px]" />

        <div className="relative z-10 mx-auto max-w-[960px] px-4 text-center sm:px-6">
          {/* Announcement Pill */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 rounded-full border border-[#E9EAF0] bg-[#F7F8FC] px-4 py-1.5 text-xs font-semibold text-[#475467] shadow-sm"
          >
            <span className="h-2 w-2 rounded-full bg-[#635BFF]" />
            Introducing Intelligent Resume Screening
          </motion.div>

          {/* Editorial Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 font-display font-extrabold tracking-[-0.035em] text-[#101828]"
            style={{ fontSize: "clamp(2.8rem, 7vw, 5.75rem)", lineHeight: 1.03 }}
          >
            Hiring made
            <br />
            <span className="text-[#635BFF]">beautifully simple.</span>
          </motion.h1>

          {/* Supporting Copy */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.18 }}
            className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#667085] sm:text-lg"
          >
            From inbox to shortlist, TalentLens AI brings resumes, candidate insights and
            recruitment workflows into one intelligent workspace.
          </motion.p>

          {/* Two Centered Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.28 }}
            className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              to="/recruiter/login"
              className="group inline-flex h-12 items-center gap-2 rounded-xl bg-[#635BFF] px-7 text-sm font-semibold text-white shadow-[0_12px_30px_-8px_rgba(99,91,255,0.6)] transition-all hover:-translate-y-0.5 hover:bg-[#5146E5] active:scale-[0.98]"
            >
              Start Screening
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#features"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#E9EAF0] bg-white px-7 text-sm font-semibold text-[#101828] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#635BFF]/40 hover:bg-[#F7F8FC] active:scale-[0.98]"
            >
              Explore Interactive Demo
            </a>
          </motion.div>
        </div>

        {/* Signature 5-Resume Curved Fan Carousel */}
        <ResumeFanCarousel />
      </section>

      {/* Interactive Product Showcase */}
      <InteractiveProductShowcase />

      {/* Scroll-Driven Storytelling */}
      <StorytellingSection />

      {/* 8-Card Pastel Bento Grid */}
      <BentoGridSection />

      {/* About / Trust CTA Banner */}
      <section id="about" className="mx-auto max-w-[1200px] px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-[32px] border border-[#E9EAF0] bg-[#F7F8FC] px-6 py-16 text-center sm:px-12">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#EDE9FE] blur-[90px]" />
          <div className="relative z-10 mx-auto max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E9EAF0] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#635BFF]">
              <ShieldCheck className="h-3.5 w-3.5" /> Built for Human-in-the-Loop Hiring
            </span>
            <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-[#101828] sm:text-4xl">
              Ready to modernize your hiring workflow?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#667085] sm:text-base">
              Keep full control over every hiring decision while eliminating hours of repetitive
              PDF reading, email sorting, and spreadsheet entry.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/candidate/register"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#635BFF] px-6 text-sm font-semibold text-white shadow-sm hover:bg-[#5146E5]"
              >
                Create Candidate Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/recruiter/login"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#E9EAF0] bg-white px-6 text-sm font-semibold text-[#101828] hover:border-[#635BFF]/40"
              >
                Recruiter Portal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Clean White Footer */}
      <footer className="border-t border-[#E9EAF0] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <div className="flex items-center gap-3">
            <AppLogo size={26} animateOnMount={false} />
            <span className="text-xs text-[#667085]">© {new Date().getFullYear()} TalentLens AI</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#667085]">
            <Link to="/candidate/login" className="hover:text-[#635BFF]">Candidate Portal</Link>
            <Link to="/recruiter/login" className="hover:text-[#635BFF]">Recruiter Portal</Link>
            <Link to="/admin/login" className="hover:text-[#635BFF]">Admin Console</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
export default LandingPage;
