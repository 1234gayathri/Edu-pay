import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search, Plus, Filter, ChevronLeft, ChevronRight,
  Loader2, Sparkles, Trash2, Pencil, Briefcase, Mail, Phone,
} from "lucide-react";
import { useState, useEffect } from "react";
import { AddEmployeeDialog } from "@/components/employees/AddEmployeeDialog";
import { EditEmployeeDialog } from "@/components/employees/EditEmployeeDialog";
import { listEmployeesFn, deleteEmployeeFn } from "@/lib/api/employee.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/employees")({
  head: () => ({ meta: [{ title: "Employees — EduPay" }] }),
  component: EmployeesPage,
});

function EmployeesPage() {
  const { institute } = Route.useRouteContext() as { institute: { id: string; name: string } };
  const [q, setQ] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [employeeList, setEmployeeList] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState("All departments");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await listEmployeesFn({ data: { instituteId: institute.id } });
      if (res.success && res.employees) {
        setEmployeeList(res.employees);
      } else {
        toast.error("Failed to load employees: " + (res.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load employees");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEmployee = async (employeeId: string, employeeName: string) => {
    if (
      !window.confirm(
        `Are you sure you want to delete ${employeeName}? This action cannot be undone.`
      )
    ) {
      return;
    }
    try {
      const res = await deleteEmployeeFn({ data: { employeeId } });
      if (res.success) {
        toast.success("Employee deleted successfully!");
        fetchEmployees();
      } else {
        toast.error(res.error || "Failed to delete employee");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "An unexpected error occurred while deleting the employee");
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [institute.id]);

  // Derive department list for filter
  const departments = Array.from(
    new Set(employeeList.map((e) => e.department).filter(Boolean))
  );

  const filtered = employeeList.filter((e) => {
    const matchesSearch = [e.name, e.id, e.email, e.phone || "", e.position || "", e.department || ""]
      .some((v) => (v || "").toLowerCase().includes(q.toLowerCase()));
    const matchesDept = selectedDept === "All departments" || e.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  return (
    <AppShell variant="admin" title="Employees">
      <PageHeader
        title="Employees"
        subtitle={loading ? "Loading employees..." : `${employeeList.length} employee(s) registered.`}
        actions={
          <Button
            onClick={() => setAddOpen(true)}
            className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90"
          >
            <Plus className="mr-1.5 size-4" /> Add Employee
          </Button>
        }
      />

      {/* Stats cards */}
      {!loading && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard label="Total Employees" value={employeeList.length} icon={<Briefcase className="size-5 text-primary" />} />
          <StatCard label="Departments" value={departments.length} icon={<Filter className="size-5 text-primary" />} />
        </div>
      )}

      {/* Table */}
      <div className="mt-6 rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, position, department…"
              className="h-10 rounded-xl pl-9"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={selectedDept}
              onChange={(e) => {
                setSelectedDept(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-border bg-card px-3 text-sm cursor-pointer hover:border-primary/50 transition-colors focus-visible:outline-none"
            >
              <option>All departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center p-12 text-muted-foreground">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="mt-2 text-sm">Loading employee records...</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
              <Sparkles className="size-10 text-primary/40 mb-3" />
              <p className="font-semibold text-foreground">No employees found</p>
              <p className="text-xs max-w-sm mt-1">
                {q || selectedDept !== "All departments"
                  ? "No employees match your search criteria. Try a different query or filter."
                  : "Start by adding a new employee to your institute."}
              </p>
              {!q && selectedDept === "All departments" && (
                <Button onClick={() => setAddOpen(true)} className="mt-4 h-9 rounded-xl bg-gradient-brand text-white shadow-pop">
                  <Plus className="mr-1.5 size-4" /> Add Employee
                </Button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Position</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((e) => (
                  <tr key={e.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="grid size-9 place-items-center rounded-lg bg-gradient-brand text-[11px] font-bold text-white shadow-sm">
                          {e.name
                            .split(" ")
                            .map((n: string) => n[0])
                            .slice(0, 2)
                            .join("")}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{e.name}</p>
                          <p className="text-xs text-muted-foreground">{e.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground">
                      {e.id.length > 10 ? e.id.substring(0, 10) + "..." : e.id}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        {e.position || "—"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-sm">{e.department || "—"}</td>
                    <td className="px-5 py-3.5 text-sm text-muted-foreground">{e.phone || "—"}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 rounded-lg text-primary hover:text-primary hover:bg-primary/5 text-xs font-semibold px-2.5"
                          onClick={() => {
                            setSelectedEmployeeId(e.id);
                            setEditOpen(true);
                          }}
                        >
                          <Pencil className="mr-1 size-3.5" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg text-[var(--destructive)] hover:bg-[var(--destructive)]/5 cursor-pointer"
                          onClick={() => handleDeleteEmployee(e.id, e.name)}
                          title={`Delete ${e.name}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {visible.length > 0 && (
          <div className="flex items-center justify-between border-t border-border px-5 py-3 text-sm">
            <p className="text-xs text-muted-foreground">
              Showing {(page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="px-2 text-xs">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <AddEmployeeDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        instituteId={institute.id}
        onEmployeeAdded={fetchEmployees}
      />

      <EditEmployeeDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        employeeId={selectedEmployeeId}
        onEmployeeUpdated={fetchEmployees}
      />
    </AppShell>
  );
}

/* ─── Stat Card ─────────────────────────────────────────────────────────── */
function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft transition-shadow hover:shadow-md">
      <div className="grid size-11 place-items-center rounded-xl bg-primary/10">
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
