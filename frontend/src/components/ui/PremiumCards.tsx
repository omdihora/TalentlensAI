import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/effects/MotionPrimitives";

export type PremiumCardVariant = "default" | "glass" | "gradient" | "elevated" | "subtle";

export function PremiumCard({
  children,
  className,
  variant = "default",
  hover = true,
  spotlight = true,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: PremiumCardVariant;
  hover?: boolean;
  spotlight?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, opacity: 0 });

  const variantClasses: Record<PremiumCardVariant, string> = {
    default:
      "bg-card border border-border/80 shadow-[0_2px_12px_-4px_rgba(17,24,39,0.06)] dark:shadow-[0_12px_36px_-14px_rgba(0,0,0,0.85)]",
    glass: "glass-surface",
    gradient:
      "bg-gradient-to-br from-[#111111] via-[#191919] to-[#0A0A0A] text-white border border-white/12 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]",
    elevated:
      "bg-card border border-border shadow-[0_12px_36px_-12px_rgba(17,24,39,0.12)] dark:bg-[#141414] dark:border-white/12",
    subtle: "bg-muted/40 border border-border/60",
  };

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!spotlight || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, opacity: 1 });
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setPos((p) => ({ ...p, opacity: 0 }))}
      whileHover={hover ? { y: -4, scale: 1.005 } : undefined}
      transition={{ type: "spring", stiffness: 360, damping: 24 }}
      className={cn(
        "relative overflow-hidden rounded-[24px] transition-[border-color,box-shadow] duration-300",
        hover && variant !== "gradient" && "hover:border-foreground/25 dark:hover:border-white/25",
        variantClasses[variant],
        className
      )}
    >
      {spotlight && variant !== "gradient" && (
        <div
          className="pointer-events-none absolute -inset-px rounded-[24px] transition-opacity duration-300"
          style={{
            opacity: pos.opacity,
            background: `radial-gradient(360px circle at ${pos.x}px ${pos.y}px, rgba(255,255,255,0.085), transparent 60%)`,
          }}
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

const STAT_THEMES = {
  indigo: {
    iconBg: "bg-foreground/8 text-foreground dark:bg-white/10 dark:text-white",
    accent: "#E5E5E5",
    ring: "from-white/12 to-transparent",
  },
  blue: {
    iconBg: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    accent: "#0EA5E9",
    ring: "from-sky-500/20 to-transparent",
  },
  emerald: {
    iconBg: "bg-[#10B981]/12 text-[#10B981]",
    accent: "#10B981",
    ring: "from-[#10B981]/20 to-transparent",
  },
  amber: {
    iconBg: "bg-[#F59E0B]/12 text-[#F59E0B]",
    accent: "#F59E0B",
    ring: "from-[#F59E0B]/20 to-transparent",
  },
};

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "indigo",
  visual = "bars",
  progressPct = 0,
  suffix = "",
  decimals = 0,
}: {
  label: string;
  value: number;
  sublabel: string;
  icon: React.ElementType;
  tone?: keyof typeof STAT_THEMES;
  visual?: "bars" | "line" | "ring";
  progressPct?: number;
  suffix?: string;
  decimals?: number;
}) {
  const th = STAT_THEMES[tone];
  const hasData = value > 0;
  const barHeights = hasData ? [32, 54, 42, 76, 60, 88, 72] : [10, 10, 10, 10, 10, 10, 10];
  const radius = 20;
  const circ = 2 * Math.PI * radius;
  const clamped = hasData ? Math.min(Math.max(progressPct, 0), 100) : 0;

  return (
    <PremiumCard className="p-6">
      {/* Vivid top glowing accent hairline */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] opacity-85"
        style={{ background: `linear-gradient(90deg, transparent, ${th.accent}, transparent)` }}
      />
      <div
        className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${th.ring} blur-2xl`}
      />
      <div className="flex items-start justify-between">
        <div className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", th.iconBg)}>
          <Icon className="h-5 w-5" />
        </div>
        {visual === "ring" && (
          <svg width="48" height="48" className="-rotate-90 shrink-0">
            <circle cx="24" cy="24" r={radius} fill="none" stroke="currentColor" strokeWidth="4.5" className="text-muted" />
            <motion.circle
              cx="24"
              cy="24"
              r={radius}
              fill="none"
              stroke={th.accent}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circ}
              initial={{ strokeDashoffset: circ }}
              animate={{ strokeDashoffset: circ - (clamped / 100) * circ }}
              transition={{ duration: 0.9, ease: "easeOut" }}
            />
          </svg>
        )}
      </div>

      <p className="mt-4 text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-[34px] font-extrabold leading-none tracking-tight">
            <CountUp value={value} decimals={decimals} suffix={suffix} />
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{sublabel}</p>
        </div>

        {visual === "bars" && (
          <div className="flex h-10 w-20 items-end gap-1 pb-0.5">
            {barHeights.map((h, i) => (
              <motion.div
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${h}%` }}
                transition={{ duration: 0.55, delay: i * 0.05 }}
                className="flex-1 rounded-t-sm opacity-80"
                style={{ backgroundColor: th.accent }}
              />
            ))}
          </div>
        )}

        {visual === "line" && (
          <svg width="78" height="36" viewBox="0 0 78 36" className="shrink-0">
            <motion.path
              d={hasData ? "M2 28 L16 20 L30 24 L46 12 L62 16 L76 5" : "M2 26 L76 26"}
              fill="none"
              stroke={hasData ? th.accent : "currentColor"}
              strokeOpacity={hasData ? 1 : 0.2}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: "easeOut" }}
            />
          </svg>
        )}
      </div>
    </PremiumCard>
  );
}

export function ChartContainer({
  title,
  subtitle,
  action,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <PremiumCard className={cn("p-6", className)} hover={false}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[16px] font-bold tracking-tight">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </PremiumCard>
  );
}

export function AnimatedProgressBar({
  value,
  color = "#6366F1",
  className,
}: {
  value: number;
  color?: string;
  className?: string;
}) {
  const clamped = Math.min(Math.max(value, 0), 100);
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
      />
    </div>
  );
}

export function SkillBadge({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: "matched" | "missing" | "related" | "unverified" | "default";
}) {
  const styles = {
    matched: "bg-[#10B981]/12 text-[#059669] dark:text-[#34D399] border-[#10B981]/25",
    missing: "bg-[#EF4444]/10 text-[#DC2626] dark:text-[#F87171] border-[#EF4444]/25",
    related: "bg-[#F59E0B]/12 text-[#D97706] dark:text-[#FBBF24] border-[#F59E0B]/25",
    unverified: "bg-[#A78BFA]/12 text-[#7C3AED] dark:text-[#C4B5FD] border-[#A78BFA]/25",
    default: "bg-[#6366F1]/10 text-[#4F46E5] dark:text-[#A5B4FC] border-[#6366F1]/20",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium", styles[tone])}>
      {children}
    </span>
  );
}

export function AIInsightCard({
  title,
  mode,
  children,
  className,
}: {
  title: string;
  mode?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative rounded-[24px] p-[1px] bg-gradient-to-br from-[#6366F1]/50 via-[#A78BFA]/40 to-[#22D3EE]/50 shadow-[0_12px_36px_-14px_rgba(99,102,241,0.3)]",
        className
      )}
    >
      <div className="h-full rounded-[23px] bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-foreground text-background dark:bg-white dark:text-black">
              <Target className="h-4 w-4" />
            </div>
            <h3 className="font-display text-[15px] font-bold">{title}</h3>
          </div>
          {mode && (
            <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-foreground">
              {mode}
            </span>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
