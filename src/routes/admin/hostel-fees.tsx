import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter, Loader2, Building, CreditCard } from "lucide-react";
import { formatINR } from "@/lib/mockData";
import { useState, useEffect } from "react";
import { listHostelStudentsFn } from "@/lib/api/hostel.functions";
import { toast } from "sonner";
import { CollectFeeDialog } from "@/components/payments/CollectFeeDialog";

export const Route = createFileRoute("/admin/hostel-fees")({
  head: () => ({ meta: [{ title: "Hostel Fees — EduPay" }] }),
  component: HostelFeesPage,
});

function HostelFeesPage() {
  const { institute } = Route.useRouteContext() as { institute: { id: string; name: string } };
  const [q, setQ] = useState("");
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [collectingFor, setCollectingFor] = useState<any | null>(null);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await listHostelStudentsFn({ data: { instituteId: institute.id } });
      if (res.success && res.students) {
        setStudentsList(res.students);
      } else {
        toast.error("Failed to load hostel students: " + (res.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load hostel students");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [institute.id]);

  const filtered = studentsList.filter((s) => {
    const term = q.toLowerCase();
    return (
      (s.name || "").toLowerCase().includes(term) ||
      (s.id || "").toLowerCase().includes(term) ||
      (s.course || "").toLowerCase().includes(term) ||
      (s.semester || "").toLowerCase().includes(term)
    );
  });

  return (
    <AppShell variant="admin" title="Hostel Fees">
      <PageHeader
        title="Hostel Fees"
        subtitle="Manage and collect fees exclusively for hostel residents."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl" onClick={fetchStudents}>
              Refresh List
            </Button>
          </div>
        }
      />

      {collectingFor && (
        <CollectFeeDialog 
          student={collectingFor} 
          instituteId={institute.id}
          onClose={() => setCollectingFor(null)} 
          onSuccess={() => {
            setCollectingFor(null);
            fetchStudents();
          }} 
        />
      )}

      <div className="mt-6 rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by student name, ID, or course…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-10 rounded-xl pl-9"
            />
          </div>
          <Button variant="outline" className="rounded-xl">
            <Filter className="mr-1.5 size-4" /> Filters
          </Button>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span className="ml-2 text-sm text-muted-foreground">Loading hostel records...</span>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border bg-secondary/40">
                  <th className="px-5 py-3">Student Info</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Joining Date</th>
                  <th className="px-5 py-3">Leaving Date</th>
                  <th className="px-5 py-3 text-right">Hostel Fee</th>
                  <th className="px-5 py-3 text-right">Paid Amount</th>
                  <th className="px-5 py-3 text-right">Balance</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-8 text-center text-muted-foreground">
                      No hostel students found. Ensure "Hostel Facilities" custom field is set to "Yes".
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-secondary/30">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                            <Building className="size-4" />
                          </div>
                          <div>
                            <p className="font-medium">{s.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">{s.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium">{s.course}</p>
                        <p className="text-xs text-muted-foreground">{s.semester}</p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-muted-foreground text-xs">
                          {s.customFields?.find((f: any) => f.label.toLowerCase().includes("joining date"))?.value || "-"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-muted-foreground text-xs">
                          {s.customFields?.find((f: any) => f.label.toLowerCase().includes("leaving date"))?.value || "-"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium">
                        {formatINR(s.totalHostelFee)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium text-emerald-600 dark:text-emerald-400">
                        {formatINR(s.paidHostelFee)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-[var(--destructive)]">
                        {formatINR(s.balance)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={s.status as any} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button 
                          variant="default" 
                          size="sm" 
                          className="h-8 rounded-lg bg-gradient-brand hover:opacity-90 shadow-pop text-xs"
                          onClick={() => setCollectingFor(s)}
                          disabled={s.balance <= 0}
                        >
                          <CreditCard className="mr-1.5 size-3" /> Collect
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
