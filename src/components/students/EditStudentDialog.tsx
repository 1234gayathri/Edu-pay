import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Type, List, CalendarDays, Hash, CheckSquare, Sparkles, Pencil, Lock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { courses } from "@/lib/mockData";
import { getStudentDetailsFn, editStudentFn, listCustomFieldDefinitionsFn } from "@/lib/api/student.functions";
import { getInstituteSettingsFn } from "@/lib/api/institute.functions";

const STREAM_LABEL_MAP: Record<string, string> = {
  MPC: "MPC (Mathematics, Physics, Chemistry)",
  BiPC: "BiPC (Biology, Physics, Chemistry)",
  MEC: "MEC (Mathematics, Economics, Commerce)",
  CEC: "CEC (Civics, Economics, Commerce)",
  HEC: "HEC (History, Economics, Commerce)",
  CSE: "CSE (Computer Science & Engineering)",
  ECE: "ECE (Electronics & Communication Engineering)",
  EEE: "EEE (Electrical & Electronics Engineering)",
  Mechanical: "Mechanical Engineering",
  Civil: "Civil Engineering",
  Chemical: "Chemical Engineering",
};

const interStreams = ["MPC", "BiPC", "MEC", "CEC", "HEC"];
const engStreams = ["CSE", "ECE", "EEE", "Mechanical", "Civil", "Chemical"];
const schoolStreams = [
  "Nursery", "LKG", "UKG", 
  "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", 
  "Class 6", "Class 7", "Class 8", "Class 9", "Class 10"
];

type FieldType = "text" | "number" | "email" | "phone" | "date" | "dropdown" | "checkbox" | "radio" | "textarea" | "file";
type CustomField = { id: string; type: FieldType; label: string; required?: boolean; options?: string; applicableStreams?: string[]; dependsOn?: string; dependsOnValue?: string; };

const fieldTypes: { type: FieldType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { type: "text", label: "Text", icon: Type },
  { type: "number", label: "Number", icon: Hash },
  { type: "date", label: "Date", icon: CalendarDays },
  { type: "dropdown", label: "Dropdown", icon: List },
  { type: "checkbox", label: "Checkbox", icon: CheckSquare },
];

function parseOptions(optionsStr: string | undefined, label: string, allowedStreams: string[] = []): string[] {
  const getFallbackOptions = (lbl: string, streams: string[]): string[] => {
    const lowercaseLabel = lbl.toLowerCase();
    if (lowercaseLabel.includes("gender")) {
      return ["Male", "Female"];
    }
    if (/\b(course|branch|class|stream)\b/.test(lowercaseLabel)) {
      return streams;
    }
    return [];
  };

  if (!optionsStr) {
    return getFallbackOptions(label, allowedStreams);
  }
  
  const trimmed = optionsStr.trim();
  if (!trimmed || trimmed === "[]") {
    return getFallbackOptions(label, allowedStreams);
  }

  // Try parsing as JSON array
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      const clean = parsed.map(o => String(o).trim()).filter(Boolean);
      if (clean.length > 0) return clean;
    }
  } catch (e) {
    // Not valid JSON
  }

  // Parse as comma-separated
  const commaSplit = trimmed.split(",").map(o => o.trim()).filter(Boolean);
  const filtered = commaSplit.filter(o => o !== "[]" && o !== "");
  if (filtered.length > 0) return filtered;

  return getFallbackOptions(label, allowedStreams);
}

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
  const [customValues, setCustomValues] = useState<Record<string, string | boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [allowedStreams, setAllowedStreams] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [originalCourse, setOriginalCourse] = useState<string>("");
  const [instituteFields, setInstituteFields] = useState<CustomField[]>([]);
  const [categoryFields, setCategoryFields] = useState<Record<string, CustomField[]>>({
    Inter: [],
    School: [],
    Engineering: [],
  });

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    allowedStreams.forEach((s) => {
      if (interStreams.includes(s)) cats.add("Inter");
      if (engStreams.includes(s)) cats.add("Engineering");
      if (schoolStreams.includes(s)) cats.add("School");
    });
    return Array.from(cats);
  }, [allowedStreams]);

  const categorySpecificStreams = useMemo(() => {
    return allowedStreams.filter((s) => {
      if (selectedCategory === "Inter") return interStreams.includes(s);
      if (selectedCategory === "Engineering") return engStreams.includes(s);
      if (selectedCategory === "School") return schoolStreams.includes(s);
      return true;
    });
  }, [allowedStreams, selectedCategory]);

  // Derive all active fee categories dynamically
  const FEE_CATEGORIES = useMemo(() => {
    const base = ["Tuition Fee", "Semester Fee", "Lab Fee"];
    const allCustom = [...instituteFields, ...categoryFields.Inter, ...categoryFields.School, ...categoryFields.Engineering];
    const customFees = allCustom
      .filter((f) => /fee/i.test(f.label))
      .map((f) => f.label);
    
    const allFees = [...base, ...customFees, "Other..."];
    const uniqueMap = new Map();
    for (const f of allFees) {
      const lower = f.toLowerCase();
      if (!uniqueMap.has(lower)) {
        uniqueMap.set(lower, f);
      }
    }
    return Array.from(uniqueMap.values());
  }, [categoryFields, instituteFields]);

  // Fetch student details, allowed institute streams, and custom field definitions
  useEffect(() => {
    if (open && studentId && instituteId) {
      const fetchStudentAndStreams = async () => {
        setIsFetching(true);
        try {
          const [res, settingsRes, defInter, defSchool, defEng, defInst] = await Promise.all([
            getStudentDetailsFn({ data: { studentId } }),
            getInstituteSettingsFn({ data: { instituteId } }),
            listCustomFieldDefinitionsFn({ data: { instituteId: "stream_Inter" } }),
            listCustomFieldDefinitionsFn({ data: { instituteId: "stream_School" } }),
            listCustomFieldDefinitionsFn({ data: { instituteId: "stream_Engineering" } }),
            listCustomFieldDefinitionsFn({ data: { instituteId } }),
          ]);

          if (settingsRes.success && settingsRes.settings?.streamAccess) {
            try {
              const streams = JSON.parse(settingsRes.settings.streamAccess);
              if (Array.isArray(streams) && streams.length > 0) {
                setAllowedStreams(streams);
              }
            } catch (e) {
              console.error("Failed to parse streamAccess", e);
            }
          }

          const loadedCategories: Record<string, CustomField[]> = { Inter: [], School: [], Engineering: [] };

          const mapDef = (def: any, catName: string) => {
            if (def.success && def.definitions) {
              return def.definitions.map((d: any) => ({
                id: d.id,
                label: d.label,
                type: d.type as FieldType,
                required: !!d.required,
                options: d.options || "",
                applicableStreams: [catName],
                dependsOn: d.dependsOn || "",
                dependsOnValue: d.dependsOnValue || "",
              }));
            }
            return [];
          };

          loadedCategories.Inter = mapDef(defInter, "Inter");
          loadedCategories.School = mapDef(defSchool, "School");
          loadedCategories.Engineering = mapDef(defEng, "Engineering");

          setCategoryFields(loadedCategories);

          if (defInst.success && defInst.definitions) {
            setInstituteFields(
              defInst.definitions.map((d: any) => ({
                id: d.id,
                label: d.label,
                type: d.type as FieldType,
                required: !!d.required,
                options: d.options || "",
                applicableStreams: [],
                dependsOn: d.dependsOn || "",
                dependsOnValue: d.dependsOnValue || "",
              }))
            );
          } else {
            setInstituteFields([]);
          }

          if (res.success && res.student) {
            const s = res.student;
            const instFieldsMapped = defInst.success && defInst.definitions
              ? defInst.definitions.map((d: any) => ({
                  id: d.id,
                  label: d.label,
                  type: d.type as FieldType,
                  required: !!d.required,
                  options: d.options || "",
                  applicableStreams: [],
                  dependsOn: d.dependsOn || "",
                  dependsOnValue: d.dependsOnValue || "",
                }))
              : [];

            // Map custom values using definition label matching
            const mappedValues: Record<string, string | boolean> = {};
            const allCustomList = [
              ...instFieldsMapped,
              ...loadedCategories.Inter,
              ...loadedCategories.School,
              ...loadedCategories.Engineering
            ];
            if (s.customFields) {
              s.customFields.forEach((cf: any) => {
                const def = allCustomList.find((d) => d.label === cf.label);
                if (def) {
                  mappedValues[def.id] = def.type === "checkbox" ? cf.value === "true" || cf.value === true : cf.value;
                }
              });
            }

            // Fallback for core fields if they weren't saved in customFields
            const courseField = allCustomList.find((d) => /\b(course|branch|class|stream)\b/.test(d.label.toLowerCase()));
            if (courseField && !mappedValues[courseField.id]) mappedValues[courseField.id] = s.course || "";

            const nameField = allCustomList.find((d) => /\bname\b/.test(d.label.toLowerCase()));
            if (nameField && !mappedValues[nameField.id]) mappedValues[nameField.id] = s.name || "";

            const idField = allCustomList.find((d) => /\bid\b/.test(d.label.toLowerCase()));
            if (idField && !mappedValues[idField.id]) mappedValues[idField.id] = s.id || "";

            const phoneField = allCustomList.find((d) => /\b(phone|mobile)\b/.test(d.label.toLowerCase()));
            if (phoneField && !mappedValues[phoneField.id] && s.phone) mappedValues[phoneField.id] = s.phone || "";

            const emailField = allCustomList.find((d) => /\bemail\b/.test(d.label.toLowerCase()));
            if (emailField && !mappedValues[emailField.id] && s.email) mappedValues[emailField.id] = s.email || "";

            setCustomValues(mappedValues);
            setOriginalCourse(s.course || "");

            const initCat = (() => {
              if (interStreams.includes(s.course || "")) return "Inter";
              if (engStreams.includes(s.course || "")) return "Engineering";
              if (schoolStreams.includes(s.course || "")) return "School";
              return "";
            })();
            if (initCat) setSelectedCategory(initCat);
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
      fetchStudentAndStreams();
    }
  }, [open, studentId, instituteId, onOpenChange]);

  const visibleCustomFields = useMemo(() => {
    const category = selectedCategory;

    if (!category) return [];

    // Combine all loaded fields from all stream definitions
    const allFields = [
      ...(categoryFields.Inter || []),
      ...(categoryFields.School || []),
      ...(categoryFields.Engineering || [])
    ];

    // Filter fields that are applicable to the resolved category and deduplicate them by label
    const uniqueFieldsMap = new Map<string, CustomField>();
    
    // Add stream-based fields first
    for (const f of allFields) {
      if (f.applicableStreams && f.applicableStreams.includes(category)) {
        uniqueFieldsMap.set(f.label.trim().toLowerCase(), f);
      }
    }

    // Add institute-specific custom fields (take precedence / override by label)
    for (const f of instituteFields) {
      uniqueFieldsMap.set(f.label.trim().toLowerCase(), f);
    }

    const filtered = Array.from(uniqueFieldsMap.values());

    return filtered.filter(f => {
      if (!f.dependsOn) return true;
      const parentField = filtered.find(p => p.label.trim().toLowerCase() === f.dependsOn?.trim().toLowerCase());
      if (!parentField) return false;
      const parentValue = customValues[parentField.id];
      if (parentValue === undefined || parentValue === null || parentValue === "") return false;
      return String(parentValue).toLowerCase() === String(f.dependsOnValue || "").trim().toLowerCase();
    });
  }, [selectedCategory, categoryFields, instituteFields, customValues]);

  // Derive total fee: sum of all custom fields whose label contains "fee"
  const computedTotalFee = useMemo(() => {
    const feeValues = visibleCustomFields
      .filter((f) => /fee/i.test(f.label))
      .map((f) => {
        const val = String(customValues[f.id] ?? "").trim();
        if (!val) return 0;
        const num = Number(val);
        return isNaN(num) ? 0 : num;
      });
    return feeValues.reduce((sum, v) => sum + v, 0);
  }, [visibleCustomFields, customValues]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required custom fields (only for fields visible under selected stream)
    for (const f of visibleCustomFields) {
      if (f.required && !customValues[f.id]) {
        toast.error(`Field "${f.label}" is required`);
        return;
      }
    }

    const getFieldValue = (pattern: RegExp) => {
      const field = visibleCustomFields.find((f) => pattern.test(f.label.toLowerCase()));
      return field ? String(customValues[field.id] || "").trim() : "";
    };

    const dynamicName = getFieldValue(/\bname\b/);
    const dynamicEmail = getFieldValue(/\bemail\b/);
    const dynamicPhone = getFieldValue(/\b(phone|mobile)\b/);
    const dynamicParent = getFieldValue(/\b(parent|guardian)\b/);
    const dynamicPassword = getFieldValue(/\bpassword\b/);
    const dynamicCourse = getFieldValue(/\b(course|branch|class|stream)\b/);
    const dynamicId = getFieldValue(/\bid\b/);

    const finalName = dynamicName || "Student";
    const finalEmail = dynamicEmail || "student@institute.edu";
    const finalCourse = dynamicCourse || originalCourse || selectedCategory || "Other";

    if (dynamicPassword && dynamicPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setIsLoading(true);
    try {
      // Build custom fields array for the server
      const customFieldsPayload = visibleCustomFields.map((f) => ({
        label: f.label,
        type: f.type,
        value: String(customValues[f.id] ?? ""),
      }));

      const response = await editStudentFn({
        data: {
          id: studentId,
          newId: dynamicId || undefined,
          name: finalName,
          email: finalEmail,
          phone: dynamicPhone || undefined,
          parent: dynamicParent || undefined,
          course: finalCourse,
          semester: "Sem 1",
          feeCategory: "Tuition Fee",
          feePeriod: "Yearly",
          totalFee: computedTotalFee,
          password: dynamicPassword || undefined,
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
            {availableCategories.length > 1 && (
              <div className="mb-2">
                <Labeled label="Form Category">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                  >
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Labeled>
              </div>
            )}

            {visibleCustomFields.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-xs text-muted-foreground">
                No form fields configured for this category.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleCustomFields.map((f) => {
                  const isWide = f.type === "textarea";
                  return (
                    <div key={f.id} className={isWide ? "md:col-span-2" : ""}>
                      <Labeled label={`${f.label} ${f.required ? '*' : ''}`}>
                        {f.type === "text" && (
                          <Input className="h-10 rounded-lg shadow-sm" value={(customValues[f.id] as string) ?? ""} onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))} />
                        )}
                        {f.type === "email" && (
                          <Input type="email" className="h-10 rounded-lg shadow-sm" value={(customValues[f.id] as string) ?? ""} onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))} />
                        )}
                        {f.type === "phone" && (
                          <Input
                            type="tel"
                            maxLength={10}
                            className="h-10 rounded-lg shadow-sm"
                            value={(customValues[f.id] as string) ?? ""}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/\D/g, "").substring(0, 10);
                              setCustomValues((v) => ({ ...v, [f.id]: cleaned }));
                            }}
                          />
                        )}
                        {f.type === "number" && (
                          <Input type="number" className="h-10 rounded-lg shadow-sm" value={(customValues[f.id] as string) ?? ""} onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))} />
                        )}
                        {f.type === "date" && (
                          <Input type="date" className="h-10 rounded-lg shadow-sm" value={(customValues[f.id] as string) ?? ""} onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))} />
                        )}
                        {f.type === "dropdown" && (
                          <select
                            className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all shadow-sm"
                            value={(customValues[f.id] as string) ?? ""}
                            onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))}
                          >
                            <option value="">Select…</option>
                            {parseOptions(f.options, f.label, categorySpecificStreams).map((o) => (
                              <option key={o} value={o}>{o}</option>
                            ))}
                          </select>
                        )}
                        {f.type === "checkbox" && (
                          <label className="flex items-center gap-2 text-sm mt-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={!!customValues[f.id]}
                              onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.checked }))}
                              className="accent-[var(--primary)] size-4 rounded border-border"
                            />
                            Yes
                          </label>
                        )}
                        {f.type === "radio" && (
                          <div className="flex flex-wrap gap-4 mt-2">
                            {parseOptions(f.options, f.label, categorySpecificStreams).map((o) => (
                              <label key={o} className="flex items-center gap-2 text-sm cursor-pointer select-none">
                                <input
                                  type="radio"
                                  name={f.id}
                                  value={o}
                                  checked={customValues[f.id] === o}
                                  onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))}
                                  className="accent-[var(--primary)] size-4"
                                />
                                <span>{o}</span>
                              </label>
                            ))}
                          </div>
                        )}
                        {f.type === "textarea" && (
                          <textarea
                            className="w-full min-h-[80px] rounded-lg border border-border bg-card p-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-y shadow-sm"
                            value={(customValues[f.id] as string) ?? ""}
                            onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.value }))}
                          />
                        )}
                        {f.type === "file" && (
                          <Input
                            type="file"
                            className="h-10 rounded-lg pt-1.5 cursor-pointer file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
                            onChange={(e) => setCustomValues((v) => ({ ...v, [f.id]: e.target.files?.[0]?.name || "" }))}
                          />
                        )}
                      </Labeled>
                    </div>
                  );
                })}

                <div className="md:col-span-2 mt-2 border-t border-border pt-4">
                  <Labeled label="Total Fee (₹) — auto-calculated">
                    <Input type="number" value={computedTotalFee} readOnly className="h-10 rounded-lg bg-muted/50 cursor-not-allowed font-semibold text-lg" placeholder="0" />
                  </Labeled>
                </div>
              </div>
            )}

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
