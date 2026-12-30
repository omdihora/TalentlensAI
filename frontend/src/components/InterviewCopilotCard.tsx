import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  CheckCircle2,
  ClipboardCopy,
  Mail,
  MessageSquareText,
  Printer,
  RotateCcw,
  Target,
} from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";

type Rating = "strong" | "partial" | "skip" | null;

interface QuestionItem {
  id: string;
  category: "Technical" | "Project Deep-Dive" | "Gap Check" | "Behavioral";
  question: string;
  signal: string;
}

export function InterviewCopilotCard({
  candidate,
  activeMatch,
}: {
  candidate: any;
  activeMatch?: any;
}) {
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [emailMode, setEmailMode] = useState<"invite" | "followup">("invite");

  const skills: string[] = useMemo(
    () => (candidate?.skills || []).filter((s: any) => !s.is_negated).map((s: any) => s.name),
    [candidate],
  );
  const projects: any[] = candidate?.projects || [];
  const missingReq: string[] = useMemo(
    () => (activeMatch?.missing_required_skills || []).map((s: any) => s.name || s),
    [activeMatch],
  );
  const matchedReq: string[] = useMemo(
    () => (activeMatch?.matched_required_skills || []).map((s: any) => s.name || s),
    [activeMatch],
  );
  const roleTitle = activeMatch?.job_title || candidate?.applied_role || "this role";
  const candName = candidate?.full_name || "the candidate";

  const questions: QuestionItem[] = useMemo(() => {
    const out: QuestionItem[] = [];
    const topSkills = matchedReq.length > 0 ? matchedReq.slice(0, 3) : skills.slice(0, 3);
    topSkills.forEach((sk, i) => {
      out.push({
        id: `tech-${i}`,
        category: "Technical",
        question: `Walk us through a real problem you solved using ${sk}. What trade-offs or debugging challenges did you face?`,
        signal: `Look for hands-on ownership, concrete decisions, and measurable outcomes with ${sk}.`,
      });
    });

    projects.slice(0, 2).forEach((p, i) => {
      out.push({
        id: `proj-${i}`,
        category: "Project Deep-Dive",
        question: `In your "${p.name}" project, what was the hardest architectural decision you made and what would you improve today?`,
        signal: `Verify depth of personal contribution beyond listing "${p.name}" on the resume.`,
      });
    });

    missingReq.slice(0, 2).forEach((gap, i) => {
      out.push({
        id: `gap-${i}`,
        category: "Gap Check",
        question: `We didn't see ${gap} explicitly documented on your resume. Have you used it directly or worked with a comparable tool?`,
        signal: `Assess ramp-up speed, transferable fundamentals, and honesty about current depth.`,
      });
    });

    out.push({
      id: "beh-1",
      category: "Behavioral",
      question: `Tell us about a tight deadline or unclear requirement you handled on a team. How did you communicate progress and unblock yourself?`,
      signal: `Evaluate clarity, ownership, collaboration, and execution under ambiguity.`,
    });

    return out;
  }, [skills, projects, matchedReq, missingReq]);

  const ratedCount = Object.values(ratings).filter(Boolean).length;
  const scorePct = useMemo(() => {
    const vals = Object.values(ratings).filter((r): r is Exclude<Rating, null> => r !== null);
    if (vals.length === 0) return 0;
    const pts = vals.reduce((acc, r) => acc + (r === "strong" ? 1 : r === "partial" ? 0.5 : 0), 0);
    return Math.round((pts / vals.length) * 100);
  }, [ratings]);

  const outreachEmail = useMemo(() => {
    const highlight = projects[0]?.name
      ? `your work on "${projects[0].name}"`
      : skills.length > 0
        ? `your background in ${skills.slice(0, 3).join(", ")}`
        : "your application";

    if (emailMode === "invite") {
      return `Subject: Interview Invitation — ${roleTitle}\n\nHi ${candName},\n\nThank you for applying for ${roleTitle}. We reviewed your profile and were especially interested in ${highlight}.\n\nWe would love to invite you for a 30-minute introductory conversation to learn more about your experience and share details about the role.\n\nPlease reply with 2–3 time slots that work best for you over the next few days.\n\nBest regards,\nRecruitment Team`;
    }
    return `Subject: Follow-up on Your Application — ${roleTitle}\n\nHi ${candName},\n\nThank you again for your interest in ${roleTitle} and for sharing ${highlight}.\n\nOur team is currently reviewing applications and will share next steps shortly. Feel free to reply if you have any updated links, projects, or questions in the meantime.\n\nBest regards,\nRecruitment Team`;
  }, [emailMode, candName, roleTitle, projects, skills]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  const resetScorecard = () => {
    setRatings({});
    setNotes({});
    toast.success("Interview scorecard reset.");
  };

  const ringRadius = 30;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (scorePct / 100) * ringCirc;

  return (
    <div className="space-y-6">
      {/* Live Interview Readiness Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-muted/20 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 76 76">
              <circle
                cx="38"
                cy="38"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                className="text-border"
              />
              <motion.circle
                cx="38"
                cy="38"
                r={ringRadius}
                fill="none"
                stroke={scorePct >= 75 ? "#10B981" : scorePct >= 45 ? "#F59E0B" : "#FAFAFA"}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                animate={{ strokeDashoffset: ringOffset }}
                transition={{ duration: 0.45, ease: "easeOut" }}
              />
            </svg>
            <span className="absolute font-mono text-sm font-bold text-foreground">
              {ratedCount > 0 ? `${scorePct}%` : "—"}
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-foreground" />
              <h3 className="font-display text-base font-bold">Live Interview Copilot</h3>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Evidence-backed questions generated directly from {candName}'s resume
              {activeMatch?.job_title ? ` for ${activeMatch.job_title}` : ""}.
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              Rated <span className="font-bold text-foreground">{ratedCount}/{questions.length}</span> questions
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={resetScorecard} className="rounded-xl">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="rounded-xl">
            <Printer className="h-3.5 w-3.5" /> Print Sheet
          </Button>
          <Button
            size="sm"
            onClick={() =>
              copyText(
                questions.map((q, i) => `${i + 1}. [${q.category}] ${q.question}`).join("\n\n"),
                "Question list",
              )
            }
            className="rounded-xl bg-foreground text-background dark:bg-white dark:text-black"
          >
            <ClipboardCopy className="h-3.5 w-3.5" /> Copy All Questions
          </Button>
        </div>
      </div>

      {/* Interactive Question Scorecard */}
      <div className="space-y-3">
        {questions.map((q, idx) => {
          const r = ratings[q.id] || null;
          return (
            <div
              key={q.id}
              className="rounded-2xl border border-border/60 bg-background/80 p-4 transition-colors hover:border-foreground/25"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-muted-foreground">
                      Q{idx + 1}
                    </span>
                    <Badge
                      variant={
                        q.category === "Gap Check"
                          ? "warning"
                          : q.category === "Technical"
                            ? "info"
                            : q.category === "Project Deep-Dive"
                              ? "success"
                              : "default"
                      }
                    >
                      {q.category}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-foreground">{q.question}</p>
                  <p className="text-[11px] text-muted-foreground">{q.signal}</p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {(["strong", "partial", "skip"] as const).map((level) => {
                    const active = r === level;
                    const styles =
                      level === "strong"
                        ? active
                          ? "border-[#10B981] bg-[#10B981] text-white"
                          : "border-border/70 text-muted-foreground hover:border-[#10B981]/50 hover:text-[#10B981]"
                        : level === "partial"
                          ? active
                            ? "border-[#F59E0B] bg-[#F59E0B] text-white"
                            : "border-border/70 text-muted-foreground hover:border-[#F59E0B]/50 hover:text-[#F59E0B]"
                          : active
                            ? "border-foreground bg-foreground text-background dark:bg-white dark:text-black"
                            : "border-border/70 text-muted-foreground hover:border-foreground/40 hover:text-foreground";
                    return (
                      <button
                        key={level}
                        onClick={() => setRatings((prev) => ({ ...prev, [q.id]: active ? null : level }))}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize transition-all ${styles}`}
                      >
                        {level === "strong" && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>
              <input
                value={notes[q.id] || ""}
                onChange={(e) => setNotes((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder="Quick live observation..."
                className="mt-3 h-8 w-full rounded-lg border border-border/50 bg-muted/20 px-3 text-xs outline-none transition-colors focus:border-foreground/40"
              />
            </div>
          );
        })}
      </div>

      {/* One-Click Personalized Outreach Generator */}
      <div className="rounded-2xl border border-border/70 bg-muted/20 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-foreground" />
            <h4 className="font-display text-sm font-bold">One-Click Candidate Outreach</h4>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-border/70 bg-background p-0.5">
            <button
              onClick={() => setEmailMode("invite")}
              className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition-all ${
                emailMode === "invite"
                  ? "bg-foreground text-background dark:bg-white dark:text-black"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Interview Invite
            </button>
            <button
              onClick={() => setEmailMode("followup")}
              className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition-all ${
                emailMode === "followup"
                  ? "bg-foreground text-background dark:bg-white dark:text-black"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Follow-Up
            </button>
          </div>
        </div>
        <pre className="whitespace-pre-wrap rounded-xl border border-border/60 bg-background p-4 font-sans text-xs leading-relaxed text-foreground/90">
          {outreachEmail}
        </pre>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <MessageSquareText className="h-3.5 w-3.5" /> Personalized using real extracted skills & projects.
          </span>
          <Button
            size="sm"
            onClick={() => copyText(outreachEmail, "Outreach email")}
            className="rounded-xl bg-foreground text-background dark:bg-white dark:text-black"
          >
            <ClipboardCopy className="h-3.5 w-3.5" /> Copy Email Draft
          </Button>
        </div>
      </div>
    </div>
  );
}
