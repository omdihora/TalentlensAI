import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Activity, Bell, CheckCheck } from "lucide-react";
import { api } from "@/api/client";
import { PremiumCard } from "@/components/ui/PremiumCards";
import { Badge, Button } from "@/components/ui/primitives";

export function NotificationsPage() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications/")).data,
  });

  const markAll = async () => {
    await api.post("/notifications/mark-all-read/");
    toast.success("All marked as read");
    qc.invalidateQueries({ queryKey: ["notifications"] });
    qc.invalidateQueries({ queryKey: ["notifications-count"] });
  };

  const items = query.data?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">{query.data?.unread_count || 0} unread alerts</p>
        </div>
        <Button variant="outline" size="sm" onClick={markAll} className="rounded-xl">
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      </div>
      <div className="space-y-3">
        {items.map((n: any) => (
          <PremiumCard key={n.id} className={`p-5 flex items-start justify-between gap-3 ${!n.is_read ? "border-[#6366F1]/40 bg-[#6366F1]/5" : ""}`}>
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/12 text-[#6366F1]">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <div className="font-semibold text-sm">{n.title}</div>
                <p className="mt-0.5 text-xs text-muted-foreground">{n.message}</p>
              </div>
            </div>
            <Badge variant={n.notification_type === "error" ? "danger" : n.notification_type === "success" ? "success" : "default"}>
              {n.notification_type}
            </Badge>
          </PremiumCard>
        ))}
        {items.length === 0 && (
          <PremiumCard className="p-10 text-center text-xs text-muted-foreground" hover={false}>
            All caught up — no notifications yet.
          </PremiumCard>
        )}
      </div>
    </div>
  );
}

export function ActivityHistoryPage() {
  const query = useQuery({
    queryKey: ["activity-history"],
    queryFn: async () => (await api.get("/notifications/activity/")).data,
  });

  const logs = query.data || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Activity History</h1>
        <p className="text-sm text-muted-foreground">Audit timeline for uploads, AI analyses, and candidate status changes.</p>
      </div>
      <PremiumCard className="divide-y divide-border/50" hover={false} spotlight={false}>
        {logs.map((l: any) => (
          <div key={l.id} className="flex items-center justify-between gap-4 px-6 py-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <span className="font-semibold">{l.user_name}</span> — {l.summary}
              </div>
            </div>
            <span className="whitespace-nowrap font-mono text-[10px] text-muted-foreground">
              {new Date(l.created_at).toLocaleString()}
            </span>
          </div>
        ))}
        {logs.length === 0 && (
          <div className="p-10 text-center text-xs text-muted-foreground">No activity recorded yet.</div>
        )}
      </PremiumCard>
    </div>
  );
}
