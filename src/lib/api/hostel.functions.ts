import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── List Hostel Students Server Function ───────────────────────────────────
export const listHostelStudentsFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq, and, like } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, customFieldDefinitions, transactions } = await import("../../db/schema");

      // Fetch all students for this institute
      const studentList = await db
        .select()
        .from(students)
        .where(eq(students.instituteId, data.instituteId));

      if (studentList.length === 0) {
        return { success: true, students: [] };
      }

      // Fetch all custom fields for these students
      const allCustomFields = await db.select().from(studentCustomFields);

      // Resolve definition labels/types for custom fields
      const definitions = await db.select().from(customFieldDefinitions);
      const defMap: Record<string, { label: string; type: string }> = {};
      for (const d of definitions) {
        defMap[d.id] = { label: d.label, type: d.type };
      }

      // Group custom fields by studentId
      const customFieldsByStudent: Record<string, Array<{
        label: string;
        type: string;
        value: string;
      }>> = {};

      for (const cf of allCustomFields) {
        if (!customFieldsByStudent[cf.studentId]) {
          customFieldsByStudent[cf.studentId] = [];
        }
        const def = defMap[cf.definitionId] || { label: "", type: "" };
        customFieldsByStudent[cf.studentId].push({
          label: def.label,
          type: def.type,
          value: cf.fieldValue ?? "",
        });
      }

      // Fetch all transactions for this institute where category includes "Hostel"
      const hostelTransactions = await db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.instituteId, data.instituteId),
            like(transactions.category, "%Hostel%")
          )
        );

      const paidByStudent: Record<string, number> = {};
      for (const t of hostelTransactions) {
        if (!paidByStudent[t.studentId]) paidByStudent[t.studentId] = 0;
        paidByStudent[t.studentId] += t.amount + (t.discount || 0); // Include discount in 'paid' for balance calculation
      }

      // Filter and map students
      const hostelStudents = [];
      for (const s of studentList) {
        const fields = customFieldsByStudent[s.id] ?? [];
        
        // Check if student has Hostel Facilities = Yes
        const hasHostel = fields.some(
          f => f.label.toLowerCase().includes("hostel facilities") && 
               f.value.toLowerCase().trim() === "yes"
        );

        if (hasHostel) {
          // Calculate expected hostel fee
          let totalHostelFee = 0;
          for (const f of fields) {
            if (f.label.toLowerCase().includes("hostel") && f.label.toLowerCase().includes("fee")) {
              const val = Number(f.value);
              if (!isNaN(val)) totalHostelFee += val;
            }
          }

          const paidHostelFee = paidByStudent[s.id] || 0;
          const balance = Math.max(0, totalHostelFee - paidHostelFee);
          const status = totalHostelFee > 0 ? (paidHostelFee >= totalHostelFee ? "paid" : paidHostelFee > 0 ? "partial" : "pending") : "pending";

          hostelStudents.push({
            id: s.id,
            name: s.name,
            course: s.course,
            semester: s.semester,
            totalHostelFee,
            paidHostelFee,
            balance,
            status,
            customFields: fields,
          });
        }
      }

      return { success: true, students: hostelStudents };
    } catch (error: any) {
      console.error("Error listing hostel students:", error);
      return { success: false, students: [], error: error.message };
    }
  });
