import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import {
  Users,
  Building2,
  GraduationCap,
  IndianRupee,
  ArrowUpRight,
  FileBarChart2,
  Loader2,
  Layers,
  Activity,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { getDashboardStatsFn } from "@/lib/api/superadmin.functions";

export const Route = createFileRoute("/superadmin/")({
  head: () => ({ meta: [{ title: "Super Admin Dashboard — EduPay" }] }),
  component: SuperAdminDashboard,
});

function SuperAdminDashboard() {
  const { user } = Route.useRouteContext() as { user: { email: string } };

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalInstitutes: 0,
    activeInstitutes: 0,
    inactiveInstitutes: 0,
    totalAdmins: 0,
    totalStudents: 0,
    totalRevenue: 0,
    totalStreamCategories: 0,
  });

  const loadStats = async () => {
    setLoading(true);
    const res = await getDashboardStatsFn();
    if (res.success && res.stats) {
      setStats(res.stats);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadStats();
  }, []);

  return (
    <AppShell variant="superadmin" title="Super Admin Dashboard">
      <PageHeader
        title="Super Admin Dashboard"
        subtitle={`Welcome back, ${user.email}. Manage institutes, admins, and global settings.`}
      />

      {loading ? (
        <div className="mt-10 flex flex-col items-center justify-center gap-3 py-20">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground font-medium animate-pulse">Loading dashboard stats...</p>
        </div>
      ) : (
        <>
          {/* Stat Cards */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2">
            <StatCard
              label="Total Admins"
              value={String(stats.totalAdmins)}
              sub="Institute administrators"
              tone="success"
              icon={Users}
              positive={stats.totalAdmins > 0}
              delta={stats.totalAdmins > 0 ? "Active" : undefined}
            />
            <StatCard
              label="Total Students"
              value={String(stats.totalStudents)}
              sub="Enrolled across all institutes"
              tone="brand"
              icon={GraduationCap}
              positive={stats.totalStudents > 0}
              delta={stats.totalStudents > 0 ? `Across active institutes` : undefined}
            />
          </div>

          {/* Secondary info row */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-1 lg:grid-cols-1">
            <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-soft transition-all hover:shadow-card hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-blue-500/15 to-transparent text-blue-600 dark:text-blue-400">
                  <Layers className="size-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Stream Categories</p>
                  <h3 className="mt-0.5 text-xl font-bold tracking-tight">{stats.totalStreamCategories} of 3</h3>
                  <p className="text-[11px] text-muted-foreground">Inter, School, Engineering</p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              { icon: Building2, label: "Admin Control", to: "/superadmin/institutes", desc: "Create accounts, assign streams & manage admins" },
              { icon: FileBarChart2, label: "Form Builder", to: "/superadmin/fields", desc: "Configure custom fields per institute" },
            ].map((a) => (
              <Link
                key={a.label}
                to={a.to}
                className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <div className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
                  <a.icon className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{a.label}</p>
                  <p className="text-[11px] text-muted-foreground">{a.desc}</p>
                </div>
                <ArrowUpRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}
