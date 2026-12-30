import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined) return "Review";
  return `${score.toFixed(1)}%`;
}

export function getScoreTone(score: number | null | undefined): {
  text: string;
  bg: string;
  stroke: string;
} {
  if (score === null || score === undefined) {
    return { text: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10", stroke: "#f59e0b" };
  }
  if (score >= 75) {
    return { text: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/10", stroke: "#10b981" };
  }
  if (score >= 55) {
    return { text: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-500/10", stroke: "#6366f1" };
  }
  if (score >= 40) {
    return { text: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10", stroke: "#f59e0b" };
  }
  return { text: "text-rose-600 dark:text-rose-400", bg: "bg-rose-500/10", stroke: "#f43f5e" };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function statusLabel(status: string): string {
  return status
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
