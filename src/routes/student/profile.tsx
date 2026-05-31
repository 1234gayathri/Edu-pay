import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { getCurrentStudentFn } from "@/lib/api/student.functions";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/student/profile")({
  head: () => ({ meta: [{ title: "My Profile — EduPay" }] }),
  component: StudentProfilePage,
});

function StudentProfilePage() {
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStudent = async () => {
      try {
        const res = await getCurrentStudentFn();
        if (res.success && res.student) {
          setStudent(res.student);
        } else {
          toast.error(res.error || "Failed to load student profile");
        }
      } catch (err: any) {
        console.error(err);
        toast.error(err.message || "Failed to load student profile");
      } finally {
        setLoading(false);
      }
    };
    loadStudent();
  }, []);

  if (loading) {
    return (
      <AppShell variant="student" title="Profile">
        <div className="flex min-h-[60vh] flex-col items-center justify-center text-muted-foreground">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="mt-2 text-sm font-medium">Loading your profile...</p>
        </div>
      </AppShell>
    );
  }

  if (!student) {
    return (
      <AppShell variant="student" title="Profile">
        <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
          <p className="text-lg font-bold text-foreground">Profile not found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Could not resolve your profile details. Please contact the administrator.
          </p>
        </div>
      </AppShell>
    );
  }

  const s = student;

  return (
    <AppShell variant="student" title="Profile">
      <PageHeader title="My Profile" subtitle="Personal information and academic details." />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-soft">
          <div className="mx-auto grid size-24 place-items-center rounded-3xl bg-gradient-brand text-2xl font-bold text-white shadow-pop">
            {s.name
              .split(" ")
              .map((n: string) => n[0])
              .join("")}
          </div>
          <h3 className="mt-3 text-lg font-bold">{s.name}</h3>
          <p className="text-xs text-muted-foreground font-mono">{s.id.substring(0, 8)}...</p>
          <p className="mt-2 inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">
            {s.course || "General Student"}
          </p>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-soft space-y-6 select-none pointer-events-none">
          <div>
            <h3 className="mb-4 font-semibold text-foreground select-none">Personal Information</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Row label="Full name" value={s.name} />
              <Row label="Email" value={s.email} />
              <Row label="Phone" value={s.phone || "—"} />
              <Row label="Parent / Guardian" value={s.parent || "—"} />
              <Row label="Course" value={s.course || "—"} />
              <Row label="Semester" value={s.semester || "—"} />
              <Row
                label="Joined Date"
                value={s.createdAt ? new Date(s.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }) : "—"}
              />
            </div>
          </div>

          {/* Dynamic custom fields display */}
          {s.customFields && s.customFields.length > 0 && (
            <div className="pt-6 border-t border-border">
              <div className="flex items-center gap-1.5 mb-4 text-sm font-semibold text-foreground select-none">
                <Sparkles className="size-4 text-primary" /> Additional Details
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {s.customFields.map((cf: any) => (
                  <Row
                    key={cf.id}
                    label={cf.label}
                    value={cf.value === "true" ? "Yes" : cf.value === "false" ? "No" : cf.value || "—"}
                  />
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5 select-none">
      <Label className="text-xs text-muted-foreground font-medium select-none">{label}</Label>
      <Input
        readOnly
        disabled
        tabIndex={-1}
        value={value}
        className="h-10 rounded-xl bg-secondary/10 border-border/40 focus:ring-0 cursor-default select-none pointer-events-none disabled:opacity-100 disabled:cursor-default"
      />
    </div>
  );
}
