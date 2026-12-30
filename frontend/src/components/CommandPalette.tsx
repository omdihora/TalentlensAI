import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Briefcase,
  GitCompare,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Shield,
  Target,
  Sun,
  Upload,
  Users,
} from "lucide-react";
import { api } from "@/api/client";
import { useAuthStore, useThemeStore } from "@/stores/authStore";
import type { CandidateListItem, JobDescription } from "@/types";

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const candsQ = useQuery({
    queryKey: ["cmd-candidates"],
    queryFn: async () => (await api.get<CandidateListItem[]>("/candidates/")).data,
    enabled: open && Boolean(user),
    staleTime: 30_000,
  });

  const jobsQ = useQuery({
    queryKey: ["cmd-jobs"],
    queryFn: async () => (await api.get<JobDescription[]>("/jobs/")).data,
    enabled: open && Boolean(user),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const actions = useMemo(() => {
    const base = [
      { id: "dash", group: "Navigation", label: "Dashboard", icon: LayoutDashboard, run: () => navigate("/dashboard") },
      { id: "upload", group: "Quick Actions", label: "Upload Resumes", icon: Upload, run: () => navigate("/upload") },
      { id: "cands", group: "Navigation", label: "Candidates Pipeline", icon: Users, run: () => navigate("/candidates") },
      { id: "jobs", group: "Navigation", label: "Job Descriptions", icon: Briefcase, run: () => navigate("/jobs") },
      { id: "match", group: "Navigation", label: "AI Matching Results", icon: Target, run: () => navigate("/matching") },
      { id: "compare", group: "Navigation", label: "Compare Candidates", icon: GitCompare, run: () => navigate("/compare") },
      { id: "reports", group: "Navigation", label: "Reports & Exports", icon: BarChart3, run: () => navigate("/reports") },
      { id: "settings", group: "Navigation", label: "Settings", icon: Settings, run: () => navigate("/settings") },
      {
        id: "theme",
        group: "Preferences",
        label: `Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`,
        icon: theme === "dark" ? Sun : Moon,
        run: () => toggleTheme(),
      },
    ];
    if (user?.role === "admin") {
      base.push({
        id: "admin",
        group: "Administration",
        label: "Admin Control Center",
        icon: Shield,
        run: () => navigate("/admin/dashboard"),
      });
    }
    const candItems = (candsQ.data || []).slice(0, 15).map((c) => ({
      id: `c-${c.id}`,
      group: "Candidates",
      label: `${c.full_name} — ${c.total_experience_years} yrs`,
      icon: Users,
      run: () => navigate(`/candidates/${c.id}`),
    }));
    const jobItems = (jobsQ.data || []).slice(0, 10).map((j) => ({
      id: `j-${j.id}`,
      group: "Jobs",
      label: j.title,
      icon: Briefcase,
      run: () => navigate("/jobs"),
    }));
    const all = [...base, ...candItems, ...jobItems];
    if (!query.trim()) return all;
    const q = query.toLowerCase();
    return all.filter((item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q));
  }, [query, candsQ.data, jobsQ.data, navigate, theme, toggleTheme, user]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center pt-[14vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#08090E]/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="glass-surface relative z-10 w-full max-w-xl overflow-hidden rounded-3xl shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3.5">
              <Search className="h-4 w-4 text-[#7657FF]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search candidates, jobs, or run a command..."
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <kbd className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                ESC
              </kbd>
            </div>
            <div className="max-h-[340px] overflow-y-auto p-2">
              {actions.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  No matching commands or records.
                </div>
              ) : (
                actions.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#7657FF]/10 hover:text-[#7657FF] dark:hover:text-[#967BFF]"
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon className="h-4 w-4 opacity-75" />
                      <span className="font-medium">{item.label}</span>
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {item.group}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
