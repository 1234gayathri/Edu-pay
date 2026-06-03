import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus, Edit2, Loader2, Save, Key, Eye, EyeOff, Trash2 } from "lucide-react";
import { listInstitutesFn, createInstituteFn, updateInstituteFn, listAdminsFn, updateAdminFn, deleteInstituteFn } from "@/lib/api/superadmin.functions";

export const Route = createFileRoute("/superadmin/institutes")({
  component: InstitutesPage,
});

const STREAM_CATEGORIES = [
  {
    name: "Inter",
    streams: [
      { key: "MPC", label: "MPC (Mathematics, Physics, Chemistry)" },
      { key: "BiPC", label: "BiPC (Biology, Physics, Chemistry)" },
      { key: "MEC", label: "MEC (Mathematics, Economics, Commerce)" },
      { key: "CEC", label: "CEC (Civics, Economics, Commerce)" },
      { key: "HEC", label: "HEC (History, Economics, Commerce)" },
    ],
  },
  {
    name: "Engineering",
    streams: [
      { key: "CSE", label: "CSE (Computer Science & Engineering)" },
      { key: "ECE", label: "ECE (Electronics & Communication Engineering)" },
      { key: "EEE", label: "EEE (Electrical & Electronics Engineering)" },
      { key: "Mechanical", label: "Mechanical Engineering" },
      { key: "Civil", label: "Civil Engineering" },
      { key: "Chemical", label: "Chemical Engineering" },
    ],
  },
  {
    name: "School",
    streams: [
      { key: "Nursery", label: "Nursery" },
      { key: "LKG", label: "LKG" },
      { key: "UKG", label: "UKG" },
      { key: "Class 1", label: "Class 1" },
      { key: "Class 2", label: "Class 2" },
      { key: "Class 3", label: "Class 3" },
      { key: "Class 4", label: "Class 4" },
      { key: "Class 5", label: "Class 5" },
      { key: "Class 6", label: "Class 6" },
      { key: "Class 7", label: "Class 7" },
      { key: "Class 8", label: "Class 8" },
      { key: "Class 9", label: "Class 9" },
      { key: "Class 10", label: "Class 10" },
    ],
  },
];

const ALL_STREAMS = STREAM_CATEGORIES.flatMap((cat) => cat.streams.map((s) => s.key));

const STREAM_LABEL_MAP = STREAM_CATEGORIES.reduce((acc, cat) => {
  cat.streams.forEach((s) => {
    acc[s.key] = s.label;
  });
  return acc;
}, {} as Record<string, string>);

function InstitutesPage() {
  const [institutes, setInstitutes] = useState<any[]>([]);
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["Inter"]);
  const [showPassword, setShowPassword] = useState(false);

  // Detail viewer modal
  const [viewingInstitute, setViewingInstitute] = useState<any | null>(null);

  // Edit mode
  const [editingInstituteId, setEditingInstituteId] = useState<string | null>(null);

  // Password reset
  const [resetAdminId, setResetAdminId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const loadData = async () => {
    setLoading(true);
    const [instRes, admRes] = await Promise.all([listInstitutesFn(), listAdminsFn()]);
    if (instRes.success) setInstitutes(instRes.institutes || []);
    if (admRes.success) setAdmins((admRes.admins || []).filter((a: any) => a.role === "admin"));
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Helper: find admin for an institute
  const getAdmin = (instituteId: string) => admins.find((a) => a.instituteId === instituteId);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return toast.error("Institute name is required");
    if (!newEmail.trim()) return toast.error("Admin email is required");
    if (!editingInstituteId && (!newPassword || newPassword.length < 6)) {
      return toast.error("Password must be at least 6 characters");
    }
    if (newPassword && newPassword.length < 6) {
      return toast.error("Password must be at least 6 characters");
    }

    // Pre-populate allowed streams based on all checked categories
    const initialStreams: string[] = [];
    selectedCategories.forEach((catKey) => {
      const matchedCategory = STREAM_CATEGORIES.find((cat) => cat.name.toLowerCase() === catKey.toLowerCase());
      if (matchedCategory) {
        matchedCategory.streams.forEach((s) => {
          if (!initialStreams.includes(s.key)) {
            initialStreams.push(s.key);
          }
        });
      }
    });

    if (editingInstituteId) {
      const toastId = toast.loading("Updating institute account...");
      const instRes = await updateInstituteFn({
        data: {
          id: editingInstituteId,
          name: newName,
          streamAccess: JSON.stringify(initialStreams)
        }
      });

      if (!instRes.success) {
        toast.error(instRes.error || "Failed to update institute details", { id: toastId });
        return;
      }

      // Find associated admin to update admin email and optionally password
      const admin = getAdmin(editingInstituteId);
      if (admin) {
        const updateAdminData: any = { id: admin.id };
        if (newEmail.toLowerCase() !== admin.email.toLowerCase()) {
          updateAdminData.email = newEmail;
        }
        if (newPassword) {
          updateAdminData.password = newPassword;
        }

        if (updateAdminData.email || updateAdminData.password) {
          const adminRes = await updateAdminFn({ data: updateAdminData });
          if (!adminRes.success) {
            toast.error(adminRes.error || "Failed to update admin account details", { id: toastId });
            return;
          }
        }
      }

      toast.success("Institute account updated successfully!", { id: toastId });
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setEditingInstituteId(null);
      setSelectedCategories(["Inter"]);
      loadData();
      return;
    }

    const toastId = toast.loading("Creating institute account...");
    const res = await createInstituteFn({ 
      data: { 
        name: newName, 
        email: newEmail, 
        password: newPassword,
        streamAccess: JSON.stringify(initialStreams)
      } 
    });
    if (res.success) {
      toast.success("Institute account created successfully!", { id: toastId });
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setSelectedCategories(["Inter"]); // Reset to default checked
      loadData();
    } else {
      toast.error(res.error || "Failed to create", { id: toastId });
    }
  };

  const handleDeleteInstitute = async (id: string, name: string) => {
    if (!window.confirm(`Are you absolutely sure you want to delete the institute "${name}"? This will permanently delete the institute account, all its admin credentials, and student profiles. This cannot be undone.`)) {
      return;
    }
    const toastId = toast.loading(`Deleting institute "${name}"...`);
    const res = await deleteInstituteFn({ data: { id } });
    if (res.success) {
      toast.success(`Institute "${name}" deleted successfully!`, { id: toastId });
      loadData();
    } else {
      toast.error(res.error || "Failed to delete institute", { id: toastId });
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    const res = await updateInstituteFn({ data: { id, isActive: !currentStatus } });
    if (res.success) {
      toast.success(`Institute ${!currentStatus ? "activated" : "deactivated"}`);
      loadData();
    } else {
      toast.error(res.error || "Failed to update status");
    }
  };

  const startEdit = (inst: any) => {
    setEditingInstituteId(inst.id);
    setNewName(inst.name);
    const admin = getAdmin(inst.id);
    setNewEmail(admin?.email || inst.email || "");
    setNewPassword(""); // Keep blank unless they want to change password
    
    // Parse current streams to find which categories are checked
    try {
      const streams: string[] = JSON.parse(inst.streamAccess || "[]");
      const activeCats: string[] = [];
      STREAM_CATEGORIES.forEach((cat) => {
        // If at least one stream from this category is enabled, check it
        const hasStream = cat.streams.some((s) => streams.includes(s.key));
        if (hasStream) {
          activeCats.push(cat.name);
        }
      });
      setSelectedCategories(activeCats);
    } catch {
      setSelectedCategories([]);
    }

    // Scroll smoothly to form
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingInstituteId(null);
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    setSelectedCategories(["Inter"]);
  };

  const handleResetPassword = async () => {
    if (!resetAdminId || resetPassword.length < 6) return toast.error("Password must be at least 6 characters");
    const res = await updateAdminFn({ data: { id: resetAdminId, password: resetPassword } });
    if (res.success) {
      toast.success("Admin password reset successfully");
      setResetAdminId(null);
      setResetPassword("");
    } else {
      toast.error(res.error || "Failed to reset password");
    }
  };

  return (
    <AppShell variant="superadmin" title="Admin Control">
      <PageHeader
        title="Admin Control"
        subtitle="Create institute accounts (with admin login), manage streams and status."
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Create Form */}
        <div className="lg:col-span-1 space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <h3 className="text-sm font-semibold mb-4">
              {editingInstituteId ? "Edit Institute Account" : "Create Institute Account"}
            </h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Institute Name *</label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Sharda University" className="h-10 mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Admin Email *</label>
                <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="admin@sharda.edu" className="h-10 mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Admin Password {editingInstituteId ? "(Optional)" : "*"}
                </label>
                <div className="relative mt-1">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={editingInstituteId ? "Leave blank to keep current" : "Min 6 characters"}
                    className="h-10 pr-10"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Default Streams Categories *</label>
                <div className="mt-1 space-y-2.5 rounded-xl border border-border bg-card/40 p-3 shadow-inner">
                  {[
                    { key: "Inter", desc: "Inter (MPC, BiPC, MEC, CEC, HEC)" },
                    { key: "School", desc: "School (Nursery, LKG, UKG, Class 1-10)" },
                    { key: "Engineering", desc: "Engineering (CSE, ECE, EEE, Mech, Civil, Chem)" },
                  ].map((cat) => (
                    <label key={cat.key} className="flex items-start gap-2.5 text-xs font-medium cursor-pointer text-foreground hover:text-primary transition-colors select-none">
                      <input
                        type="checkbox"
                        checked={selectedCategories.includes(cat.key)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCategories([...selectedCategories, cat.key]);
                          } else {
                            setSelectedCategories(selectedCategories.filter((c) => c !== cat.key));
                          }
                        }}
                        className="accent-primary mt-0.5 rounded border-border"
                      />
                      <div className="flex flex-col">
                        <span className="font-semibold leading-none mb-0.5">{cat.key}</span>
                        <span className="text-[10px] text-muted-foreground font-normal leading-normal">{cat.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                {editingInstituteId && (
                  <Button type="button" onClick={cancelEdit} variant="outline" className="w-1/2 h-10 rounded-xl font-semibold">
                    Cancel
                  </Button>
                )}
                <Button type="submit" className={`h-10 rounded-xl bg-gradient-brand text-white shadow-pop font-semibold ${editingInstituteId ? "w-1/2" : "w-full"}`}>
                  {editingInstituteId ? <Save className="mr-1.5 size-4" /> : <Plus className="mr-1.5 size-4" />}
                  {editingInstituteId ? "Update Account" : "Create Institute"}
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Table + Editors */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-border bg-card shadow-soft overflow-hidden">
            <div className="p-4 border-b border-border">
              <h3 className="text-sm font-semibold">Registered Institutes</h3>
            </div>

            {loading ? (
              <div className="flex justify-center p-10">
                <Loader2 className="animate-spin text-primary size-6" />
              </div>
            ) : institutes.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">No institutes found. Create one using the form.</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">Institute</th>
                    <th className="px-5 py-3">Admin Email</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Streams</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {institutes.map((inst) => {
                    const admin = getAdmin(inst.id);

                    // Derive active category names from the streamAccess JSON
                    const activeCategories: string[] = [];
                    try {
                      const streams: string[] = JSON.parse(inst.streamAccess || "[]");
                      STREAM_CATEGORIES.forEach((cat) => {
                        const hasStream = cat.streams.some((s) => streams.includes(s.key));
                        if (hasStream && !activeCategories.includes(cat.name)) {
                          activeCategories.push(cat.name);
                        }
                      });
                    } catch {}

                    const categoryBadgeStyles: Record<string, string> = {
                      Inter: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50",
                      School: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50",
                      Engineering: "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/50",
                    };

                    return (
                      <tr key={inst.id} className="hover:bg-secondary/30">
                        <td className="px-5 py-3 font-medium">{inst.name}</td>
                        <td className="px-5 py-3 text-xs text-muted-foreground">{admin?.email || inst.email || "—"}</td>
                        <td className="px-5 py-3">
                          <button
                            onClick={() => handleToggleStatus(inst.id, inst.isActive)}
                            className={`px-2 py-1 rounded text-[10px] font-bold uppercase cursor-pointer transition ${
                              inst.isActive ? "bg-success/20 text-success hover:bg-success/30" : "bg-destructive/20 text-destructive hover:bg-destructive/30"
                            }`}
                          >
                            {inst.isActive ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td className="px-5 py-3">
                          {activeCategories.length === 0 ? (
                            <span className="text-[11px] text-muted-foreground italic">No streams</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {activeCategories.map((catName) => (
                                <span
                                  key={catName}
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border transition-colors ${categoryBadgeStyles[catName] || "bg-secondary text-foreground border-border"}`}
                                >
                                  {catName}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right space-x-1">
                          <Button size="sm" variant="ghost" onClick={() => setViewingInstitute(inst)} className="h-8 rounded-lg text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-950/20 font-semibold">
                            <Eye className="size-3.5 mr-1" /> View
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => startEdit(inst)} className="h-8 rounded-lg text-primary">
                            <Edit2 className="size-3.5 mr-1" /> Edit
                          </Button>
                          {admin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setResetAdminId(admin.id);
                                setResetPassword("");
                              }}
                              className="h-8 rounded-lg text-[var(--warning)] hover:bg-[var(--warning)]/10"
                            >
                              <Key className="size-3.5 mr-1" /> Reset Pass
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteInstitute(inst.id, inst.name)}
                            className="h-8 rounded-lg text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3.5 mr-1" /> Delete
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Password Reset */}
          {resetAdminId && (
            <div className="rounded-2xl border border-[var(--warning)] bg-[var(--warning)]/5 p-5 shadow-soft">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-[var(--warning)]">Reset Admin Password</h3>
                <Button variant="ghost" size="sm" onClick={() => setResetAdminId(null)}>
                  Cancel
                </Button>
              </div>
              <div className="flex items-center gap-3 mt-2">
                <Input
                  type="password"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="New password (min 6 chars)..."
                  className="h-10 border-[var(--warning)]/30 focus-visible:ring-[var(--warning)]/20"
                />
                <Button onClick={handleResetPassword} className="h-10 bg-[var(--warning)] hover:opacity-90 text-white rounded-xl shadow-sm">
                  Save Password
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Viewing Institute Details Modal */}
      {viewingInstitute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-soft animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Eye className="size-4 text-primary animate-pulse" />
                Institute Account Details
              </h3>
              <button
                onClick={() => setViewingInstitute(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary/40 hover:text-foreground transition"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40 text-xs">
                <span className="font-medium text-muted-foreground">Institute ID</span>
                <span className="col-span-2 font-mono text-foreground break-all select-all bg-secondary/50 px-2 py-0.5 rounded">{viewingInstitute.id}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40 text-xs">
                <span className="font-medium text-muted-foreground">Name</span>
                <span className="col-span-2 font-semibold text-foreground">{viewingInstitute.name}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40 text-xs">
                <span className="font-medium text-muted-foreground">Admin Email</span>
                <span className="col-span-2 text-foreground font-medium">{getAdmin(viewingInstitute.id)?.email || viewingInstitute.email || "—"}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40 text-xs">
                <span className="font-medium text-muted-foreground">Status</span>
                <span className="col-span-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    viewingInstitute.isActive ? "bg-success/20 text-success" : "bg-destructive/20 text-destructive"
                  }`}>
                    {viewingInstitute.isActive ? "Active" : "Inactive"}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40 text-xs">
                <span className="font-medium text-muted-foreground">Created At</span>
                <span className="col-span-2 text-muted-foreground">
                  {viewingInstitute.createdAt ? new Date(viewingInstitute.createdAt).toLocaleString() : "—"}
                </span>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground font-semibold">Allowed Streams ({
                  (() => {
                    try {
                      const streams = JSON.parse(viewingInstitute.streamAccess || "[]");
                      // Get unique categories
                      const cats = new Set<string>();
                      STREAM_CATEGORIES.forEach((cat) => {
                        if (cat.streams.some((s) => streams.includes(s.key))) {
                          cats.add(cat.name);
                        }
                      });
                      return Array.from(cats).join(", ") || "None";
                    } catch {
                      return "None";
                    }
                  })()
                })</span>
                <div className="max-h-48 overflow-y-auto p-3 rounded-xl bg-secondary/40 border border-border space-y-3">
                  {(() => {
                    try {
                      const streams: string[] = JSON.parse(viewingInstitute.streamAccess || "[]");
                      if (streams.length === 0) return <span className="text-[11px] text-muted-foreground italic">No streams enabled.</span>;

                      const categoryBadge: Record<string, string> = {
                        Inter: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50",
                        School: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50",
                        Engineering: "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/50",
                      };

                      return STREAM_CATEGORIES.map((cat) => {
                        const active = cat.streams.filter((s) => streams.includes(s.key));
                        if (active.length === 0) return null;
                        return (
                          <div key={cat.name}>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border mb-1.5 ${categoryBadge[cat.name] || "bg-secondary text-foreground border-border"}`}>
                              {cat.name}
                            </span>
                            <div className="flex flex-wrap gap-1.5 ml-1">
                              {active.map((s) => (
                                <span key={s.key} className="text-[10px] font-bold bg-primary/10 text-primary px-2.5 py-0.5 rounded-full border border-primary/15 shadow-sm">
                                  {STREAM_LABEL_MAP[s.key] || s.key}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      });
                    } catch {
                      return <span className="text-[11px] text-destructive italic">Failed to load streams list.</span>;
                    }
                  })()}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <Button onClick={() => setViewingInstitute(null)} className="h-9 px-5 bg-secondary hover:bg-secondary/80 text-foreground font-semibold rounded-xl">
                Close Details
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
