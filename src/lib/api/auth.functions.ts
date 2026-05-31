import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// 1. Institute & Admin Registration Server Function
export const registerAdminFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteName: z.string().min(2, "Institute name must be at least 2 characters"),
      email: z.string().email("Invalid email address"),
      phone: z.string().optional(),
      address: z.string().optional(),
      logoUrl: z.string().nullable().optional(),
      password: z.string().min(6, "Password must be at least 6 characters"),
    })
  )
  .handler(async ({ data }) => {
    try {
      // Dynamic server-only imports inside the handler to prevent Vite from bundling them into the client
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { admins, institutes } = await import("../../db/schema");
      const { hashPassword } = await import("../auth.server");

      // Check if admin email already exists
      const existingAdmins = await db
        .select()
        .from(admins)
        .where(eq(admins.email, data.email.toLowerCase()))
        .limit(1);

      if (existingAdmins.length > 0) {
        return { success: false, error: "An administrator with this email already exists" };
      }

      // Create new institute record
      const instituteId = crypto.randomUUID();
      await db.insert(institutes).values({
        id: instituteId,
        name: data.instituteName,
        email: data.email.toLowerCase(),
        phone: data.phone ?? null,
        address: data.address ?? null,
        logoUrl: data.logoUrl ?? null,
      });

      // Create new admin record linked to the institute
      const adminId = crypto.randomUUID();
      const passwordHash = hashPassword(data.password);
      
      await db.insert(admins).values({
        id: adminId,
        email: data.email.toLowerCase(),
        passwordHash,
        role: "admin",
        instituteId,
      });

      return {
        success: true,
        admin: { id: adminId, email: data.email.toLowerCase(), role: "admin" },
        institute: { id: instituteId, name: data.instituteName },
      };
    } catch (error: any) {
      console.error("Error during registration server execution:", error);
      return { success: false, error: error.message || "An unexpected error occurred during registration" };
    }
  });

// 2. Admin & Student Login Server Function
export const loginAdminFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z.string().min(1, "Email or Student ID is required"),
      password: z.string().min(1, "Password is required"),
      role: z.enum(["admin", "student"]),
    })
  )
  .handler(async ({ data }) => {
    try {
      // Dynamic server-only imports inside the handler
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { admins, institutes, students } = await import("../../db/schema");
      const { verifyPassword, signSessionToken, setSessionCookie } = await import("../auth.server");

      let userEmail = "";
      if (data.role === "student") {
        // Query student by student ID (which was passed in data.email input field)
        const studentProfiles = await db
          .select()
          .from(students)
          .where(eq(students.id, data.email.trim()))
          .limit(1);

        if (studentProfiles.length === 0) {
          return { success: false, error: "Invalid Student ID or password" };
        }
        userEmail = studentProfiles[0].email;
      } else {
        userEmail = data.email.trim().toLowerCase();
      }

      // Query admin or student by resolved email
      const users = await db
        .select()
        .from(admins)
        .where(eq(admins.email, userEmail))
        .limit(1);

      if (users.length === 0) {
        return { success: false, error: data.role === "student" ? "Invalid Student ID or password" : "Invalid email or password" };
      }

      const adminUser = users[0];

      // Verify the user's role matches what they requested
      if (adminUser.role !== data.role) {
        return { success: false, error: `Account exists but is not registered as a ${data.role}` };
      }

      // Verify password
      const isPasswordValid = verifyPassword(data.password, adminUser.passwordHash);
      if (!isPasswordValid) {
        return { success: false, error: data.role === "student" ? "Invalid Student ID or password" : "Invalid email or password" };
      }

      // Fetch institute details if any
      let institute = null;
      if (adminUser.instituteId) {
        const insts = await db
          .select()
          .from(institutes)
          .where(eq(institutes.id, adminUser.instituteId))
          .limit(1);
        if (insts.length > 0) {
          institute = insts[0];
        }
      }

      // Sign JWT session token and set cookie
      const token = await signSessionToken({
        userId: adminUser.id,
        role: adminUser.role,
        instituteId: adminUser.instituteId,
      });
      await setSessionCookie(token);

      return {
        success: true,
        admin: { id: adminUser.id, email: adminUser.email, role: adminUser.role },
        institute: institute ? { id: institute.id, name: institute.name } : null,
      };
    } catch (error: any) {
      console.error("Error during login server execution:", error);
      return { success: false, error: error.message || "An unexpected error occurred during login" };
    }
  });

// 3. Get Current User Session Server Function
export const getCurrentUserFn = createServerFn({ method: "GET" })
  .handler(async () => {
    try {
      // Dynamic server-only imports inside the handler
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { admins, institutes } = await import("../../db/schema");
      const { getSessionUser } = await import("../auth.server");

      const session = await getSessionUser();
      if (!session) {
        return { success: false, user: null, institute: null };
      }

      // Fetch fresh details from database
      const users = await db
        .select()
        .from(admins)
        .where(eq(admins.id, session.userId))
        .limit(1);

      if (users.length === 0) {
        return { success: false, user: null, institute: null };
      }

      const adminUser = users[0];
      let institute = null;

      if (adminUser.instituteId) {
        const insts = await db
          .select()
          .from(institutes)
          .where(eq(institutes.id, adminUser.instituteId))
          .limit(1);
        if (insts.length > 0) {
          institute = insts[0];
        }
      }

      return {
        success: true,
        user: { id: adminUser.id, email: adminUser.email, role: adminUser.role },
        institute,
      };
    } catch (error) {
      console.error("Error fetching current session user:", error);
      return { success: false, user: null, institute: null };
    }
  });

// 4. Logout Server Function
export const logoutFn = createServerFn({ method: "POST" })
  .handler(async () => {
    const { deleteSessionCookie } = await import("../auth.server");
    await deleteSessionCookie();
    return { success: true };
  });
