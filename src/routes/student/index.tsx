import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Wallet,
  AlertTriangle,
  CheckCircle2,
  Download,
  Calendar,
  Loader2,
  Bell,
  BellOff,
  X,
  Info,
  Eye,
} from "lucide-react";
import { formatINR } from "@/lib/mockData";
import { useState, useEffect } from "react";
import { getCurrentStudentFn } from "@/lib/api/student.functions";
import {
  getStudentNotificationsFn,
  markNotificationReadFn,
  markAllNotificationsReadFn,
} from "@/lib/api/notification.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/student/")({
  head: () => ({ meta: [{ title: "My Dashboard — EduPay" }] }),
  component: StudentDashboard,
});

// ── Time-ago helper ────────────────────────────────────────────────────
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

// ── Notification type styling ──────────────────────────────────────────
const NOTIF_STYLE: Record<string, { bg: string; icon: React.ComponentType<{ className?: string }> }> = {
  fee_reminder: {
    bg: "bg-[color-mix(in_oklch,var(--warning)_20%,transparent)] text-amber-700",
    icon: AlertTriangle,
  },
  payment_confirmation: {
    bg: "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]",
    icon: CheckCircle2,
  },
  general: {
    bg: "bg-accent text-primary",
    icon: Info,
  },
};

function StudentDashboard() {
  const [student, setStudent] = useState<any>(null);
  const [txList, setTxList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Notification state
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showInbox, setShowInbox] = useState(false);
  const [notifsLoading, setNotifsLoading] = useState(false);

  // Load dashboard data
  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const res = await getCurrentStudentFn();
        if (res.success && res.student) {
          setStudent(res.student);
          setTxList(res.transactions || []);
        } else {
          toast.error(res.error || "Failed to load dashboard details");
        }
      } catch (err: any) {
        console.error(err);
        toast.error(err.message || "Failed to load dashboard details");
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  // Load notifications
  const loadNotifications = async () => {
    setNotifsLoading(true);
    try {
      const res = await getStudentNotificationsFn();
      if (res.success) {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch (err) {
      console.error("Failed to load notifications", err);
    } finally {
      setNotifsLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    // Refresh every 30 seconds
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleMarkRead = async (notifId: string) => {
    try {
      const res = await markNotificationReadFn({ data: { notificationId: notifId } });
      if (res.success) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await markAllNotificationsReadFn();
      if (res.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
        toast.success("All notifications marked as read");
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <AppShell variant="student" title="My Fees">
        <div className="flex min-h-[60vh] flex-col items-center justify-center text-muted-foreground">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="mt-2 text-sm font-medium">Loading dashboard...</p>
        </div>
      </AppShell>
    );
  }

  if (!student) {
    return (
      <AppShell variant="student" title="My Fees">
        <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
          <p className="text-lg font-bold text-foreground">Dashboard not found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Could not resolve student dashboard details. Please contact support.
          </p>
        </div>
      </AppShell>
    );
  }

  const s = student;
  const pending = Math.max(0, s.totalFee - (s.paid || 0));
  const pct = s.totalFee > 0 ? Math.round(((s.paid || 0) / s.totalFee) * 100) : 0;
  const recent = txList.slice(0, 4);

  return (
    <AppShell variant="student" title="My Fees">
      <div className="flex items-start justify-between gap-4">
        <PageHeader
          title={`Welcome back, ${s.name.split(" ")[0]}`}
          subtitle={`${s.course || "N/A"} · ${s.semester || "N/A"} · ID: ${s.id.substring(0, 8)}`}
        />
        {/* Notification Bell */}
        <div className="relative mt-1">
          <button
            onClick={() => {
              setShowInbox(!showInbox);
              if (!showInbox) loadNotifications();
            }}
            className="relative grid size-11 place-items-center rounded-xl border border-border bg-card shadow-soft transition-all hover:bg-secondary/50 hover:shadow-card cursor-pointer"
          >
            <Bell className="size-5 text-foreground" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 grid min-w-[20px] place-items-center rounded-full bg-[var(--destructive)] px-1 py-0.5 text-[10px] font-bold text-white shadow-md animate-pulse">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {/* Notification Inbox Full Overlay */}
          {showInbox && (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
                onClick={() => setShowInbox(false)}
              />
              {/* Panel */}
              <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg flex flex-col bg-card border-l border-border shadow-2xl animate-in slide-in-from-right duration-300">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-border bg-secondary/30 px-5 py-4">
                  <div>
                    <h3 className="text-base font-bold">Notifications</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {unreadCount > 0 ? `${unreadCount} unread` : "All caught up!"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                        title="Mark all as read"
                      >
                        <Eye className="size-4 inline mr-1" />
                        Mark all read
                      </button>
                    )}
                    <button
                      onClick={() => setShowInbox(false)}
                      className="grid size-9 place-items-center rounded-xl hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="size-5" />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto">
                  {notifsLoading ? (
                    <div className="flex flex-col items-center justify-center py-20">
                      <Loader2 className="size-8 animate-spin text-primary" />
                      <p className="mt-3 text-sm text-muted-foreground">Loading notifications…</p>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 px-6">
                      <BellOff className="size-14 text-muted-foreground/20" />
                      <p className="mt-4 text-base font-semibold text-muted-foreground">No notifications</p>
                      <p className="text-sm text-muted-foreground/70 mt-1 text-center max-w-xs">
                        You'll see fee reminders and important alerts from your administrator here.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-border">
                      {notifications.map((n) => {
                        const style = NOTIF_STYLE[n.type] || NOTIF_STYLE.general;
                        const NIcon = style.icon;
                        return (
                          <li
                            key={n.id}
                            onClick={() => {
                              if (!n.isRead) handleMarkRead(n.id);
                            }}
                            className={`flex items-start gap-4 px-5 py-4 transition-colors cursor-pointer ${
                              n.isRead
                                ? "hover:bg-secondary/20"
                                : "bg-primary/[0.03] hover:bg-primary/[0.06]"
                            }`}
                          >
                            <div
                              className={`grid size-10 shrink-0 place-items-center rounded-xl ${style.bg}`}
                            >
                              <NIcon className="size-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p
                                  className={`text-sm leading-snug ${
                                    n.isRead ? "font-medium text-foreground/80" : "font-bold text-foreground"
                                  }`}
                                >
                                  {n.title}
                                </p>
                                {!n.isRead && (
                                  <span className="size-2 rounded-full bg-primary shrink-0" />
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground mt-1 leading-relaxed whitespace-pre-wrap">
                                {n.message}
                              </p>
                              <p className="text-[11px] text-muted-foreground/60 mt-1.5">
                                {timeAgo(n.createdAt)}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Fee"
          value={formatINR(s.totalFee || 0)}
          sub="Academic Year 2026"
          tone="primary"
          icon={Wallet}
        />
        <StatCard
          label="Paid"
          value={formatINR(s.paid || 0)}
          delta={`${pct}% complete`}
          positive
          tone="success"
          icon={CheckCircle2}
        />
        <StatCard
          label="Pending"
          value={formatINR(pending)}
          tone="warning"
          icon={AlertTriangle}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Fee Progress
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight">
                {formatINR(s.paid || 0)}
                <span className="text-base text-muted-foreground">of {formatINR(s.totalFee || 0)}</span>
              </p>
            </div>

          </div>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-gradient-brand transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>

          <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Payment Timeline
          </p>
          <ol className="mt-3 space-y-4 border-l border-border pl-4">
            {recent.map((t) => (
              <li key={t.id} className="relative">
                <span className="absolute -left-[21px] top-1 grid size-3 place-items-center rounded-full bg-gradient-brand" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{t.category} fee</p>
                    <p className="text-xs text-muted-foreground">
                      {t.date} · {t.mode}
                    </p>
                  </div>
                  <p className="text-sm font-bold">{formatINR(t.amount)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {student.dueDateLabel || "Next due"}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[var(--destructive)]">
              {formatINR(pending)}
            </p>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="size-3.5" /> {student.dueDate ? new Date(student.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
            </div>

          </div>


          {/* Recent Notifications Card */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Alerts
              </p>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                  {unreadCount} new
                </span>
              )}
            </div>
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center py-4 text-center">
                <BellOff className="size-6 text-muted-foreground/20" />
                <p className="mt-2 text-xs text-muted-foreground">No alerts yet</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {notifications.slice(0, 3).map((n) => {
                  const style = NOTIF_STYLE[n.type] || NOTIF_STYLE.general;
                  const NIcon = style.icon;
                  return (
                    <li
                      key={n.id}
                      className={`flex items-start gap-2.5 rounded-xl p-2.5 transition-colors ${
                        n.isRead ? "bg-secondary/30" : "bg-primary/5"
                      }`}
                    >
                      <div className={`grid size-7 shrink-0 place-items-center rounded-lg ${style.bg}`}>
                        <NIcon className="size-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs leading-snug ${n.isRead ? "font-medium" : "font-bold"}`}>
                          {n.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                          {n.message}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                          {timeAgo(n.createdAt)}
                        </p>
                      </div>
                      {!n.isRead && (
                        <span className="mt-1 size-1.5 rounded-full bg-primary shrink-0" />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
