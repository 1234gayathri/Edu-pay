import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Plus, Upload, Filter, ChevronLeft, ChevronRight, Loader2, Sparkles, Trash2, Bell } from "lucide-react";
import { formatINR } from "@/lib/mockData";
import { useState, useEffect, useMemo } from "react";
import { AddStudentDialog } from "@/components/students/AddStudentDialog";
import { EditStudentDialog } from "@/components/students/EditStudentDialog";
import { BulkUploadDialog } from "@/components/students/BulkUploadDialog";
import { listStudentsFn, listCoursesFn, updateStudentFeeCategoryFn, deleteStudentFn, sendStudentReminderFn } from "@/lib/api/student.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/students")({
  head: () => ({ meta: [{ title: "Students — EduPay" }] }),
  component: StudentsPage,
});

function StudentsPage() {
  const { institute } = Route.useRouteContext() as { institute: { id: string; name: string } };
  const [q, setQ] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentList, setStudentList] = useState<any[]>([]);
  const [coursesFilterList, setCoursesFilterList] = useState<string[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("All courses");
  const [selectedCategory, setSelectedCategory] = useState("All categories");
  const [rowCategories, setRowCategories] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Derive all active fee categories dynamically from students list (standard categories + dynamic custom fee fields)
  const feeCategoriesList = useMemo(() => {
    const base = ["Tuition Fee", "Semester Fee", "Lab Fee"];
    const dynamicFees = studentList.flatMap(s =>
      (s.customFields || [])
        .filter((cf: any) => /fee/i.test(cf.label))
        .map((cf: any) => cf.label)
    );
    const storedCategories = studentList.map(s => s.feeCategory).filter(Boolean);
    
    const allFees = [...base, ...dynamicFees, ...storedCategories];
    const uniqueMap = new Map();
    for (const f of allFees) {
      const lower = f.toLowerCase();
      if (!uniqueMap.has(lower)) {
        uniqueMap.set(lower, f);
      }
    }
    return Array.from(uniqueMap.values());
  }, [studentList]);

  // Helper to get allowed categories for a specific student (based on non-zero/present custom fee fields)
  const getStudentCategories = (student: any) => {
    const categories = ["Total Fee"];
    
    // Add student's currently assigned fee category if it is valid
    if (student.feeCategory && student.feeCategory !== "Total Fee") {
      categories.push(student.feeCategory);
    }
    
    // Add custom fee fields that have a non-zero value
    (student.customFields || []).forEach((cf: any) => {
      if (cf.type === "number" && /fee/i.test(cf.label) && cf.value && Number(cf.value) > 0) {
        if (!categories.includes(cf.label)) {
          categories.push(cf.label);
        }
      }
    });
    
    return Array.from(new Set(categories));
  };

  // Helper to determine the active selected category for a student row
  const getActiveRowCategory = (student: any) => {
    const allowed = getStudentCategories(student);
    const rowSelected = rowCategories[student.id];
    
    if (rowSelected && allowed.includes(rowSelected)) {
      return rowSelected;
    }
    
    if (selectedCategory !== "All categories" && allowed.includes(selectedCategory)) {
      return selectedCategory;
    }
    
    return student.feeCategory && allowed.includes(student.feeCategory) 
      ? student.feeCategory 
      : "Total Fee";
  };

  // Helper to compute category-specific paid / total amounts dynamically
  const getCategoryFeeDetails = (student: any, category: string) => {
    if (category === "Total Fee" || category === "All categories") {
      return { paid: student.paid || 0, total: student.totalFee || 0 };
    }

    const customFee = (student.customFields || []).find(
      (cf: any) => cf.label.toLowerCase() === category.toLowerCase()
    );

    if (customFee) {
      const total = Number(customFee.value) || 0;
      const ratio = student.totalFee > 0 ? (student.paid || 0) / student.totalFee : 0;
      const paid = Math.min(total, Math.round(total * ratio));
      return { paid, total };
    }

    const otherFeesSum = (student.customFields || [])
      .filter((cf: any) => cf.type === "number" && /fee/i.test(cf.label) && cf.label.toLowerCase() !== category.toLowerCase())
      .reduce((sum: number, cf: any) => sum + (Number(cf.value) || 0), 0);
      
    const total = Math.max(0, (student.totalFee || 0) - otherFeesSum);
    const ratio = student.totalFee > 0 ? (student.paid || 0) / student.totalFee : 0;
    const paid = Math.min(total, Math.round(total * ratio));
    return { paid, total };
  };

  // Helper to calculate category-specific payment status
  const getCategoryStatus = (paid: number, total: number, overallStatus: string) => {
    if (total === 0) return "paid";
    if (paid >= total) return "paid";
    if (paid === 0) {
      return overallStatus === "overdue" ? "overdue" : "pending";
    }
    return "partial";
  };

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const [resStudents, resCourses] = await Promise.all([
        listStudentsFn({ data: { instituteId: institute.id } }),
        listCoursesFn({ data: { instituteId: institute.id } }),
      ]);
      
      if (resStudents.success && resStudents.students) {
        setStudentList(resStudents.students);
      } else {
        toast.error("Failed to load students: " + (resStudents.error || "Unknown error"));
      }

      if (resCourses.success && resCourses.courses) {
        setCoursesFilterList(resCourses.courses);
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStudent = async (studentId: string, studentName: string) => {
    if (
      !window.confirm(
        `Are you sure you want to delete ${studentName}? This will permanently delete their profile, custom field data, notifications, transactions, and login credentials.`
      )
    ) {
      return;
    }

    try {
      const res = await deleteStudentFn({ data: { studentId } });
      if (res.success) {
        toast.success(res.message || "Student deleted successfully!");
        fetchStudents();
      } else {
        toast.error(res.error || "Failed to delete student");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "An unexpected error occurred while deleting the student");
    }
  };

  const handleSendReminder = async (studentId: string, studentName: string) => {
    const toastId = toast.loading(`Sending fee notification to ${studentName}...`);
    try {
      const res = await sendStudentReminderFn({ data: { studentId } });
      if (res.success) {
        toast.success(res.message || `Notification sent to ${studentName} successfully!`, { id: toastId });
      } else {
        toast.error(res.error || "Failed to send notification", { id: toastId });
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to send notification", { id: toastId });
    }
  };

  useEffect(() => {
    fetchStudents();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("add") === "true") {
        setAddOpen(true);
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
      }
    }
  }, [institute.id]);

  const filtered = studentList.filter((s) => {
    const matchesSearch = [
      s.name,
      s.id,
      s.course || "",
      s.email,
      s.feeCategory || "",
      ...(s.customFields || []).map((cf: any) => cf.value || "")
    ].some((v) =>
      (v || "").toLowerCase().includes(q.toLowerCase())
    );
    const matchesCourse = selectedCourse === "All courses" || s.course === selectedCourse;
    const matchesCategory = selectedCategory === "All categories" || (s.feeCategory || "Tuition Fee") === selectedCategory;
    return matchesSearch && matchesCourse && matchesCategory;
  });

  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  return (
    <AppShell variant="admin" title="Students">
      <PageHeader
        title="Students"
        subtitle={loading ? "Loading students..." : `${studentList.length} student(s) enrolled.`}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => setBulkOpen(true)}>
              <Upload className="mr-1.5 size-4" /> Bulk Upload
            </Button>
            <Button
              onClick={() => setAddOpen(true)}
              className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90"
            >
              <Plus className="mr-1.5 size-4" /> Add Student
            </Button>
          </>
        }
      />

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
              placeholder="Search by name, ID, course, email, custom fields…"
              className="h-10 rounded-xl pl-9"
            />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl">
              <Filter className="mr-1.5 size-4" /> Filters
            </Button>
            <select
              value={selectedCourse}
              onChange={(e) => {
                setSelectedCourse(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-border bg-card px-3 text-sm cursor-pointer hover:border-primary/50 transition-colors focus-visible:outline-none"
            >
              <option>All courses</option>
              {coursesFilterList.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-border bg-card px-3 text-sm cursor-pointer hover:border-primary/50 transition-colors focus-visible:outline-none"
            >
              <option>All categories</option>
              {feeCategoriesList.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center p-12 text-muted-foreground">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="mt-2 text-sm">Loading student profiles...</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
              <Sparkles className="size-10 text-primary/40 mb-3" />
              <p className="font-semibold text-foreground">No students found</p>
              <p className="text-xs max-w-sm mt-1">
                {q || selectedCourse !== "All courses" ? "No students match your search criteria. Try a different query or filter." : "Start by adding a new student to your institute."}
              </p>
              {!q && selectedCourse === "All courses" && (
                <Button onClick={() => setAddOpen(true)} className="mt-4 h-9 rounded-xl bg-gradient-brand text-white shadow-pop">
                  <Plus className="mr-1.5 size-4" /> Add Student
                </Button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Fee Category</th>
                  <th className="px-5 py-3">Fee Period</th>
                  <th className="px-5 py-3">Parent</th>
                  <th className="px-5 py-3 text-right">Fee Paid</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((s) => (
                  <tr key={s.id} className="hover:bg-secondary/30">
                    <td className="px-5 py-3.5">
                      <Link
                        to="/admin/students/$id"
                        params={{ id: s.id }}
                        className="flex items-center gap-3"
                      >
                        <div className="grid size-9 place-items-center rounded-lg bg-gradient-brand text-[11px] font-bold text-white shadow-sm">
                          {s.name
                            .split(" ")
                            .map((n: string) => n[0])
                            .slice(0, 2)
                            .join("")}
                        </div>
                        <div>
                          <p className="font-medium text-foreground hover:text-primary transition-colors">
                            {s.name}
                          </p>
                          <p className="text-xs text-muted-foreground">{s.email}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground">
                      {s.id.substring(0, 8)}...
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-sm">{s.course || "N/A"}</p>
                      <p className="text-xs text-muted-foreground">{s.semester || "N/A"}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        value={getActiveRowCategory(s)}
                        onChange={async (e) => {
                          const newCat = e.target.value;
                          setRowCategories((prev) => ({ ...prev, [s.id]: newCat }));
                          if (newCat !== "Total Fee") {
                            try {
                              const res = await updateStudentFeeCategoryFn({
                                data: { studentId: s.id, feeCategory: newCat }
                              });
                              if (res.success) {
                                toast.success(`Fee category view updated to "${newCat}"`);
                                fetchStudents();
                              } else {
                                toast.error(res.error || "Failed to save category");
                              }
                            } catch (err: any) {
                              toast.error(err.message || "Failed to save category");
                            }
                          } else {
                            toast.success("Viewing overall total fee");
                          }
                        }}
                        className="h-8 rounded-lg border border-border bg-card px-2 text-xs cursor-pointer font-medium hover:border-primary/50 transition-colors focus-visible:outline-none"
                      >
                        {getStudentCategories(s).map((cat: string) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        {s.feePeriod || "Yearly"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-muted-foreground">
                      {s.parent || "—"}
                    </td>
                     <td className="px-5 py-3.5 text-right">
                      {(() => {
                        const activeCat = getActiveRowCategory(s);
                        const { paid, total } = getCategoryFeeDetails(s, activeCat);
                        return (
                          <>
                            <p className="font-semibold">{formatINR(paid)}</p>
                            <p className="text-xs text-muted-foreground">
                              of {formatINR(total)}
                            </p>
                          </>
                        );
                      })()}
                    </td>
                    <td className="px-5 py-3.5">
                      {(() => {
                        const activeCat = getActiveRowCategory(s);
                        const { paid, total } = getCategoryFeeDetails(s, activeCat);
                        const catStatus = getCategoryStatus(paid, total, s.status || "pending");
                        return <StatusBadge status={catStatus as any} />;
                      })()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg text-primary hover:bg-primary/5 cursor-pointer"
                          onClick={() => handleSendReminder(s.id, s.name)}
                          title={`Send notification to ${s.name}`}
                        >
                          <Bell className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 rounded-lg text-primary hover:text-primary hover:bg-primary/5 text-xs font-semibold px-2.5"
                          onClick={() => {
                            setSelectedStudentId(s.id);
                            setEditOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg text-[var(--destructive)] hover:bg-[var(--destructive)]/5 cursor-pointer"
                          onClick={() => handleDeleteStudent(s.id, s.name)}
                          title={`Delete ${s.name}`}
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

      <AddStudentDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        instituteId={institute.id}
        onStudentAdded={fetchStudents}
      />

      <EditStudentDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        studentId={selectedStudentId}
        instituteId={institute.id}
        onStudentUpdated={fetchStudents}
      />

      <BulkUploadDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        instituteId={institute.id}
        onUploadSuccess={fetchStudents}
      />
    </AppShell>
  );
}
