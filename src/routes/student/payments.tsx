import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/mockData";
import { useState, useEffect } from "react";
import { getCurrentStudentFn } from "@/lib/api/student.functions";
import { toast } from "sonner";
import { Loader2, AlertCircle, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendNotificationFn } from "@/lib/api/notification.functions";

export const Route = createFileRoute("/student/payments")({
  head: () => ({ meta: [{ title: "My Payments — EduPay" }] }),
  component: StudentPaymentsPage,
});

function StudentPaymentsPage() {
  const [student, setStudent] = useState<any>(null);
  const [txList, setTxList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Offline reporting form state
  const [reportCat, setReportCat] = useState("Tuition Fee");
  const [reportAmt, setReportAmt] = useState("");
  const [reportMode, setReportMode] = useState<"Cash" | "UPI" | "Card" | "Net Banking">("UPI");
  const [reportRef, setReportRef] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    const loadPayments = async () => {
      try {
        const res = await getCurrentStudentFn();
        if (res.success && res.student) {
          setStudent(res.student);
          setTxList(res.transactions || []);
        } else {
          toast.error(res.error || "Failed to load payment details");
        }
      } catch (err: any) {
        console.error(err);
        toast.error(err.message || "Failed to load payment details");
      } finally {
        setLoading(false);
      }
    };
    loadPayments();
  }, []);

  // Derive all active student fee categories
  const studentCategories = (() => {
    if (!student) return ["Tuition Fee"];
    const base = ["Tuition Fee", "Semester Fee", "Lab Fee"];
    (student.customFields || []).forEach((cf: any) => {
      if (/fee/i.test(cf.label)) {
        base.push(cf.label);
      }
    });
    if (student.feeCategory) {
      base.push(student.feeCategory);
    }
    const uniqueMap = new Map();
    for (const f of base) {
      const lower = f.toLowerCase();
      if (!uniqueMap.has(lower)) {
        uniqueMap.set(lower, f);
      }
    }
    return Array.from(uniqueMap.values());
  })();

  // Set default form category once categories are loaded
  useEffect(() => {
    if (studentCategories.length > 0) {
      setReportCat(studentCategories[0]);
    }
  }, [student]);

  const balance = Math.max(0, student?.totalFee - (student?.paid || 0));

  // Handle Offline Payment Notification Submission
  const handleReportPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportAmt || Number(reportAmt) <= 0) {
      toast.error("Please enter a valid amount paid");
      return;
    }

    setSubmittingReport(true);
    try {
      const res = await sendNotificationFn({
        data: {
          instituteId: student.instituteId,
          studentId: student.id,
          type: "payment_confirmation",
          title: `Offline Payment Verification Request`,
          message: `${student.name} (ID: ${student.id}) has reported a payment of ₹${Number(reportAmt).toLocaleString("en-IN")} for "${reportCat}" via ${reportMode}. Remarks/Ref: ${reportRef || "None"}. Please verify and generate receipt.`,
          sentBy: "student",
        }
      });

      if (res.success) {
        toast.success("Message sent to the administrator successfully!");
        setReportAmt("");
        setReportRef("");
      } else {
        toast.error(res.error || "Failed to notify the administrator");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to notify the administrator");
    } finally {
      setSubmittingReport(false);
    }
  };

  // Derive complete payment history including completed transactions and pending dues
  const completeHistory = (() => {
    if (!student) return [];
    // Start with completed transactions
    const historyList = txList.map((t) => ({
      id: t.id,
      category: t.category,
      mode: t.mode,
      amount: t.amount,
      status: t.status.toLowerCase(),
    }));

    // If there is outstanding balance, add pending fee categories
    if (balance > 0) {
      // For each category, compute how much is paid vs total
      studentCategories.forEach((cat) => {
        let total = 0;
        if (cat.toLowerCase() === (student.feeCategory || "").toLowerCase()) {
          // If it is the student's primary category, it gets the base fee (minus other custom fees)
          const otherFeesSum = (student.customFields || [])
            .filter((cf: any) => cf.type === "number" && /fee/i.test(cf.label) && cf.label.toLowerCase() !== cat.toLowerCase())
            .reduce((sum: number, cf: any) => sum + (Number(cf.value) || 0), 0);
          total = Math.max(0, (student.totalFee || 0) - otherFeesSum);
        } else {
          // If it is a custom fee field
          const customFee = (student.customFields || []).find(
            (cf: any) => cf.label.toLowerCase() === cat.toLowerCase()
          );
          if (customFee) {
            total = Number(customFee.value) || 0;
          }
        }

        if (total > 0) {
          // Sum up what was already paid for this category from completed transactions
          const paidForCategory = txList
            .filter((t) => t.category.toLowerCase() === cat.toLowerCase() && t.status.toLowerCase() === "completed")
            .reduce((sum, t) => sum + t.amount, 0);

          const remaining = Math.max(0, total - paidForCategory);
          if (remaining > 0) {
            historyList.push({
              id: "—",
              category: cat,
              mode: "—",
              amount: remaining,
              status: "pending",
            });
          }
        }
      });
    }

    return historyList;
  })();

  if (loading) {
    return (
      <AppShell variant="student" title="My Payments">
        <div className="flex min-h-[60vh] flex-col items-center justify-center text-muted-foreground">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="mt-2 text-sm font-medium">Loading payment details...</p>
        </div>
      </AppShell>
    );
  }

  if (!student) {
    return (
      <AppShell variant="student" title="My Payments">
        <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
          <AlertCircle className="size-10 text-[var(--destructive)] mb-3" />
          <p className="text-lg font-bold text-foreground">Payment profile not found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Could not resolve student payment details. Please contact support.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell variant="student" title="My Payments">
      <PageHeader title="My Payments" subtitle="All your fee payments in one place." />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column containing Outstanding Balance & Offline Reporting Form */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-gradient-brand p-6 text-white shadow-pop">
            <p className="text-xs uppercase tracking-widest text-white/70">Outstanding balance</p>
            <p className="mt-2 text-4xl font-bold">{formatINR(balance)}</p>

          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft space-y-4">
            <div>
              <h3 className="font-semibold text-foreground text-sm">Report Offline Payment</h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Made a payment? Message the administrator to verify and generate your digital receipt.
              </p>
            </div>
            <form onSubmit={handleReportPayment} className="space-y-3.5">
              <div className="space-y-1">
                <Label htmlFor="category" className="text-xs font-semibold">Fee Category</Label>
                <select
                  id="category"
                  value={reportCat}
                  onChange={(e) => setReportCat(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs focus:ring-1 focus:ring-primary outline-none cursor-pointer"
                >
                  {studentCategories.map((c: string) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              
              <div className="space-y-1">
                <Label htmlFor="amount" className="text-xs font-semibold">Amount Paid (₹)</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="e.g. 1000"
                  value={reportAmt}
                  onChange={(e) => setReportAmt(e.target.value)}
                  className="h-9 rounded-lg text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="mode" className="text-xs font-semibold">Payment Mode</Label>
                <select
                  id="mode"
                  value={reportMode}
                  onChange={(e) => setReportMode(e.target.value as any)}
                  className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs focus:ring-1 focus:ring-primary outline-none cursor-pointer"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Net Banking">Net Banking</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="ref" className="text-xs font-semibold">Reference / Remarks</Label>
                <Input
                  id="ref"
                  type="text"
                  placeholder="e.g. Ref No, remarks"
                  value={reportRef}
                  onChange={(e) => setReportRef(e.target.value)}
                  className="h-9 rounded-lg text-xs"
                />
              </div>

              <Button
                type="submit"
                disabled={submittingReport}
                className="w-full h-9 rounded-xl bg-gradient-brand text-white text-xs font-semibold shadow-pop hover:opacity-90 disabled:opacity-75"
              >
                {submittingReport ? "Sending request..." : "Notify Administrator"}
              </Button>
            </form>
          </div>
        </div>

        {/* Right Column containing complete payment history list */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card shadow-soft">
          <div className="border-b border-border p-5"><h3 className="font-semibold">Payment History</h3></div>
          <div className="overflow-x-auto">
            {completeHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground text-center">
                <Sparkles className="size-8 text-primary/40 mb-3 animate-pulse" />
                <p className="font-semibold text-foreground text-sm">No payments yet</p>
                <p className="text-xs max-w-xs mt-1">
                  Once your payments are recorded by the administration, your complete history will show up here.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr className="border-b border-border bg-secondary/40">
                    <th className="px-5 py-3">Receipt</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Mode</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {completeHistory.map((t, idx) => (
                    <tr key={t.id === "—" ? `pending-${idx}` : t.id} className="hover:bg-secondary/30">
                      <td className="px-5 py-3 font-mono text-xs">{t.id}</td>
                      <td className="px-5 py-3">{t.category}</td>
                      <td className="px-5 py-3 text-muted-foreground">{t.mode}</td>
                      <td className="px-5 py-3 text-right font-semibold">{formatINR(t.amount)}</td>
                      <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
