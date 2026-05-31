import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Upload, ImageIcon, PenLine, Save, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { getInstituteSettingsFn, saveInstituteSettingsFn } from "@/lib/api/institute.functions";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Institute Settings — EduPay" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const context = Route.useRouteContext() as any;
  const institute = context?.institute || { id: "", name: "" };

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
        subtitle="Branding, contact details, receipt format and preferences."
        actions={
          <Button
            onClick={handleSave}
            disabled={saving}
            className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-75"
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
        }
      />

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
            <p className="mt-3 text-xs text-muted-foreground">Choose the accent for buttons and highlights.</p>
          </Card>
        </div>
      </div>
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
    <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-3 py-2.5 cursor-pointer">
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
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-4 transition-colors hover:border-primary/40 hover:bg-accent/40">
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
