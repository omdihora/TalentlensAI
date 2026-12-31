import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileSpreadsheet, Mail, RefreshCw, ShieldCheck, Unlink } from "lucide-react";
import { api, API_BASE_URL } from "@/api/client";
import { PremiumCard } from "@/components/ui/PremiumCards";
import { Badge, Button } from "@/components/ui/primitives";

export function AutomationSettingsPage() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const q = useQuery({
    queryKey: ["automation-settings"],
    queryFn: async () => (await api.get("/inbox/automation/")).data,
  });

  // Handle Google OAuth redirect callback (?code=...&state=...)
  useEffect(() => {
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    if (!code || !state) return;
    api
      .post("/inbox/connect/google/callback/", { code, state })
      .then(({ data }) => {
        toast.success(
          data.sheet_connected
            ? `Connected ${data.email_address} & Google Sheets!`
            : `Connected company email: ${data.email_address}`
        );
        qc.invalidateQueries({ queryKey: ["automation-settings"] });
      })
      .catch((err: any) => {
        toast.error(err.response?.data?.error?.message || "Failed to complete Google OAuth connection.");
      })
      .finally(() => {
        setSearchParams({}, { replace: true });
      });
  }, [searchParams, setSearchParams, qc]);

  const data = q.data;
  const s = data?.settings || {};

  const toggleSetting = async (key: string, val: boolean) => {
    await api.patch("/inbox/automation/", { [key]: val });
    toast.success("Automation setting saved");
    qc.invalidateQueries({ queryKey: ["automation-settings"] });
  };

  const connectGoogle = async (includeSheets: boolean) => {
    try {
      const { data: resp } = await api.get(`/inbox/connect/google/?sheets=${includeSheets}`);
      window.location.href = resp.auth_url;
    } catch (err: any) {
      toast.info(
        err.response?.data?.error?.message ||
          "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env to connect Gmail / Google Sheets."
      );
    }
  };

  const syncNow = async () => {
    const { data: resp } = await api.post("/inbox/sync-now/");
    toast.success(`Synced (${resp.email_runs?.length || 0} email, ${resp.sheet_runs?.length || 0} sheet).`);
    qc.invalidateQueries({ queryKey: ["automation-settings"] });
  };

  const disconnectEmail = async (acc: any) => {
    try {
      await api.delete(`/inbox/accounts/${acc.id}/`);
      toast.success(`Disconnected ${acc.email_address}. You can now connect a new Gmail account.`);
      qc.invalidateQueries({ queryKey: ["automation-settings"] });
      qc.invalidateQueries({ queryKey: ["inbox-stats"] });
      qc.invalidateQueries({ queryKey: ["inbox-list"] });
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Could not disconnect email account.");
    }
  };

  const downloadExcel = () => {
    const token = localStorage.getItem("tl_access_token");
    fetch(`${API_BASE_URL}/inbox/export/excel/`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "TalentLens_Recruitment_Database.xlsx";
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const activeEmails = (data?.connected_emails || []).filter(
    (acc: any) => acc.status === "connected" || acc.status === "expired"
  );

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Email & Spreadsheet Automation</h1>
        <p className="text-sm text-muted-foreground">
          Connect your company Gmail / Workspace account and Google Sheets or export styled Excel workbooks anytime.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <PremiumCard className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#6366F1]/12 text-[#6366F1]">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">Company Email</h3>
                <p className="text-xs text-muted-foreground">Gmail / Google Workspace OAuth 2.0</p>
              </div>
            </div>
            <Badge variant={activeEmails.some((a: any) => a.status === "connected") ? "success" : "muted"}>
              {activeEmails.some((a: any) => a.status === "connected")
                ? "Connected"
                : activeEmails.length > 0
                ? "Reconnect Needed"
                : "Not Connected"}
            </Badge>
          </div>
          {activeEmails.map((acc: any) => (
            <div key={acc.id} className="rounded-xl bg-muted/40 p-3 text-xs">
              <div className="font-semibold">{acc.email_address}</div>
              <div className="font-mono text-[10px] text-muted-foreground">Status: {acc.status} · Read-only OAuth</div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button onClick={() => connectGoogle(false)} size="sm" className="rounded-xl bg-foreground text-background dark:bg-white dark:text-black">
              {activeEmails.length > 0 ? "Reconnect Email" : "Connect Company Email"}
            </Button>
            {activeEmails.length > 0 && (
              <>
                <Button onClick={syncNow} variant="outline" size="sm" className="rounded-xl">
                  <RefreshCw className="h-3.5 w-3.5" /> Sync Now
                </Button>
                <Button
                  onClick={() => disconnectEmail(activeEmails[0])}
                  variant="outline"
                  size="sm"
                  className="rounded-xl border-rose-500/35 text-rose-500 hover:bg-rose-500/10"
                >
                  <Unlink className="h-3.5 w-3.5" /> Disconnect Mail
                </Button>
              </>
            )}
          </div>
        </PremiumCard>

        <PremiumCard className="p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10B981]/12 text-[#10B981]">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">Sheets & Excel</h3>
                <p className="text-xs text-muted-foreground">Live sync or downloadable XLSX</p>
              </div>
            </div>
            <Badge variant={data?.connected_sheets?.length ? "success" : "muted"}>
              {data?.connected_sheets?.length ? "Linked" : "Manual XLSX"}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button onClick={() => connectGoogle(true)} size="sm" className="rounded-xl bg-[#10B981] text-white">
              {data?.connected_sheets?.length ? "Reconnect Google Sheets" : "Connect Google Sheets"}
            </Button>
            <Button onClick={downloadExcel} variant="outline" size="sm" className="rounded-xl">
              Download Recruitment Excel
            </Button>
          </div>
        </PremiumCard>
      </div>

      <PremiumCard className="p-6 space-y-4" hover={false}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#6366F1]" />
          <h3 className="font-display text-base font-bold">Automation Controls</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ["enable_email_automation", "Enable Email Automation"],
            ["enable_resume_extraction", "Auto Resume Extraction"],
            ["enable_auto_matching", "Auto Job Matching"],
            ["enable_sheet_sync", "Google Sheets Sync"],
            ["enable_notifications", "Recruiter Notifications"],
            ["enable_auto_reply", "Auto Acknowledgement"],
          ].map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between rounded-2xl border border-border/70 bg-muted/25 px-4 py-3 text-xs font-medium">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(s[key])}
                onChange={(e) => toggleSetting(key, e.target.checked)}
                className="h-4 w-4 rounded accent-[#6366F1]"
              />
            </label>
          ))}
        </div>
      </PremiumCard>
    </div>
  );
}
