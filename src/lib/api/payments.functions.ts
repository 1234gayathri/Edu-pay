import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Record Payment Server Function ──────────────────────────────────
export const recordPaymentFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      studentId: z.string().min(1),
      amount: z.number().positive(),
      discount: z.number().nonnegative().optional().default(0),
      discountPercent: z.number().nonnegative().optional().default(0),
      mode: z.enum(["Cash", "UPI", "Card", "Net Banking"]),
      category: z.string().min(1),
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, transactions, institutes } = await import("../../db/schema");

      // 1. Verify student exists
      const studentProfiles = await db
        .select()
        .from(students)
        .where(eq(students.id, data.studentId))
        .limit(1);

      if (studentProfiles.length === 0) {
        return { success: false, error: "Student not found" };
      }

      const student = studentProfiles[0];

      // 2. Fetch institute to get current receipt starting number
      const insts = await db
        .select()
        .from(institutes)
        .where(eq(institutes.id, data.instituteId))
        .limit(1);

      if (insts.length === 0) {
        return { success: false, error: "Institute not found" };
      }

      const inst = insts[0];
      let nextNumber = inst.startingNumber ?? 824;

      // Dynamically resolve startingNumber to prevent unique primary key constraint collisions globally
      const allTx = await db
        .select({ id: transactions.id })
        .from(transactions);
      
      const existingNumbers = allTx
        .map((t) => {
          if (t.id && t.id.startsWith("TRX-")) {
            const num = parseInt(t.id.replace("TRX-", ""), 10);
            return isNaN(num) ? 0 : num;
          }
          return 0;
        })
        .filter((n) => n > 0);

      const maxExisting = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
      if (nextNumber <= maxExisting) {
        nextNumber = maxExisting + 1;
      }

      // 3. Generate transaction ID (TRX-XXXXXX)
      const trxId = `TRX-${String(nextNumber).padStart(5, "0")}`;

      // 4. Update student's paid amount & calculate new payment status
      // We add both the amount paid and the discount waived to the 'paid' amount so the balance decreases correctly
      const newPaid = (student.paid ?? 0) + data.amount + (data.discount || 0);
      const status = newPaid >= (student.totalFee ?? 0) ? "paid" : "partial";

      await db.transaction(async (tx) => {
        // Update student profile
        await tx
          .update(students)
          .set({ paid: newPaid, status })
          .where(eq(students.id, data.studentId));

        // Insert transaction record
        await tx.insert(transactions).values({
          id: trxId,
          studentId: student.id,
          studentName: student.name,
          course: student.course,
          category: data.category,
          mode: data.mode,
          amount: data.amount,
          originalAmount: student.totalFee || 0,
          discountPercent: data.discountPercent || 0,
          discount: data.discount || 0,
          status: "Completed",
          instituteId: data.instituteId,
          createdAt: new Date(),
        });

        // Increment starting number for receipt sequence
        await tx
          .update(institutes)
          .set({ startingNumber: nextNumber + 1 })
          .where(eq(institutes.id, data.instituteId));
      });

      return {
        success: true,
        transactionId: trxId,
        studentName: student.name,
        newPaid,
        status,
      };
    } catch (error: any) {
      console.error("Error recording payment:", error);
      return { success: false, error: error.message || "Failed to record payment" };
    }
  });

// ─── List Payments Server Function ───────────────────────────────────
export const listTransactionsFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq, desc } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { transactions } = await import("../../db/schema");

      const list = await db
        .select()
        .from(transactions)
        .where(eq(transactions.instituteId, data.instituteId))
        .orderBy(desc(transactions.createdAt));

      // Return list formatted for the UI
      const result = list.map((t) => ({
        id: t.id,
        student: t.studentName,
        studentId: t.studentId,
        course: t.course || "General",
        category: t.category,
        mode: t.mode,
        amount: t.amount,
        originalAmount: t.originalAmount,
        discountPercent: t.discountPercent,
        discount: t.discount,
        date: t.createdAt ? new Date(t.createdAt).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }) : "—",
        status: t.status,
      }));

      return { success: true, transactions: result };
    } catch (error: any) {
      console.error("Error listing payments:", error);
      return { success: false, transactions: [], error: error.message };
    }
  });
