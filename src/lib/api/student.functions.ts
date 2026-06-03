import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Add Student Server Function ─────────────────────────────────────
export const addStudentFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1, "Student ID is required"),
      name: z.string().min(1, "Student name is required"),
      email: z.string().email("Invalid email address"),
      phone: z.string().optional(),
      parent: z.string().optional(),
      course: z.string().optional(),
      semester: z.string().optional(),
      feeCategory: z.string().default("Tuition Fee"),
      feePeriod: z.string().default("Yearly"),
      totalFee: z.number().default(0),
      password: z.string().min(6, "Password must be at least 6 characters"),
      instituteId: z.string().min(1, "Institute ID is required"),
      // Dynamic custom fields — an array of { label, type, value } objects
      customFields: z.array(
        z.object({
          label: z.string(),
          type: z.enum(["text", "number", "email", "phone", "date", "dropdown", "checkbox", "radio", "textarea", "file"]),
          value: z.string(),
        })
      ).default([]),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, admins, customFieldDefinitions } = await import("../../db/schema");
      const { hashPassword } = await import("../auth.server");
      const { calculateTotalFee } = await import("../utils/feeCalculator");

      // Check if student ID already exists
      const existingId = await db
        .select()
        .from(students)
        .where(eq(students.id, data.id.trim()))
        .limit(1);

      if (existingId.length > 0) {
        return { success: false, error: "A student with this ID already exists" };
      }

      // Check if student email already exists
      const existingStudents = await db
        .select()
        .from(students)
        .where(eq(students.email, data.email.toLowerCase()))
        .limit(1);

      if (existingStudents.length > 0) {
        return { success: false, error: "A student with this email already exists" };
      }

      // Also check admins table for duplicate email
      const existingAdmins = await db
        .select()
        .from(admins)
        .where(eq(admins.email, data.email.toLowerCase()))
        .limit(1);

      if (existingAdmins.length > 0) {
        return { success: false, error: "An account with this email already exists" };
      }

      const studentId = data.id.trim();
      const now = new Date();

      // Calculate total fee from custom fields if present
      const computedTotalFee = data.customFields.length > 0
        ? calculateTotalFee(data.customFields)
        : data.totalFee;

      // 1. Insert student profile into students table
      await db.insert(students).values({
        id: studentId,
        name: data.name,
        email: data.email.toLowerCase(),
        phone: data.phone ?? null,
        parent: data.parent ?? null,
        course: data.course ?? null,
        semester: data.semester ?? null,
        feeCategory: data.feeCategory,
        feePeriod: data.feePeriod,
        totalFee: computedTotalFee,
        paid: 0,
        status: "pending",
        instituteId: data.instituteId,
        createdAt: now,
      });

      // 2. Create login account for the student in admins table
      const passwordHash = hashPassword(data.password);
      await db.insert(admins).values({
        id: crypto.randomUUID(),
        email: data.email.toLowerCase(),
        passwordHash,
        role: "student",
        instituteId: data.instituteId,
        createdAt: now,
      });

      // 3. Insert all custom field values
      if (data.customFields.length > 0) {
        const { or } = await import("drizzle-orm");
        // Resolve definition IDs for custom fields (by label and institute/streams)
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
        const defMap: Record<string, string> = {};
        for (const d of definitions) {
          defMap[d.label] = d.id;
        }

        // Auto-create any missing definitions (admin added them inline in the form)
        for (const cf of data.customFields) {
          if (!defMap[cf.label]) {
            const newDefId = crypto.randomUUID();
            await db.insert(customFieldDefinitions).values({
              id: newDefId,
              instituteId: data.instituteId,
              label: cf.label,
              type: cf.type,
              options: "[]",
              required: false,
              order: 0,
              createdAt: now,
            });
            defMap[cf.label] = newDefId;
          }
        }

        await db.insert(studentCustomFields).values(
          data.customFields.map((cf) => ({
            id: crypto.randomUUID(),
            studentId,
            definitionId: defMap[cf.label],
            fieldValue: cf.value,
            createdAt: now,
          }))
        );
      }

      return {
        success: true,
        student: {
          id: studentId,
          name: data.name,
          email: data.email.toLowerCase(),
          course: data.course,
        },
      };
    } catch (error: any) {
      console.error("Error adding student:", error);
      return { success: false, error: error.message || "An unexpected error occurred while adding the student" };
    }
  });

// ─── List Students Server Function ───────────────────────────────────
export const listStudentsFn = createServerFn({ method: "GET" })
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

      // Fetch all students for this institute
      const studentList = await db
        .select()
        .from(students)
        .where(eq(students.instituteId, data.instituteId));

      // Fetch all custom fields for these students
      const allCustomFields = studentList.length > 0
        ? await db.select().from(studentCustomFields)
        : [];

      // Group custom fields by studentId
      const customFieldsByStudent: Record<string, Array<{
        label: string;
        type: string;
        value: string;
      }>> = {};

       // Resolve definition labels/types for custom fields
        const definitions = await db.select().from(customFieldDefinitions);
        const defMap: Record<string, { label: string; type: string }> = {};
        for (const d of definitions) {
          defMap[d.id] = { label: d.label, type: d.type };
        }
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

      const result = studentList.map((s) => ({
        ...s,
        customFields: customFieldsByStudent[s.id] ?? [],
      }));

      return { success: true, students: result };
    } catch (error: any) {
      console.error("Error listing students:", error);
      return { success: false, students: [], error: error.message };
    }
  });

// ─── Get Student Details Server Function ─────────────────────────────
export const getStudentDetailsFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      studentId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, customFieldDefinitions } = await import("../../db/schema");

      // Query student profile
      const profiles = await db
        .select()
        .from(students)
        .where(eq(students.id, data.studentId))
        .limit(1);

      if (profiles.length === 0) {
        return { success: false, error: "Student not found" };
      }

      const student = profiles[0];

      // Query custom fields for this student
      const customFields = await db
        .select()
        .from(studentCustomFields)
        .where(eq(studentCustomFields.studentId, data.studentId));

      const definitions = await db.select().from(customFieldDefinitions);
      const defMap: Record<string, { label: string; type: string }> = {};
      for (const d of definitions) {
        defMap[d.id] = { label: d.label, type: d.type };
      }

      return {
        success: true,
        student: {
          ...student,
          customFields: customFields.map((cf) => {
            const def = defMap[cf.definitionId] || { label: "", type: "" };
            return {
              id: cf.id,
              label: def.label,
              type: def.type,
              value: cf.fieldValue ?? "",
            };
          }),
        },
      };
    } catch (error: any) {
      console.error("Error loading student details:", error);
      return { success: false, error: error.message || "Failed to load student details" };
    }
  });

// ─── Get Current Logged-in Student Server Function ────────────────────
export const getCurrentStudentFn = createServerFn({ method: "GET" })
  .handler(async () => {
    try {
      const { eq, desc } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, admins, customFieldDefinitions, transactions, institutes } = await import("../../db/schema");
      const { getSessionUser } = await import("../auth.server");

      const session = await getSessionUser();
      if (!session || session.role !== "student") {
        return { success: false, error: "Unauthorized session" };
      }

      // 1. Get user record to resolve email
      const users = await db
        .select()
        .from(admins)
        .where(eq(admins.id, session.userId))
        .limit(1);

      if (users.length === 0) {
        return { success: false, error: "Student account not found" };
      }

      const email = users[0].email;

      // 2. Query student profile
      const profiles = await db
        .select()
        .from(students)
        .where(eq(students.email, email))
        .limit(1);

      if (profiles.length === 0) {
        return { success: false, error: "Student profile not found" };
      }

      const student = profiles[0];

      // 3. Query custom fields
      const savedFields = await db
        .select()
        .from(studentCustomFields)
        .where(eq(studentCustomFields.studentId, student.id));

      const { or } = await import("drizzle-orm");
      const definitions = await db
        .select()
        .from(customFieldDefinitions)
        .where(
          or(
            eq(customFieldDefinitions.instituteId, student.instituteId || ""),
            eq(customFieldDefinitions.instituteId, "stream_Inter"),
            eq(customFieldDefinitions.instituteId, "stream_School"),
            eq(customFieldDefinitions.instituteId, "stream_Engineering")
          )
        );

      const applicableDefs = definitions.filter((d) => {
        if (d.instituteId === student.instituteId) return true;
        try {
          const streams = JSON.parse(d.applicableStreams || "[]");
          return streams.includes(student.course || "");
        } catch {
          return false;
        }
      });

      const mergedCustomFields: Array<{ id: string; label: string; type: string; value: string; dependsOn?: string; dependsOnValue?: string }> = [];
      const usedLabels = new Set<string>();

      // First add saved fields
      for (const cf of savedFields) {
        const def = definitions.find((d) => d.id === cf.definitionId);
        if (def) {
          mergedCustomFields.push({
            id: cf.id,
            label: def.label,
            type: def.type,
            value: cf.fieldValue ?? "",
            dependsOn: def.dependsOn || undefined,
            dependsOnValue: def.dependsOnValue || undefined,
          });
          usedLabels.add(def.label.trim().toLowerCase());
        }
      }

      // Then add applicable fields that were not saved
      for (const def of applicableDefs) {
        if (!usedLabels.has(def.label.trim().toLowerCase())) {
          mergedCustomFields.push({
            id: def.id,
            label: def.label,
            type: def.type,
            value: "",
            dependsOn: def.dependsOn || undefined,
            dependsOnValue: def.dependsOnValue || undefined,
          });
          usedLabels.add(def.label.trim().toLowerCase());
        }
      }

      // 4. Query student transactions
      const studentTransactions = await db
        .select()
        .from(transactions)
        .where(eq(transactions.studentId, student.id))
        .orderBy(desc(transactions.createdAt));

        // Query institute for due date only if instituteId is present
        let institute = {} as any;
        if (student.instituteId) {
          const instituteResult = await db
            .select()
            .from(institutes)
            .where(eq(institutes.id, student.instituteId))
            .limit(1);
          institute = instituteResult[0] ?? {};
        }

      return {
        success: true,
        student: {
          ...student,
          customFields: mergedCustomFields,
          dueDate: institute.dueDate ?? null,
          dueDateLabel: institute.dueDateLabel ?? "Due Date",
        },
        transactions: studentTransactions.map((t) => ({
          id: t.id,
          category: t.category,
          mode: t.mode,
          amount: t.amount,
          originalAmount: t.originalAmount,
          discount: t.discount,
          discountPercent: t.discountPercent,
          date: t.createdAt
            ? new Date(t.createdAt).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "—",
          status: t.status,
        })),
      };
    } catch (error: any) {
      console.error("Error loading current student session:", error);
      return { success: false, error: error.message || "Failed to get current student" };
    }
  });

// ─── Edit Student Server Function ────────────────────────────────────
export const editStudentFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1, "Student ID is required"),
      newId: z.string().optional(),
      name: z.string().min(1, "Student name is required"),
      email: z.string().email("Invalid email address"),
      phone: z.string().optional(),
      parent: z.string().optional(),
      course: z.string().optional(),
      semester: z.string().optional(),
      feeCategory: z.string().default("Tuition Fee"),
      feePeriod: z.string().default("Yearly"),
      totalFee: z.number().default(0),
      password: z.string().optional(),
      instituteId: z.string().min(1, "Institute ID is required"),
      customFields: z.array(
        z.object({
          label: z.string(),
          type: z.enum(["text", "number", "email", "phone", "date", "dropdown", "checkbox", "radio", "textarea", "file"]),
          value: z.string(),
        })
      ).default([]),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, admins, customFieldDefinitions } = await import("../../db/schema");
      const { hashPassword } = await import("../auth.server");
      const { calculateTotalFee } = await import("../utils/feeCalculator");

      const existingProfiles = await db
        .select()
        .from(students)
        .where(eq(students.id, data.id))
        .limit(1);

      if (existingProfiles.length === 0) {
        return { success: false, error: "Student not found" };
      }

      const oldEmail = existingProfiles[0].email;
      const newEmail = data.email.toLowerCase();

      if (oldEmail !== newEmail) {
        const emailCollision = await db
          .select()
          .from(students)
          .where(eq(students.email, newEmail))
          .limit(1);
        if (emailCollision.length > 0) {
          return { success: false, error: "A student with this email already exists" };
        }
        const adminCollision = await db
          .select()
          .from(admins)
          .where(eq(admins.email, newEmail))
          .limit(1);
        if (adminCollision.length > 0) {
          return { success: false, error: "An account with this email already exists" };
        }
      }

      const now = new Date();
      const computedTotalFee = data.customFields.length > 0
        ? calculateTotalFee(data.customFields)
        : data.totalFee;

      // Wrap in a transaction to safely handle ID changes
      await db.transaction(async (tx) => {
        let targetId = data.id;

        // 1. Update student profile and handle potential Student ID change
        if (data.newId && data.newId.trim() !== "" && data.newId.trim() !== data.id) {
          const trimmedNewId = data.newId.trim();
          
          const idCollision = await tx.select().from(students).where(eq(students.id, trimmedNewId)).limit(1);
          if (idCollision.length > 0) {
            throw new Error(`A student with ID ${trimmedNewId} already exists`);
          }

          const oldStudent = existingProfiles[0];
          
          // Temporarily rename old student's email to avoid UNIQUE constraint violation
          await tx.update(students).set({ email: `temp_${Date.now()}@temp.com` }).where(eq(students.id, data.id));

          // Insert new student with new ID to satisfy FK constraints safely
          await tx.insert(students).values({
            ...oldStudent,
            id: trimmedNewId,
            name: data.name,
            email: newEmail,
            phone: data.phone ?? null,
            parent: data.parent ?? null,
            course: data.course ?? null,
            semester: data.semester ?? null,
            feeCategory: data.feeCategory,
            feePeriod: data.feePeriod,
            totalFee: computedTotalFee,
          });

          // Move child records
          const { transactions, notifications } = await import("../../db/schema");
          await tx.update(transactions).set({ studentId: trimmedNewId, studentName: data.name }).where(eq(transactions.studentId, data.id));
          await tx.update(notifications).set({ studentId: trimmedNewId }).where(eq(notifications.studentId, data.id));

          // Delete old student (studentCustomFields are handled below)
          await tx.delete(studentCustomFields).where(eq(studentCustomFields.studentId, data.id));
          await tx.delete(students).where(eq(students.id, data.id));

          targetId = trimmedNewId;
        } else {
          await tx
            .update(students)
            .set({
              name: data.name,
              email: newEmail,
              phone: data.phone ?? null,
              parent: data.parent ?? null,
              course: data.course ?? null,
              semester: data.semester ?? null,
              feeCategory: data.feeCategory,
              feePeriod: data.feePeriod,
              totalFee: computedTotalFee,
            })
            .where(eq(students.id, data.id));
        }

        // 2. Update admins credentials
        const adminUpdate: any = {};
        if (oldEmail !== newEmail) {
          adminUpdate.email = newEmail;
        }
        if (data.password && data.password.trim().length >= 6) {
          adminUpdate.passwordHash = hashPassword(data.password);
        }
        if (Object.keys(adminUpdate).length > 0) {
          await tx
            .update(admins)
            .set(adminUpdate)
            .where(eq(admins.email, oldEmail));
        }

        // 3. Update student custom fields
        // Clear old/current fields for targetId
        await tx
          .delete(studentCustomFields)
          .where(eq(studentCustomFields.studentId, targetId));

        if (data.customFields.length > 0) {
          const { or } = await import("drizzle-orm");
          const definitions = await tx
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
          const defMap: Record<string, string> = {};
          for (const d of definitions) {
            defMap[d.label] = d.id;
          }

          // Auto-create missing definitions
          for (const cf of data.customFields) {
            if (!defMap[cf.label]) {
              const newDefId = crypto.randomUUID();
              await tx.insert(customFieldDefinitions).values({
                id: newDefId,
                instituteId: data.instituteId,
                label: cf.label,
                type: cf.type,
                options: "[]",
                required: false,
                order: 0,
                createdAt: now,
              });
              defMap[cf.label] = newDefId;
            }
          }

          await tx.insert(studentCustomFields).values(
            data.customFields.map((cf) => ({
              id: crypto.randomUUID(),
              studentId: targetId,
              definitionId: defMap[cf.label],
              fieldValue: cf.value,
              createdAt: now,
            }))
          );
        }
      });

      return { success: true };
    } catch (error: any) {
      console.error("Error editing student:", error);
      return { success: false, error: error.message || "An unexpected error occurred while updating the student" };
    }
  });

// ─── Bulk Upload Students Server Function ────────────────────────────
export const bulkUploadStudentsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      fileBase64: z.string().min(1, "File content is required"),
      fileName: z.string().min(1, "File name is required"),
      instituteId: z.string().min(1, "Institute ID is required"),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, admins, customFieldDefinitions } = await import("../../db/schema");
      const { hashPassword } = await import("../auth.server");
      const { calculateTotalFee } = await import("../utils/feeCalculator");
      const { parseBulkFile } = await import("../utils/bulkParser");

      const fileBuffer = Buffer.from(data.fileBase64, "base64");
      const parsedStudents = await parseBulkFile(fileBuffer, data.fileName);

      if (parsedStudents.length === 0) {
        return { success: false, error: "No student records found in the uploaded file" };
      }

      const now = new Date();
      let createdCount = 0;

      // We run in a transaction for consistency
      await db.transaction(async (tx) => {
        for (const s of parsedStudents) {
          if (!s.name || !s.email) {
            throw new Error(`Invalid student data: Name and Email are required`);
          }

          const emailLower = s.email.toLowerCase();

          // Check duplicates in students
          const existingStudents = await tx
            .select()
            .from(students)
            .where(eq(students.email, emailLower))
            .limit(1);

          if (existingStudents.length > 0) {
            throw new Error(`Student with email ${s.email} already exists`);
          }

          // Check duplicates in admins
          const existingAdmins = await tx
            .select()
            .from(admins)
            .where(eq(admins.email, emailLower))
            .limit(1);

          if (existingAdmins.length > 0) {
            throw new Error(`Account with email ${s.email} already exists`);
          }

          const studentId = s.id ? s.id.trim() : crypto.randomUUID();

          // Check duplicates by ID
          const existingId = await tx
            .select()
            .from(students)
            .where(eq(students.id, studentId))
            .limit(1);

          if (existingId.length > 0) {
            throw new Error(`Student with ID ${studentId} already exists`);
          }

          const pwd = s.password || "demo1234";
          const passwordHash = hashPassword(pwd);

          // Calculate total fee
          const computedTotalFee = s.customFields && s.customFields.length > 0
            ? calculateTotalFee(s.customFields)
            : (s.totalFee || 0);

          // 1. Insert student
          await tx.insert(students).values({
            id: studentId,
            name: s.name,
            email: emailLower,
            phone: s.phone ?? null,
            parent: s.parent ?? null,
            course: s.course ?? null,
            semester: s.semester ?? null,
            feeCategory: s.feeCategory || "Tuition Fee",
            feePeriod: s.feePeriod || "Yearly",
            totalFee: computedTotalFee,
            paid: 0,
            status: "pending",
            instituteId: data.instituteId,
            createdAt: now,
          });

          // 2. Insert admin credentials
          await tx.insert(admins).values({
            id: crypto.randomUUID(),
            email: emailLower,
            passwordHash,
            role: "student",
            instituteId: data.instituteId,
            createdAt: now,
          });

          // 3. Insert custom fields
          if (s.customFields && s.customFields.length > 0) {
            const definitions = await tx
              .select()
              .from(customFieldDefinitions)
              .where(eq(customFieldDefinitions.instituteId, data.instituteId));
            const defMap: Record<string, string> = {};
            for (const d of definitions) {
              defMap[d.label] = d.id;
            }

            for (const cf of s.customFields) {
              if (!defMap[cf.label]) {
                const newDefId = crypto.randomUUID();
                await tx.insert(customFieldDefinitions).values({
                  id: newDefId,
                  instituteId: data.instituteId,
                  label: cf.label,
                  type: cf.type as any,
                  options: "[]",
                  required: false,
                  order: 0,
                  createdAt: now,
                });
                defMap[cf.label] = newDefId;
              }
            }

            await tx.insert(studentCustomFields).values(
              s.customFields.map((cf) => ({
                id: crypto.randomUUID(),
                studentId,
                definitionId: defMap[cf.label],
                fieldValue: cf.value,
                createdAt: now,
              }))
            );
          }

          createdCount++;
        }
      });

      return { success: true, count: createdCount };
    } catch (error: any) {
      console.error("Error bulk uploading students:", error);
      return { success: false, error: error.message || "An unexpected error occurred during bulk upload" };
    }
  });

// ─── List Courses Server Function ────────────────────────────────────
export const listCoursesFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq, and, isNotNull, ne } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students } = await import("../../db/schema");

      const list = await db
        .select({ course: students.course })
        .from(students)
        .where(
          and(
            eq(students.instituteId, data.instituteId),
            isNotNull(students.course),
            ne(students.course, "")
          )
        );

      const uniqueCourses = Array.from(new Set(list.map((r) => r.course as string)));
      return { success: true, courses: uniqueCourses };
    } catch (error: any) {
      console.error("Error listing courses:", error);
      return { success: false, courses: [], error: error.message };
    }
  });

// ─── List Custom Field Definitions Server Function ────────────────────
export const listCustomFieldDefinitionsFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { customFieldDefinitions } = await import("../../db/schema");

      const list = await db
        .select()
        .from(customFieldDefinitions)
        .where(eq(customFieldDefinitions.instituteId, data.instituteId));

      return { success: true, definitions: list };
    } catch (error: any) {
      console.error("Error listing custom field definitions:", error);
      return { success: false, definitions: [], error: error.message };
    }
  });

// ─── Save Custom Field Definitions Server Function ────────────────────
export const saveCustomFieldDefinitionsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
      definitions: z.array(
        z.object({
          id: z.string().optional(),
          label: z.string().min(1),
          type: z.string(),
          options: z.string().optional(),
          required: z.boolean(),
          order: z.number().default(0),
          applicableStreams: z.string().optional(),
          dependsOn: z.string().optional(),
          dependsOnValue: z.string().optional(),
        })
      ),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq, and, inArray } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { customFieldDefinitions } = await import("../../db/schema");
      const crypto = await import("crypto");

      await db.transaction(async (tx) => {
        const now = new Date();
        
        // 1. Get all definitions for all three streams in the database currently
        const allDefs = await tx
          .select()
          .from(customFieldDefinitions)
          .where(
            inArray(customFieldDefinitions.instituteId, [
              "stream_Inter",
              "stream_School",
              "stream_Engineering",
            ])
          );

        // 2. Identify the active institute stream category that we are saving from (e.g. "School" from "stream_School")
        const currentCategory = data.instituteId.replace("stream_", ""); // "Inter", "School", "Engineering"

        // 3. Keep track of all fields that are in the incoming payload.
        // We will synchronize these fields across ALL three streams based on their checked checkbox arrays.
        for (const def of data.definitions) {
          // Parse checked streams: e.g. ["Inter", "School", "Engineering"]
          let applicable: string[] = [];
          try {
            applicable = def.applicableStreams ? JSON.parse(def.applicableStreams) : [];
          } catch (e) {
            applicable = [];
          }

          // If no streams are selected, default it to only the current editing category
          if (applicable.length === 0) {
            applicable = [currentCategory];
          }

          // For each of the three standard stream categories:
          for (const cat of ["Inter", "School", "Engineering"]) {
            const streamId = `stream_${cat}`;
            const isApplicable = applicable.includes(cat);

            // Find if this field already exists in the database for this stream (by matching the unique label)
            const existing = allDefs.find(
              (d) => d.label.trim().toLowerCase() === def.label.trim().toLowerCase() && d.instituteId === streamId
            );

            if (isApplicable) {
              // Ensure it exists in this stream
              if (existing) {
                // Update existing field to match the new settings (type, options, required, order, applicableStreams, dependsOn, dependsOnValue)
                await tx
                  .update(customFieldDefinitions)
                  .set({
                    type: def.type as any,
                    options: def.options || "[]",
                    required: !!def.required,
                    order: def.order ?? 0,
                    applicableStreams: JSON.stringify(applicable),
                    dependsOn: def.dependsOn || null,
                    dependsOnValue: def.dependsOnValue || null,
                  })
                  .where(eq(customFieldDefinitions.id, existing.id));
              } else {
                // Insert a new row for this stream
                await tx.insert(customFieldDefinitions).values({
                  id: crypto.randomUUID(),
                  instituteId: streamId,
                  label: def.label,
                  type: def.type as any,
                  options: def.options || "[]",
                  required: !!def.required,
                  order: def.order ?? 0,
                  applicableStreams: JSON.stringify(applicable),
                  dependsOn: def.dependsOn || null,
                  dependsOnValue: def.dependsOnValue || null,
                  createdAt: now,
                });
              }
            } else {
              // If it is NOT checked for this stream, make sure it is deleted from this stream
              if (existing) {
                await tx
                  .delete(customFieldDefinitions)
                  .where(eq(customFieldDefinitions.id, existing.id));
              }
            }
          }
        }

        // 4. Finally, if the user deleted any fields from the current category builder form:
        // We find any fields in the database for the current stream category that were NOT in the incoming payload.
        // We delete them from the current category, and we also delete them from any other categories to fully remove them.
        const incomingLabels = data.definitions.map((d) => d.label.trim().toLowerCase());
        const currentDbFields = allDefs.filter((d) => d.instituteId === data.instituteId);
        
        for (const dbField of currentDbFields) {
          if (!incomingLabels.includes(dbField.label.trim().toLowerCase())) {
            // This field was deleted by the user!
            // Delete it from the current stream category
            await tx
              .delete(customFieldDefinitions)
              .where(eq(customFieldDefinitions.id, dbField.id));

            // Also delete it from all other stream categories to fully remove it
            await tx
              .delete(customFieldDefinitions)
              .where(
                and(
                  eq(customFieldDefinitions.label, dbField.label),
                  inArray(customFieldDefinitions.instituteId, [
                    "stream_Inter",
                    "stream_School",
                    "stream_Engineering",
                  ])
                )
              );
          }
        }
      });

      return { success: true };
    } catch (error: any) {
      console.error("Error saving custom field definitions:", error);
      return { success: false, error: error.message || "Failed to save fields" };
    }
  });

// ─── Update Student Fee Category Server Function ────────────────────
export const updateStudentFeeCategoryFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      studentId: z.string().min(1),
      feeCategory: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students } = await import("../../db/schema");
      
      await db
        .update(students)
        .set({ feeCategory: data.feeCategory })
        .where(eq(students.id, data.studentId));
        
      return { success: true };
    } catch (error: any) {
      console.error("Error updating student fee category:", error);
      return { success: false, error: error.message || "Failed to update fee category" };
    }
  });

// ─── Send Student Fee Reminder Server Function ────────────────────────
export const sendStudentReminderFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      studentId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, institutes, notifications } = await import("../../db/schema");

      const studentList = await db
        .select()
        .from(students)
        .where(eq(students.id, data.studentId))
        .limit(1);

      if (studentList.length === 0) {
        return { success: false, error: "Student profile not found" };
      }

      const student = studentList[0];
      const pending = Math.max(0, (student.totalFee || 0) - (student.paid || 0));

      // Determine notification channel from institute preferences
      let channel: "in_app" | "email" | "sms" | "email_sms" = "in_app";
      let instituteId = student.instituteId || "";
      if (student.instituteId) {
        const insts = await db
          .select()
          .from(institutes)
          .where(eq(institutes.id, student.instituteId))
          .limit(1);
        if (insts.length > 0) {
          const inst = insts[0];
          if (inst.smsReminders && inst.emailReminders) {
            channel = "email_sms";
          } else if (inst.emailReminders) {
            channel = "email";
          } else if (inst.smsReminders) {
            channel = "sms";
          }
        }
      }

      // Persist the notification in the database
      const notifId = crypto.randomUUID();
      const title = "Fee Reminder";
      const message = `Dear ${student.name}, you have an outstanding fee balance of ₹${pending.toLocaleString("en-IN")}. Please clear your dues at the earliest.`;

      await db.insert(notifications).values({
        id: notifId,
        instituteId,
        studentId: data.studentId,
        type: "fee_reminder",
        title,
        message,
        channel,
        isRead: false,
        sentBy: "admin",
        createdAt: new Date(),
      });

      const channelLabel =
        channel === "email_sms" ? "SMS & In-App" :
        channel === "email" ? "In-App" :
        channel === "sms" ? "SMS" :
        "In-App";

      console.log(`[Notification] Sent fee reminder to ${student.name} (${student.email}) via ${channelLabel}`);

      return {
        success: true,
        message: `Reminder sent to ${student.name} via ${channelLabel} successfully!`,
      };
    } catch (error: any) {
      console.error("Error sending student reminder:", error);
      return { success: false, error: error.message || "Failed to send reminder" };
    }
  });

// ─── Delete Student Server Function ──────────────────────────────────
export const deleteStudentFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      studentId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { students, studentCustomFields, admins, notifications, transactions } = await import("../../db/schema");

      // 1. Verify student exists to get the email and check status
      const studentProfiles = await db
        .select()
        .from(students)
        .where(eq(students.id, data.studentId))
        .limit(1);

      if (studentProfiles.length === 0) {
        return { success: false, error: "Student not found" };
      }

      const student = studentProfiles[0];

      // 2. Run delete queries in a transaction
      await db.transaction(async (tx) => {
        // Delete student custom field values
        await tx.delete(studentCustomFields).where(eq(studentCustomFields.studentId, data.studentId));

        // Delete notifications
        await tx.delete(notifications).where(eq(notifications.studentId, data.studentId));

        // Delete transactions
        await tx.delete(transactions).where(eq(transactions.studentId, data.studentId));

        // Delete login credentials from admins table matching student email and role
        await tx.delete(admins).where(
          eq(admins.email, student.email)
        );

        // Delete student profile
        await tx.delete(students).where(eq(students.id, data.studentId));
      });

      return { success: true, message: `Student ${student.name} and their account deleted successfully` };
    } catch (error: any) {
      console.error("Error deleting student:", error);
      return { success: false, error: error.message || "Failed to delete student account" };
    }
  });

// ─── Save Institute Custom Field Definitions Server Function ──────────
export const saveInstituteCustomFieldDefinitionsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
      definitions: z.array(
        z.object({
          id: z.string().optional(),
          label: z.string().min(1),
          type: z.enum(["text", "number", "email", "phone", "date", "dropdown", "checkbox", "radio", "textarea", "file"]),
          options: z.string().optional(),
          required: z.boolean(),
          order: z.number().default(0),
        })
      ),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq, and } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { customFieldDefinitions } = await import("../../db/schema");
      const crypto = await import("crypto");

      await db.transaction(async (tx) => {
        const now = new Date();

        // 1. Fetch current definitions for this specific institute in the database
        const currentDefs = await tx
          .select()
          .from(customFieldDefinitions)
          .where(eq(customFieldDefinitions.instituteId, data.instituteId));

        // 2. Identify fields to keep (insert or update)
        const incomingIds = new Set<string>();

        for (const def of data.definitions) {
          const fieldId = def.id && !def.id.startsWith("cf_") ? def.id : crypto.randomUUID();
          incomingIds.add(fieldId);

          const existing = currentDefs.find((d) => d.id === def.id || (d.label.trim().toLowerCase() === def.label.trim().toLowerCase()));

          if (existing) {
            incomingIds.add(existing.id);
            await tx
              .update(customFieldDefinitions)
              .set({
                label: def.label,
                type: def.type as any,
                options: def.options || "[]",
                required: !!def.required,
                order: def.order ?? 0,
              })
              .where(eq(customFieldDefinitions.id, existing.id));
          } else {
            await tx.insert(customFieldDefinitions).values({
              id: fieldId,
              instituteId: data.instituteId,
              label: def.label,
              type: def.type as any,
              options: def.options || "[]",
              required: !!def.required,
              order: def.order ?? 0,
              applicableStreams: "[]", // N/A for institute-specific fields
              createdAt: now,
            });
          }
        }

        // 3. Delete any definitions that are not in the incoming payload
        for (const dbField of currentDefs) {
          const isDeletedByLabel = !data.definitions.some(d => d.label.trim().toLowerCase() === dbField.label.trim().toLowerCase());
          const isDeletedById = !data.definitions.some(d => d.id === dbField.id);
          
          if (isDeletedByLabel && isDeletedById) {
            await tx
              .delete(customFieldDefinitions)
              .where(eq(customFieldDefinitions.id, dbField.id));
          }
        }
      });

      return { success: true };
    } catch (error: any) {
      console.error("Error saving institute custom field definitions:", error);
      return { success: false, error: error.message };
    }
  });



