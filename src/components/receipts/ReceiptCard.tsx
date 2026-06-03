import { formatINR } from "@/lib/mockData";
import { GraduationCap } from "lucide-react";

export function ReceiptCard({
  receiptNo,
  studentName,
  studentId,
  course,
  category,
  amount,
  discount = 0,
  originalAmount = 0,
  discountPercent = 0,
  balance,
  date,
  mode,
  instituteSettings,
}: {
  receiptNo: string;
  studentName: string;
  studentId: string;
  course: string;
  category: string;
  amount: number;
  discount?: number;
  originalAmount?: number;
  discountPercent?: number;
  balance: number;
  date: string;
  mode: string;
  instituteSettings?: any;
}) {
  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      {/* Header */}
      <div className={`relative overflow-hidden p-6 text-white ${instituteSettings?.accentTheme || "bg-gradient-brand"}`}>
        <div className="absolute -right-10 -top-10 size-32 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-white/15 backdrop-blur overflow-hidden">
              {instituteSettings?.logoUrl ? (
                <img src={instituteSettings.logoUrl} alt="Logo" className="h-full w-full object-cover" />
              ) : (
                <GraduationCap className="size-6" />
              )}
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">{instituteSettings?.name || "EduPay Institute"}</p>
              <p className="text-[11px] text-white/80">{instituteSettings?.address || "City, State"}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-widest text-white/70">Receipt</p>
            <p className="font-mono text-sm font-bold">{receiptNo}</p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="relative space-y-5 p-6">
        {/* Transparent Background Logo with lower opacity */}
        {instituteSettings?.logoUrl && (
          <div className="absolute inset-0 z-0 grid place-items-center opacity-[0.02] pointer-events-none">
            <img src={instituteSettings.logoUrl} alt="Watermark" className="size-64 object-contain grayscale" />
          </div>
        )}

        <div className="relative z-10 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Student</p>
            <p className="mt-1 font-semibold">{studentName}</p>
            <p className="font-mono text-xs text-muted-foreground">{studentId}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Course</p>
            <p className="mt-1 font-semibold">{course}</p>
            <p className="text-xs text-muted-foreground">{date}</p>
          </div>
        </div>

        <div className="relative z-10 rounded-xl bg-secondary/30 p-5 border border-border">
          <div className="flex items-center justify-between border-b border-border/50 pb-3 mb-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground bg-primary/10 text-primary px-2 py-1 rounded">Fee Category: {category}</p>
            <p className="text-xs font-medium text-muted-foreground px-2 py-0.5 rounded bg-background border border-border">{mode}</p>
          </div>
          <div className="relative z-10">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Original Fee</p>
            <p className="text-lg font-medium text-muted-foreground">{formatINR(originalAmount)}</p>
          </div>
          {discount > 0 && (
            <div className="mt-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Discount Applied ({discountPercent}%)</p>
              <p className="text-lg font-medium text-[var(--destructive)]">-{formatINR(discount)}</p>
            </div>
          )}
          <div className="mt-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Amount Paid</p>
            <p className={`text-3xl font-bold tracking-tight ${
              instituteSettings?.accentTheme === "bg-[var(--success)]"
                ? "text-[var(--success)]"
                : instituteSettings?.accentTheme === "bg-foreground"
                ? "text-foreground"
                : "text-gradient-brand"
            }`}>{formatINR(amount)}</p>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Paid amount · {mode}</p>
        </div>

        <div className="relative z-10 flex items-center justify-between rounded-xl border border-dashed border-border p-3 text-xs">
          <span className="text-muted-foreground">Remaining Balance</span>
          <span className="font-semibold">{formatINR(balance)}</span>
        </div>

        {/* Real QR code (scannable) */}
        <div className="relative z-10 flex items-end justify-between gap-4 border-t border-dashed border-border pt-5">
          {instituteSettings?.showQrCode !== false && (
            <div className="grid size-20 place-items-center rounded-lg bg-white p-2">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${receiptNo}`}
                alt="QR Code"
                className="w-full h-full object-contain"
              />
            </div>
          )}
          <div className="flex-1 text-right flex flex-col items-end">
            {instituteSettings?.sigUrl ? (
              <img src={instituteSettings.sigUrl} alt="Signature" className="h-10 w-auto object-contain mb-1" />
            ) : (
              <div className="h-10 w-32 rounded border-b-2 border-foreground/60 mb-1" />
            )}
            <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">Authorised Signature</p>
          </div>
        </div>

        <p className="relative z-10 text-center text-[10px] text-muted-foreground">
          This is a system-generated receipt. No physical signature required.
        </p>
      </div>
    </div>
  );
}
