import { create } from "zustand";
import type { User } from "@/types";
import { api } from "@/api/client";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setSession: (access: string, refresh: string, user: User) => void;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
}

const storedUser = (() => {
  try {
    const raw = localStorage.getItem("tl_user");
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
})();

export const useAuthStore = create<AuthState>((set) => ({
  user: storedUser,
  isAuthenticated: Boolean(localStorage.getItem("tl_access_token") && storedUser),
  isLoading: false,
  setSession: (access, refresh, user) => {
    localStorage.setItem("tl_access_token", access);
    localStorage.setItem("tl_refresh_token", refresh);
    localStorage.setItem("tl_user", JSON.stringify(user));
    set({ user, isAuthenticated: true });
  },
  setUser: (user) => {
    localStorage.setItem("tl_user", JSON.stringify(user));
    set({ user });
  },
  logout: async () => {
    const refresh = localStorage.getItem("tl_refresh_token");
    const access = localStorage.getItem("tl_access_token");
    // Clear local session IMMEDIATELY (0ms instant sign out — never block on network!)
    localStorage.removeItem("tl_access_token");
    localStorage.removeItem("tl_refresh_token");
    localStorage.removeItem("tl_user");
    try {
      sessionStorage.setItem("tl_just_logged_out", "1");
    } catch {}
    set({ user: null, isAuthenticated: false, isLoading: false });
    // Revoke token server-side in the background without blocking UI
    if (refresh || access) {
      api
        .post(
          "/auth/logout/",
          { refresh },
          access ? { headers: { Authorization: `Bearer ${access}` } } : undefined
        )
        .catch(() => {});
    }
  },
  hydrate: async () => {
    const token = localStorage.getItem("tl_access_token");
    if (!token) return;
    set({ isLoading: true });
    try {
      const { data } = await api.get<User>("/auth/me/");
      localStorage.setItem("tl_user", JSON.stringify(data));
      set({ user: data, isAuthenticated: true, isLoading: false });
    } catch {
      localStorage.removeItem("tl_access_token");
      localStorage.removeItem("tl_refresh_token");
      localStorage.removeItem("tl_user");
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
}));

interface ThemeState {
  theme: "light" | "dark";
  toggleTheme: () => void;
  setTheme: (theme: "light" | "dark") => void;
}

const initialTheme = (localStorage.getItem("tl_theme") as "light" | "dark") || "dark";
if (typeof document !== "undefined") {
  document.documentElement.classList.toggle("dark", initialTheme === "dark");
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: initialTheme,
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === "dark" ? "light" : "dark";
      localStorage.setItem("tl_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return { theme: next };
    }),
  setTheme: (theme) => {
    localStorage.setItem("tl_theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
    set({ theme });
  },
}));
