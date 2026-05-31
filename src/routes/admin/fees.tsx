import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatINR } from "@/lib/mockData";
import { GraduationCap, Building2, Bus, FileText, Pencil, Loader2 } from "lucide-react";
import { getFeeStructureFn } from "@/lib/api/fees.functions";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/fees")({
  head: () => ({ meta: [{ title: "Fee Structure — EduPay" }] }),
  component: FeesPage,
});

const getIcon = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes("tuition")) return GraduationCap;
  if (n.includes("hostel")) return Building2;
  if (n.includes("transport") || n.includes("bus")) return Bus;
  return FileText;
};

const renderAppliesTo = (courses: string[]) => {
  if (!courses || courses.length === 0) return "All courses";
  if (courses.length > 2) {
    return `${courses.slice(0, 2).join(", ")} + ${courses.length - 2} more`;
  }
  return courses.join(", ");
};

function FeesPage() {
  const { institute } = Route.useRouteContext() as { institute: { id: string; name: string } };
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFeeStructure = async () => {
    setLoading(true);
    try {
      const res = await getFeeStructureFn({ data: { instituteId: institute.id } });
      if (res.success && res.categories) {
        setCategories(res.categories);
      } else {
        toast.error("Failed to load fee structure: " + (res.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load fee structure");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeeStructure();
  }, [institute.id]);

  if (loading) {
    return (
      <AppShell variant="admin" title="Fee Structure">
        <PageHeader
          title="Fee Structure"
          subtitle="Loading fee structure..."
        />
        <div className="mt-12 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground font-medium">Computing live fee structure from student records...</p>
        </div>
      </AppShell>
    );
  }

  if (categories.length === 0) {
    return (
      <AppShell variant="admin" title="Fee Structure">
        <PageHeader
          title="Fee Structure"
          subtitle="Configure fee categories, schedules and amounts per course."
        />
        <div className="mt-12 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-soft">
          <GraduationCap className="size-12 text-muted-foreground/60" />
          <h3 className="mt-4 text-lg font-semibold">No active fee categories found</h3>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            Fees are computed dynamically from student records. Add student fee categories or custom fee fields in the Students module.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell variant="admin" title="Fee Structure">
      <PageHeader
        title="Fee Structure"
        subtitle="Configure fee categories, schedules and amounts per course."
      />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {categories.map((c) => {
          const Icon = getIcon(c.name);
          return (
            <div key={c.name} className="group rounded-2xl border border-border bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card">
              <div className="flex items-center justify-between">
                <div className="grid size-11 place-items-center rounded-xl bg-accent text-primary">
                  <Icon className="size-5" />
                </div>
                <Link to="/admin/students" className="inline-flex items-center justify-center rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground size-7 transition-colors">
                  <Pencil className="size-3.5" />
                </Link>
              </div>
              <p className="mt-4 text-sm font-semibold">{c.name}</p>
              <p className="mt-1 text-2xl font-bold tracking-tight">
                {formatINR(c.yearly)}
                <span className="text-sm font-normal text-muted-foreground">/yr</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {c.studentCount.toLocaleString("en-IN")} enrolled
              </p>
            </div>
          );
        })}
      </div>

      <Tabs defaultValue="semester" className="mt-8">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">Pricing Schedule</h3>
          <TabsList className="rounded-xl">
            <TabsTrigger value="monthly" className="rounded-lg">Monthly</TabsTrigger>
            <TabsTrigger value="semester" className="rounded-lg">Semester</TabsTrigger>
            <TabsTrigger value="yearly" className="rounded-lg">Yearly</TabsTrigger>
          </TabsList>
        </div>

        {(["monthly", "semester", "yearly"] as const).map((p) => (
          <TabsContent key={p} value={p} className="mt-4">
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
              <table className="w-full text-left text-sm">
                <thead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr className="border-b border-border bg-secondary/40">
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Applies To</th>
                    <th className="px-5 py-3 text-right">Amount ({p})</th>
                    <th className="px-5 py-3 text-right">Students</th>
                    <th className="px-5 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {categories.map((c) => {
                    const amt = p === "monthly" ? c.monthly : p === "semester" ? c.semester : c.yearly;
                    return (
                      <tr key={c.name} className="hover:bg-secondary/30">
                        <td className="px-5 py-3.5 font-medium">{c.name}</td>
                        <td className="px-5 py-3.5 text-muted-foreground">{renderAppliesTo(c.courses)}</td>
                        <td className="px-5 py-3.5 text-right font-bold">{amt ? formatINR(amt) : "—"}</td>
                        <td className="px-5 py-3.5 text-right text-muted-foreground">{c.studentCount}</td>
                        <td className="px-5 py-3.5 text-right">
                          <Link to="/admin/students" className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-medium hover:bg-accent transition-colors">
                            Manage
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </AppShell>
  );
}
