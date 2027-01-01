import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Eye, Mail, Plus, Send, X } from "lucide-react";
import { api } from "@/api/client";
import { Button, Input, Textarea } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export interface EmailRecipient {
  id?: string;
  name: string;
  email: string;
  role?: string;
}

const TEMPLATES = [
  {
    id: "interview",
    label: "Interview Invite",
    subject: "Interview Invitation — {{role}} at {{company}}",
    body: `Dear {{name}},\n\nCongratulations! You have been shortlisted for the {{role}} position at {{company}}.\n\nWe would love to invite you for an interview. Please reply to this email with your preferred date and time slots over the next 2–3 business days.\n\nBest regards,\nRecruitment Team\n{{company}}`,
  },
  {
    id: "shortlisted",
    label: "Shortlisted Update",
    subject: "Application Update: Shortlisted — {{role}}",
    body: `Dear {{name}},\n\nThank you for applying for {{role}} at {{company}}.\n\nYour profile stood out to our team and has been shortlisted for the next stage of review. We will share further details shortly.\n\nBest regards,\nRecruitment Team\n{{company}}`,
  },
  {
    id: "rejection",
    label: "Rejection Notice",
    subject: "Application Update — {{role}} at {{company}}",
    body: `Dear {{name}},\n\nThank you for taking the time to apply for {{role}} at {{company}}.\n\nAfter careful review, we will not be moving forward with your application for this role at this time. We appreciate your interest and wish you all the best in your career.\n\nWarm regards,\nRecruitment Team\n{{company}}`,
  },
  {
    id: "followup",
    label: "Follow-Up",
    subject: "Following Up — {{role}} Application",
    body: `Hi {{name}},\n\nJust following up regarding your application for {{role}} at {{company}}. Could you please share your availability and updated resume if available?\n\nThanks,\nRecruitment Team\n{{company}}`,
  },
  {
    id: "blank",
    label: "Blank Custom",
    subject: "",
    body: "",
  },
];

export function EmailComposerModal({
  open,
  onClose,
  initialRecipients = [],
  defaultTemplate = "interview",
  companyName = "Infinite Softtech",
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  initialRecipients?: EmailRecipient[];
  defaultTemplate?: string;
  companyName?: string;
  onSent?: () => void;
}) {
  const [recipients, setRecipients] = useState<EmailRecipient[]>(initialRecipients);
  const [extraInput, setExtraInput] = useState("");
  const [activeTpl, setActiveTpl] = useState(defaultTemplate);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentTotal, setSentTotal] = useState(0);

  useEffect(() => {
    if (!open) return;
    setRecipients(initialRecipients);
    setExtraInput("");
    setPreview(false);
    setSentTotal(0);
    const tpl = TEMPLATES.find((t) => t.id === defaultTemplate) || TEMPLATES[0];
    setActiveTpl(tpl.id);
    setSubject(tpl.subject);
    setBody(tpl.body);
  }, [open, initialRecipients, defaultTemplate]);

  const applyTemplate = (tplId: string) => {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setActiveTpl(tpl.id);
    setSubject(tpl.subject);
    setBody(tpl.body);
  };

  const addExtraEmail = () => {
    const raw = extraInput.trim();
    if (!raw) return;
    const parts = raw
      .split(/[,;\s\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.includes("@") && s.includes("."));
    if (parts.length === 0) {
      toast.error("Please enter a valid email address.");
      return;
    }
    const existing = new Set(recipients.map((r) => r.email.toLowerCase()));
    const added = parts
      .filter((e) => !existing.has(e.toLowerCase()))
      .map((email) => ({
        email,
        name: email.split("@")[0].replace(/[._]/g, " "),
        role: recipients[0]?.role || "the open role",
      }));
    setRecipients((prev) => [...prev, ...added]);
    setExtraInput("");
  };

  const removeRecipient = (email: string) => {
    setRecipients((prev) => prev.filter((r) => r.email !== email));
  };

  const insertPlaceholder = (token: string) => {
    setBody((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${token}`);
  };

  const sample = recipients[0] || {
    name: "Candidate Name",
    email: "candidate@example.com",
    role: "the applied role",
  };
  const renderPreview = (text: string) =>
    text
      .replaceAll("{{name}}", sample.name || "Candidate")
      .replaceAll("{{email}}", sample.email || "candidate@example.com")
      .replaceAll("{{role}}", sample.role || "the open role")
      .replaceAll("{{company}}", companyName);

  const sendEmails = async () => {
    if (!subject.trim() || !body.trim()) {
      toast.error("Subject and message body are required.");
      return;
    }
    const pendingExtras = extraInput
      .split(/[,;\s\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.includes("@") && s.includes("."));
    const candidateIds = recipients.filter((r) => r.id).map((r) => r.id as string);
    const extraEmails = [
      ...recipients.filter((r) => !r.id).map((r) => r.email),
      ...pendingExtras,
    ];
    if (candidateIds.length === 0 && extraEmails.length === 0) {
      toast.error("Add at least one recipient email.");
      return;
    }

    setSending(true);
    try {
      const { data } = await api.post("/candidates/send-custom-mail/", {
        candidate_ids: candidateIds,
        extra_emails: extraEmails,
        subject: subject.trim(),
        body: body.trim(),
        role_title: sample.role || "the open role",
      });
      if (data.sent_count > 0) {
        setSentTotal((prev) => prev + data.sent_count);
        toast.success(
          `Sent ${data.sent_count} email(s) via ${(data.providers || []).join(", ") || "email service"}! You can edit and send again anytime.`
        );
      }
      if (data.failed_count > 0) {
        toast.warning(`${data.failed_count} email(s) failed to deliver.`);
      }
      onSent?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Could not send emails.");
    } finally {
      setSending(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/35 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E9EAF0] bg-white text-foreground shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E9EAF0] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                  <Mail className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold">Compose & Edit Email</h2>
                  <p className="text-[11px] text-muted-foreground">
                    Send to one or multiple candidates — customize subject & message freely.
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-[#F7F8FC] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Template picker */}
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTemplate(t.id)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all",
                      activeTpl === t.id
                        ? "border-white bg-[#635BFF] text-white"
                        : "border-[#E9EAF0] bg-[#F7F8FC] text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Recipients */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground">
                  Recipients ({recipients.length})
                </label>
                {recipients.length > 0 && (
                  <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#E9EAF0] bg-[#F7F8FC] p-2">
                    {recipients.map((r) => (
                      <span
                        key={r.email}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px]"
                      >
                        <span className="max-w-[180px] truncate">{r.name || r.email}</span>
                        <span className="text-[10px] text-muted-foreground">({r.email})</span>
                        <button
                          type="button"
                          onClick={() => removeRecipient(r.email)}
                          className="ml-0.5 text-muted-foreground hover:text-rose-400"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Input
                    value={extraInput}
                    onChange={(e) => setExtraInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addExtraEmail();
                      }
                    }}
                    placeholder="Add extra email(s), comma-separated (e.g. a@gmail.com, b@gmail.com)"
                    className="h-9 text-xs"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={addExtraEmail}>
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>

              {/* Subject */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Subject</label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject..."
                  className="h-10 text-xs"
                />
              </div>

              {/* Body or Preview */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-muted-foreground">Message</label>
                  <div className="flex flex-wrap items-center gap-1">
                    {["{{name}}", "{{role}}", "{{company}}"].map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => insertPlaceholder(tok)}
                        className="rounded-md border border-[#E9EAF0] bg-[#F7F8FC] px-1.5 py-0.5 font-mono text-[10px] text-indigo-300 hover:bg-[#F7F8FC]"
                      >
                        {tok}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPreview((v) => !v)}
                      className="ml-1 inline-flex items-center gap-1 rounded-md border border-[#E9EAF0] px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-[#F7F8FC]"
                    >
                      <Eye className="h-3 w-3" /> {preview ? "Edit" : "Preview"}
                    </button>
                  </div>
                </div>

                {preview ? (
                  <div className="min-h-[200px] whitespace-pre-wrap rounded-xl border border-[#E9EAF0] bg-white p-4 text-xs leading-relaxed text-[#111827]">
                    <p className="mb-2 border-b border-zinc-200 pb-2 font-bold">
                      {renderPreview(subject)}
                    </p>
                    {renderPreview(body)}
                  </div>
                ) : (
                  <Textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write your message here..."
                    className="min-h-[200px] text-xs leading-relaxed"
                  />
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E9EAF0] px-5 py-3.5">
              <span className="text-[11px] text-muted-foreground">
                {sentTotal > 0 ? (
                  <span className="font-semibold text-emerald-400">
                    Sent {sentTotal} time{sentTotal === 1 ? "" : "s"} — edit above to send again anytime.
                  </span>
                ) : (
                  "Placeholders auto-personalize for each candidate."
                )}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>
                  {sentTotal > 0 ? "Done" : "Cancel"}
                </Button>
                <Button
                  size="sm"
                  onClick={sendEmails}
                  disabled={sending}
                  className="gap-1.5 bg-[#635BFF] text-white hover:bg-[#5146E5]"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending
                    ? "Sending..."
                    : sentTotal > 0
                    ? `Send Again (${recipients.length || 0})`
                    : `Send to ${recipients.length || 0} Recipient${recipients.length === 1 ? "" : "s"}`}
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
