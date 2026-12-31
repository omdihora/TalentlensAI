import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Command,
  Gauge,
  GitCompare,
  Inbox,
  Keyboard,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  Target,
  Star,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardShortcutsModal } from "@/components/KeyboardShortcutsModal";
import { MobileBottomNavigation } from "@/components/MobileBottomNavigation";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";

const NAV_GROUPS = [
  {
    title: "WORKSPACE",
    items: [
      { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { to: "/recruiter/inbox", label: "Recruitment Inbox", icon: Inbox },
      { to: "/upload", label: "Upload Resumes", icon: Upload },
      { to: "/candidates", label: "Candidates", icon: Users },
      { to: "/jobs", label: "Job Descriptions", icon: Briefcase },
    ],
  },
  {
    title: "INTELLIGENCE",
    items: [
      { to: "/matching", label: "AI Matching", icon: Target },
      { to: "/ats-optimizer", label: "ATS Optimizer", icon: Gauge },
      { to: "/compare", label: "Comparison", icon: GitCompare },
      { to: "/shortlisted", label: "Shortlisted", icon: Star },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3 },
      { to: "/activity", label: "Activity", icon: Activity },
      { to: "/notifications", label: "Notifications", icon: Bell },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/recruiter/dashboard": "Overview",
  "/recruiter/inbox": "Recruitment Inbox",
  "/recruiter/automation": "Automation Settings",
  "/recruiter/upload": "Upload Resumes",
  "/upload": "Upload Resumes",
  "/recruiter/candidates": "Candidates",
  "/candidates": "Candidates",
  "/recruiter/shortlisted": "Shortlisted",
  "/shortlisted": "Shortlisted",
  "/recruiter/jobs": "Job Descriptions",
  "/jobs": "Job Descriptions",
  "/recruiter/matching": "AI Matching",
  "/matching": "AI Matching",
  "/recruiter/ats-optimizer": "ATS Resume Optimizer",
  "/ats-optimizer": "ATS Resume Optimizer",
  "/recruiter/compare": "Candidate Comparison",
  "/compare": "Candidate Comparison",
  "/recruiter/reports": "Reports & Exports",
  "/reports": "Reports & Exports",
  "/notifications": "Notifications",
  "/activity": "Activity History",
  "/recruiter/settings": "Settings",
  "/settings": "Settings",
  "/admin/dashboard": "Admin Command Center",
};

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  const notifQ = useQuery({
    queryKey: ["notifications-count"],
    queryFn: async () => (await api.get("/notifications/")).data,
    refetchInterval: 45_000,
  });
  const unreadCount = notifQ.data?.unread_count || 0;

  useEffect(() => {
    let awaitingGo = false;
    let goTimer: ReturnType<typeof setTimeout> | null = null;
    const routes: Record<string, string> = {
      d: "/dashboard",
      i: "/recruiter/inbox",
      c: "/candidates",
      j: "/jobs",
      u: "/upload",
      m: "/matching",
      s: "/shortlisted",
      r: "/reports",
    };

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
        return;
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
        setShortcutsOpen(false);
        return;
      }
      if (inInput || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
        return;
      }

      const key = e.key.toLowerCase();
      if (awaitingGo && routes[key]) {
        e.preventDefault();
        awaitingGo = false;
        if (goTimer) clearTimeout(goTimer);
        navigate(routes[key]);
        return;
      }
      if (key === "g") {
        awaitingGo = true;
        if (goTimer) clearTimeout(goTimer);
        goTimer = setTimeout(() => {
          awaitingGo = false;
        }, 900);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (goTimer) clearTimeout(goTimer);
    };
  }, [navigate]);

  const handleLogout = async () => {
    const role = user?.role;
    qc.clear();
    await logout();
    navigate(role === "admin" ? "/admin/login" : "/recruiter/login", { replace: true });
  };

  const pageTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith("/candidates/") ? "Candidate Analysis" : "TalentLens AI");

  const sidebarBody = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border/60 px-4">
        <AppLogo collapsed={collapsed} size={32} animateOnMount={false} />
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden h-7 w-7 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:flex"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-3.5 overflow-y-auto px-3 py-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <p className="mb-1 px-3 font-mono text-[9.5px] font-semibold uppercase tracking-widest text-muted-foreground/75">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      "group relative flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-[12.5px] font-medium transition-all",
                      isActive
                        ? "bg-black/5 text-foreground dark:bg-white/[0.09] dark:text-white"
                        : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
                      collapsed && "justify-center px-2"
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="sidebarActiveBar"
                          className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-foreground dark:bg-white"
                          transition={{ type: "spring", stiffness: 360, damping: 28 }}
                        />
                      )}
                      <item.icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110" />
                      {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                      {!collapsed && item.to === "/notifications" && unreadCount > 0 && (
                        <span className="rounded-full bg-[#6366F1] px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                          {unreadCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        {user?.role === "admin" && (
          <div className="border-t border-border/60 pt-3">
            {!collapsed && (
              <p className="mb-1.5 px-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/80">
                ADMIN
              </p>
            )}
            <NavLink
              to="/admin/dashboard"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all",
                  isActive
                    ? "bg-gradient-to-r from-[#6366F1] to-[#22D3EE] text-white shadow-md"
                    : "text-[#6366F1] hover:bg-[#6366F1]/10 dark:text-[#22D3EE]",
                  collapsed && "justify-center px-2"
                )
              }
            >
              <Shield className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Admin Center</span>}
            </NavLink>
          </div>
        )}
      </nav>

      {/* Bottom Profile Card */}
      <div className="border-t border-border/60 p-3">
        {!collapsed && (
          <div className="mb-2 flex items-center gap-2.5 rounded-2xl border border-border/60 bg-muted/40 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-xs font-bold text-white shadow-sm">
              {user?.full_name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">{user?.full_name}</p>
              <p className="truncate font-mono text-[10px] text-muted-foreground">
                {user?.role} · {user?.organization_name || "Workspace"}
              </p>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500",
            collapsed && "justify-center px-2"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen overflow-x-hidden bg-[#F6F7FB] dark:bg-[#030303]">
      {/* Animated Obsidian Background Objects */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div className="bg-grid-subtle absolute inset-0 opacity-60" />
        {/* Soft monochrome spotlight orbs */}
        <div className="animate-float-drift absolute -top-36 left-[22%] h-[420px] w-[420px] rounded-full bg-black/[0.03] blur-[120px] dark:bg-white/[0.045]" />
        <div className="animate-float-slow absolute bottom-[-160px] right-[8%] h-[380px] w-[380px] rounded-full bg-black/[0.025] blur-[120px] dark:bg-white/[0.035]" />
        {/* Orbiting wireframe ring (subtle, far corner only) */}
        <div className="animate-orbit-spin absolute right-[-120px] top-[10%] hidden h-[340px] w-[340px] rounded-full border border-dashed border-black/[0.05] dark:border-white/[0.06] lg:block">
          <span className="absolute -top-1 left-1/2 h-2 w-2 rounded-full bg-white/60 shadow-[0_0_12px_rgba(255,255,255,0.8)]" />
        </div>
      </div>
      {/* Floating Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-4 my-4 ml-4 hidden h-[calc(100vh-32px)] shrink-0 overflow-hidden rounded-[24px] glass-surface transition-all duration-200 lg:block",
          collapsed ? "w-[76px]" : "w-[254px]"
        )}
      >
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#09090F]/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-[264px] bg-card shadow-2xl">{sidebarBody}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Floating Top Navigation */}
        <header className="sticky top-4 z-30 mx-4 mt-4 flex h-14 items-center justify-between gap-3 rounded-2xl glass-nav px-4 lg:mx-7">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <span className="hidden sm:inline">TalentLens AI</span>
                <span className="hidden sm:inline">/</span>
                <span className="truncate text-foreground/80 dark:text-white">{pageTitle}</span>
              </div>
              <h2 className="mt-0.5 truncate font-display text-sm font-bold leading-none">{pageTitle}</h2>
            </div>
          </div>

          {/* Center Global Search */}
          <button
            onClick={() => setCmdOpen(true)}
            className="hidden h-9 w-full max-w-sm items-center justify-between rounded-xl border border-border/80 bg-background/70 px-3 text-xs text-muted-foreground transition-colors hover:border-[#6366F1]/45 hover:text-foreground md:flex"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              Search candidates, jobs, commands...
            </span>
            <kbd className="inline-flex items-center gap-0.5 rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
              <Command className="h-2.5 w-2.5" />K
            </kbd>
          </button>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/upload")}
              className="hidden h-9 items-center gap-1.5 rounded-xl bg-foreground px-3.5 text-xs font-semibold text-background shadow-sm transition-all hover:opacity-90 dark:bg-white dark:text-black sm:inline-flex"
            >
              <Upload className="h-3.5 w-3.5" /> Upload
            </button>
            <button
              onClick={() => setShortcutsOpen(true)}
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:flex"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="h-4 w-4" />
            </button>
            <ThemeToggle />
            <button
              onClick={() => navigate("/notifications")}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/70 text-foreground transition-colors hover:border-[#6366F1]/40 hover:bg-accent"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 font-mono text-[9px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[1480px] flex-1 p-4 pb-24 md:p-6 lg:p-7 lg:pb-7"
        >
          <Outlet />
        </motion.main>
      </div>

      <MobileBottomNavigation />
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
