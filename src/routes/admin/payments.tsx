import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter, Download, Loader2, Printer } from "lucide-react";
import { formatINR } from "@/lib/mockData";
import { useState, useEffect } from "react";
import { listStudentsFn } from "@/lib/api/student.functions";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/payments")({
  head: () => ({ meta: [{ title: "Payments — EduPay" }] }),
  component: PaymentsPage,
});

function PaymentsPage() {
  const { institute } = Route.useRouteContext() as { institute: { id: string; name: string } };
  const [q, setQ] = useState("");
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await listStudentsFn({ data: { instituteId: institute.id } });
      if (res.success && res.students) {
        setStudentsList(res.students);
      } else {
        toast.error("Failed to load students: " + (res.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [institute.id]);

  const filtered = studentsList.filter((s) => {
    const term = q.toLowerCase();
    return (
      (s.name || "").toLowerCase().includes(term) ||
      (s.id || "").toLowerCase().includes(term) ||
      (s.course || "").toLowerCase().includes(term) ||
      (s.semester || "").toLowerCase().includes(term)
    );
  });

  // Build the report HTML (shared by both print and download)
  const buildReportHTML = () => {
    const totalStudents = filtered.length;
    const totalExpected = filtered.reduce((acc, s) => acc + s.totalFee, 0);
    const totalCollected = filtered.reduce((acc, s) => acc + s.paid, 0);
    const totalPending = totalExpected - totalCollected;

    let rows = "";
    filtered.forEach((s) => {
      const balance = Math.max(0, s.totalFee - s.paid);
      const statusColor = s.status.toLowerCase() === "paid" ? "#16a34a" : "#dc2626";
      rows += `
        <tr>
          <td style="font-size:11px">${s.id}</td>
          <td><b>${s.name}</b></td>
          <td>${s.course} (${s.semester})</td>
          <td class="text-right">${formatINR(s.totalFee)}</td>
          <td class="text-right">${formatINR(s.paid)}</td>
          <td class="text-right" style="font-weight:700">${formatINR(balance)}</td>
          <td class="text-center" style="color:${statusColor};font-weight:600">${s.status.toUpperCase()}</td>
        </tr>`;
    });

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${institute.name} - Fee Status Report</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; color: #333; }
          .header { text-align: center; margin-bottom: 24px; border-bottom: 2px solid #e5e7eb; padding-bottom: 18px; }
          .header h1 { font-size: 22px; color: #111; margin-bottom: 6px; }
          .header p { color: #6b7280; font-size: 13px; margin-top: 2px; }
          .summary { display: flex; justify-content: space-around; background: #f9fafb; border: 1px solid #e5e7eb; padding: 14px 10px; border-radius: 8px; margin-bottom: 18px; font-size: 13px; font-weight: 500; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #e5e7eb; padding: 10px 8px; text-align: left; font-size: 12px; }
          th { background-color: #4f46e5; color: white; font-weight: 600; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          tr:nth-child(even) { background-color: #f9fafb; }
          @media print { body { padding: 10px; } * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; } .summary { background: #f9fafb !important; } th { background-color: #4f46e5 !important; color: white !important; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${institute.name}</h1>
          <p>Comprehensive Fee Status Report</p>
          <p>Generated on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
        </div>
        <div class="summary">
          <span>Total Students: <b>${totalStudents}</b></span>
          <span>Total Expected: <b>${formatINR(totalExpected)}</b></span>
          <span style="color:#16a34a">Collected: <b>${formatINR(totalCollected)}</b></span>
          <span style="color:#dc2626">Pending: <b>${formatINR(Math.max(0, totalPending))}</b></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Student ID</th>
              <th>Name</th>
              <th>Course (Sem)</th>
              <th class="text-right">Total Fee</th>
              <th class="text-right">Paid</th>
              <th class="text-right">Balance</th>
              <th class="text-center">Status</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
      </html>`;
  };

  // Download report directly as PDF using jsPDF and autoTable for perfect formatting, vector text, and multi-page support
  const downloadPDF = () => {
    try {
      const doc = new jsPDF('p', 'pt', 'a4');
      const pageWidth = doc.internal.pageSize.width || 595.28;
      
      // 1. Header Section
      doc.setFont("helvetica", "bold");
      doc.setFontSize(22);
      doc.setTextColor(17, 24, 39); // Slate-900
      doc.text(institute.name, pageWidth / 2, 45, { align: "center" });
      
      doc.setFont("helvetica", "medium");
      doc.setFontSize(12);
      doc.setTextColor(107, 114, 128); // Slate-500
      doc.text("Comprehensive Fee Status Report", pageWidth / 2, 65, { align: "center" });
      
      const dateStr = `Generated on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(156, 163, 175); // Slate-400
      doc.text(dateStr, pageWidth / 2, 80, { align: "center" });
      
      // Horizontal separator line
      doc.setDrawColor(229, 231, 235);
      doc.setLineWidth(1.5);
      doc.line(40, 95, pageWidth - 40, 95);
      
      // 2. Report Summary Box
      const totalStudents = filtered.length;
      const totalExpected = filtered.reduce((acc, s) => acc + s.totalFee, 0);
      const totalCollected = filtered.reduce((acc, s) => acc + s.paid, 0);
      const totalPending = totalExpected - totalCollected;
      
      doc.setFillColor(249, 250, 251); // Gray-50
      doc.setDrawColor(229, 231, 235); // Gray-200
      doc.setLineWidth(1);
      doc.roundedRect(40, 110, pageWidth - 80, 55, 8, 8, "FD");
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(79, 70, 229); // Primary Indigo-600
      doc.text("REPORT SUMMARY STATS", 55, 126);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(55, 65, 81); // Gray-700
      doc.text(`Total Students:`, 55, 148);
      doc.setFont("helvetica", "normal");
      doc.text(`${totalStudents}`, 130, 148);
      
      doc.setFont("helvetica", "bold");
      doc.text(`Expected:`, 175, 148);
      doc.setFont("helvetica", "normal");
      doc.text(`Rs. ${totalExpected.toLocaleString('en-IN')}`, 225, 148);
      
      doc.setFont("helvetica", "bold");
      doc.setTextColor(22, 163, 74); // Green-600
      doc.text(`Collected:`, 335, 148);
      doc.setFont("helvetica", "normal");
      doc.text(`Rs. ${totalCollected.toLocaleString('en-IN')}`, 390, 148);
      
      doc.setFont("helvetica", "bold");
      doc.setTextColor(220, 38, 38); // Red-600
      doc.text(`Pending:`, 480, 148);
      doc.setFont("helvetica", "normal");
      doc.text(`Rs. ${Math.max(0, totalPending).toLocaleString('en-IN')}`, 530, 148);
      
      // 3. Data Table Setup
      const headers = [["Student ID", "Name", "Course (Sem)", "Total Fee", "Paid Amount", "Balance", "Status"]];
      const rows = filtered.map(s => {
        const balance = Math.max(0, s.totalFee - s.paid);
        return [
          s.id,
          s.name,
          `${s.course} (${s.semester})`,
          `Rs. ${s.totalFee.toLocaleString('en-IN')}`,
          `Rs. ${s.paid.toLocaleString('en-IN')}`,
          `Rs. ${balance.toLocaleString('en-IN')}`,
          s.status.toUpperCase()
        ];
      });
      
      // Render Table with autoTable
      autoTable(doc, {
        head: headers,
        body: rows,
        startY: 185,
        margin: { left: 40, right: 40, bottom: 40 },
        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 8,
          valign: 'middle',
          lineColor: [229, 231, 235],
          lineWidth: 0.5,
        },
        headStyles: {
          fillColor: [79, 70, 229], // Primary Indigo-600
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 9.5,
          cellPadding: 10,
        },
        columnStyles: {
          0: { cellWidth: 70 },
          1: { fontStyle: 'bold' },
          2: { cellWidth: 100 },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right', fontStyle: 'bold' },
          6: { halign: 'center', fontStyle: 'bold' }
        },
        alternateRowStyles: {
          fillColor: [249, 250, 251]
        },
        didParseCell: function(data) {
          // Color code status column
          if (data.column.index === 6 && data.cell.section === 'body') {
            const status = data.cell.raw as string;
            if (status === 'PAID') {
              data.cell.styles.textColor = [22, 163, 74]; // Green-600
            } else {
              data.cell.styles.textColor = [220, 38, 38]; // Red-600
            }
          }
        }
      });
      
      // Save PDF
      const filename = `Fee_Status_Report_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(filename);
      toast.success("PDF downloaded successfully");
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to generate PDF: " + err.message);
    }
  };

  // Print report using a hidden iframe (avoids pop-up blockers)
  const printReport = () => {
    const html = buildReportHTML();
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
    <AppShell variant="admin" title="Payments">
      <PageHeader
        title="Payments"
        subtitle="Check the fee status of every student across the institute."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl" onClick={printReport}>
              <Printer className="mr-1.5 size-4" /> Print Report
            </Button>
            <Button variant="outline" className="rounded-xl bg-gradient-brand text-white border-none hover:opacity-90" onClick={downloadPDF}>
              <Download className="mr-1.5 size-4" /> Download PDF
            </Button>
          </div>
        }
      />

      <div className="mt-6 rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by student name, ID, or course…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-10 rounded-xl pl-9"
            />
          </div>
          <Button variant="outline" className="rounded-xl">
            <Filter className="mr-1.5 size-4" /> Filters
          </Button>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span className="ml-2 text-sm text-muted-foreground">Loading transactions...</span>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border bg-secondary/40">
                  <th className="px-5 py-3">Student Info</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3 text-right">Total Fee</th>
                  <th className="px-5 py-3 text-right">Paid Amount</th>
                  <th className="px-5 py-3 text-right">Balance</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">
                      No students found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-secondary/30">
                      <td className="px-5 py-3.5">
                        <p className="font-medium">{s.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{s.id}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium">{s.course}</p>
                        <p className="text-xs text-muted-foreground">{s.semester}</p>
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium">
                        {formatINR(s.totalFee)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium text-emerald-600 dark:text-emerald-400">
                        {formatINR(s.paid)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-[var(--destructive)]">
                        {formatINR(Math.max(0, s.totalFee - s.paid))}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={s.status as any} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
