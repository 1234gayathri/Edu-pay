import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReceiptCard } from "@/components/receipts/ReceiptCard";
import { Search, Banknote, Smartphone, CreditCard, Landmark, CheckCircle2, Loader2 } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { formatINR } from "@/lib/mockData";
import { toast } from "sonner";
import { listStudentsFn, getStudentDetailsFn } from "@/lib/api/student.functions";
import { getInstituteSettingsFn } from "@/lib/api/institute.functions";
import { recordPaymentFn } from "@/lib/api/payments.functions";

export const Route = createFileRoute("/admin/collect")({
  head: () => ({ meta: [{ title: "Collect Payment — EduPay" }] }),
  component: CollectPage,
});

const MODES = [
  { key: "Cash", icon: Banknote },
  { key: "UPI", icon: Smartphone },
  { key: "Card", icon: CreditCard },
  { key: "Net Banking", icon: Landmark },
];

function CollectPage() {
  const { institute } = Route.useRouteContext() as { institute: { id: string; name: string } };
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [amount, setAmount] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [discountPercent, setDiscountPercent] = useState("");
  const [mode, setMode] = useState("UPI");
  const [feeCategory, setFeeCategory] = useState("Total Fee");

  const feeOptions = useMemo(() => {
    if (!selectedStudent) return ["Total Fee"];
    const options = new Set<string>();
    
    options.add("Total Fee");

    let hasCustomFees = false;
    if (selectedStudent.customFields && Array.isArray(selectedStudent.customFields)) {
      selectedStudent.customFields.forEach((cf: any) => {
        if (cf.type === "number" && /fee/i.test(cf.label) && Number(cf.value) > 0) {
          options.add(cf.label);
          hasCustomFees = true;
        }
      });
    }

    if (!hasCustomFees && selectedStudent.feeCategory) {
      options.add(selectedStudent.feeCategory);
    }

    return Array.from(options);
  }, [selectedStudent]);

  useEffect(() => {
    if (selectedStudent) {
      if (feeOptions.includes(selectedStudent.feeCategory)) {
        setFeeCategory(selectedStudent.feeCategory);
      } else if (feeOptions.length > 0) {
        setFeeCategory(feeOptions[0]);
      } else {
        setFeeCategory("Total Fee");
      }
    }
  }, [selectedStudent, feeOptions]);
  const [success, setSuccess] = useState(false);
  const [generatedReceiptNo, setGeneratedReceiptNo] = useState("");
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [resStudents, resSettings] = await Promise.all([
        listStudentsFn({ data: { instituteId: institute.id } }),
        getInstituteSettingsFn({ data: { instituteId: institute.id } }),
      ]);

      if (resStudents.success && Array.isArray(resStudents.students) && resStudents.students.length > 0) {
        const firstStudent = resStudents.students[0];
        setStudentsList(resStudents.students);
        setSelectedStudent(firstStudent);
        setSearchQuery(firstStudent.name ?? "");
        const totalFee = firstStudent.totalFee ?? 0;
        const paid = firstStudent.paid ?? 0;
        setAmount(String(totalFee - paid));
      }

      if (resSettings.success && resSettings.settings) {
        setSettings(resSettings.settings);
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [institute.id]);

  const suggestions = searchQuery.trim() === ""
    ? studentsList
    : studentsList.filter((s) =>
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.id.toLowerCase().includes(searchQuery.toLowerCase())
      );

  const balance = selectedStudent ? selectedStudent.totalFee - selectedStudent.paid : 0;

  const handleConfirmPayment = async () => {
    if (!selectedStudent) {
      toast.error("Please select a student first.");
      return;
    }

    const payAmount = Number(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      toast.error("Please enter a valid payment amount.");
      return;
    }

    try {
      const res = await recordPaymentFn({
        data: {
          studentId: selectedStudent.id,
          amount: payAmount,
          discount: Number(discount) || 0,
          discountPercent: Number(discountPercent) || 0,
          mode: mode as any,
          category: feeCategory,
          instituteId: institute.id,
        },
      });

      if (res.success && res.transactionId) {
        setGeneratedReceiptNo(res.transactionId.replace("TRX", "REC"));
        setSuccess(true);
        toast.success(`Payment of ${formatINR(payAmount)} recorded successfully!`);

        // Refresh student details
        const updatedDetails = await getStudentDetailsFn({
          data: { studentId: selectedStudent.id },
        });
        if (updatedDetails.success && updatedDetails.student) {
          setSelectedStudent(updatedDetails.student);
          // Refresh list to update future searches
          const listRes = await listStudentsFn({ data: { instituteId: institute.id } });
          if (listRes.success && listRes.students) {
            setStudentsList(listRes.students);
          }
        }
      } else {
        toast.error("Failed to record payment: " + (res.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to record payment");
    }
  };

  // Predict next receipt number if not yet generated
  const previewReceiptNo = generatedReceiptNo
    ? generatedReceiptNo
    : settings
      ? `${settings.receiptPrefix || "REC-2026-"}${String(settings.startingNumber || 824).padStart(5, "0")}`
      : "REC-2026-00824";

  if (loading) {
    return (
      <AppShell variant="admin" title="Collect Payment">
        <PageHeader
          title="Collect Payment"
          subtitle="Loading payment context..."
        />
        <div className="mt-12 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading student directories & settings...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell variant="admin" title="Collect Payment">
      <PageHeader
        title="Collect Payment"
        subtitle="Record an in-person or online fee payment and generate a digital receipt instantly."
      />

      {showDropdown && (
        <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setShowDropdown(false)} />
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Student search */}
          <div className="relative rounded-2xl border border-border bg-card p-6 shadow-soft z-50">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Student</p>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowDropdown(true);
                  if (e.target.value === "") {
                    setSelectedStudent(null);
                  }
                }}
                className="h-12 rounded-xl pl-9"
                placeholder="Search by ID or name..."
              />
              {showDropdown && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-card animate-in fade-in duration-150">
                  {suggestions.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSelectedStudent(s);
                        setSearchQuery(s.name);
                        setShowDropdown(false);
                        setAmount(String(s.totalFee - s.paid));
                        setSuccess(false);
                        setGeneratedReceiptNo("");
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-accent transition-colors"
                    >
                      <div className="grid size-8 place-items-center rounded-lg bg-gradient-brand text-xs font-bold text-white">
                        {s.name.split(" ").map((n: string) => n[0]).slice(0, 2).join("")}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{s.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{s.id} · {s.course}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-[var(--destructive)]">
                          {formatINR(s.totalFee - s.paid)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedStudent ? (
              <div className="mt-4 flex items-center gap-4 rounded-xl bg-secondary/60 p-4">
                <div className="grid size-12 place-items-center rounded-xl bg-gradient-brand text-sm font-bold text-white">
                  {selectedStudent.name.split(" ").map((n: string) => n[0]).slice(0, 2).join("")}
                </div>
                <div className="flex-1">
                  <p className="font-semibold">{selectedStudent.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedStudent.course} · {selectedStudent.semester} · {selectedStudent.id}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Outstanding</p>
                  <p className="text-lg font-bold text-[var(--destructive)]">
                    {formatINR(selectedStudent.totalFee - selectedStudent.paid)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                Please search and select a student to record a payment.
              </div>
            )}
          </div>

          {/* Amount + mode */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Amount</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="text-3xl font-bold text-muted-foreground">₹</span>
              <input
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setSuccess(false);
                  setGeneratedReceiptNo("");
                }}
                className="w-full bg-transparent text-3xl font-bold tracking-tight outline-none"
              />
            </div>
            
            <div className="mt-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Discount (Optional)</p>
              <div className="mt-2 flex items-center gap-4">
                <div className="flex flex-1 items-center gap-2 border-b border-border pb-1">
                  <input
                    type="number"
                    value={discountPercent}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      setDiscountPercent(e.target.value);
                      if (selectedStudent && pct >= 0 && pct <= 100) {
                        const calculated = Math.round((selectedStudent.totalFee * pct) / 100);
                        setDiscount(String(calculated));
                        
                        // Auto-adjust the amount to pay
                        const currentBalance = selectedStudent.totalFee - selectedStudent.paid;
                        setAmount(String(Math.max(0, currentBalance - calculated)));
                      } else {
                        setDiscount("0");
                        if (selectedStudent) {
                          setAmount(String(Math.max(0, selectedStudent.totalFee - selectedStudent.paid)));
                        }
                      }
                      setSuccess(false);
                    }}
                    className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50 text-right"
                    placeholder="0"
                    min="0"
                    max="100"
                  />
                  <span className="text-sm text-muted-foreground font-bold">%</span>
                </div>
                <div className="text-muted-foreground">=</div>
                <div className="flex flex-1 items-center gap-2 border-b border-border pb-1">
                  <span className="text-sm text-muted-foreground">₹</span>
                  <input
                    type="number"
                    value={discount}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDiscount(val);
                      setDiscountPercent(""); // Clear percent if manually overridden
                      
                      if (selectedStudent) {
                        const currentBalance = selectedStudent.totalFee - selectedStudent.paid;
                        const discVal = Number(val) || 0;
                        setAmount(String(Math.max(0, currentBalance - discVal)));
                      }
                      setSuccess(false);
                    }}
                    className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {[10000, 25000, 45000, 75000].map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    setAmount(String(v));
                    setSuccess(false);
                    setGeneratedReceiptNo("");
                  }}
                  className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium hover:border-primary/30"
                >
                  {formatINR(v)}
                </button>
              ))}
            </div>

            <p className="mt-6 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Fee Category</p>
            <div className="mt-2">
              <select
                value={feeCategory}
                onChange={(e) => {
                  setFeeCategory(e.target.value);
                  setSuccess(false);
                  setGeneratedReceiptNo("");
                }}
                className="w-full rounded-xl border border-border bg-card p-4 text-sm font-semibold outline-none transition-all focus:border-primary/50 focus:ring-2 focus:ring-primary/20 hover:border-primary/30"
              >
                {feeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <p className="mt-6 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Payment Mode</p>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {MODES.map((m) => (
                <button
                  key={m.key}
                  onClick={() => {
                    setMode(m.key);
                    setSuccess(false);
                    setGeneratedReceiptNo("");
                  }}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${
                    mode === m.key ? "border-primary bg-primary/5 shadow-pop" : "border-border bg-card hover:border-primary/30"
                  }`}
                >
                  <m.icon className={mode === m.key ? "size-5 text-primary" : "size-5 text-muted-foreground"} />
                  <span className="text-sm font-semibold">{m.key}</span>
                </button>
              ))}
            </div>

            <Button
              onClick={handleConfirmPayment}
              className="mt-6 h-12 w-full rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90"
            >
              {success ? (
                <>
                  <CheckCircle2 className="mr-2 size-5" /> Receipt generated
                </>
              ) : (
                "Confirm & Generate Receipt"
              )}
            </Button>
          </div>
        </div>

        {/* Receipt preview */}
        <div className="space-y-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Live Receipt Preview</p>
          <ReceiptCard
            receiptNo={previewReceiptNo}
            studentName={selectedStudent ? selectedStudent.name : "Select Student"}
            studentId={selectedStudent ? selectedStudent.id : "STU-00000"}
            course={selectedStudent ? selectedStudent.course || "General" : "Course"}
            category={`${feeCategory} · ${
              selectedStudent ? selectedStudent.semester || "Sem I" : "Sem I"
            }`}
            amount={Number(amount) || 0}
            discount={Number(discount) || 0}
            originalAmount={selectedStudent ? selectedStudent.totalFee : 0}
            discountPercent={Number(discountPercent) || 0}
            balance={Math.max(0, balance - (success ? 0 : (Number(amount) || 0) + (Number(discount) || 0)))}
            date={new Date().toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            mode={mode}
            instituteSettings={settings}
          />
        </div>
      </div>
    </AppShell>
  );
}
