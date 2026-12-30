import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

/** Aurora layered ambient background */
export function AuroraBackground({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden>
      <div className="absolute -top-40 -left-32 h-[540px] w-[540px] rounded-full bg-[#7657FF]/20 blur-[120px] animate-aurora dark:bg-[#967BFF]/18" />
      <div className="absolute -top-20 -right-24 h-[460px] w-[460px] rounded-full bg-[#22D3EE]/16 blur-[120px] animate-aurora-slow dark:bg-[#22D3EE]/14" />
      <div className="absolute bottom-[-180px] left-1/3 h-[420px] w-[560px] rounded-full bg-[#7657FF]/12 blur-[130px] animate-aurora" />
      <div className="bg-grid-subtle absolute inset-0 opacity-70" />
      <div className="noise-overlay absolute inset-0" />
    </div>
  );
}

/** Cursor-following spotlight glass card (React Bits Spotlight Card inspired) */
export function SpotlightCard({
  children,
  className,
  spotlightColor = "rgba(118, 87, 255, 0.14)",
}: {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, opacity: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, opacity: 1 });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setPos((p) => ({ ...p, opacity: 0 }))}
      className={cn(
        "glass-surface relative overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[#7657FF]/40",
        className
      )}
    >
      <div
        className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
        style={{
          opacity: pos.opacity,
          background: `radial-gradient(360px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/** Magnetic hover button (React Bits Magnet inspired) */
export function MagneticButton({
  children,
  className,
  strength = 0.22,
  onClick,
  type = "button",
  disabled,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 18 });
  const sy = useSpring(y, { stiffness: 260, damping: 18 });

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  };

  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      whileTap={{ scale: 0.96 }}
      style={{ x: sx, y: sy }}
      className={cn(
        "group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-2xl px-6 py-3 text-sm font-semibold transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
        className
      )}
    >
      {/* Subtle sheen sweep */}
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent group-hover:animate-shine" />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </motion.button>
  );
}

/** Word-by-word Split + Blur Reveal headline */
export function SplitBlurText({
  text,
  className,
  delayOffset = 0,
  gradient = false,
}: {
  text: string;
  className?: string;
  delayOffset?: number;
  gradient?: boolean;
}) {
  const words = text.split(" ");
  return (
    <span className={cn("inline-flex flex-wrap gap-x-[0.26em]", className)}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{
            duration: 0.55,
            delay: delayOffset + idx * 0.08,
            ease: [0.22, 1, 0.36, 1],
          }}
          className={cn(gradient && "text-gradient-brand")}
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}

/** Rotating secondary phrase cycling smoothly */
export function RotatingText({
  items,
  intervalMs = 2600,
  className,
}: {
  items: string[];
  intervalMs?: number;
  className?: string;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % items.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [items.length, intervalMs]);

  return (
    <span className={cn("relative inline-flex h-[1.4em] items-center overflow-hidden align-middle", className)}>
      <AnimatePresence mode="wait">
        <motion.span
          key={items[index]}
          initial={{ y: 20, opacity: 0, filter: "blur(6px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: -20, opacity: 0, filter: "blur(6px)" }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block whitespace-nowrap font-medium text-[#7657FF] dark:text-[#22D3EE]"
        >
          {items[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Smooth numerical counter (always animates reliably when async API data resolves) */
export function CountUp({
  value,
  decimals = 0,
  suffix = "",
  prefix = "",
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    const from = prevRef.current;
    if (from === target) {
      setDisplay(target);
      return;
    }
    const duration = 650;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (target - from) * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
        setDisplay(target);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
