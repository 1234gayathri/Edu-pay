import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Type, List, CalendarDays, Hash, CheckSquare, GripVertical, Trash2, Plus, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/fields")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
  head: () => ({ meta: [{ title: "Custom Fields — EduPay" }] }),
  component: FieldsPage,
});

type FieldType = "text" | "dropdown" | "date" | "number" | "checkbox";
type Field = { id: string; type: FieldType; label: string; required?: boolean; options?: string[] };

const palette: { type: FieldType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { type: "text", label: "Text", icon: Type },
  { type: "dropdown", label: "Dropdown", icon: List },
  { type: "date", label: "Date", icon: CalendarDays },
  { type: "number", label: "Number", icon: Hash },
  { type: "checkbox", label: "Checkbox", icon: CheckSquare },
];

function FieldsPage() {
  const [fields, setFields] = useState<Field[]>([
    { id: "1", type: "text", label: "Blood Group", required: true },
    { id: "2", type: "dropdown", label: "Hostel Block", options: ["A", "B", "C"] },
    { id: "3", type: "date", label: "Admission Date" },
  ]);

  const add = (type: FieldType) => {
    setFields((f) => [...f, { id: String(Date.now()), type, label: `New ${type} field` }]);
    toast.success(`Added a ${type} field`);
  };

  return (
    <AppShell variant="admin" title="Custom Fields">
      <PageHeader
        title="Custom Field Builder"
        subtitle="Build a tailored student form with drag-and-drop fields and live preview."
        actions={<Button className="rounded-xl bg-gradient-brand text-white shadow-pop"><Save className="mr-1.5 size-4" /> Save Schema</Button>}
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Palette */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Field Types</p>
          <div className="mt-3 space-y-2">
            {palette.map((p) => (
              <button
                key={p.type}
                onClick={() => add(p.type)}
                className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm font-medium transition-all hover:border-primary/30 hover:bg-accent/50"
              >
                <div className="grid size-8 place-items-center rounded-lg bg-accent text-primary"><p.icon className="size-4" /></div>
                {p.label}
                <Plus className="ml-auto size-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        </div>

        {/* Canvas */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Form Schema</p>
          <div className="mt-3 space-y-3">
            {fields.map((f) => (
              <div key={f.id} className="group flex items-center gap-3 rounded-xl border border-border bg-secondary/30 p-3">
                <GripVertical className="size-4 text-muted-foreground" />
                <span className="rounded-md bg-card px-2 py-0.5 text-[10px] font-bold uppercase">{f.type}</span>
                <Input
                  value={f.label}
                  onChange={(e) => setFields((arr) => arr.map((x) => (x.id === f.id ? { ...x, label: e.target.value } : x)))}
                  className="h-9 rounded-lg border-transparent bg-card"
                />
                <Button variant="ghost" size="icon" className="size-8" onClick={() => setFields((arr) => arr.filter((x) => x.id !== f.id))}>
                  <Trash2 className="size-4 text-[var(--destructive)]" />
                </Button>
              </div>
            ))}
            {fields.length === 0 && (
              <div className="rounded-xl border-2 border-dashed border-border p-12 text-center text-sm text-muted-foreground">
                Click any field on the left to add it here.
              </div>
            )}
          </div>
        </div>

        {/* Preview */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Live Preview</p>
          <form className="mt-3 space-y-3">
            {fields.map((f) => (
              <div key={f.id} className="space-y-1">
                <label className="text-xs font-medium">{f.label}{f.required && <span className="text-[var(--destructive)]"> *</span>}</label>
                {f.type === "text" && <Input className="h-10 rounded-lg" placeholder={`Enter ${f.label.toLowerCase()}`} />}
                {f.type === "number" && <Input type="number" className="h-10 rounded-lg" />}
                {f.type === "date" && <Input type="date" className="h-10 rounded-lg" />}
                {f.type === "dropdown" && (
                  <select className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                    {(f.options ?? ["Option 1"]).map((o) => <option key={o}>{o}</option>)}
                  </select>
                )}
                {f.type === "checkbox" && (
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[var(--primary)]" /> Yes</label>
                )}
              </div>
            ))}
          </form>
        </div>
      </div>
    </AppShell>
  );
}
