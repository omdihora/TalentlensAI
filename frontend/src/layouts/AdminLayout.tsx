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
 * Pure White Administrator Control Panel Shell.
 * Uses a full-width top command navigation bar (distinct from Recruiter's white left sidebar).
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
    <div className="min-h-screen bg-[#F7F8FC] text-[#101828]">
      {/* Thin royal indigo authority strip */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#635BFF] via-[#7C3AED] to-[#2563EB]" />

      {/* Crisp White Executive Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E9EAF0] bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-7">
          <div className="flex items-center gap-3">
            <AppLogo size={28} animateOnMount={false} />
            <span className="hidden h-5 w-px bg-[#E9EAF0] sm:inline-block" />
            <div className="hidden sm:flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#5146E5]">
                <Shield className="h-3 w-3" /> Admin Console
              </span>
              <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#059669]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                All Systems Operational
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex flex-col items-end leading-tight">
              <span className="text-xs font-semibold text-[#101828]">
                {user?.full_name || "Administrator"}
              </span>
              <span className="font-mono text-[10px] text-[#667085]">{user?.email}</span>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E9EAF0] bg-white px-3 text-xs font-semibold text-[#475467] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Horizontal White Command Navigation Strip */}
        <div className="border-t border-[#E9EAF0] bg-white">
          <nav className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 py-2 md:px-7">
            {ADMIN_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.tab;
              return (
                <NavLink
                  key={item.tab}
                  to={`/admin/dashboard?tab=${encodeURIComponent(item.tab)}`}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                    isActive
                      ? "bg-[#635BFF] text-white shadow-sm"
                      : "text-[#667085] hover:bg-[#F7F8FC] hover:text-[#101828]"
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

      <main className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-7 md:py-8">
        <Outlet />
      </main>
    </div>
  );
}
