import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Send Notification to a Single Student ─────────────────────────────
export const sendNotificationFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
      studentId: z.string().min(1),
      type: z.enum(["fee_reminder", "payment_confirmation", "general"]).default("fee_reminder"),
      title: z.string().min(1),
      message: z.string().min(1),
      sentBy: z.string().optional(),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { db } = await import("../../db");
      const { notifications, students, institutes } = await import("../../db/schema");
      const { eq } = await import("drizzle-orm");

      // Verify student exists
      const studentList = await db.select().from(students).where(eq(students.id, data.studentId)).limit(1);
      if (studentList.length === 0) {
        return { success: false, error: "Student not found" };
      }
      const student = studentList[0];

      // Determine notification channel from institute preferences
      let channel: "in_app" | "email" | "sms" | "email_sms" = "in_app";
      if (student.instituteId) {
        const instList = await db.select().from(institutes).where(eq(institutes.id, student.instituteId)).limit(1);
        if (instList.length > 0) {
          const inst = instList[0];
          const hasEmail = inst.emailReminders;
          const hasSms = inst.smsReminders;
          if (hasEmail && hasSms) channel = "email_sms";
          else if (hasEmail) channel = "email";
          else if (hasSms) channel = "sms";
        }
      }

      const id = crypto.randomUUID();
      await db.insert(notifications).values({
        id,
        instituteId: data.instituteId,
        studentId: data.studentId,
        type: data.type,
        title: data.title,
        message: data.message,
        channel,
        isRead: false,
        sentBy: data.sentBy || "admin",
        createdAt: new Date(),
      });

      const channelLabel =
        channel === "email_sms" ? "SMS & In-App" :
        channel === "email" ? "In-App" :
        channel === "sms" ? "SMS" :
        "In-App";

      console.log(`[Notification] Sent "${data.title}" to ${student.name} (${student.email}) via ${channelLabel}`);

      return {
        success: true,
        notificationId: id,
        message: `Reminder sent to ${student.name} via ${channelLabel} successfully!`,
      };
    } catch (error: any) {
      console.error("Error sending notification:", error);
      return { success: false, error: error.message || "Failed to send notification" };
    }
  });

// ─── Send Bulk Notifications to Multiple Students ──────────────────────
export const sendBulkNotificationsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
      studentIds: z.array(z.string().min(1)).min(1),
      type: z.enum(["fee_reminder", "payment_confirmation", "general"]).default("fee_reminder"),
      title: z.string().min(1),
      message: z.string().min(1),
      sentBy: z.string().optional(),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { db } = await import("../../db");
      const { notifications, students, institutes } = await import("../../db/schema");
      const { eq, inArray } = await import("drizzle-orm");

      // Get institute notification preferences
      let channel: "in_app" | "email" | "sms" | "email_sms" = "in_app";
      const instList = await db.select().from(institutes).where(eq(institutes.id, data.instituteId)).limit(1);
      if (instList.length > 0) {
        const inst = instList[0];
        const hasEmail = inst.emailReminders;
        const hasSms = inst.smsReminders;
        if (hasEmail && hasSms) channel = "email_sms";
        else if (hasEmail) channel = "email";
        else if (hasSms) channel = "sms";
      }

      // Get all student names for the message
      const studentList = await db.select().from(students).where(inArray(students.id, data.studentIds));
      const studentMap = new Map(studentList.map((s) => [s.id, s]));

      const now = new Date();
      const values = data.studentIds
        .filter((sid) => studentMap.has(sid))
        .map((sid) => {
          const stu = studentMap.get(sid)!;
          const pending = Math.max(0, (stu.totalFee || 0) - (stu.paid || 0));
          // Personalize message with student fee details
          const personalMsg = data.message.replace("{amount}", `₹${pending.toLocaleString("en-IN")}`).replace("{name}", stu.name);
          return {
            id: crypto.randomUUID(),
            instituteId: data.instituteId,
            studentId: sid,
            type: data.type,
            title: data.title,
            message: personalMsg,
            channel,
            isRead: false,
            sentBy: data.sentBy || "admin",
            createdAt: now,
          };
        });

      if (values.length > 0) {
        await db.insert(notifications).values(values);
      }

      const channelLabel =
        channel === "email_sms" ? "SMS & In-App" :
        channel === "email" ? "In-App" :
        channel === "sms" ? "SMS" :
        "In-App";

      console.log(`[Bulk Notification] Sent "${data.title}" to ${values.length} students via ${channelLabel}`);

      return {
        success: true,
        count: values.length,
        message: `Reminders sent to ${values.length} students via ${channelLabel} successfully!`,
      };
    } catch (error: any) {
      console.error("Error sending bulk notifications:", error);
      return { success: false, error: error.message || "Failed to send bulk notifications" };
    }
  });

// ─── Get Notifications for the Logged-In Student ───────────────────────
export const getStudentNotificationsFn = createServerFn({ method: "GET" })
  .handler(async () => {
    try {
      const { getSessionUser } = await import("../auth.server");
      const { db } = await import("../../db");
      const { notifications, admins } = await import("../../db/schema");
      const { eq, desc } = await import("drizzle-orm");

      const session = await getSessionUser();
      if (!session) return { success: false, error: "Not authenticated" };
      const userId = session.userId;

      // Get admin record → find student by email
      const adminList = await db.select().from(admins).where(eq(admins.id, userId)).limit(1);
      if (adminList.length === 0) return { success: false, error: "User not found" };

      const admin = adminList[0];
      if (admin.role !== "student") return { success: false, error: "Not a student account" };

      // For student role, find the student record via email
      const { students } = await import("../../db/schema");
      const studentList = await db.select().from(students).where(eq(students.email, admin.email)).limit(1);
      if (studentList.length === 0) return { success: false, error: "Student profile not found" };

      const student = studentList[0];

      // Fetch notifications sorted by newest first
      const notifList = await db
        .select()
        .from(notifications)
        .where(eq(notifications.studentId, student.id))
        .orderBy(desc(notifications.createdAt))
        .limit(50);

      const unreadCount = notifList.filter((n) => !n.isRead).length;

      return {
        success: true,
        notifications: notifList.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          message: n.message,
          channel: n.channel,
          isRead: n.isRead,
          sentBy: n.sentBy,
          createdAt: n.createdAt ? n.createdAt.toISOString() : new Date().toISOString(),
        })),
        unreadCount,
      };
    } catch (error: any) {
      console.error("Error fetching student notifications:", error);
      return { success: false, error: error.message || "Failed to fetch notifications" };
    }
  });

// ─── Mark a Single Notification as Read ────────────────────────────────
export const markNotificationReadFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      notificationId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { db } = await import("../../db");
      const { notifications } = await import("../../db/schema");
      const { eq } = await import("drizzle-orm");

      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.id, data.notificationId));

      return { success: true };
    } catch (error: any) {
      console.error("Error marking notification as read:", error);
      return { success: false, error: error.message || "Failed to mark as read" };
    }
  });

// ─── Mark All Notifications as Read for a Student ──────────────────────
export const markAllNotificationsReadFn = createServerFn({ method: "POST" })
  .handler(async () => {
    try {
      const { getSessionUser } = await import("../auth.server");
      const { db } = await import("../../db");
      const { notifications, admins, students } = await import("../../db/schema");
      const { eq, and } = await import("drizzle-orm");

      const session = await getSessionUser();
      if (!session) return { success: false, error: "Not authenticated" };
      const userId = session.userId;

      const adminList = await db.select().from(admins).where(eq(admins.id, userId)).limit(1);
      if (adminList.length === 0 || adminList[0].role !== "student") {
        return { success: false, error: "Not a student account" };
      }

      const studentList = await db.select().from(students).where(eq(students.email, adminList[0].email)).limit(1);
      if (studentList.length === 0) return { success: false, error: "Student not found" };

      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.studentId, studentList[0].id), eq(notifications.isRead, false)));

      return { success: true };
    } catch (error: any) {
      console.error("Error marking all notifications as read:", error);
      return { success: false, error: error.message || "Failed to mark all as read" };
    }
  });

// ─── Get All Sent Notifications for Admin View ─────────────────────────
export const getAdminNotificationsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { db } = await import("../../db");
      const { notifications, students } = await import("../../db/schema");
      const { eq, desc } = await import("drizzle-orm");

      const notifList = await db
        .select({
          id: notifications.id,
          studentId: notifications.studentId,
          studentName: students.name,
          studentEmail: students.email,
          course: students.course,
          type: notifications.type,
          title: notifications.title,
          message: notifications.message,
          channel: notifications.channel,
          isRead: notifications.isRead,
          sentBy: notifications.sentBy,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .leftJoin(students, eq(notifications.studentId, students.id))
        .where(eq(notifications.instituteId, data.instituteId))
        .orderBy(desc(notifications.createdAt))
        .limit(100);

      return {
        success: true,
        notifications: notifList.map((n) => ({
          ...n,
          createdAt: n.createdAt ? n.createdAt.toISOString() : new Date().toISOString(),
        })),
      };
    } catch (error: any) {
      console.error("Error fetching admin notifications:", error);
      return { success: false, error: error.message || "Failed to fetch notifications" };
    }
  });

// ─── Get Unread Count for Student ──────────────────────────────────────
export const getUnreadCountFn = createServerFn({ method: "GET" })
  .handler(async () => {
    try {
      const { getSessionUser } = await import("../auth.server");
      const { db } = await import("../../db");
      const { notifications, admins, students } = await import("../../db/schema");
      const { eq, and, count } = await import("drizzle-orm");

      const session = await getSessionUser();
      if (!session) return { success: false, count: 0 };
      const userId = session.userId;

      const adminList = await db.select().from(admins).where(eq(admins.id, userId)).limit(1);
      if (adminList.length === 0 || adminList[0].role !== "student") return { success: false, count: 0 };

      const studentList = await db.select().from(students).where(eq(students.email, adminList[0].email)).limit(1);
      if (studentList.length === 0) return { success: false, count: 0 };

      const result = await db
        .select({ value: count() })
        .from(notifications)
        .where(and(eq(notifications.studentId, studentList[0].id), eq(notifications.isRead, false)));

      return { success: true, count: Number(result[0]?.value ?? 0) };
    } catch (error: any) {
      console.error("Error fetching unread count:", error);
      return { success: false, count: 0 };
    }
  });
