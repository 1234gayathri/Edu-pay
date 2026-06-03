import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Update due date for an institute
export const setDueDateFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
      dueDate: z.string().optional(), // expected ISO date string or empty
      dueDateLabel: z.string().optional(),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { institutes } = await import("../../db/schema");

      await db
        .update(institutes)
        .set({
          dueDate: data.dueDate ?? null,
          dueDateLabel: data.dueDateLabel ?? "Fee Due Date",
        })
        .where(eq(institutes.id, data.instituteId));

      return { success: true };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to set due date" };
    }
  });

// Get institute settings (for receipt page and student views)
export const getInstituteSettingsFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      instituteId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { institutes } = await import("../../db/schema");

      const result = await db
        .select()
        .from(institutes)
        .where(eq(institutes.id, data.instituteId))
        .limit(1);

      if (result.length === 0) {
        return { success: false, error: "Institute not found", settings: null };
      }

      const inst = result[0];
      return {
        success: true,
        settings: {
          id: inst.id,
          name: inst.name,
          email: inst.email,
          phone: inst.phone,
          website: inst.website,
          address: inst.address,
          logoUrl: inst.logoUrl,
          sigUrl: inst.sigUrl,
          receiptPrefix: inst.receiptPrefix,
          startingNumber: inst.startingNumber,
          showQrCode: inst.showQrCode,
          autoEmailReceipt: inst.autoEmailReceipt,
          watermarkOnPdf: inst.watermarkOnPdf,
          emailReminders: inst.emailReminders,
          smsReminders: inst.smsReminders,
          darkModeForAdmins: inst.darkModeForAdmins,
          accentTheme: inst.accentTheme,
          dueDate: inst.dueDate,
          dueDateLabel: inst.dueDateLabel,
          streamAccess: inst.streamAccess,
        },
      };
    } catch (err: any) {
      console.error(err);
      return { success: false, error: err.message || "Failed to fetch institute settings", settings: null };
    }
  });

// Save institute settings
export const saveInstituteSettingsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      email: z.string().nullable().optional(),
      phone: z.string().nullable().optional(),
      website: z.string().nullable().optional(),
      address: z.string().nullable().optional(),
      logoUrl: z.string().nullable().optional(),
      sigUrl: z.string().nullable().optional(),
      receiptPrefix: z.string().optional(),
      startingNumber: z.number().optional(),
      showQrCode: z.boolean().optional(),
      autoEmailReceipt: z.boolean().optional(),
      watermarkOnPdf: z.boolean().optional(),
      emailReminders: z.boolean().optional(),
      smsReminders: z.boolean().optional(),
      darkModeForAdmins: z.boolean().optional(),
      accentTheme: z.string().optional(),
    })
  )
  .handler(async ({ data }) => {
    try {
      const { eq } = await import("drizzle-orm");
      const { db } = await import("../../db");
      const { institutes } = await import("../../db/schema");

      await db
        .update(institutes)
        .set({
          name: data.name,
          email: data.email,
          phone: data.phone,
          website: data.website,
          address: data.address,
          logoUrl: data.logoUrl,
          sigUrl: data.sigUrl,
          receiptPrefix: data.receiptPrefix,
          startingNumber: data.startingNumber,
          showQrCode: data.showQrCode,
          autoEmailReceipt: data.autoEmailReceipt,
          watermarkOnPdf: data.watermarkOnPdf,
          emailReminders: data.emailReminders,
          smsReminders: data.smsReminders,
          darkModeForAdmins: data.darkModeForAdmins,
          accentTheme: data.accentTheme,
        })
        .where(eq(institutes.id, data.id));

      return { success: true };
    } catch (err: any) {
      console.error("Error saving settings:", err);
      return { success: false, error: err.message || "Failed to save settings" };
    }
  });
