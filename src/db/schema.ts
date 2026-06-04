import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const institutes = sqliteTable("institutes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique(),
  phone: text("phone"),
  website: text("website"),
  address: text("address"),
  logoUrl: text("logo_url"),
  sigUrl: text("sig_url"),
  receiptPrefix: text("receipt_prefix").default("REC-2026-"),
  startingNumber: integer("starting_number").default(824),
  showQrCode: integer("show_qr_code", { mode: "boolean" }).default(true),
  autoEmailReceipt: integer("auto_email_receipt", { mode: "boolean" }).default(true),
  watermarkOnPdf: integer("watermark_on_pdf", { mode: "boolean" }).default(false),
  emailReminders: integer("email_reminders", { mode: "boolean" }).default(true),
  smsReminders: integer("sms_reminders", { mode: "boolean" }).default(false),
  darkModeForAdmins: integer("dark_mode_for_admins", { mode: "boolean" }).default(false),
  accentTheme: text("accent_theme").default("bg-gradient-brand"),
  dueDate: text("due_date"),
  dueDateLabel: text("due_date_label").default("Fee Due Date"),
  isActive: integer("is_active", { mode: "boolean" }).default(true),
  streamAccess: text("stream_access").default("[]"), // JSON string of allowed streams
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export const admins = sqliteTable("admins", {
  id: text("id").primaryKey(),
  email: text("email").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"superadmin" | "admin" | "student">().default("admin").notNull(),
  instituteId: text("institute_id").references(() => institutes.id),
  isActive: integer("is_active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

// Student profile data (linked to an institute)
export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  phone: text("phone"),
  parent: text("parent"),
  course: text("course"),
  semester: text("semester"),
  feeCategory: text("fee_category").default("Tuition Fee"),
  feePeriod: text("fee_period").default("Yearly"),
  totalFee: integer("total_fee").default(0),
  paid: integer("paid").default(0),
  status: text("status").$type<"paid" | "pending" | "overdue" | "partial">().default("pending"),
  instituteId: text("institute_id").references(() => institutes.id),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

// Employee profiles (linked to an institute)
export const employees = sqliteTable("employees", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  phone: text("phone"),
  position: text("position"),
  department: text("department"),
  instituteId: text("institute_id").references(() => institutes.id),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});


// Table to store admin‑defined custom field metadata
export const customFieldDefinitions = sqliteTable("custom_field_definitions", {
  id: text("id").primaryKey(),
  instituteId: text("institute_id"), // Stream-based key (e.g. "stream_Inter") — no FK since these aren't real institute IDs
  label: text("label").notNull(),
  type: text("type").$type<"text" | "number" | "email" | "phone" | "date" | "dropdown" | "checkbox" | "radio" | "textarea" | "file">().notNull(),
  // For dropdown/checkbox/radio, store options as JSON string (e.g., ["A","B"])
  options: text("options").default("[]"),
  required: integer("required", { mode: "boolean" }).default(false),
  order: integer("order").default(0),
  applicableStreams: text("applicable_streams").default("[]"), // JSON string array of stream keys this field applies to
  dependsOn: text("depends_on"), // The ID of another custom field this field depends on
  dependsOnValue: text("depends_on_value"), // The specific value the parent field must have to show this field
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

// Dynamic custom field values — flexible key‑value storage per student, referencing definition
export const studentCustomFields = sqliteTable("student_custom_fields", {
  id: text("id").primaryKey(),
  studentId: text("student_id").references(() => students.id).notNull(),
  definitionId: text("definition_id").references(() => customFieldDefinitions.id).notNull(),
  fieldValue: text("field_value").default(""),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

// Transactions table for recording payments and receipts
export const transactions = sqliteTable("transactions", {
  id: text("id").primaryKey(),
  studentId: text("student_id").references(() => students.id).notNull(),
  studentName: text("student_name").notNull(),
  course: text("course"),
  category: text("category").notNull(),
  mode: text("mode").$type<"Cash" | "UPI" | "Card" | "Net Banking">().notNull(),
  originalAmount: integer("original_amount").notNull(),
  discountPercent: integer("discount_percent").default(0),
  amount: integer("amount").notNull(),
  discount: integer("discount").default(0),
  status: text("status").$type<"Completed" | "Pending" | "Failed">().default("Completed").notNull(),
  instituteId: text("institute_id").references(() => institutes.id).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

// Notifications table for persisting reminders and system alerts sent to students
export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  instituteId: text("institute_id").references(() => institutes.id).notNull(),
  studentId: text("student_id").references(() => students.id).notNull(),
  type: text("type").$type<"fee_reminder" | "payment_confirmation" | "general">().default("general").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  channel: text("channel").$type<"in_app" | "email" | "sms" | "email_sms">().default("in_app").notNull(),
  isRead: integer("is_read", { mode: "boolean" }).default(false),
  sentBy: text("sent_by"), // admin email or "system"
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});
