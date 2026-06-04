import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { ReceiptCard } from "@/components/receipts/ReceiptCard";
import { Printer, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { listTransactionsFn } from "@/lib/api/payments.functions";
import { getStudentDetailsFn } from "@/lib/api/student.functions";
import { getInstituteSettingsFn } from "@/lib/api/institute.functions";
import { toast } from "sonner";
import { jsPDF } from "jspdf";


export const Route = createFileRoute("/admin/receipts")({
  head: () => ({ meta: [{ title: "Receipts — EduPay" }] }),
  component: ReceiptsPage,
});

function ReceiptsPage() {
  const { institute } = Route.useRouteContext() as { institute: { id: string; name: string } };
  const [transactionsList, setTransactionsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrx, setSelectedTrx] = useState<any | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [settings, setSettings] = useState<any>(null);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const [res, settingsRes] = await Promise.all([
        listTransactionsFn({ data: { instituteId: institute.id } }),
        getInstituteSettingsFn({ data: { instituteId: institute.id } }),
      ]);

      if (settingsRes.success && settingsRes.settings) {
        setSettings(settingsRes.settings);
      }

      if (res.success && res.transactions) {
        setTransactionsList(res.transactions);
        if (res.transactions.length > 0) {
          setSelectedTrx(res.transactions[0]);
        }
      } else {
        toast.error("Failed to load receipts: " + (res.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load receipts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [institute.id]);

  useEffect(() => {
    if (selectedTrx) {
      getStudentDetailsFn({ data: { studentId: selectedTrx.studentId } })
        .then((res) => {
          if (res.success && res.student) {
            setSelectedStudent(res.student);
          }
        })
        .catch((err) => console.error("Error loading student details for receipt:", err));
    } else {
      setSelectedStudent(null);
    }
  }, [selectedTrx]);

  // Helper to resolve receipt number dynamically using prefix from settings
  const getReceiptNo = (trxId: string) => {
    if (!trxId) return "";
    const numPart = trxId.includes("-") ? trxId.split("-")[1] : trxId.replace("TRX", "");
    const prefix = settings?.receiptPrefix || "REC-2026-";
    return `${prefix}${numPart}`;
  };




  // Download beautiful vector PDF of the single selected receipt
  const downloadReceiptPDF = async () => {
    try {
      if (!selectedTrx) {
        toast.error("No receipt selected.");
        return;
      }
      
      const doc = new jsPDF('p', 'pt', 'a5'); // Standard A5 receipt size
      const pageWidth = doc.internal.pageSize.width || 419.53;
      const pageHeight = doc.internal.pageSize.height || 595.28;
      
      const rNo = getReceiptNo(selectedTrx.id);
      
      // Determine theme primary RGB colors
      let primaryColorRGB = [79, 70, 229]; // Default Indigo
      const theme = settings?.accentTheme || "bg-gradient-brand";
      if (theme === "bg-[var(--success)]") {
        primaryColorRGB = [16, 185, 129]; // Emerald success
      } else if (theme === "bg-foreground") {
        primaryColorRGB = [17, 24, 39]; // Dark gray/foreground
      }

      // Top colored header panel
      // Header background
      doc.setFillColor(primaryColorRGB[0], primaryColorRGB[1], primaryColorRGB[2]);
      doc.rect(0, 0, pageWidth, 90, "F");

      // Embed institute logo if available
      if (settings?.logoUrl) {
        try {
          const response = await fetch(settings.logoUrl);
          const blob = await response.blob();
          const reader = new FileReader();
          const logoDataUrl = await new Promise<string>((resolve, reject) => {
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          doc.addImage(logoDataUrl, "PNG", 10, 10, 30, 30);
        } catch (e) {
          // fallback placeholder if logo fails to load
          doc.setFillColor(255, 255, 255);
          doc.rect(10, 10, 30, 30, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(6);
          doc.setTextColor(0, 0, 0);
          doc.text("Logo", 25, 28, { align: "center" });
        }
      } else {
        // placeholder when no logo URL
        doc.setFillColor(255, 255, 255);
        doc.rect(10, 10, 30, 30, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6);
        doc.setTextColor(0, 0, 0);
        doc.text("Logo", 25, 28, { align: "center" });
      }

      // Institute Name & Address (shifted right of logo)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(255, 255, 255);
      doc.text(settings?.name || institute.name, 50, 30);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(220, 220, 255);
      doc.text(settings?.address || "City, State", 50, 46);

      // Signature placeholder at bottom of PDF (will appear after receipt details later)
      // We'll reserve space; actual signature will be added after receipt content.
      // For now, just note the position for later drawing.

      
      // Header Receipt Title & Number
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text("FEE RECEIPT", pageWidth - 30, 40, { align: "right" });
      
      doc.setFont("helvetica", "mono");
      doc.setFontSize(8.5);
      doc.text(rNo, pageWidth - 30, 56, { align: "right" });
      
      // Subtle background watermark
      doc.setFont("helvetica", "bold");
      doc.setFontSize(48);
      doc.setTextColor(250, 250, 250);
      doc.text("PAID", pageWidth / 2, pageHeight / 2, { align: "center", angle: 45 });
      
      // 1. Student / Transaction Summary Header
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(107, 114, 128);
      doc.text("STUDENT INFO", 30, 120);
      doc.text("RECEIPT DETAILS", pageWidth / 2 + 10, 120);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      doc.text(selectedTrx.student, 30, 135);
      doc.text(selectedTrx.course, pageWidth / 2 + 10, 135);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(107, 114, 128);
      doc.text(`Student ID: ${selectedTrx.studentId}`, 30, 148);
      doc.text(`Date: ${selectedTrx.date}`, pageWidth / 2 + 10, 148);
      
      // 2. Receipt Box Details
      doc.setFillColor(249, 250, 251);
      doc.setDrawColor(229, 231, 235);
      doc.setLineWidth(1);
      doc.roundedRect(30, 168, pageWidth - 60, 142, 6, 6, "FD");
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(75, 85, 99);
      doc.text("Fee Category / Sem:", 45, 190);
      doc.setFont("helvetica", "normal");
      doc.text(selectedTrx.category, 155, 190);
      
      doc.setFont("helvetica", "bold");
      doc.text("Payment Mode:", 45, 208);
      doc.setFont("helvetica", "normal");
      doc.text(selectedTrx.mode, 155, 208);
      
      doc.setDrawColor(229, 231, 235);
      doc.line(45, 220, pageWidth - 45, 220);
      
      doc.setFont("helvetica", "normal");
      const origAmt = selectedTrx.originalAmount || selectedStudent?.totalFee || 0;
      doc.text("Original Amount:", 45, 236);
      doc.text(`Rs. ${origAmt.toLocaleString('en-IN')}`, pageWidth - 45, 236, { align: "right" });
      
      if (selectedTrx.discount > 0) {
        doc.setTextColor(220, 38, 38);
        doc.text(`Discount Applied (${selectedTrx.discountPercent}%):`, 45, 252);
        doc.text(`-Rs. ${(selectedTrx.discount || 0).toLocaleString('en-IN')}`, pageWidth - 45, 252, { align: "right" });
      }
      
      doc.setDrawColor(229, 231, 235);
      doc.line(45, 264, pageWidth - 45, 264);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(primaryColorRGB[0], primaryColorRGB[1], primaryColorRGB[2]);
      doc.text("Amount Paid:", 45, 286);
      doc.text(`Rs. ${selectedTrx.amount.toLocaleString('en-IN')}`, pageWidth - 45, 286, { align: "right" });
      
      // 3. Balance due
      const bal = selectedStudent ? Math.max(0, selectedStudent.totalFee - selectedStudent.paid) : 0;
      doc.setDrawColor(229, 231, 235);
      doc.setLineDashPattern([2, 2], 0);
      doc.line(30, 332, pageWidth - 30, 332);
      doc.setLineDashPattern([], 0); // reset dash
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(75, 85, 99);
      doc.text("Remaining Balance Due:", 35, 350);
      doc.setFont("helvetica", "normal");
      doc.text(`Rs. ${bal.toLocaleString('en-IN')}`, pageWidth - 35, 350, { align: "right" });
      
      // 4. QR Code
      if (settings?.showQrCode !== false) {
        try {
          const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${rNo}`;
          const qrResp = await fetch(qrUrl);
          const qrBlob = await qrResp.blob();
          const qrReader = new FileReader();
          const qrDataUrl = await new Promise<string>((resolve, reject) => {
            qrReader.onloadend = () => resolve(qrReader.result as string);
            qrReader.onerror = reject;
            qrReader.readAsDataURL(qrBlob);
          });
          doc.addImage(qrDataUrl, "PNG", 30, 370, 60, 60);
        } catch (_) {
          // QR code failed, skip
        }
      }

      // 5. Authorized Signature Block
      if (settings?.sigUrl) {
        try {
          const sigResp = await fetch(settings.sigUrl);
          const sigBlob = await sigResp.blob();
          const sigReader = new FileReader();
          const sigDataUrl = await new Promise<string>((resolve, reject) => {
            sigReader.onloadend = () => resolve(sigReader.result as string);
            sigReader.onerror = reject;
            sigReader.readAsDataURL(sigBlob);
          });
          doc.addImage(sigDataUrl, "PNG", pageWidth - 140, 390, 110, 30);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(156, 163, 175);
          doc.text("Authorized Signature", pageWidth - 85, 428, { align: "center" });
        } catch (_) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(156, 163, 175);
          doc.line(pageWidth - 140, 415, pageWidth - 30, 415);
          doc.text("Authorized Signature", pageWidth - 85, 428, { align: "center" });
        }
      } else {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(156, 163, 175);
        doc.line(pageWidth - 140, 415, pageWidth - 30, 415);
        doc.text("Authorized Signature", pageWidth - 85, 428, { align: "center" });
      }
      


      
      const filename = `Receipt_${rNo}.pdf`;
      doc.save(filename);
      toast.success("Receipt PDF downloaded successfully!");
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to generate receipt PDF: " + err.message);
    }
  };

  // Print exact standalone selected receipt beautifully (via iframe)
  const printReceipt = () => {
    if (!selectedTrx) {
      toast.error("No receipt selected.");
      return;
    }
    const rNo = getReceiptNo(selectedTrx.id);
    const bal = selectedStudent ? Math.max(0, selectedStudent.totalFee - selectedStudent.paid) : 0;
    
    const theme = settings?.accentTheme || "bg-gradient-brand";
    let headerBg = "linear-gradient(135deg, #4f46e5, #6366f1)";
    let amountColor = "#4f46e5";
    
    if (theme === "bg-[var(--success)]") {
      headerBg = "linear-gradient(135deg, #10b981, #34d399)";
      amountColor = "#10b981";
    } else if (theme === "bg-foreground") {
      headerBg = "linear-gradient(135deg, #111827, #1f2937)";
      amountColor = "#111827";
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Receipt - ${rNo}</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; display: flex; justify-content: center; }
          .receipt-box { width: 100%; max-width: 480px; border: 1px solid #e5e7eb; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); background: white; position: relative; }
          .header { padding: 24px; color: white; display: flex; justify-content: space-between; align-items: center; }
          .header-left { display: flex; align-items: center; gap: 12px; }
          .logo { width: 44px; height: 44px; border-radius: 12px; background: rgba(255,255,255,0.15); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold; overflow: hidden; }
          .logo img { width: 100%; height: 100%; object-fit: cover; }
          .inst-name { font-size: 15px; font-weight: 700; line-height: 1.2; }
          .inst-addr { font-size: 11px; color: rgba(255,255,255,0.8); margin-top: 2px; }
          .header-right { text-align: right; }
          .receipt-title { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: rgba(255,255,255,0.7); }
          .receipt-no { font-family: monospace; font-size: 13px; font-weight: 700; margin-top: 2px; }
          .content { padding: 24px; display: flex; flex-direction: column; gap: 20px; position: relative; }
          .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(45deg); font-size: 80px; font-weight: 900; color: rgba(0,0,0,0.015); pointer-events: none; text-transform: uppercase; }
          .grid-2 { display: flex; justify-content: space-between; gap: 20px; font-size: 13px; }
          .col { flex: 1; }
          .col-right { text-align: right; }
          .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #6b7280; margin-bottom: 4px; }
          .value { font-weight: 600; }
          .mono { font-family: monospace; }
          .amount-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
          .row { display: flex; justify-content: space-between; font-size: 13px; color: #4b5563; }
          .row-bold { font-weight: 700; font-size: 18px; border-top: 1px dashed #e5e7eb; padding-top: 12px; margin-top: 4px; }
          .balance-card { border: 1px dashed #e5e7eb; border-radius: 12px; padding: 12px; display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; }
          .footer { border-top: 1px dashed #e5e7eb; pt: 20px; display: flex; justify-content: space-between; align-items: flex-end; padding-top: 20px; }
          .qr { width: 80px; height: 80px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 6px; display: flex; align-items: center; justify-content: center; }
          .qr img { width: 100%; height: 100%; object-fit: contain; }
          .sig { text-align: right; }
          .sig-line { width: 130px; height: 40px; border-bottom: 2px solid #4b5563; margin-bottom: 4px; display: flex; align-items: flex-end; justify-content: center; }
          .sig-line img { max-height: 100%; max-width: 100%; object-fit: contain; }
          .sig-label { font-size: 9px; text-transform: uppercase; color: #6b7280; letter-spacing: 1px; }
          .notice { text-align: center; font-size: 10px; color: #9ca3af; margin-top: 16px; }
          @media print {
            body { padding: 0; background: none; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
            .receipt-box { border: none; box-shadow: none; max-width: 100%; width: 100%; }
            .amount-card { background: #f9fafb !important; }
          }
        </style>
      </head>
      <body>
        <div class="receipt-box">
          <div class="header" style="background: ${headerBg}; -webkit-print-color-adjust: exact; print-color-adjust: exact;">
            <div class="header-left">
              <div class="logo">
                ${settings?.logoUrl ? `<img src="${settings.logoUrl}" />` : '🎓'}
              </div>
              <div>
                <div class="inst-name">${settings?.name || institute.name}</div>
                <div class="inst-addr">${settings?.address || 'City, State'}</div>
              </div>
            </div>
            <div class="header-right">
              <div class="receipt-title">Receipt</div>
              <div class="receipt-no">${rNo}</div>
            </div>
          </div>
          <div class="content">
            <div class="watermark">PAID</div>
            <div class="grid-2">
              <div class="col">
                <div class="label">Student</div>
                <div class="value">${selectedTrx.student}</div>
                <div class="value mono" style="font-size:11px;color:#6b7280">${selectedTrx.studentId}</div>
              </div>
              <div class="col col-right">
                <div class="label">Course</div>
                <div class="value">${selectedTrx.course}</div>
                <div class="value" style="font-size:11px;color:#6b7280">${selectedTrx.date}</div>
              </div>
            </div>
            
            <div class="amount-card">
              <div class="row">
                <span>Fee Category / Sem:</span>
                <span class="value">${selectedTrx.category}</span>
              </div>
              <div class="row">
                <span>Payment Mode:</span>
                <span class="value">${selectedTrx.mode}</span>
              </div>
              <div class="row">
                <span>Original Fee:</span>
                <span>Rs. ${(selectedTrx.originalAmount || 0).toLocaleString('en-IN')}</span>
              </div>
              ${selectedTrx.discount > 0 ? `
              <div class="row" style="color:#dc2626">
                <span>Discount Applied (${selectedTrx.discountPercent}%):</span>
                <span>-Rs. ${(selectedTrx.discount || 0).toLocaleString('en-IN')}</span>
              </div>
              ` : ''}
              <div class="row row-bold" style="color: ${amountColor}; -webkit-print-color-adjust: exact; print-color-adjust: exact;">
                <span>Amount Paid:</span>
                <span>Rs. ${selectedTrx.amount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div class="balance-card">
              <span style="color:#6b7280">Remaining Balance</span>
              <span>Rs. ${bal.toLocaleString('en-IN')}</span>
            </div>

            <div class="footer"${settings?.showQrCode === false ? ' style="justify-content: flex-end;"' : ''}>
              ${settings?.showQrCode !== false ? `
              <div class="qr">
                <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${rNo}" />
              </div>
              ` : ''}
              <div class="sig">
                <div class="sig-line">
                  ${settings?.sigUrl ? `<img src="${settings.sigUrl}" />` : ''}
                </div>
                <div class="sig-label">Authorised Signature</div>
              </div>
            </div>

          </div>
        </div>
      </body>
      </html>
    `;

    // Remove any existing print iframe
    const existingFrame = document.getElementById("print-frame");
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "print-frame";
    iframe.style.position = "fixed";
    iframe.style.top = "-10000px";
    iframe.style.left = "-10000px";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "none";
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      toast.error("Could not create print frame.");
      return;
    }

    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();

    // Wait for content to render, then print
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      // Clean up after print
      setTimeout(() => {
        iframe.remove();
      }, 1000);
    }, 500);
  };

  return (
    <AppShell variant="admin" title="Receipts">
      <PageHeader
        title="Digital Receipts"
        subtitle="Print-ready, PDF-friendly receipts for every transaction."
      />

      {loading ? (
        <div className="mt-12 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading transactions & receipts...</p>
        </div>
      ) : transactionsList.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-soft">
          <Printer className="size-12 text-muted-foreground/60" />
          <h3 className="mt-4 text-lg font-semibold">No receipts generated yet</h3>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            Collect payments from the Collect Payment screen to generate dynamic digital receipts.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2 rounded-2xl border border-border bg-card shadow-soft">
            <div className="border-b border-border p-5">
              <h3 className="font-semibold">Recent Receipts</h3>
            </div>
            <ul className="divide-y divide-border">
              {transactionsList.map((t) => (
                <li
                  key={t.id}
                  onClick={() => setSelectedTrx(t)}
                  className={`flex cursor-pointer items-center gap-4 p-4 transition-colors hover:bg-secondary/30 ${
                    selectedTrx?.id === t.id ? "bg-accent/40" : ""
                  }`}
                >
                  <div className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
                    <Printer className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-muted-foreground">
                      {getReceiptNo(t.id)}
                    </p>
                    <p className="truncate font-medium">{t.student}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">₹ {t.amount.toLocaleString("en-IN")}</p>
                    <p className="text-xs text-muted-foreground">{t.date}</p>
                  </div>
                  <Button
                    variant={selectedTrx?.id === t.id ? "default" : "outline"}
                    size="sm"
                    className="rounded-lg"
                  >
                    {selectedTrx?.id === t.id ? "Selected" : "Open"}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Preview
            </p>
            {selectedTrx && (
              <ReceiptCard
                receiptNo={getReceiptNo(selectedTrx.id)}
                studentName={selectedTrx.student}
                studentId={selectedTrx.studentId}
                course={selectedTrx.course}
                category={selectedTrx.category}
                amount={selectedTrx.amount}
                discount={selectedTrx.discount || 0}
                originalAmount={selectedTrx.originalAmount || selectedStudent?.totalFee || 0}
                discountPercent={selectedTrx.discountPercent || 0}
                balance={
                  selectedStudent ? Math.max(0, selectedStudent.totalFee - selectedStudent.paid) : 0
                }
                date={selectedTrx.date}
                mode={selectedTrx.mode}
                instituteSettings={settings}
              />
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={downloadReceiptPDF}>
                Download PDF
              </Button>
              <Button
                className="flex-1 rounded-xl bg-gradient-brand text-white shadow-pop"
                onClick={printReceipt}
              >
                Print
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
