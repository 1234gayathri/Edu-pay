import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Upload, ImageIcon, PenLine, Save, Loader2, Plus, Trash2, Settings } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { getInstituteSettingsFn, saveInstituteSettingsFn } from "@/lib/api/institute.functions";
import { listCustomFieldDefinitionsFn, saveInstituteCustomFieldDefinitionsFn } from "@/lib/api/student.functions";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Institute Settings — EduPay" }] }),
  component: SettingsPage,
});

type FieldType = "text" | "number" | "email" | "phone" | "date" | "dropdown" | "checkbox" | "radio" | "textarea" | "file";
type CustomField = { id: string; type: FieldType; label: string; required: boolean; options: string };
const FIELD_TYPES: FieldType[] = ["text", "number", "email", "phone", "date", "dropdown", "checkbox", "radio", "textarea", "file"];

function SettingsPage() {
  const context = Route.useRouteContext() as any;
  const institute = context?.institute || { id: "", name: "" };

  const [activeTab, setActiveTab] = useState<"general" | "fields">("general");

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
    website: "",
    address: "",
  });

  const [receipt, setReceipt] = useState({
    prefix: "REC-2026-",
    startingNumber: 824,
    showQrCode: true,
    autoEmailReceipt: true,
    watermarkOnPdf: false,
  });

  const [preferences, setPreferences] = useState({
    emailReminders: true,
    smsReminders: false,
    darkModeForAdmins: false,
  });

  const [logo, setLogo] = useState<string | null>(null);
  const [sig, setSig] = useState<string | null>(null);
  const [accentTheme, setAccentTheme] = useState("bg-gradient-brand");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Custom fields builder state
  const [fields, setFields] = useState<CustomField[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [fieldsSaving, setFieldsSaving] = useState(false);

  useEffect(() => {
    if (institute && institute.id) {
      const loadSettings = async () => {
        setLoading(true);
        try {
          const res = await getInstituteSettingsFn({ data: { instituteId: institute.id } });
          if (res.success && res.settings) {
            const s = res.settings;
            setProfile({
              name: s.name || "",
              email: s.email || "",
              phone: s.phone || "",
              website: s.website || "",
              address: s.address || "",
            });
            setReceipt({
              prefix: s.receiptPrefix || "REC-2026-",
              startingNumber: s.startingNumber || 1,
              showQrCode: !!s.showQrCode,
              autoEmailReceipt: !!s.autoEmailReceipt,
              watermarkOnPdf: !!s.watermarkOnPdf,
            });
            setPreferences({
              emailReminders: !!s.emailReminders,
              smsReminders: !!s.smsReminders,
              darkModeForAdmins: !!s.darkModeForAdmins,
            });
            setLogo(s.logoUrl || null);
            setSig(s.sigUrl || null);
            setAccentTheme(s.accentTheme || "bg-gradient-brand");
          }
        } catch (err: any) {
          console.error(err);
          toast.error("Failed to load settings details");
        } finally {
          setLoading(false);
        }
      };
      loadSettings();
    } else {
      setLoading(false);
    }
  }, [institute?.id]);

  // Load custom fields when switching to fields tab
  useEffect(() => {
    if (activeTab === "fields" && institute?.id) {
      const loadFields = async () => {
        setFieldsLoading(true);
        try {
          const res = await listCustomFieldDefinitionsFn({ data: { instituteId: institute.id } });
          if (res.success && res.definitions) {
            setFields(
              res.definitions.map((d: any) => ({
                id: d.id,
                label: d.label,
                type: d.type as FieldType,
                required: !!d.required,
                options: d.options || "",
              }))
            );
          } else {
            toast.error("Failed to load custom fields");
          }
        } catch (err) {
          console.error(err);
          toast.error("Error loading custom fields");
        } finally {
          setFieldsLoading(false);
        }
      };
      loadFields();
    }
  }, [activeTab, institute?.id]);

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogo(reader.result as string);
        toast.success("Logo uploaded in-memory. Click Save changes to persist.");
      };
      reader.readAsDataURL(f);
    }
  };

  const handleSigSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSig(reader.result as string);
        toast.success("Signature uploaded in-memory. Click Save changes to persist.");
      };
      reader.readAsDataURL(f);
    }
  };

  const handleSave = async () => {
    if (!profile.name.trim()) {
      toast.error("Institute name is required");
      return;
    }

    setSaving(true);
    try {
      const res = await saveInstituteSettingsFn({
        data: {
          id: institute.id,
          name: profile.name.trim(),
          email: profile.email.trim() || null,
          phone: profile.phone.trim() || null,
          website: profile.website.trim() || null,
          address: profile.address.trim() || null,
          logoUrl: logo,
          sigUrl: sig,
          receiptPrefix: receipt.prefix,
          startingNumber: Number(receipt.startingNumber) || 0,
          showQrCode: receipt.showQrCode,
          autoEmailReceipt: receipt.autoEmailReceipt,
          watermarkOnPdf: receipt.watermarkOnPdf,
          emailReminders: preferences.emailReminders,
          smsReminders: preferences.smsReminders,
          darkModeForAdmins: preferences.darkModeForAdmins,
          accentTheme,
        },
      });

      if (res.success) {
        toast.success("Settings saved successfully!");
      } else {
        toast.error(res.error || "Failed to save settings");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "An unexpected error occurred");
    } finally {
      setSaving(false);
    }
  };

  // Custom fields builder helpers
  const addField = (type: FieldType) => {
    setFields((prev) => [
      ...prev,
      {
        id: `cf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type,
        label: `New ${type} field`,
        required: false,
        options: type === "dropdown" || type === "radio" ? "Option 1, Option 2" : "",
      },
    ]);
  };

  const updateField = (id: string, updates: Partial<CustomField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...updates } : f)));
  };

  const removeField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSaveFields = async () => {
    if (!institute?.id) return;
    for (const f of fields) {
      if (!f.label.trim()) return toast.error("All custom fields must have a label");
    }

    setFieldsSaving(true);
    try {
      const payload = fields.map((f) => ({
        id: f.id.startsWith("cf_") ? undefined : f.id,
        label: f.label.trim(),
        type: f.type,
        options: f.options,
        required: f.required,
        order: fields.indexOf(f),
      }));

      const res = await saveInstituteCustomFieldDefinitionsFn({
        data: {
          instituteId: institute.id,
          definitions: payload,
        },
      });

      if (res.success) {
        toast.success("Custom fields saved successfully!");
      } else {
        toast.error(res.error || "Failed to save custom fields");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Error saving custom fields");
    } finally {
      setFieldsSaving(false);
    }
  };

  if (loading) {
    return (
      <AppShell variant="admin" title="Settings">
        <PageHeader title="Institute Settings" subtitle="Loading configuration..." />
        <div className="mt-12 flex flex-col items-center justify-center gap-2">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading settings...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell variant="admin" title="Settings">
      <PageHeader
        title="Institute Settings"
        subtitle={activeTab === "general" ? "Branding, contact details, receipt format and preferences." : "Configure custom student fields specific to your institute."}
        actions={
          activeTab === "general" ? (
            <Button
              onClick={handleSave}
              disabled={saving}
              className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-75 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="mr-1.5 size-4" /> Save changes
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={handleSaveFields}
              disabled={fieldsSaving}
              className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-75 cursor-pointer"
            >
              {fieldsSaving ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" /> Saving Form...
                </>
              ) : (
                <>
                  <Save className="mr-1.5 size-4" /> Save Form Structure
                </>
              )}
            </Button>
          )
        }
      />

      {/* Tabs Navigation */}
      <div className="mt-6 flex border-b border-border">
        <button
          onClick={() => setActiveTab("general")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === "general"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Settings className="inline size-4 mr-1.5 -mt-0.5" /> General Settings
        </button>
        <button
          onClick={() => setActiveTab("fields")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === "fields"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Plus className="inline size-4 mr-1.5 -mt-0.5" /> Custom Fields
        </button>
      </div>

      {activeTab === "general" ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card title="Institute Profile">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Institute name">
                  <Input
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    placeholder="Sharda University"
                    className="h-10 rounded-xl"
                  />
                </Field>
                <Field label="Email">
                  <Input
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    placeholder="admin@sharda.ac.in"
                    className="h-10 rounded-xl"
                  />
                </Field>
                <Field label="Phone">
                  <Input
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    placeholder="+91 12 0444 0000"
                    className="h-10 rounded-xl"
                  />
                </Field>
                <Field label="Website">
                  <Input
                    value={profile.website}
                    onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                    placeholder="https://sharda.ac.in"
                    className="h-10 rounded-xl"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Address">
                    <Textarea
                      value={profile.address}
                      onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                      placeholder="Plot No. 32-34, Knowledge Park III..."
                      className="rounded-xl min-h-[80px]"
                    />
                  </Field>
                </div>
              </div>
            </Card>

            <Card title="Receipt Format">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Receipt prefix">
                  <Input
                    value={receipt.prefix}
                    onChange={(e) => setReceipt({ ...receipt, prefix: e.target.value })}
                    placeholder="REC-2026-"
                    className="h-10 rounded-xl"
                  />
                </Field>
                <Field label="Starting number">
                  <Input
                    type="number"
                    value={receipt.startingNumber}
                    onChange={(e) => setReceipt({ ...receipt, startingNumber: Number(e.target.value) })}
                    className="h-10 rounded-xl"
                  />
                </Field>
              </div>
              <div className="mt-4 space-y-3">
                <Toggle
                  label="Show QR code on receipts"
                  checked={receipt.showQrCode}
                  onChange={(v) => setReceipt({ ...receipt, showQrCode: v })}
                />
                <Toggle
                  label="Watermark on PDF"
                  checked={receipt.watermarkOnPdf}
                  onChange={(v) => setReceipt({ ...receipt, watermarkOnPdf: v })}
                />
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card title="Institute Logo">
              <Dropzone
                preview={logo}
                onSelect={handleLogoSelect}
                icon={<ImageIcon className="size-5" />}
                label="Upload logo"
                hint="PNG/SVG · square 1:1 · max 2MB"
              />
            </Card>
            <Card title="Authorised Signature">
              <Dropzone
                preview={sig}
                onSelect={handleSigSelect}
                icon={<PenLine className="size-5" />}
                label="Upload signature"
                hint="Transparent PNG works best"
              />
            </Card>
            <Card title="Theme">
              <div className="grid grid-cols-3 gap-2">
                {["bg-gradient-brand", "bg-[var(--success)]", "bg-foreground"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAccentTheme(c)}
                    className={`h-12 rounded-xl ring-2 transition-all cursor-pointer ${
                      accentTheme === c ? "ring-primary scale-105" : "ring-transparent opacity-80 hover:opacity-100"
                    } ${c}`}
                  />
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Choose the accent forHighlights and Highlights.</p>
            </Card>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <h3 className="text-sm font-semibold mb-4">Add Custom Field</h3>
              <div className="grid grid-cols-2 gap-2">
                {FIELD_TYPES.map((type) => (
                  <Button
                    key={type}
                    variant="outline"
                    size="sm"
                    onClick={() => addField(type)}
                    className="justify-start h-9 rounded-lg capitalize border-border hover:bg-accent/50 cursor-pointer"
                  >
                    <Plus className="mr-2 size-3.5" /> {type}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-border bg-card shadow-soft p-5">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-sm font-semibold">Custom Student Form Builder</h3>
                <span className="text-xs text-muted-foreground">
                  Fields defined here apply to all student accounts in your institute.
                </span>
              </div>

              {fieldsLoading ? (
                <div className="flex justify-center p-10">
                  <Loader2 className="animate-spin text-primary size-6" />
                </div>
              ) : fields.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground border-2 border-dashed border-border rounded-xl">
                  No custom fields defined for your institute. Click a field type on the left to add one!
                </div>
              ) : (
                <div className="space-y-4">
                  {fields.map((f, index) => (
                    <div
                      key={f.id}
                      className="relative rounded-xl border border-border bg-secondary/20 p-4 transition-colors hover:border-primary/50"
                    >
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        <span className="bg-accent px-2 py-0.5 rounded text-[10px] uppercase font-bold text-primary">
                          {f.type}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeField(f.id)}
                          className="size-6 text-[var(--destructive)] hover:bg-[var(--destructive)]/10 cursor-pointer rounded-md"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 mt-2">
                        <div className="sm:col-span-2">
                          <label className="text-xs font-semibold text-muted-foreground">Field Label</label>
                          <Input
                            value={f.label}
                            onChange={(e) => updateField(f.id, { label: e.target.value })}
                            className="h-9 mt-1 rounded-lg"
                            placeholder="e.g., Blood Group"
                          />
                        </div>

                        {(f.type === "dropdown" || f.type === "radio") && (
                          <div className="sm:col-span-2">
                            <label className="text-xs font-semibold text-muted-foreground">
                              Options (comma separated)
                            </label>
                            <Input
                              value={f.options}
                              onChange={(e) => updateField(f.id, { options: e.target.value })}
                              placeholder="e.g., Option 1, Option 2"
                              className="h-9 mt-1 rounded-lg"
                            />
                          </div>
                        )}

                        <div className="sm:col-span-2 flex items-center pt-2">
                          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={f.required}
                              onChange={(e) => updateField(f.id, { required: e.target.checked })}
                              className="accent-primary size-4 rounded"
                            />
                            Required Field (must be filled during enrollment)
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h3 className="mb-4 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-3 py-2.5 cursor-pointer select-none">
      <span className="text-sm font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function Dropzone({
  preview,
  onSelect,
  icon,
  label,
  hint,
}: {
  preview: string | null;
  onSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-4 transition-colors hover:border-primary/40 hover:bg-accent/40 select-none">
      <div className="grid size-14 place-items-center overflow-hidden rounded-xl bg-card text-muted-foreground shrink-0">
        {preview ? <img src={preview} alt="Upload preview" className="size-full object-contain" /> : icon}
      </div>
      <div className="text-xs">
        <p className="font-semibold">{label}</p>
        <p className="text-muted-foreground">{hint}</p>
      </div>
      <Upload className="ml-auto size-4 text-muted-foreground shrink-0" />
      <input type="file" accept="image/*" className="hidden" onChange={onSelect} />
    </label>
  );
}
