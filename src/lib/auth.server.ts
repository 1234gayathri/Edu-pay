import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { admins, institutes } from "../db/schema";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "default_jwt_secret_must_be_extremely_long_and_secure_for_edupay_2024"
);

const SESSION_COOKIE_NAME = "edupay_session";

// 1. Password Hashing and Verification
export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

// 2. JWT Session Token Signing and Verification
export async function signSessionToken(payload: {
  userId: string;
  role: string;
  instituteId: string | null;
}) {
  return new SignJWT(payload as any)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(JWT_SECRET);
}

export async function verifySessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as { userId: string; role: string; instituteId: string | null };
  } catch {
    return null;
  }
}

// 3. Cookie helpers using TanStack Start's own server utilities
// These use getH3Event() internally which is compatible with the Start server runtime

export async function setSessionCookie(token: string) {
  try {
    // Use TanStack Start's server-side setCookie helper
    setCookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
      path: "/",
    });
  } catch (error) {
    console.error("Failed to set session cookie:", error);
  }
}

export async function deleteSessionCookie() {
  try {
    deleteCookie(SESSION_COOKIE_NAME, { path: "/" });
  } catch (error) {
    console.error("Failed to delete session cookie:", error);
  }
}

export async function getSessionUser() {
  try {
    // Use TanStack Start's server-side getCookie helper
    const token = getCookie(SESSION_COOKIE_NAME);

    if (!token) return null;

    return await verifySessionToken(token);
  } catch (error) {
    console.error("Error retrieving session user:", error);
    return null;
  }
}

export async function getCurrentUserSession() {
  try {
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

    let studentName = null;
    let studentId = null;
    if (adminUser.role === "student") {
      const { students } = await import("../db/schema");
      const studentProfiles = await db
        .select()
        .from(students)
        .where(eq(students.email, adminUser.email))
        .limit(1);
      if (studentProfiles.length > 0) {
        studentName = studentProfiles[0].name;
        studentId = studentProfiles[0].id;
      }
    }

    return {
      success: true,
      user: { 
        id: adminUser.id, 
        email: adminUser.email, 
        role: adminUser.role,
        studentName,
        studentId
      },
      institute,
    };
  } catch (error) {
    console.error("Error fetching current session user in server auth:", error);
    return { success: false, user: null, institute: null };
  }
}

