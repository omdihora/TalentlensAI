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
    <div className="flex min-h-screen bg-[#F7F8FC] text-[#101828]">
      {/* Pure White Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-[#E9EAF0] bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-[#E9EAF0] px-5">
          <AppLogo size={28} animateOnMount={false} />
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "bg-[#EDE9FE] text-[#5146E5] font-semibold"
                    : "text-[#667085] hover:bg-[#F7F8FC] hover:text-[#101828]"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-[#E9EAF0] p-3">
          <div className="mb-2 rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] p-3">
            <p className="truncate text-xs font-bold text-[#101828]">{user?.full_name}</p>
            <p className="font-mono text-[10px] font-medium text-[#635BFF]">Candidate Portal</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#667085] transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E9EAF0] bg-white/95 px-4 backdrop-blur-md lg:px-8">
          <span className="font-display text-sm font-bold text-[#101828]">
            Candidate Workspace
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-[#EDE9FE] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#5146E5] sm:inline-block">
              {user?.email}
            </span>
            <button
              onClick={handleLogout}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E9EAF0] bg-white px-2.5 text-xs font-medium text-[#667085] hover:bg-rose-50 hover:text-rose-600 lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
