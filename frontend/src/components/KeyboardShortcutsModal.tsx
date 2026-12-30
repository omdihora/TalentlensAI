import { AnimatePresence, motion } from "framer-motion";
import { Keyboard, X } from "lucide-react";

const SHORTCUT_GROUPS = [
  {
    title: "Quick Navigation",
    items: [
      { keys: ["G", "D"], label: "Go to Dashboard" },
      { keys: ["G", "I"], label: "Go to Recruitment Inbox" },
      { keys: ["G", "C"], label: "Go to Candidates" },
      { keys: ["G", "J"], label: "Go to Job Descriptions" },
      { keys: ["G", "U"], label: "Go to Upload Resumes" },
      { keys: ["G", "M"], label: "Go to AI Matching" },
      { keys: ["G", "S"], label: "Go to Shortlisted" },
      { keys: ["G", "R"], label: "Go to Reports" },
    ],
  },
  {
    title: "Actions & Controls",
    items: [
      { keys: ["Ctrl", "K"], label: "Open Command Palette" },
      { keys: ["?"], label: "Toggle Keyboard Shortcuts" },
      { keys: ["Esc"], label: "Close open drawer / modal" },
    ],
  },
];

export function KeyboardShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <Keyboard className="h-4 w-4 text-foreground" />
                <h3 className="font-display text-sm font-bold">Keyboard Shortcuts</h3>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Close shortcuts"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-5 p-6">
              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {group.title}
                  </p>
                  <div className="space-y-1.5">
                    {group.items.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between rounded-xl border border-border/50 bg-muted/25 px-3.5 py-2 text-xs"
                      >
                        <span className="font-medium text-foreground">{item.label}</span>
                        <div className="flex items-center gap-1">
                          {item.keys.map((k) => (
                            <kbd
                              key={k}
                              className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-sm"
                            >
                              {k}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
