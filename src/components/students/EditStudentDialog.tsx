import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Type, List, CalendarDays, Hash, CheckSquare, Sparkles, Pencil, Lock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { courses } from "@/lib/mockData";
import { getStudentDetailsFn, editStudentFn } from "@/lib/api/student.functions";

type FieldType = "text" | "dropdown" | "date" | "number" | "checkbox";
type CustomField = { id: string; type: FieldType; label: string; required?: boolean; options?: string };

const fieldTypes: { type: FieldType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { type: "text", label: "Text", icon: Type },
  { type: "number", label: "Number", icon: Hash },
  { type: "date", label: "Date", icon: CalendarDays },
  { type: "dropdown", label: "Dropdown", icon: List },
  { type: "checkbox", label: "Checkbox", icon: CheckSquare },
];

export function EditStudentDialog({
  open,
  onOpenChange,
  studentId,
  instituteId,
  onStudentUpdated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  studentId: string;
  instituteId: string;
  onStudentUpdated?: () => void;
}) {
  const [core, setCore] = useState({
    name: "",
    email: "",
    phone: "",
    parent: "",
    course: courses[0],
    semester: "Sem 1",
    totalFee: 0,
    password: "", // optional on edit
    feeCategory: "Tuition Fee",
    feePeriod: "Yearly",
  });
  const [custom, setCustom] = useState<CustomField[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string | boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);

  // Derive all active fee categories dynamically
  const FEE_CATEGORIES = useMemo(() => {
    const base = ["Tuition Fee", "Semester Fee", "Lab Fee"];
    const customFees = custom
      .filter((f) => f.type === "number" && /fee/i.test(f.label))
      .map((f) => f.label);
    return Array.from(new Set([...base, ...customFees, "Other..."]));
  }, [custom]);

  // Fetch student details when dialog is opened
  useEffect(() => {
    if (open && studentId) {
      const fetchStudent = async () => {
        setIsFetching(true);
        try {
          const res = await getStudentDetailsFn({ data: { studentId } });
          if (res.success && res.student) {
            const s = res.student;
            setCore({
              name: s.name || "",
              email: s.email || "",
              phone: s.phone || "",
              parent: s.parent || "",
              course: s.course || courses[0],
              semester: s.semester || "Sem 1",
              totalFee: s.totalFee || 0,
              password: "",
              feeCategory: s.feeCategory || "Tuition Fee",
              feePeriod: s.feePeriod || "Yearly",
            });

            // Map custom fields
            if (s.customFields) {
              const mappedCustom: CustomField[] = [];
              const mappedValues: Record<string, string | boolean> = {};

              s.customFields.forEach((cf: any) => {
                const id = cf.id || `cf_${Math.random()}`;
                mappedCustom.push({
                  id,
                  type: (cf.type as FieldType) || "text",
                  label: cf.label,
                });
                mappedValues[id] = cf.type === "checkbox" ? cf.value === "true" || cf.value === true : cf.value;
              });

              setCustom(mappedCustom);
              setCustomValues(mappedValues);
            } else {
              setCustom([]);
              setCustomValues({});
            }
          } else {
            toast.error(res.error || "Failed to load student details");
            onOpenChange(false);
          }
        } catch (err: any) {
          console.error(err);
          toast.error("An error occurred while loading student details");
          onOpenChange(false);
        } finally {
          setIsFetching(false);
        }
      };
      fetchStudent();
    }
  }, [open, studentId, onOpenChange]);

  const addField = (type: FieldType) => {
    const id = `cf_${Date.now()}`;
    setCustom((arr) => [
      ...arr,
      { id, type, label: `New ${type} field`, options: type === "dropdown" ? "Option 1, Option 2" : undefined },
    ]);
  };

  const updateField = (id: string, patch: Partial<CustomField>) =>
    setCustom((arr) => arr.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const removeField = (id: string) => {
    setCustom((arr) => arr.filter((f) => f.id !== id));
    setCustomValues((v) => {
      const next = { ...v };
      delete next[id];
      return next;
    });
  };

  // Derive total fee: sum of all custom numeric fields whose label contains "fee"
  const computedTotalFee = useMemo(() => {
    const feeValues = custom
      .filter((f) => f.type === "number" && /fee/i.test(f.label))
      .map((f) => Number(customValues[f.id] ?? 0))
      .filter((v) => !isNaN(v));
    return feeValues.reduce((sum, v) => sum + v, 0);
  }, [custom, customValues]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!core.name.trim() || !core.email.trim()) {
      toast.error("Name and email are required");
      return;
    }
    if (!core.course.trim()) {
      toast.error("Please specify a course name");
      return;
    }
    if (core.password && core.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    // Validate required custom fields
    for (const f of custom) {
      if (f.required && !customValues[f.id]) {
        toast.error(`Custom field "${f.label}" is required`);
        return;
      }
    }

    setIsLoading(true);
    try {
      // Build custom fields array for the server
      const customFieldsPayload = custom.map((f) => ({
        label: f.label,
        type: f.type,
        value: String(customValues[f.id] ?? ""),
      }));

      const response = await editStudentFn({
        data: {
          id: studentId,
          name: core.name.trim(),
          email: core.email.trim(),
          phone: core.phone || undefined,
          parent: core.parent || undefined,
          course: core.course,
          semester: core.semester,
          feeCategory: core.feeCategory || "Tuition Fee",
          feePeriod: core.feePeriod || "Yearly",
          totalFee: computedTotalFee,
          password: core.password || undefined,
          instituteId,
          customFields: customFieldsPayload,
        },
      });

      if (response.success) {
        toast.success(`Student updated successfully!`);
        onOpenChange(false);
        onStudentUpdated?.();
      } else {
        toast.error(response.error || "Failed to update student");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto rounded-2xl p-0">
        <div className="border-b border-border bg-gradient-to-r from-primary/5 to-[var(--brand-2)]/5 px-6 py-5">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-brand text-white shadow-pop">
                <Pencil className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg">Edit Student Details</DialogTitle>
                <DialogDescription>
                  Modify the student details, update custom fields, or change password.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        {isFetching ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading student details...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 px-6 py-5">
            {/* Core fields */}
            <section>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Core details</p>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <Labeled label="Student ID (read-only)">
                  <Input value={studentId} readOnly className="h-10 rounded-lg bg-muted/50 cursor-not-allowed text-xs text-muted-foreground" />
                </Labeled>
                <Labeled label="Email *">
                  <Input type="email" value={core.email} onChange={(e) => setCore({ ...core, email: e.target.value })} placeholder="student@institute.edu" className="h-10 rounded-lg" />
                </Labeled>
                <Labeled label="Full Name *">
                  <Input value={core.name} onChange={(e) => setCore({ ...core, name: e.target.value })} placeholder="e.g. Aarav Rathore" className="h-10 rounded-lg" />
                </Labeled>
                <Labeled label="Phone">
                  <Input value={core.phone} onChange={(e) => setCore({ ...core, phone: e.target.value })} placeholder="+91 9XXXXXXXXX" className="h-10 rounded-lg" />
                </Labeled>
                <Labeled label="Parent / Guardian">
                  <Input value={core.parent} onChange={(e) => setCore({ ...core, parent: e.target.value })} placeholder="Parent name" className="h-10 rounded-lg" />
                </Labeled>
                <Labeled label="Course">
                  <select 
                    value={courses.includes(core.course) ? core.course : "Other..."} 
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "Other...") {
                        setCore({ ...core, course: "" });
                      } else {
                        setCore({ ...core, course: val });
                      }
                    }} 
                    className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
                  >
                    {courses.map((c) => <option key={c}>{c}</option>)}
                    <option value="Other...">Other...</option>
                  </select>
                </Labeled>
                {!courses.includes(core.course) && (
                  <Labeled label="Specify Course *">
                    <Input 
                      value={core.course} 
                      onChange={(e) => setCore({ ...core, course: e.target.value })} 
                      placeholder="Enter manual course name" 
                      className="h-10 rounded-lg border-primary/50 focus:border-primary"
                    />
                  </Labeled>
                )}
                <Labeled label="Semester / Batch">
                  <Input value={core.semester} onChange={(e) => setCore({ ...core, semester: e.target.value })} placeholder="Sem 1" className="h-10 rounded-lg" />
                </Labeled>
                <Labeled label="Fee Category *">
                  <select 
                    value={FEE_CATEGORIES.includes(core.feeCategory) ? core.feeCategory : "Other..."} 
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "Other...") {
                        setCore({ ...core, feeCategory: "" });
                      } else {
                        setCore({ ...core, feeCategory: val });
                      }
                    }} 
                    className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
                  >
                    {FEE_CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}
                    <option value="Other...">Other...</option>
                  </select>
                </Labeled>
                {!FEE_CATEGORIES.includes(core.feeCategory) && (
                  <Labeled label="Specify Fee Category *">
                    <Input 
                      value={core.feeCategory} 
                      onChange={(e) => setCore({ ...core, feeCategory: e.target.value })} 
                      placeholder="Enter manual fee category" 
                      className="h-10 rounded-lg border-primary/50 focus:border-primary"
                    />
                  </Labeled>
                )}
                <Labeled label="Fee Period *">
                  <select
                    value={core.feePeriod}
                    onChange={(e) => setCore({ ...core, feePeriod: e.target.value })}
                    className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Semester">Semester</option>
                    <option value="Yearly">Yearly</option>
                    <option value="One-time">One-time</option>
                  </select>
                </Labeled>
                <Labeled label="Total Fee (₹) — auto-calculated">
                  <Input type="number" value={computedTotalFee} readOnly className="h-10 rounded-lg bg-muted/50 cursor-not-allowed font-semibold" placeholder="0" />
                </Labeled>
                <Labeled label="New Student Password (optional)">
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="password"
                      value={core.password}
                      onChange={(e) => setCore({ ...core, password: e.target.value })}
                      placeholder="Leave blank to keep current"
                      className="h-10 rounded-lg pl-9"
                    />
                  </div>
                </Labeled>
              </div>
            </section>

            {/* Custom fields builder */}
            <section className="rounded-2xl border border-dashed border-border bg-secondary/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-primary" />
                  <p className="text-sm font-semibold">Custom fields</p>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{custom.length} added</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {fieldTypes.map((t) => (
                    <Button key={t.type} type="button" variant="outline" size="sm" className="h-8 rounded-lg" onClick={() => addField(t.type)}>
                      <t.icon className="mr-1 size-3.5" /> {t.label}
                    </Button>
                  ))}
                </div>
              </div>

              {custom.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-border bg-card p-6 text-center text-xs text-muted-foreground">
                  Click a field type above to add a custom field (e.g. Blood Group, Hostel Block, Admission Date).
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {custom.map((f) => (
                    <div key={f.id} className="rounded-xl border border-border bg-card p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{f.type}</span>
                        <Input
                          value={f.label}
                          onChange={(e) => updateField(f.id, { label: e.target.value })}
                          placeholder="Field label"
                          className="h-9 flex-1 rounded-lg"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <input type="checkbox" checked={!!f.required} onChange={(e) => updateField(f.id, { required: e.target.checked })} className="accent-[var(--primary)]" />
                          Required
                        </label>
                        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => removeField(f.id)}>
                          <Trash2 className="size-4 text-[var(--destructive)]" />
                        </Button>
                      </div>

                      {f.type === "dropdown" && (
                        <Input
                          value={f.options ?? ""}
                          onChange={(e) => updateField(f.id, { options: e.target.value })}
                          placeholder="Options (comma separated)"
                          className="mt-2 h-9 rounded-lg text-xs"
                        />
                      )}

                      <div className="mt-3">
                        <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Value</p>
                        {f.type === "text" && (
                          <Input className="h-9 rounded-lg" value={(customValues[f.id] as string) ?? ""} onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))} />
                        )}
                        {f.type === "number" && (
                          <Input type="number" className="h-9 rounded-lg" value={(customValues[f.id] as string) ?? ""} onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))} />
                        )}
                        {f.type === "date" && (
                          <Input type="date" className="h-9 rounded-lg" value={(customValues[f.id] as string) ?? ""} onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))} />
                        )}
                        {f.type === "dropdown" && (
                          <select
                            className="h-9 w-full rounded-lg border border-border bg-card px-3 text-sm"
                            value={(customValues[f.id] as string) ?? ""}
                            onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))}
                          >
                            <option value="">Select…</option>
                            {(f.options ?? "").split(",").map((o) => o.trim()).filter(Boolean).map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        )}
                        {f.type === "checkbox" && (
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={!!customValues[f.id]}
                              onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.checked }))}
                              className="accent-[var(--primary)]"
                            />
                            Yes
                          </label>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={isLoading} className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-70">
                {isLoading ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}
