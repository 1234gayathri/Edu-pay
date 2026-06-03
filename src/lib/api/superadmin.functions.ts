import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import bcrypt from "bcryptjs";

// --- Institutes ---

export const listInstitutesFn = createServerFn({ method: "GET" })
  .handler(async () => {
    try {
      const { db } = await import("../../db");
      const { institutes } = await import("../../db/schema");
      
      const list = await db.select().from(institutes);
      return { success: true, institutes: list };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to list institutes" };
    }
  });

export const createInstituteFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().min(1),
      email: z.string().email("Valid admin email is required"),
      password: z.string().min(6, "Password must be at least 6 characters"),
      phone: z.string().optional(),
      streamAccess: z.string().optional(),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { institutes, admins } = await import("../../db/schema");
      const crypto = await import("crypto");

      // Check if admin email already exists
      const existing = await db
        .select()
        .from(admins)
        .where(eq(admins.email, data.email.toLowerCase()))
        .limit(1);

      if (existing.length > 0) {
        return { success: false, error: "An account with this email already exists" };
      }

      const instituteId = crypto.randomUUID();
      const adminId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(data.password, 10);

      await db.transaction(async (tx) => {
        // 1. Create institute
        await tx.insert(institutes).values({
          id: instituteId,
          name: data.name,
          email: data.email.toLowerCase(),
          phone: data.phone || null,
          isActive: true,
          streamAccess: data.streamAccess || "[]",
        });

        // 2. Create admin account linked to this institute
        await tx.insert(admins).values({
          id: adminId,
          email: data.email.toLowerCase(),
          passwordHash,
          instituteId,
          role: "admin",
          isActive: true,
        });
      });

      return { success: true, instituteId };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to create institute" };
    }
  });

export const updateInstituteFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1),
      name: z.string().optional(),
      isActive: z.boolean().optional(),
      streamAccess: z.string().optional(), // JSON array
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { institutes } = await import("../../db/schema");
      
      const updateData: any = {};
      if (data.name !== undefined) updateData.name = data.name;
      if (data.isActive !== undefined) updateData.isActive = data.isActive;
      if (data.streamAccess !== undefined) updateData.streamAccess = data.streamAccess;

      await db.update(institutes).set(updateData).where(eq(institutes.id, data.id));
      
      return { success: true };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to update institute" };
    }
  });

export const deleteInstituteFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    try {
      const { eq, inArray } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { institutes, admins, students, studentCustomFields, transactions, notifications } = await import("../../db/schema");
      
      await db.transaction(async (tx) => {
        // Find all student IDs belonging to this institute
        const instituteStudents = await tx
          .select({ id: students.id })
          .from(students)
          .where(eq(students.instituteId, data.id));
        const studentIds = instituteStudents.map((s) => s.id);

        // Delete all child data referencing these students
        if (studentIds.length > 0) {
          await tx
            .delete(studentCustomFields)
            .where(inArray(studentCustomFields.studentId, studentIds));
          await tx
            .delete(notifications)
            .where(inArray(notifications.studentId, studentIds));
          await tx
            .delete(transactions)
            .where(inArray(transactions.studentId, studentIds));
        }

        // Also delete any other notifications or transactions for this institute directly
        await tx.delete(notifications).where(eq(notifications.instituteId, data.id));
        await tx.delete(transactions).where(eq(transactions.instituteId, data.id));

        // Delete students and admins
        await tx.delete(students).where(eq(students.instituteId, data.id));
        await tx.delete(admins).where(eq(admins.instituteId, data.id));

        // Finally delete the institute
        await tx.delete(institutes).where(eq(institutes.id, data.id));
      });
      
      return { success: true };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to delete institute" };
    }
  });

// --- Admins ---

export const listAdminsFn = createServerFn({ method: "GET" })
  .inputValidator(z.object({ instituteId: z.string().optional() }).optional())
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { admins } = await import("../../db/schema");
      
      let query = db.select().from(admins);
      if (data?.instituteId) {
        query = query.where(eq(admins.instituteId, data.instituteId)) as any;
      }
      
      const list = await query;
      return { success: true, admins: list };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to list admins" };
    }
  });

export const createAdminFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
      email: z.string().email(),
      password: z.string().min(6),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { db } = await import("../../db");
      const { admins } = await import("../../db/schema");
      const crypto = await import("crypto");
      
      const id = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(data.password, 10);

      await db.insert(admins).values({
        id,
        email: data.email,
        passwordHash,
        instituteId: data.instituteId,
        role: "admin",
        isActive: true,
      });

      return { success: true, adminId: id };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to create admin" };
    }
  });

export const updateAdminFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1),
      email: z.string().email().optional(),
      password: z.string().min(6).optional(),
      isActive: z.boolean().optional(),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { admins } = await import("../../db/schema");
      
      const updateData: any = {};
      if (data.email) updateData.email = data.email;
      if (data.isActive !== undefined) updateData.isActive = data.isActive;
      if (data.password) {
        updateData.passwordHash = await bcrypt.hash(data.password, 10);
      }

      await db.update(admins).set(updateData).where(eq(admins.id, data.id));
      
      return { success: true };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to update admin" };
    }
  });

export const deleteAdminFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { admins } = await import("../../db/schema");
      
      await db.delete(admins).where(eq(admins.id, data.id));
      
      return { success: true };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to delete admin" };
    }
  });

// --- Dashboard Stats ---

export const getDashboardStatsFn = createServerFn({ method: "GET" })
  .handler(async () => {
    try {
      const { eq, sql } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { institutes, admins, students, transactions } = await import("../../db/schema");

      // Fetch all stats in parallel
      const [allInstitutes, allAdmins, allStudents, revenueResult] = await Promise.all([
        db.select().from(institutes),
        db.select().from(admins),
        db.select().from(students),
        db.select({ total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)` }).from(transactions),
      ]);

      const totalInstitutes = allInstitutes.length;
      const activeInstitutes = allInstitutes.filter((i) => i.isActive).length;
      const inactiveInstitutes = totalInstitutes - activeInstitutes;
      const totalAdmins = allAdmins.filter((a) => a.role === "admin").length;
      const totalStudents = allStudents.length;
      const totalRevenue = revenueResult[0]?.total || 0;

      // Count unique stream categories across all institutes
      const streamCategorySet = new Set<string>();
      const CATEGORY_MAP: Record<string, string> = {};
      // Build category map for each stream key -> category name
      const STREAM_CATEGORIES = [
        { name: "Inter", streams: ["MPC", "BiPC", "MEC", "CEC", "HEC"] },
        { name: "Engineering", streams: ["CSE", "ECE", "EEE", "Mechanical", "Civil", "Chemical"] },
        { name: "School", streams: ["Nursery", "LKG", "UKG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10"] },
      ];
      STREAM_CATEGORIES.forEach((cat) => {
        cat.streams.forEach((s) => {
          CATEGORY_MAP[s] = cat.name;
        });
      });

      allInstitutes.forEach((inst) => {
        try {
          const streams: string[] = JSON.parse(inst.streamAccess || "[]");
          streams.forEach((s) => {
            const catName = CATEGORY_MAP[s];
            if (catName) streamCategorySet.add(catName);
          });
        } catch {}
      });

      return {
        success: true,
        stats: {
          totalInstitutes,
          activeInstitutes,
          inactiveInstitutes,
          totalAdmins,
          totalStudents,
          totalRevenue,
          totalStreamCategories: streamCategorySet.size,
        },
      };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to get dashboard stats" };
    }
  });
