import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatINR, transactions } from "@/lib/mockData";
import { ArrowLeft, Mail, Phone, GraduationCap, Calendar, Download, Plus, Sparkles, Loader2, Trash2 } from "lucide-react";
import { useState, useEffect } from "react";
import { getStudentDetailsFn, deleteStudentFn } from "@/lib/api/student.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/students/$id")({
  head: () => ({ meta: [{ title: "Student profile — EduPay" }] }),
  component: StudentProfilePage,
});

function StudentProfilePage() {
  const { id } = useParams({ from: "/admin/students/$id" });
  const navigate = useNavigate();
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const handleDeleteStudent = async () => {
    if (!student) return;
    if (
      !window.confirm(
        `Are you sure you want to delete ${student.name}? This will permanently delete their profile, custom field data, notifications, transactions, and login credentials.`
      )
    ) {
      return;
    }

    try {
      const res = await deleteStudentFn({ data: { studentId: id } });
      if (res.success) {
        toast.success(res.message || "Student deleted successfully!");
        navigate({ to: "/admin/students" });
      } else {
        toast.error(res.error || "Failed to delete student");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "An unexpected error occurred while deleting the student");
    }
  };

  useEffect(() => {
    const loadDetails = async () => {
      try {
        const res = await getStudentDetailsFn({ data: { studentId: id } });
        if (res.success && res.student) {
          setStudent(res.student);
        } else {
          toast.error(res.error || "Failed to load student details");
        }
      } catch (err: any) {
        console.error(err);
        toast.error(err.message || "Failed to load student details");
      } finally {
        setLoading(false);
      }
    };
    loadDetails();
  }, [id]);

  if (loading) {
    return (
      <AppShell variant="admin">
        <div className="flex min-h-[60vh] flex-col items-center justify-center text-muted-foreground">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="mt-2 text-sm font-medium">Loading student profile...</p>
        </div>
      </AppShell>
    );
  }

  if (!student) {
    return (
      <AppShell variant="admin">
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3">
          <Link to="/admin/students">
            <ArrowLeft className="mr-1 size-4" /> All Students
          </Link>
        </Button>
        <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
          <p className="text-lg font-bold text-foreground">Student not found</p>
          <p className="text-sm text-muted-foreground mt-1">
            The student with the requested ID does not exist or has been deleted.
          </p>
        </div>
      </AppShell>
    );
  }

  const s = student;
  const txns = transactions.slice(0, 5);
  const pct = s.totalFee > 0 ? Math.min(100, Math.round((s.paid / s.totalFee) * 100)) : 0;

  return (
    <AppShell variant="admin">
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3">
        <Link to="/admin/students">
          <ArrowLeft className="mr-1 size-4" /> All Students
        </Link>
      </Button>
      <PageHeader
        title={s.name}
        subtitle={`${s.id.substring(0, 8)}... · ${s.course || "N/A"} · ${s.semester || "N/A"}`}
        actions={
          <>
            <Button variant="outline" className="rounded-xl">
              <Download className="mr-1.5 size-4" /> Statement
            </Button>
            <Button className="rounded-xl bg-gradient-brand text-white shadow-pop">
              <Plus className="mr-1.5 size-4" /> Collect Fee
            </Button>
            <Button
              variant="outline"
              className="rounded-xl border-[color-mix(in_oklch,var(--destructive)_40%,transparent)] text-[var(--destructive)] hover:bg-[var(--destructive)]/5 hover:text-[var(--destructive)] cursor-pointer"
              onClick={handleDeleteStudent}
            >
              <Trash2 className="mr-1.5 size-4" /> Delete Profile
            </Button>
          </>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
          <div className="flex flex-col items-center text-center">
            <div className="grid size-20 place-items-center rounded-2xl bg-gradient-brand text-xl font-bold text-white shadow-pop">
              {s.name
                .split(" ")
                .map((n: string) => n[0])
                .slice(0, 2)
                .join("")}
            </div>
            <h3 className="mt-3 font-semibold">{s.name}</h3>
            <p className="text-xs text-muted-foreground font-mono">{s.id}</p>
            <div className="mt-2">
              <StatusBadge status={s.status || "pending"} />
            </div>
          </div>
          <div className="mt-6 space-y-3 text-sm">
            <Row icon={Mail} label="Email" value={s.email} />
            {s.phone && <Row icon={Phone} label="Phone" value={s.phone} />}
            <Row icon={GraduationCap} label="Course" value={`${s.course || "—"} · ${s.semester || "—"}`} />
            <Row
              icon={Calendar}
              label="Joined"
              value={s.createdAt ? new Date(s.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }) : "—"}
            />

            {/* Custom fields values rendering */}
            {s.customFields && s.customFields.length > 0 && (
              <div className="pt-4 border-t border-border space-y-3">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="size-3 text-primary" /> Dynamic Custom Fields
                </div>
                {s.customFields.map((cf: any) => (
                  <Row
                    key={cf.id}
                    icon={Sparkles}
                    label={cf.label}
                    value={cf.value === "true" ? "Yes" : cf.value === "false" ? "No" : cf.value || "—"}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Fee Status
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight">
                  {formatINR(s.paid || 0)}
                  <span className="text-base text-muted-foreground"> / {formatINR(s.totalFee || 0)}</span>
                </p>
              </div>
              <p className="text-sm font-semibold text-primary">{pct}% paid</p>
            </div>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-gradient-brand transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
              <Mini label="Tuition" v={s.totalFee * 0.7} />
              <Mini label="Hostel" v={s.totalFee * 0.2} />
              <Mini label="Transport" v={s.totalFee * 0.1} />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card shadow-soft">
            <div className="border-b border-border p-5">
              <h3 className="font-semibold">Payment History</h3>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border bg-secondary/40">
                  <th className="px-5 py-3">Receipt</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Mode</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {txns.map((t) => (
                  <tr key={t.id} className="hover:bg-secondary/30">
                    <td className="px-5 py-3 font-mono text-xs">{t.id}</td>
                    <td className="px-5 py-3">{t.category}</td>
                    <td className="px-5 py-3 text-muted-foreground">{t.mode}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatINR(t.amount)}</td>
                    <td className="px-5 py-3 text-muted-foreground">{t.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Row({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="truncate font-medium">{value}</p>
      </div>
    </div>
  );
}

function Mini({ label, v }: { label: string; v: number }) {
  return (
    <div className="rounded-xl bg-secondary/60 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-bold">{formatINR(Math.round(v))}</p>
    </div>
  );
}
