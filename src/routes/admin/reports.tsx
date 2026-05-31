import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { CollectionBarChart } from "@/components/charts/CollectionBarChart";
import { FeeBreakdownPie } from "@/components/charts/FeeBreakdownPie";
import { Download, FileSpreadsheet, Filter } from "lucide-react";
import { formatINR, transactions } from "@/lib/mockData";
import { StatusBadge } from "@/components/common/StatusBadge";

export const Route = createFileRoute("/admin/reports")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
  head: () => ({ meta: [{ title: "Reports — EduPay" }] }),
  component: ReportsPage,
});

function ReportsPage() {
  return (
    <AppShell variant="admin" title="Reports & Analytics">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Slice and dice fee collection data by course, class, date and status."
        actions={
          <>
            <Button variant="outline" className="rounded-xl"><FileSpreadsheet className="mr-1.5 size-4" /> Excel</Button>
            <Button className="rounded-xl bg-gradient-brand text-white shadow-pop"><Download className="mr-1.5 size-4" /> Export PDF</Button>
          </>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-soft">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Filter className="size-3.5" /> Filter by:</span>
        {["All Courses", "All Classes", "Last 30 days", "All Status"].map((f) => (
          <button key={f} className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium hover:border-primary/30">{f}</button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { l: "Total Realized", v: formatINR(14280000), s: "↑ 12.5% vs last month", tone: "text-[var(--success)]" },
          { l: "Average Ticket", v: formatINR(38420), s: "↑ 3.1%", tone: "text-[var(--success)]" },
          { l: "Recovery Rate", v: "92.4%", s: "Goal 95%", tone: "text-amber-700" },
        ].map((k) => (
          <div key={k.l} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{k.l}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight">{k.v}</p>
            <p className={`mt-1 text-xs font-medium ${k.tone}`}>{k.s}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h3 className="text-base font-semibold">Weekly Collection vs Dues</h3>
          <p className="text-xs text-muted-foreground">In ₹ Lakhs</p>
          <div className="mt-3"><CollectionBarChart /></div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h3 className="text-base font-semibold">Category Mix</h3>
          <p className="text-xs text-muted-foreground">YTD breakdown</p>
          <div className="mt-3"><FeeBreakdownPie /></div>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="border-b border-border p-5"><h3 className="font-semibold">Detailed Ledger</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr className="border-b border-border bg-secondary/40">
                <th className="px-5 py-3">Date</th><th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Course</th><th className="px-5 py-3">Category</th>
                <th className="px-5 py-3 text-right">Amount</th><th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {transactions.slice(0, 10).map((t) => (
                <tr key={t.id} className="hover:bg-secondary/30">
                  <td className="px-5 py-3 text-muted-foreground">{t.date}</td>
                  <td className="px-5 py-3 font-medium">{t.student}</td>
                  <td className="px-5 py-3 text-muted-foreground">{t.course}</td>
                  <td className="px-5 py-3">{t.category}</td>
                  <td className="px-5 py-3 text-right font-semibold">{formatINR(t.amount)}</td>
                  <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
