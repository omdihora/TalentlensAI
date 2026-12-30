import { NavLink } from "react-router-dom";
import { Briefcase, LayoutDashboard, Target, Upload, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/upload", label: "Upload", icon: Upload },
  { to: "/candidates", label: "Pool", icon: Users },
  { to: "/matching", label: "Match", icon: Target },
  { to: "/jobs", label: "Jobs", icon: Briefcase },
];

/** Touch-friendly frosted-glass bottom navigation bar for mobile viewports (< lg). */
export function MobileBottomNavigation() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-3 left-3 right-3 z-40 flex h-16 items-center justify-around rounded-2xl glass-nav px-2 lg:hidden"
    >
      {ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              "flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] font-semibold transition-all",
              isActive
                ? "bg-[#635BFF]/15 text-[#635BFF] dark:text-[#8B83FF]"
                : "text-muted-foreground hover:text-foreground"
            )
          }
        >
          <item.icon className="h-4.5 w-4.5" />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
