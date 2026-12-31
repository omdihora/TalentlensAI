import { useQueryClient } from "@tanstack/react-query";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Calendar,
  FileText,
  Gauge,
  LayoutDashboard,
  LogOut,
  Send,
  Settings,
  User,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";

const LINKS = [
  { to: "/candidate/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/candidate/jobs", label: "Browse Jobs", icon: Briefcase },
  { to: "/candidate/applications", label: "My Applications", icon: Send },
  { to: "/candidate/resumes", label: "My Resumes", icon: FileText },
  { to: "/candidate/ats-optimizer", label: "ATS Optimizer", icon: Gauge },
  { to: "/candidate/interviews", label: "Interviews", icon: Calendar },
  { to: "/candidate/profile", label: "My Profile", icon: User },
  { to: "/candidate/settings", label: "Settings", icon: Settings },
];

export function CandidateLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const handleLogout = async () => {
    qc.clear();
    await logout();
    navigate("/candidate/login", { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-[#F6F7FB] dark:bg-[#09090F]">
      <aside className="sticky top-4 my-4 ml-4 hidden h-[calc(100vh-32px)] w-[240px] shrink-0 flex-col rounded-[24px] glass-surface lg:flex overflow-hidden">
        <div className="flex h-16 items-center border-b border-border/60 px-4">
          <AppLogo size={30} animateOnMount={false} />
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "bg-gradient-to-r from-[#06B6D4] to-[#6366F1] text-white shadow-md"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-border/60 p-3">
          <div className="mb-2 rounded-2xl bg-muted/50 p-2.5">
            <p className="truncate text-xs font-bold">{user?.full_name}</p>
            <p className="font-mono text-[10px] text-[#0891B2] dark:text-[#22D3EE]">Candidate Portal</p>
          </div>
          <button onClick={handleLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-4 z-30 mx-4 mt-4 flex h-14 items-center justify-between rounded-2xl glass-nav px-4 lg:mx-7">
          <span className="font-display text-sm font-bold">Candidate Career Hub</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 md:p-6 lg:p-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
