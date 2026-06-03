import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { RevenueAreaChart } from "@/components/charts/RevenueAreaChart";
import { FeeBreakdownPie } from "@/components/charts/FeeBreakdownPie";
import { Button } from "@/components/ui/button";
import { Users, Wallet, AlertTriangle, TrendingUp, Plus, ArrowUpRight, Calendar, MoreHorizontal, UserPlus, FileText, CheckCircle2, Loader2, Bell, CalendarDays, Save, Home } from "lucide-react";
import { formatINR, kpis, transactions, upcomingDues, breakdown, revenueSeries } from "@/lib/mockData";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { getDashboardStatsFn } from "@/lib/api/dashboard.functions";
import { listStudentsFn, sendStudentReminderFn } from "@/lib/api/student.functions";
import { recordPaymentFn } from "@/lib/api/payments.functions";
import { setDueDateFn } from "@/lib/api/institute.functions";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Dashboard — EduPay" }] }),
  component: AdminDashboard,
});

const icons = [Users, Wallet, AlertTriangle, TrendingUp, Home];

function AdminDashboard() {
  const { user, institute } = Route.useRouteContext() as {
    user: { email: string };
    institute: { id: string; name: string; dueDate?: string | null; dueDateLabel?: string | null };
  };

  const adminName = user.email.split("@")[0].split(".")[0];
  const capitalizedAdminName = adminName.charAt(0).toUpperCase() + adminName.slice(1);

  const [stats, setStats] = useState<any>(null);
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const res = await getDashboardStatsFn({ data: { instituteId: institute.id } });
      if (res.success) {
        setStats(res);
      } else {
        toast.error(res.error || "Failed to load dashboard data");
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await listStudentsFn({ data: { instituteId: institute.id } });
      if (res.success && res.students) {
        setStudentsList(res.students);
      }
    } catch (err) {
      console.error("Failed to load students for quick collect", err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([fetchStats(), fetchStudents()]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [institute.id]);

  const handleSendIndividualReminder = async (studentId: string) => {
    try {
      const res = await sendStudentReminderFn({ data: { studentId } });
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.error || "Failed to send reminder");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("An error occurred while sending reminder");
    }
  };

  const handleSendBulkReminders = async () => {
    if (!dues || dues.length === 0) {
      toast.error("No outstanding student dues to remind");
      return;
    }
    const toastId = toast.loading("Sending reminders to outstanding students...");
    try {
      const promises = dues.map((d: any) => sendStudentReminderFn({ data: { studentId: d.id } }));
      const results = await Promise.all(promises);
      const failures = results.filter((r) => !r.success);
      if (failures.length > 0) {
        toast.warning(`Sent reminders to ${results.length - failures.length} students, but failed for ${failures.length} students.`, { id: toastId });
      } else {
        toast.success(`Successfully sent reminders to all ${results.length} outstanding students!`, { id: toastId });
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to run reminder batch", { id: toastId });
    }
  };

  if (loading) {
    return (
      <AppShell variant="admin" title="Dashboard">
        <PageHeader
          title={`Good morning, ${capitalizedAdminName}`}
          subtitle={`Here's how your institute is performing today.`}
        />
        <div className="mt-12 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading dashboard analytics...</p>
        </div>
      </AppShell>
    );
  }

  const kpiData = stats?.kpis || kpis;
  const recentTx = stats?.recentTransactions || [];
  const dues = stats?.upcomingDues || [];
  const breakdownData = stats?.breakdown || breakdown;
  const revSeries = stats?.revenueSeries || revenueSeries;

  return (
    <AppShell variant="admin" title="Dashboard">
      <PageHeader
        title={`Good morning, ${capitalizedAdminName}`}
        subtitle={`Here's how your institute is performing today, ${new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}.`}
      />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpiData.map((k: any, i: number) => (
          <StatCard
            key={k.label}
            label={k.label}
            value={k.money ? formatINR(k.value) : k.value.toLocaleString("en-IN")}
            delta={k.delta}
            positive={k.positive}
            tone={
              k.tone === "primary"
                ? "primary"
                : k.tone === "success"
                ? "success"
                : k.tone === "warning"
                ? "warning"
                : "brand"
            }
            sub={k.sub}
            icon={icons[i]}
          />
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Chart */}
        <div className="xl:col-span-2 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">Revenue Analytics</h3>
              <p className="text-xs text-muted-foreground">Monthly collection vs target · in ₹ Lakhs</p>
            </div>
            <div className="flex gap-1 rounded-lg bg-secondary p-1 text-xs">
              {["1M", "3M", "6M", "1Y"].map((t, i) => (
                <button
                  key={t}
                  className={`rounded-md px-3 py-1 font-medium ${
                    i === 2 ? "bg-card text-foreground shadow-soft" : "text-muted-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <RevenueAreaChart data={revSeries} />
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-primary" /> Collected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--brand-2)]" /> Target
            </span>
          </div>
        </div>

        {/* Due Date Setter */}
        <DueDateCard
          instituteId={institute.id}
          initialDueDate={institute.dueDate ?? ""}
          initialLabel={institute.dueDateLabel ?? "Fee Due Date"}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Transactions table */}
        <div className="xl:col-span-2 rounded-2xl border border-border bg-card shadow-soft">
          <div className="flex items-center justify-between border-b border-border p-5">
            <div>
              <h3 className="text-base font-semibold">Recent Transactions</h3>
              <p className="text-xs text-muted-foreground">Last 7 days of fee realizations</p>
            </div>
            <Button asChild variant="ghost" size="sm" className="rounded-lg">
              <Link to="/admin/payments">
                View all <ArrowUpRight className="ml-1 size-3.5" />
              </Link>
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Mode</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentTx.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-muted-foreground">
                      No transactions recorded yet. Click Collect Payment to start.
                    </td>
                  </tr>
                ) : (
                  recentTx.map((t: any) => (
                    <tr key={t.id} className="group transition-colors hover:bg-secondary/30">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="grid size-9 place-items-center rounded-lg bg-gradient-brand text-[11px] font-bold text-white">
                            {t.student
                              .split(" ")
                              .map((n: string) => n[0])
                              .slice(0, 2)
                              .join("")}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium">{t.student}</p>
                            <p className="truncate text-xs text-muted-foreground">{t.course}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{t.category}</span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted-foreground">{t.mode}</td>
                      <td className="px-5 py-3.5 text-xs text-muted-foreground">{t.date}</td>
                      <td className="px-5 py-3.5 text-right font-semibold">{formatINR(t.amount)}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={t.status === "Completed" ? "paid" : "pending"} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Side: upcoming dues + breakdown */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Upcoming Dues</h3>
              <Button variant="ghost" size="icon" className="size-7">
                <MoreHorizontal className="size-4" />
              </Button>
            </div>
            <div className="space-y-4">
              {dues.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No outstanding student dues.</p>
              ) : (
                dues.map((d: any) => (
                  <div key={d.id} className="relative pl-4">
                    <span
                      className={`absolute left-0 top-1 size-2 rounded-full ${
                        d.urgent ? "bg-[var(--destructive)]" : "bg-primary/60"
                      }`}
                    />
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{d.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{d.course}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <p className="text-sm font-bold">{formatINR(d.amount)}</p>
                          <p
                            className={`text-[11px] font-medium ${
                              d.urgent ? "text-[var(--destructive)]" : "text-muted-foreground"
                            }`}
                          >
                            {d.due}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary cursor-pointer"
                          onClick={() => handleSendIndividualReminder(d.id)}
                          title={`Send reminder to ${d.name}`}
                        >
                          <Bell className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <Button
              variant="outline"
              className="mt-5 w-full rounded-xl cursor-pointer hover:bg-secondary/40"
              onClick={handleSendBulkReminders}
            >
              Send Reminders
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-base font-semibold">Fee Breakdown</h3>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground">YTD</span>
            </div>
            <FeeBreakdownPie data={breakdownData} />
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {breakdownData.map((b: any, i: number) => (
                <div key={b.name} className="flex items-center gap-2">
                  <span
                    className="size-2 rounded-full"
                    style={{
                      background: ["var(--primary)", "var(--brand-2)", "var(--success)", "var(--warning)"][i % 4],
                    }}
                  />
                  <span className="text-muted-foreground">{b.name}</span>
                  <span className="ml-auto font-semibold">{b.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { icon: UserPlus, label: "Add Student", to: "/admin/students", search: { add: "true" } },
          { icon: Plus, label: "Collect Payment", to: "/admin/collect", search: {} },
          { icon: Wallet, label: "Fee Structure", to: "/admin/fees", search: {} },
        ].map((a) => (
          <Link
            key={a.label}
            to={a.to}
            search={a.search as any}
            className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
              <a.icon className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">{a.label}</p>
              <p className="text-[11px] text-muted-foreground">Quick action</p>
            </div>
            <ArrowUpRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </AppShell>
  );
}

function DueDateCard({
  instituteId,
  initialDueDate,
  initialLabel,
}: {
  instituteId: string;
  initialDueDate: string;
  initialLabel: string;
}) {
  const [dueDate, setDueDate] = useState(initialDueDate || "");
  const [label, setLabel] = useState(initialLabel || "Fee Due Date");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    if (!dueDate) {
      toast.error("Please select a due date");
      return;
    }
    setSaving(true);
    try {
      const res = await setDueDateFn({
        data: { instituteId, dueDate, dueDateLabel: label },
      });
      if (res.success) {
        setSaved(true);
        toast.success("Due date updated! Students will see this on their dashboard.");
        setTimeout(() => setSaved(false), 3000);
      } else {
        toast.error(res.error || "Failed to save due date");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Error saving due date");
    } finally {
      setSaving(false);
    }
  };

  const formattedPreview = dueDate
    ? new Date(dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Set Due Date</h3>
          <p className="text-xs text-muted-foreground">Visible on all student dashboards</p>
        </div>
        <div className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
          <CalendarDays className="size-5" />
        </div>
      </div>

      <div className="space-y-4">
        {/* Label input */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Label (shown to students)
          </label>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Fee Due Date, Last Payment Date"
            className="mt-1.5 h-11 w-full rounded-xl border border-border bg-secondary/50 px-3 text-sm outline-none transition focus:bg-card focus:ring-4 focus:ring-primary/15"
          />
        </div>

        {/* Date picker */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Due Date
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-border bg-secondary/50 px-3 text-sm outline-none transition focus:bg-card focus:ring-4 focus:ring-primary/15"
          />
        </div>

        {/* Preview */}
        {formattedPreview ? (
          <div className="rounded-xl border border-primary/15 bg-primary/5 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Preview on student dashboard</p>
            <div className="flex items-center gap-2">
              <Calendar className="size-4 text-primary" />
              <div>
                <p className="text-xs font-semibold text-foreground">{label || "Fee Due Date"}</p>
                <p className="text-sm font-bold text-[var(--destructive)]">{formattedPreview}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
            Select a date to preview how it will appear to students.
          </div>
        )}

        <Button
          onClick={handleSave}
          disabled={saving || !dueDate}
          className="h-11 w-full rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-50"
        >
          {saving ? (
            <><Loader2 className="mr-2 size-4 animate-spin" /> Saving...</>
          ) : saved ? (
            <><CheckCircle2 className="mr-2 size-4" /> Saved!</>
          ) : (
            <><Save className="mr-2 size-4" /> Save Due Date</>
          )}
        </Button>
      </div>
    </div>
  );
}
