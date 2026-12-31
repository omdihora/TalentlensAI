import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
          disableAutoSelect?: () => void;
        };
      };
    };
  }
}

let gsiInitialized = false;
let gsiCallbackRef: ((credential: string) => void) | null = null;

/**
 * Clean, generic "Continue with Google" button matching the TalentLens AI theme.
 * Never displays any visitor's personal Google avatar, name, or email address on the login screen.
 * Clicks pass directly through to Google Identity Services' official button overlay.
 */
export function GoogleSignInButton({
  onSuccess,
  label = "Continue with Google",
}: {
  onSuccess: (role: string) => void;
  label?: string;
}) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
  const googleLayerRef = useRef<HTMLDivElement>(null);
  const setSession = useAuthStore((s) => s.setSession);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    if (!clientId || !googleLayerRef.current) return;

    gsiCallbackRef = async (credential: string) => {
      try {
        const { data } = await api.post("/auth/google/", { id_token: credential });
        setSession(data.access, data.refresh, data.user);
        toast.success(`Signed in as ${data.user.full_name}`);
        onSuccessRef.current(data.user.role);
      } catch (err: any) {
        toast.error(
          err.response?.data?.error?.message ||
            err.response?.data?.detail ||
            "Google sign-in failed."
        );
      }
    };

    const renderBtn = () => {
      if (!window.google || !googleLayerRef.current) return;
      if (!gsiInitialized) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => gsiCallbackRef?.(credential),
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        window.google.accounts.id.disableAutoSelect?.();
        gsiInitialized = true;
      }
      googleLayerRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleLayerRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        width: 400,
      });
    };

    if (window.google?.accounts?.id) {
      renderBtn();
      return;
    }

    const existing = document.getElementById("google-gsi-script");
    if (existing) {
      existing.addEventListener("load", renderBtn, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = "google-gsi-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = renderBtn;
    document.head.appendChild(script);
  }, [clientId, setSession]);

  return (
    <div className="relative h-12 w-full overflow-hidden rounded-xl group">
      {/* Visible sleek generic button — never shows personal photo/name/email */}
      <button
        type="button"
        onClick={() => {
          if (!clientId) {
            toast.info(
              "To enable live Google Sign-In, set GOOGLE_CLIENT_ID in backend/.env and VITE_GOOGLE_CLIENT_ID in frontend/.env, then restart both servers."
            );
          }
        }}
        className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border/80 bg-card/80 text-sm font-semibold text-foreground shadow-sm transition-all group-hover:border-white/30 group-hover:bg-accent/70 dark:border-white/15 dark:bg-white/[0.04] dark:group-hover:bg-white/[0.09]"
      >
        <svg className="h-4.5 w-4.5 shrink-0" width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        <span>{label}</span>
      </button>

      {/* Transparent official Google button layer captures clicks for genuine GIS auth */}
      {clientId && (
        <div
          ref={googleLayerRef}
          aria-label={label}
          className="absolute inset-0 flex items-center justify-center opacity-[0.001] cursor-pointer overflow-hidden [&>div]:w-full [&>div>iframe]:w-full"
        />
      )}
    </div>
  );
}
