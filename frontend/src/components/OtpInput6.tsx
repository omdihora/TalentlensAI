import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

/** 6-box OTP input with paste support, keyboard navigation, auto-complete callback & resend timer. */
export function OtpInput6({
  value,
  onChange,
  onComplete,
  onResend,
  cooldownSeconds = 60,
  disabled = false,
}: {
  value: string;
  onChange: (val: string) => void;
  onComplete?: (val: string) => void;
  onResend?: () => void;
  cooldownSeconds?: number;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [countdown, setCountdown] = useState(cooldownSeconds);

  useEffect(() => {
    setCountdown(cooldownSeconds);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const update = (next: string) => {
    const cleaned = next.replace(/\D/g, "").slice(0, 6);
    onChange(cleaned);
    if (cleaned.length === 6) onComplete?.(cleaned);
  };

  const handleDigit = (idx: number, raw: string) => {
    const ch = raw.replace(/\D/g, "").slice(-1);
    const arr = [...digits];
    arr[idx] = ch;
    const next = arr.join("");
    update(next);
    if (ch && idx < 5) refs.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted) {
      e.preventDefault();
      update(pasted);
      refs.current[Math.min(5, pasted.length - 1)]?.focus();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-center gap-2.5">
        {digits.map((d, idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            maxLength={1}
            disabled={disabled}
            value={d}
            onChange={(e) => handleDigit(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className="h-12 w-11 rounded-xl border border-input bg-background text-center font-mono text-xl font-bold outline-none transition-all focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/30 disabled:opacity-50"
            aria-label={`OTP digit ${idx + 1}`}
          />
        ))}
      </div>

      {onResend && (
        <div className="text-center text-xs text-muted-foreground">
          {countdown > 0 ? (
            <span>Resend code in <strong className="font-mono">{countdown}s</strong></span>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setCountdown(cooldownSeconds);
                onResend();
              }}
              className="inline-flex items-center gap-1 font-semibold text-[#6366F1] hover:underline dark:text-[#818CF8]"
            >
              <RefreshCw className="h-3 w-3" /> Resend verification code
            </button>
          )}
        </div>
      )}
    </div>
  );
}
