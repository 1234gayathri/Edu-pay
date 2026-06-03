import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Loader2, Save } from "lucide-react";
import { listCustomFieldDefinitionsFn, saveCustomFieldDefinitionsFn } from "@/lib/api/student.functions";

export const Route = createFileRoute("/superadmin/fields")({
  component: FieldsPage,
});

type FieldType = "text" | "number" | "email" | "phone" | "date" | "dropdown" | "checkbox" | "radio" | "textarea" | "file";
// Updated CustomField to include applicableStreams for stream-wise form structure
type CustomField = { id: string; type: FieldType; label: string; required: boolean; options: string; applicableStreams?: string[]; dependsOn?: string; dependsOnValue?: string };

const FIELD_TYPES: FieldType[] = ["text", "number", "email", "phone", "date", "dropdown", "checkbox", "radio", "textarea", "file"];

// Define stream categories for selection
const STREAM_CATEGORIES = ["Inter", "School", "Engineering"] as const;

type StreamCategory = typeof STREAM_CATEGORIES[number];

function FieldsPage() {
  const [selectedCategory, setSelectedCategory] = useState("");
  const [fields, setFields] = useState<CustomField[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const addField = (type: FieldType) => {
    setFields(prev => [
      ...prev,
      {
        id: `cf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type,
        label: `New ${type} field`,
        required: false,
        options: type === 'dropdown' || type === 'radio' ? 'Option 1, Option 2' : '',
        applicableStreams: [],
        dependsOn: '',
        dependsOnValue: '',
      }
    ]);
  };

  const updateField = (id: string, updates: Partial<CustomField>) => {
    setFields(prev => prev.map(f => f.id === id ? { ...f, ...updates } : f));
  };

  const toggleStreamForField = (fieldId: string, stream: StreamCategory) => {
    setFields(prev => prev.map(f => {
      if (f.id !== fieldId) return f;
      const streams = f.applicableStreams ?? [];
      if (streams.includes(stream)) {
        return { ...f, applicableStreams: streams.filter(s => s !== stream) };
      } else {
        return { ...f, applicableStreams: [...streams, stream] };
      }
    }));
  };

  const removeField = (id: string) => {
    setFields(prev => prev.filter(f => f.id !== id));
  };

  const loadFields = async () => {
    setLoading(true);
    const res = await listCustomFieldDefinitionsFn({ data: { instituteId: `stream_${selectedCategory}` } });
    if (res.success && res.definitions) {
      setFields(res.definitions.map((d: any) => ({
        id: d.id,
        label: d.label,
        type: d.type as FieldType,
        required: !!d.required,
        options: d.options || "",
        applicableStreams: d.applicableStreams ? JSON.parse(d.applicableStreams) : [],
        dependsOn: d.dependsOn || "",
        dependsOnValue: d.dependsOnValue || "",
      })));
    } else {
      toast.error("Failed to load custom fields");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (selectedCategory) {
      loadFields();
    } else {
      setFields([]);
    }
  }, [selectedCategory]);

  const handleSave = async () => {
    if (!selectedCategory) return toast.error("Select a stream category first");
    for (const f of fields) {
      if (!f.label.trim()) return toast.error("All fields must have a label");
    }
    setSaving(true);
    try {
      const payload = fields.map(f => ({
        id: f.id.startsWith("cf_") ? undefined : f.id,
        label: f.label,
        type: f.type,
        options: f.options,
        required: f.required,
        order: fields.indexOf(f),
        applicableStreams: JSON.stringify(f.applicableStreams ?? []),
        dependsOn: f.dependsOn,
        dependsOnValue: f.dependsOnValue,
      }));
      const res = await saveCustomFieldDefinitionsFn({ data: { instituteId: `stream_${selectedCategory}`, definitions: payload } });
      if (res.success) {
        toast.success("Custom fields saved successfully");
        loadFields();
      } else {
        toast.error(res.error || "Failed to save fields");
      }
    } catch (err: any) {
      toast.error(err.message || "Error saving fields");
    }
    setSaving(false);
  };

  return (
    <AppShell variant="superadmin" title="Form Builder">
      <PageHeader title="Custom Fields Builder" subtitle="Configure the exact format of the Student Form globally per stream wise category." />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <h3 className="text-sm font-semibold mb-4">Select Stream Category</h3>
            <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-card px-3 text-sm">
              <option value="">Select a category...</option>
              {STREAM_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          {selectedCategory && (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <h3 className="text-sm font-semibold mb-4">Add New Field</h3>
              <div className="grid grid-cols-2 gap-2">
                {FIELD_TYPES.map(type => (
                  <Button key={type} variant="outline" size="sm" onClick={() => addField(type)} className="justify-start">
                    <Plus className="mr-2 size-3.5" /> <span className="capitalize">{type}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="lg:col-span-2 space-y-6">
          {selectedCategory ? (
            <div className="rounded-2xl border border-border bg-card shadow-soft p-5">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-sm font-semibold">Student Form Format for {selectedCategory}</h3>
                <Button onClick={handleSave} disabled={saving} className="h-9 rounded-lg bg-gradient-brand text-white">
                  {saving ? <Loader2 className="animate-spin size-4" /> : <><Save className="mr-1.5 size-4" /> Save Form Structure</>}
                </Button>
              </div>
              {loading ? (
                <div className="flex justify-center p-10"><Loader2 className="animate-spin text-primary size-6" /></div>
              ) : fields.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground border-2 border-dashed border-border rounded-xl">
                  No custom fields configured for this category. Click a field type on the left to add one.
                </div>
              ) : (
                <div className="space-y-4">
                  {fields.map(f => (
                    <div key={f.id} className="relative rounded-xl border border-border bg-secondary/20 p-4 transition-colors hover:border-primary/50">
                      <div className="absolute top-2 right-2 flex gap-1">
                        <span className="bg-accent px-2 py-0.5 rounded text-[10px] uppercase font-bold text-primary">{f.type}</span>
                        <Button variant="ghost" size="icon" onClick={() => removeField(f.id)} className="size-6 text-[var(--destructive)] hover:bg-[var(--destructive)]/10">
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 mt-2">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Field Label{f.required ? ' *' : ''}</label>
                          <Input value={f.label} onChange={e => updateField(f.id, { label: e.target.value })} className="h-9 mt-1" />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Applicable Streams (check all that apply)</label>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {STREAM_CATEGORIES.map(cat => (
                              <label key={cat} className="flex items-center gap-1 text-sm cursor-pointer">
                                <input type="checkbox" checked={f.applicableStreams?.includes(cat) ?? false} onChange={() => toggleStreamForField(f.id, cat)} className="accent-primary size-4" />
                                {cat}
                              </label>
                            ))}
                          </div>
                        </div>
                        {(f.type === 'dropdown' || f.type === 'radio') && (
                          <div className="sm:col-span-2">
                            <label className="text-xs font-medium text-muted-foreground">Options (comma separated)</label>
                            <Input value={f.options} onChange={e => updateField(f.id, { options: e.target.value })} placeholder="Option 1, Option 2" className="h-9 mt-1" />
                          </div>
                        )}
                        <div className="sm:col-span-2 flex items-center pt-2 pl-2 border-b border-border/50 pb-4">
                          <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input type="checkbox" checked={f.required} onChange={e => updateField(f.id, { required: e.target.checked })} className="accent-primary size-4" />
                            Required Field
                          </label>
                        </div>
                        <div className="sm:col-span-2 pt-2">
                          <label className="text-xs font-semibold text-primary mb-2 block">Conditional Logic (Optional)</label>
                          <div className="grid sm:grid-cols-2 gap-3 p-3 bg-card rounded-lg border border-border/50">
                            <div>
                              <label className="text-xs text-muted-foreground block mb-1">Show this field ONLY IF...</label>
                              <select 
                                className="w-full h-8 px-2 text-xs rounded border border-border bg-background"
                                value={f.dependsOn || ""}
                                onChange={e => updateField(f.id, { dependsOn: e.target.value })}
                              >
                                <option value="">Always Show (No dependency)</option>
                                {fields.filter(other => other.id !== f.id).map(other => (
                                  <option key={other.id} value={other.label}>{other.label}</option>
                                ))}
                              </select>
                            </div>
                            {f.dependsOn && (
                              <div>
                                <label className="text-xs text-muted-foreground block mb-1">Equals Value</label>
                                <Input 
                                  className="h-8 text-xs" 
                                  placeholder="e.g. Yes"
                                  value={f.dependsOnValue || ""}
                                  onChange={e => updateField(f.id, { dependsOnValue: e.target.value })}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center shadow-soft text-muted-foreground">
              Please select a stream category from the left to configure its Student Form format.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

export default FieldsPage;
