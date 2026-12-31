import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Building2,
  Cpu,
  Database,
  LayoutGrid,
  LogOut,
  Mail,
  Shield,
  ShieldAlert,
  Users,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";

export const ADMIN_NAV_ITEMS = [
  { tab: "Command Overview", label: "Overview", icon: LayoutGrid },
  { tab: "Email Directory", label: "Emails", icon: Mail },
  { tab: "Users", label: "Users", icon: Users },
  { tab: "Organizations", label: "Organizations", icon: Building2 },
  { tab: "Processing Queue", label: "Queue", icon: Cpu },
  { tab: "System Health", label: "Health", icon: Activity },
  { tab: "Skill Taxonomy", label: "Taxonomy", icon: Database },
  { tab: "Audit Logs", label: "Audit Logs", icon: ShieldAlert },
];

/**
 * Dedicated Administrator Root Command Center Shell.
 * Intentionally distinct from the Recruiter left-sidebar workspace:
 * uses a full-width top command bar, amber/violet authority accents, and monospace telemetry cues.
 */
export function AdminLayout() {
  const { user, logout } = useAuthStore();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const activeTab = params.get("tab") || "Command Overview";

  const handleLogout = async () => {
    qc.clear();
    await logout();
    navigate("/admin/login", { replace: true });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#F8F7FC] text-foreground dark:bg-[#05040A]">
      {/* Distinct midnight-violet & amber authority ambiance */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-40 left-1/4 h-[420px] w-[420px] rounded-full bg-violet-600/12 blur-[130px] dark:bg-violet-600/18" />
        <div className="absolute -bottom-32 right-1/4 h-[360px] w-[360px] rounded-full bg-amber-500/10 blur-[130px] dark:bg-amber-500/10" />
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.06]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "26px 26px",
          }}
        />
      </div>

      {/* Slim top security authority bar */}
      <div className="h-1 w-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-500" />

      {/* Top Executive Header */}
      <header className="sticky top-0 z-40 border-b border-violet-500/20 bg-white/85 backdrop-blur-xl dark:bg-[#090712]/90">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-7">
          <div className="flex items-center gap-3">
            <AppLogo size={28} animateOnMount={false} />
            <span className="hidden h-5 w-px bg-border sm:inline-block" />
            <div className="hidden sm:flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                <Shield className="h-3 w-3" /> Root Admin Console
              </span>
              <span className="hidden lg:inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                System Operational
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden md:flex flex-col items-end leading-tight">
              <span className="text-xs font-semibold">{user?.full_name || "Administrator"}</span>
              <span className="font-mono text-[10px] text-violet-600 dark:text-violet-400">
                {user?.email}
              </span>
            </div>
            <ThemeToggle />
            <button
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500 hover:text-white dark:text-rose-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Dedicated Horizontal Command Navigation Strip */}
        <div className="border-t border-border/50 bg-violet-500/[0.03] dark:bg-white/[0.015]">
          <nav className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 py-2 md:px-7">
            {ADMIN_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.tab;
              return (
                <NavLink
                  key={item.tab}
                  to={`/admin/dashboard?tab=${encodeURIComponent(item.tab)}`}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition-all",
                    isActive
                      ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/25"
                      : "text-muted-foreground hover:bg-violet-500/10 hover:text-foreground"
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Wide Executive Content Area */}
      <main className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-7 md:py-8">
        <Outlet />
      </main>
    </div>
  );
}
