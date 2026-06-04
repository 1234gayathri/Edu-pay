import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Add Employee Server Function ────────────────────────────────────────
export const addEmployeeFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1, "Employee ID is required"),
      name: z.string().min(1, "Employee name is required"),
      email: z.string().email("Invalid email address"),
      phone: z.string().optional(),
      position: z.string().optional(),
      department: z.string().optional(),
      instituteId: z.string().min(1, "Institute ID is required"),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { employees } = await import("../../db/schema");

      // Ensure unique ID
      const existing = await db
        .select()
        .from(employees)
        .where(eq(employees.id, data.id.trim()))
        .limit(1);
      if (existing.length > 0) {
        return { success: false, error: "Employee with this ID already exists" };
      }

      // Ensure unique email
      const existingEmail = await db
        .select()
        .from(employees)
        .where(eq(employees.email, data.email.toLowerCase()))
        .limit(1);
      if (existingEmail.length > 0) {
        return { success: false, error: "Employee with this email already exists" };
      }

      await db.insert(employees).values({
        id: data.id.trim(),
        name: data.name,
        email: data.email.toLowerCase(),
        phone: data.phone ?? null,
        position: data.position ?? null,
        department: data.department ?? null,
        instituteId: data.instituteId,
        createdAt: new Date(),
      });

      return { success: true, employeeId: data.id.trim() };
    } catch (error: any) {
      console.error("Error adding employee:", error);
      return { success: false, error: error.message || "Unexpected error while adding employee" };
    }
  });

// ─── List Employees Server Function ────────────────────────────────────────
export const listEmployeesFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({ instituteId: z.string().min(1) })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { employees } = await import("../../db/schema");
      const employeesList = await db.select().from(employees).where(eq(employees.instituteId, data.instituteId));
      return { success: true, employees: employeesList };
    } catch (error: any) {
      console.error("Error listing employees:", error);
      return { success: false, error: error.message || "Unexpected error while fetching employees" };
    }
  });

// ─── Get Employee Details Server Function ────────────────────────────────────
export const getEmployeeDetailsFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({ employeeId: z.string().min(1) })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { employees } = await import("../../db/schema");
      const result = await db.select().from(employees).where(eq(employees.id, data.employeeId)).limit(1);
      if (result.length === 0) {
        return { success: false, error: "Employee not found" };
      }
      return { success: true, employee: result[0] };
    } catch (error: any) {
      console.error("Error fetching employee details:", error);
      return { success: false, error: error.message || "Unexpected error" };
    }
  });

// ─── Edit Employee Server Function ────────────────────────────────────────
export const editEmployeeFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1, "Employee ID is required"),
      name: z.string().optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      position: z.string().optional(),
      department: z.string().optional(),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { employees } = await import("../../db/schema");
      const updatePayload: any = {};
      if (data.name) updatePayload.name = data.name;
      if (data.email) updatePayload.email = data.email.toLowerCase();
      if (data.phone) updatePayload.phone = data.phone;
      if (data.position) updatePayload.position = data.position;
      if (data.department) updatePayload.department = data.department;

      if (Object.keys(updatePayload).length === 0) {
        return { success: false, error: "No fields to update" };
      }

      await db.update(employees).set(updatePayload).where(eq(employees.id, data.id));
      return { success: true };
    } catch (error: any) {
      console.error("Error editing employee:", error);
      return { success: false, error: error.message || "Unexpected error while editing" };
    }
  });

// ─── Delete Employee Server Function ────────────────────────────────────────
export const deleteEmployeeFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ employeeId: z.string().min(1) })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { employees } = await import("../../db/schema");
      await db.delete(employees).where(eq(employees.id, data.employeeId));
      return { success: true };
    } catch (error: any) {
      console.error("Error deleting employee:", error);
      return { success: false, error: error.message || "Unexpected error while deleting" };
    }
  });
