import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Get Fee Structure Server Function ───────────────────────────────
// Aggregates fee categories dynamically from student data + custom fields.
// Returns category cards (name, total amount, student count) and
// pricing schedule rows with monthly/semester/yearly breakdowns.
export const getFeeStructureFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, customFieldDefinitions } = await import("../../db/schema");

      // 1. Fetch all students for this institute
      const studentList = await db
        .select()
        .from(students)
        .where(eq(students.instituteId, data.instituteId));

      if (studentList.length === 0) {
        return { success: true, categories: [], totalStudents: 0 };
      }

      const { inArray, or } = await import("drizzle-orm");

      // 2. Fetch all custom field definitions (including superadmin streams)
      const definitions = await db
        .select()
        .from(customFieldDefinitions)
        .where(
          or(
            eq(customFieldDefinitions.instituteId, data.instituteId),
            eq(customFieldDefinitions.instituteId, "stream_Inter"),
            eq(customFieldDefinitions.instituteId, "stream_School"),
            eq(customFieldDefinitions.instituteId, "stream_Engineering")
          )
        );

      const defMap: Record<string, { label: string; type: string }> = {};
      for (const d of definitions) {
        defMap[d.id] = { label: d.label, type: d.type };
      }

      // 3. Fetch custom field values for these students
      const studentIds = studentList.map((s) => s.id);
      const allCustomFields = studentIds.length > 0
        ? await db
            .select()
            .from(studentCustomFields)
            .where(inArray(studentCustomFields.studentId, studentIds))
        : [];

      // Group custom fields by studentId
      const customFieldsByStudent: Record<string, Array<{ label: string; type: string; value: string }>> = {};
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

      // 4. Build category aggregation
      // A "category" is any custom field whose label contains "fee" and type is "number",
      // plus we always include a "Total Fee" aggregate.
      const categoryMap: Record<string, {
        name: string;
        totalAmount: number;
        studentCount: number;
        // Track per-period amounts for pricing schedule
        monthlyTotal: number;
        monthlyCount: number;
        semesterTotal: number;
        semesterCount: number;
        yearlyTotal: number;
        yearlyCount: number;
        quarterlyTotal: number;
        quarterlyCount: number;
        onetimeTotal: number;
        onetimeCount: number;
        courses: Set<string>;
      }> = {};

      // Helper to ensure a category entry exists
      const ensureCategory = (name: string) => {
        if (!categoryMap[name]) {
          categoryMap[name] = {
            name,
            totalAmount: 0,
            studentCount: 0,
            monthlyTotal: 0,
            monthlyCount: 0,
            semesterTotal: 0,
            semesterCount: 0,
            yearlyTotal: 0,
            yearlyCount: 0,
            quarterlyTotal: 0,
            quarterlyCount: 0,
            onetimeTotal: 0,
            onetimeCount: 0,
            courses: new Set(),
          };
        }
      };

      // Pre-fill categories from defined custom fields (even if 0 students enrolled)
      for (const d of definitions) {
        if (d.type === "number" && /fee/i.test(d.label)) {
          ensureCategory(d.label);
        }
      }

      for (const s of studentList) {
        const customFields = customFieldsByStudent[s.id] || [];
        const feePeriod = (s as any).feePeriod || "Yearly";
        const course = s.course || "Unknown";

        // Collect fee-type custom fields for this student
        const feeFields = customFields.filter(
          (cf) => cf.type === "number" && /fee/i.test(cf.label) && Number(cf.value) > 0
        );

        if (feeFields.length > 0) {
          // Student has specific fee breakdown via custom fields
          for (const ff of feeFields) {
            const amt = Number(ff.value) || 0;
            ensureCategory(ff.label);
            const cat = categoryMap[ff.label];
            cat.totalAmount += amt;
            cat.studentCount += 1;
            cat.courses.add(course);

            // Distribute into period buckets based on student's fee period
            switch (feePeriod) {
              case "Monthly":
                cat.monthlyTotal += amt;
                cat.monthlyCount += 1;
                break;
              case "Quarterly":
                cat.quarterlyTotal += amt;
                cat.quarterlyCount += 1;
                break;
              case "Semester":
                cat.semesterTotal += amt;
                cat.semesterCount += 1;
                break;
              case "One-time":
                cat.onetimeTotal += amt;
                cat.onetimeCount += 1;
                break;
              case "Yearly":
              default:
                cat.yearlyTotal += amt;
                cat.yearlyCount += 1;
                break;
            }
          }
        } else {
          // Student has no custom fee fields — use feeCategory + totalFee
          const catName = s.feeCategory || "Tuition Fee";
          const amt = s.totalFee || 0;

          if (amt > 0) {
            ensureCategory(catName);
            const cat = categoryMap[catName];
            cat.totalAmount += amt;
            cat.studentCount += 1;
            cat.courses.add(course);

            switch (feePeriod) {
              case "Monthly":
                cat.monthlyTotal += amt;
                cat.monthlyCount += 1;
                break;
              case "Quarterly":
                cat.quarterlyTotal += amt;
                cat.quarterlyCount += 1;
                break;
              case "Semester":
                cat.semesterTotal += amt;
                cat.semesterCount += 1;
                break;
              case "One-time":
                cat.onetimeTotal += amt;
                cat.onetimeCount += 1;
                break;
              case "Yearly":
              default:
                cat.yearlyTotal += amt;
                cat.yearlyCount += 1;
                break;
            }
          }
        }
      }

      // 5. Convert to array and compute averages for the pricing schedule
      const categories = Object.values(categoryMap).map((cat) => {
        // For the pricing schedule, compute average per-student amount for each period
        // If students pay yearly but we need monthly, divide by 12; semester divide by 2
        const avgYearly = cat.yearlyCount > 0 ? Math.round(cat.yearlyTotal / cat.yearlyCount) : 0;
        const avgSemester = cat.semesterCount > 0 ? Math.round(cat.semesterTotal / cat.semesterCount) : 0;
        const avgMonthly = cat.monthlyCount > 0 ? Math.round(cat.monthlyTotal / cat.monthlyCount) : 0;
        const avgQuarterly = cat.quarterlyCount > 0 ? Math.round(cat.quarterlyTotal / cat.quarterlyCount) : 0;
        const avgOnetime = cat.onetimeCount > 0 ? Math.round(cat.onetimeTotal / cat.onetimeCount) : 0;

        // Derive cross-period amounts for display
        // If we have yearly, derive semester = yearly/2, monthly = yearly/12
        // If we have semester, derive yearly = semester*2, monthly = semester/6
        // If we have monthly, derive semester = monthly*6, yearly = monthly*12
        let displayMonthly = avgMonthly;
        let displaySemester = avgSemester;
        let displayYearly = avgYearly;

        if (displayYearly > 0 && displaySemester === 0) {
          displaySemester = Math.round(displayYearly / 2);
        }
        if (displayYearly > 0 && displayMonthly === 0) {
          displayMonthly = Math.round(displayYearly / 12);
        }
        if (displaySemester > 0 && displayYearly === 0) {
          displayYearly = displaySemester * 2;
        }
        if (displaySemester > 0 && displayMonthly === 0) {
          displayMonthly = Math.round(displaySemester / 6);
        }
        if (displayMonthly > 0 && displaySemester === 0) {
          displaySemester = displayMonthly * 6;
        }
        if (displayMonthly > 0 && displayYearly === 0) {
          displayYearly = displayMonthly * 12;
        }

        // Handle quarterly and one-time
        if (avgQuarterly > 0) {
          if (displayYearly === 0) displayYearly = avgQuarterly * 4;
          if (displaySemester === 0) displaySemester = avgQuarterly * 2;
          if (displayMonthly === 0) displayMonthly = Math.round(avgQuarterly / 3);
        }
        if (avgOnetime > 0 && displayYearly === 0) {
          displayYearly = avgOnetime;
          if (displaySemester === 0) displaySemester = Math.round(avgOnetime / 2);
          if (displayMonthly === 0) displayMonthly = Math.round(avgOnetime / 12);
        }

        return {
          name: cat.name,
          totalAmount: cat.totalAmount,
          studentCount: cat.studentCount,
          monthly: displayMonthly,
          semester: displaySemester,
          yearly: displayYearly,
          courses: Array.from(cat.courses),
        };
      });

      // Sort: categories with most students first
      categories.sort((a, b) => b.studentCount - a.studentCount);

      return {
        success: true,
        categories,
        totalStudents: studentList.length,
      };
    } catch (error: any) {
      console.error("Error computing fee structure:", error);
      return { success: false, categories: [], totalStudents: 0, error: error.message };
    }
  });
