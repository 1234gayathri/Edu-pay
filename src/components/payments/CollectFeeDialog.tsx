import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Banknote, Smartphone, CreditCard, Landmark } from "lucide-react";
import { recordPaymentFn } from "@/lib/api/payments.functions";
import { getInstituteSettingsFn } from "@/lib/api/institute.functions";
import { toast } from "sonner";
import { formatINR } from "@/lib/mockData";
import { ReceiptCard } from "@/components/receipts/ReceiptCard";

const MODES = [
  { key: "Cash", icon: Banknote },
  { key: "UPI", icon: Smartphone },
  { key: "Card", icon: CreditCard },
  { key: "Net Banking", icon: Landmark },
];

export function CollectFeeDialog({
  student,
  instituteId,
  onClose,
  onSuccess,
}: {
  student: any;
  instituteId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState(String(student.balance));
  const [discount, setDiscount] = useState("0");
  const [discountPercent, setDiscountPercent] = useState("");
  const [mode, setMode] = useState("UPI");
  const [feeCategory, setFeeCategory] = useState("Total Hostel Fee");

  const feeOptions = useMemo(() => {
    const options = new Set<string>();
    options.add("Total Hostel Fee");
    if (student.customFields && Array.isArray(student.customFields)) {
      student.customFields.forEach((cf: any) => {
        if (cf.type === "number" && cf.label.toLowerCase().includes("hostel") && cf.label.toLowerCase().includes("fee") && Number(cf.value) > 0) {
          options.add(cf.label);
        }
      });
    }
    return Array.from(options);
  }, [student]);
  const [success, setSuccess] = useState(false);
  const [generatedReceiptNo, setGeneratedReceiptNo] = useState("");
  const [settings, setSettings] = useState<any>(null);

  useEffect(() => {
    getInstituteSettingsFn({ data: { instituteId } }).then((res) => {
      if (res.success) setSettings(res.settings);
    });
  }, [instituteId]);

  const handleConfirmPayment = async () => {
    const payAmount = Number(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      toast.error("Please enter a valid payment amount.");
      return;
    }

    try {
      const res = await recordPaymentFn({
        data: {
          studentId: student.id,
          amount: payAmount,
          discount: Number(discount) || 0,
          discountPercent: Number(discountPercent) || 0,
          mode: mode as any,
          category: feeCategory,
          instituteId,
        },
      });

      if (res.success && res.transactionId) {
        setGeneratedReceiptNo(res.transactionId.replace("TRX", "REC"));
        setSuccess(true);
        toast.success(`Payment of ${formatINR(payAmount)} recorded successfully!`);
        setTimeout(() => {
          onSuccess();
        }, 2500); // close after a moment to show receipt
      } else {
        toast.error("Failed to record payment: " + (res.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to record payment");
    }
  };

  const previewReceiptNo = generatedReceiptNo
    ? generatedReceiptNo
    : settings
      ? `${settings.receiptPrefix || "REC-2026-"}${String(settings.startingNumber || 824).padStart(5, "0")}`
      : "REC-2026-00824";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-background border-border">
        <div className="grid grid-cols-1 md:grid-cols-2 h-full">
          {/* Left side: Payment Form */}
          <div className="p-6 overflow-y-auto max-h-[85vh]">
            <DialogHeader>
              <DialogTitle className="text-xl">Collect Hostel Fee</DialogTitle>
            </DialogHeader>

            <div className="mt-6 space-y-6">
              <div className="rounded-xl bg-secondary/60 p-4">
                <p className="font-semibold">{student.name}</p>
                <p className="text-xs text-muted-foreground">{student.id} · {student.course}</p>
                <div className="mt-2 flex justify-between items-center pt-2 border-t border-border/50">
                  <span className="text-xs text-muted-foreground">Pending Balance</span>
                  <span className="font-bold text-[var(--destructive)]">{formatINR(student.balance)}</span>
                </div>
              </div>

              <div>
                <Label>Payment Amount</Label>
                <div className="mt-2 flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
                  <span className="text-2xl font-bold text-muted-foreground">₹</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-transparent text-2xl font-bold tracking-tight outline-none"
                    disabled={success}
                  />
                </div>
                
                <div className="mt-4">
                  <Label>Discount (Optional)</Label>
                  <div className="mt-2 flex items-center gap-4">
                    <div className="flex flex-1 items-center gap-2 border-b border-border pb-1">
                      <input
                        type="number"
                        value={discountPercent}
                        onChange={(e) => {
                          const pct = Number(e.target.value);
                          setDiscountPercent(e.target.value);
                          if (student && pct >= 0 && pct <= 100) {
                            const calculated = Math.round((student.totalHostelFee * pct) / 100);
                            setDiscount(String(calculated));
                            const currentBalance = student.totalHostelFee - student.paidHostelFee;
                            setAmount(String(Math.max(0, currentBalance - calculated)));
                          } else {
                            setDiscount("0");
                            if (student) {
                              setAmount(String(Math.max(0, student.totalHostelFee - student.paidHostelFee)));
                            }
                          }
                        }}
                        disabled={success}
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
                          setDiscountPercent(""); 
                          if (student) {
                            const currentBalance = student.totalHostelFee - student.paidHostelFee;
                            const discVal = Number(val) || 0;
                            setAmount(String(Math.max(0, currentBalance - discVal)));
                          }
                        }}
                        disabled={success}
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
                      onClick={() => setAmount(String(v))}
                      disabled={success}
                      className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium hover:border-primary/30 disabled:opacity-50"
                    >
                      {formatINR(v)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label>Fee Category</Label>
                <div className="mt-2">
                  <select
                    value={feeCategory}
                    onChange={(e) => setFeeCategory(e.target.value)}
                    disabled={success}
                    className="w-full rounded-xl border border-border bg-card p-4 text-sm font-semibold outline-none transition-all focus:border-primary/50 focus:ring-2 focus:ring-primary/20 hover:border-primary/30 disabled:opacity-50"
                  >
                    {feeOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <Label>Payment Mode</Label>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {MODES.map((m) => (
                    <button
                      key={m.key}
                      onClick={() => setMode(m.key)}
                      disabled={success}
                      className={`flex flex-col items-center justify-center gap-2 rounded-xl border py-3 text-center transition-all ${
                        mode === m.key ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card hover:border-primary/30"
                      } ${success ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <m.icon className={mode === m.key ? "size-5 text-primary" : "size-5 text-muted-foreground"} />
                      <span className="text-xs font-semibold">{m.key}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <Button
                  onClick={handleConfirmPayment}
                  disabled={success || Number(amount) <= 0}
                  className="h-12 w-full rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90"
                >
                  {success ? (
                    <>
                      <CheckCircle2 className="mr-2 size-5" /> Payment Recorded
                    </>
                  ) : (
                    "Confirm Payment"
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* Right side: Live Receipt Preview */}
          <div className="bg-secondary/30 p-6 border-l border-border flex flex-col items-center justify-center overflow-y-auto max-h-[85vh]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-4 w-full max-w-[340px]">Live Receipt Preview</p>
            <div className="w-full max-w-[340px] shadow-2xl rounded-2xl">
              <ReceiptCard
                receiptNo={previewReceiptNo}
                studentName={student.name}
                studentId={student.id}
                course={student.course || "General"}
                category={feeCategory}
                amount={Number(amount) || 0}
                discount={Number(discount) || 0}
                originalAmount={student.totalHostelFee}
                discountPercent={Number(discountPercent) || 0}
                balance={Math.max(0, student.balance - (success ? 0 : (Number(amount) || 0) + (Number(discount) || 0)))}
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
