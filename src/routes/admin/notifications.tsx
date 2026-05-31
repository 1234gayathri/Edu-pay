import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { CheckCircle2, AlertTriangle, Info, Bell, BellOff, Send, Loader2, Search, Filter, Mail, MessageSquare, Smartphone, Eye } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { getAdminNotificationsFn, sendBulkNotificationsFn } from "@/lib/api/notification.functions";
import { listStudentsFn } from "@/lib/api/student.functions";
import { formatINR } from "@/lib/mockData";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  fee_reminder: AlertTriangle,
  payment_confirmation: CheckCircle2,
  general: Info,
};

const TONE: Record<string, string> = {
  fee_reminder: "bg-[color-mix(in_oklch,var(--warning)_25%,transparent)] text-amber-700",
  payment_confirmation: "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]",
  general: "bg-accent text-primary",
};

const CHANNEL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  email: Bell,
  sms: Smartphone,
  email_sms: Smartphone,
  in_app: Bell,
};

export const Route = createFileRoute("/admin/notifications")({
  head: () => ({ meta: [{ title: "Notifications — EduPay" }] }),
  component: NotificationsPage,
});

function timeAgo(dateStr: string): string {
  const now = new Date();
  const then = new Date(dateStr);
  const diffMs = now.getTime() - then.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return then.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function NotificationsPage() {
  const { institute } = Route.useRouteContext() as {
    institute: { id: string; name: string };
  };

  const [notifs, setNotifs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "fee_reminder" | "payment_confirmation" | "general">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCompose, setShowCompose] = useState(false);

  const loadNotifications = async () => {
    try {
      const res = await getAdminNotificationsFn({ data: { instituteId: institute.id } });
      if (res.success) {
        setNotifs(res.notifications || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [institute.id]);

  const filtered = notifs.filter((n) => {
    if (filter !== "all" && n.type !== filter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (n.studentName || "").toLowerCase().includes(q) ||
        (n.title || "").toLowerCase().includes(q) ||
        (n.message || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const channelLabel = (ch: string) =>
    ch === "email_sms" ? "SMS & In-App" :
    ch === "email" ? "In-App" :
    ch === "sms" ? "SMS" :
    "In-App";

  return (
    <AppShell variant="admin" title="Notifications">
      <PageHeader
        title="Notifications"
        subtitle={`All reminders and alerts sent to students · ${notifs.length} total`}
        actions={
          <Button
            onClick={() => setShowCompose(true)}
            className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90"
          >
            <Send className="mr-1.5 size-4" /> Compose
          </Button>
        }
      />

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-xl bg-secondary p-1 text-xs">
          {([
            ["all", "All"],
            ["fee_reminder", "Fee Reminders"],
            ["payment_confirmation", "Payments"],
            ["general", "General"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key as any)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-all ${
                filter === key ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notifications..."
            className="h-10 w-full sm:w-64 rounded-xl border border-border bg-secondary/50 pl-10 pr-3 text-sm outline-none focus:bg-card focus:ring-4 focus:ring-primary/15"
          />
        </div>
      </div>

      {/* List */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="mt-2 text-sm text-muted-foreground">Loading notifications…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <BellOff className="size-10 text-muted-foreground/30" />
            <p className="mt-3 font-semibold text-muted-foreground">No notifications yet</p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              {filter !== "all" ? "Try changing the filter or " : ""}Send your first reminder from the dashboard.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((n) => {
              const Icon = ICONS[n.type] ?? Info;
              const ChannelIcon = CHANNEL_ICONS[n.channel] ?? Bell;
              return (
                <li
                  key={n.id}
                  className="flex items-start gap-4 p-5 transition-colors hover:bg-secondary/30"
                >
                  <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${TONE[n.type] ?? TONE.general}`}>
                    <Icon className="size-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm">{n.title}</p>
                      {!n.isRead && (
                        <span className="size-2 rounded-full bg-primary animate-pulse" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1 font-medium">
                        <div className="grid size-5 place-items-center rounded-md bg-secondary">
                          {n.studentName
                            ?.split(" ")
                            .map((w: string) => w[0])
                            .slice(0, 2)
                            .join("") || "?"}
                        </div>
                        {n.studentName || "Unknown"}
                      </span>
                      <span className="flex items-center gap-1 rounded-md bg-secondary/70 px-1.5 py-0.5">
                        <ChannelIcon className="size-3" />
                        {channelLabel(n.channel)}
                      </span>
                      {n.sentBy === "student" && (
                        <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-semibold text-primary uppercase text-[9px] tracking-wider">
                          Student Request
                        </span>
                      )}
                      {n.isRead && (
                        <span className="flex items-center gap-1 text-[var(--success)]">
                          <Eye className="size-3" /> Read
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0 whitespace-nowrap">
                    {timeAgo(n.createdAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Compose Modal */}
      {showCompose && (
        <ComposeModal
          instituteId={institute.id}
          onClose={() => setShowCompose(false)}
          onSent={() => {
            setShowCompose(false);
            loadNotifications();
          }}
        />
      )}
    </AppShell>
  );
}

// ─── Compose Notification Modal ────────────────────────────────────────
function ComposeModal({
  instituteId,
  onClose,
  onSent,
}: {
  instituteId: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [title, setTitle] = useState("Fee Reminder");
  const [message, setMessage] = useState(
    "Dear {name}, you have an outstanding fee balance of {amount}. Please clear your dues at the earliest."
  );
  const [type, setType] = useState<"fee_reminder" | "payment_confirmation" | "general">("fee_reminder");
  const [target, setTarget] = useState<"all_pending" | "selected">("all_pending");
  const [studentSearch, setStudentSearch] = useState("");
  const [students, setStudents] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoadingStudents(true);
      try {
        const res = await listStudentsFn({ data: { instituteId } });
        if (res.success && res.students) {
          setStudents(res.students);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingStudents(false);
      }
    };
    load();
  }, [instituteId]);

  const pendingStudents = students.filter(
    (s) => (s.totalFee || 0) - (s.paid || 0) > 0
  );

  const filteredStudents = studentSearch.trim()
    ? students.filter(
        (s) =>
          s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
          s.email.toLowerCase().includes(studentSearch.toLowerCase())
      )
    : students;

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSend = async () => {
    const ids =
      target === "all_pending"
        ? pendingStudents.map((s) => s.id)
        : selectedIds;

    if (ids.length === 0) {
      toast.error("No students selected");
      return;
    }

    setSending(true);
    try {
      const res = await sendBulkNotificationsFn({
        data: {
          instituteId,
          studentIds: ids,
          type,
          title,
          message,
          sentBy: "admin",
        },
      });
      if (res.success) {
        toast.success(res.message);
        onSent();
      } else {
        toast.error(res.error || "Failed to send notifications");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to send notifications");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold">Compose Notification</h2>
            <p className="text-xs text-muted-foreground">Send a custom notification to students</p>
          </div>
          <button
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4">
          {/* Type */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as any)}
              className="mt-1 h-10 w-full rounded-xl border border-border bg-secondary/50 px-3 text-sm outline-none focus:bg-card focus:ring-4 focus:ring-primary/15"
            >
              <option value="fee_reminder">Fee Reminder</option>
              <option value="payment_confirmation">Payment Confirmation</option>
              <option value="general">General Notice</option>
            </select>
          </div>

          {/* Title */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-border bg-secondary/50 px-3 text-sm outline-none focus:bg-card focus:ring-4 focus:ring-primary/15"
            />
          </div>

          {/* Message */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Message
              <span className="ml-2 font-normal normal-case tracking-normal text-muted-foreground/60">
                Use {"{name}"} and {"{amount}"} for personalization
              </span>
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-xl border border-border bg-secondary/50 p-3 text-sm outline-none resize-none focus:bg-card focus:ring-4 focus:ring-primary/15"
            />
          </div>

          {/* Target */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Recipients</label>
            <div className="mt-1 flex gap-2">
              <button
                onClick={() => setTarget("all_pending")}
                className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all ${
                  target === "all_pending"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary/50 text-muted-foreground hover:bg-secondary"
                }`}
              >
                All Pending ({pendingStudents.length})
              </button>
              <button
                onClick={() => setTarget("selected")}
                className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all ${
                  target === "selected"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary/50 text-muted-foreground hover:bg-secondary"
                }`}
              >
                Select Students
              </button>
            </div>
          </div>

          {/* Student picker */}
          {target === "selected" && (
            <div className="rounded-xl border border-border p-3 space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search students..."
                  className="h-9 w-full rounded-lg border border-border bg-secondary/50 pl-9 pr-3 text-xs outline-none focus:bg-card focus:ring-4 focus:ring-primary/15"
                />
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {loadingStudents ? (
                  <p className="text-xs text-center text-muted-foreground py-4">Loading…</p>
                ) : (
                  filteredStudents.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-secondary/50 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s.id)}
                        onChange={() => toggleStudent(s.id)}
                        className="rounded accent-[var(--primary)]"
                      />
                      <span className="font-medium">{s.name}</span>
                      <span className="ml-auto text-muted-foreground">
                        {formatINR(Math.max(0, (s.totalFee || 0) - (s.paid || 0)))} due
                      </span>
                    </label>
                  ))
                )}
              </div>
              {selectedIds.length > 0 && (
                <p className="text-[11px] text-primary font-medium">
                  {selectedIds.length} student{selectedIds.length !== 1 ? "s" : ""} selected
                </p>
              )}
            </div>
          )}

          <Button
            onClick={handleSend}
            disabled={sending}
            className="h-11 w-full rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-50"
          >
            {sending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Sending…
              </>
            ) : (
              <>
                <Send className="mr-2 size-4" /> Send Notification
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
