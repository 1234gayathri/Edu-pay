import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

const databaseUrl = process.env.TURSO_DATABASE_URL || "file:local.db";
const authToken = process.env.TURSO_AUTH_TOKEN;

const client = createClient({
  url: databaseUrl,
  authToken: authToken,
});

export const db = drizzle(client, { schema });

// Automatic database initialization to create tables if they do not exist.
// This ensures zero-setup persistence for the user on any machine.
export async function initializeDatabase() {
  try {
    await client.execute(`
      CREATE TABLE IF NOT EXISTS institutes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE,
        phone TEXT,
        website TEXT,
        address TEXT,
        logo_url TEXT,
        sig_url TEXT,
        receipt_prefix TEXT DEFAULT 'REC-2026-',
        starting_number INTEGER DEFAULT 824,
        show_qr_code INTEGER DEFAULT 1,
        auto_email_receipt INTEGER DEFAULT 1,
        watermark_on_pdf INTEGER DEFAULT 0,
        email_reminders INTEGER DEFAULT 1,
        sms_reminders INTEGER DEFAULT 0,
        dark_mode_for_admins INTEGER DEFAULT 0,
        accent_theme TEXT DEFAULT 'bg-gradient-brand',
        created_at INTEGER
      );
    `);

    // Migration: add missing settings columns to institutes table if they don't exist
    try {
      const tableInfo = await client.execute("PRAGMA table_info(institutes);");
      const columns = tableInfo.rows.map((r: any) => r.name);
      
      const newCols = [
        { name: "website", def: "TEXT" },
        { name: "sig_url", def: "TEXT" },
        { name: "receipt_prefix", def: "TEXT DEFAULT 'REC-2026-'" },
        { name: "starting_number", def: "INTEGER DEFAULT 824" },
        { name: "show_qr_code", def: "INTEGER DEFAULT 1" },
        { name: "auto_email_receipt", def: "INTEGER DEFAULT 1" },
        { name: "watermark_on_pdf", def: "INTEGER DEFAULT 0" },
        { name: "email_reminders", def: "INTEGER DEFAULT 1" },
        { name: "sms_reminders", def: "INTEGER DEFAULT 0" },
        { name: "dark_mode_for_admins", def: "INTEGER DEFAULT 0" },
        { name: "accent_theme", def: "TEXT DEFAULT 'bg-gradient-brand'" },
        { name: "due_date", def: "TEXT" },
        { name: "due_date_label", def: "TEXT DEFAULT 'Fee Due Date'" }
      ];

      for (const col of newCols) {
        if (!columns.includes(col.name)) {
          console.log(`Migrating institutes table to add ${col.name} column...`);
          await client.execute(`ALTER TABLE institutes ADD COLUMN ${col.name} ${col.def};`);
        }
      }
    } catch (err) {
      console.error("Migration check for institutes columns failed:", err);
    }
    
    await client.execute(`
      CREATE TABLE IF NOT EXISTS admins (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin',
        institute_id TEXT,
        created_at INTEGER,
        FOREIGN KEY (institute_id) REFERENCES institutes(id)
      );
    `);

    await client.execute(`
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT,
        parent TEXT,
        course TEXT,
        semester TEXT,
        fee_category TEXT DEFAULT 'Tuition Fee',
        fee_period TEXT DEFAULT 'Yearly',
        total_fee INTEGER DEFAULT 0,
        paid INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending',
        institute_id TEXT,
        created_at INTEGER,
        FOREIGN KEY (institute_id) REFERENCES institutes(id)
      );
    `);

    // Migration: add fee_category and fee_period columns to students if they don't exist
    try {
      const tableInfo = await client.execute("PRAGMA table_info(students);");
      const columns = tableInfo.rows.map((r: any) => r.name);
      if (!columns.includes("fee_category")) {
        console.log("Migrating students table to add fee_category column...");
        await client.execute("ALTER TABLE students ADD COLUMN fee_category TEXT DEFAULT 'Tuition Fee';");
      }
      if (!columns.includes("fee_period")) {
        console.log("Migrating students table to add fee_period column...");
        await client.execute("ALTER TABLE students ADD COLUMN fee_period TEXT DEFAULT 'Yearly';");
      }
    } catch (err) {
      console.error("Migration check for students columns failed:", err);
    }

    // Migration: recreate custom_field_definitions WITHOUT the foreign key on institute_id
    // because we now use stream-based keys (e.g. "stream_Inter") that aren't real institute IDs.
    try {
      const fkInfo = await client.execute("PRAGMA foreign_key_list(custom_field_definitions);");
      const hasFk = fkInfo.rows.length > 0;
      if (hasFk) {
        console.log("Migrating custom_field_definitions: removing foreign key on institute_id...");
        await client.execute(`
          CREATE TABLE IF NOT EXISTS custom_field_definitions_new (
            id TEXT PRIMARY KEY,
            institute_id TEXT NOT NULL,
            label TEXT NOT NULL,
            type TEXT NOT NULL,
            options TEXT DEFAULT '[]',
            required INTEGER DEFAULT 0,
            "order" INTEGER DEFAULT 0,
            applicable_streams TEXT DEFAULT '[]',
            created_at INTEGER
          );
        `);
        await client.execute(`
          INSERT OR IGNORE INTO custom_field_definitions_new
          SELECT id, institute_id, label, type, options, required, "order",
                 COALESCE(applicable_streams, '[]'), created_at
          FROM custom_field_definitions;
        `);
        await client.execute("DROP TABLE custom_field_definitions;");
        await client.execute("ALTER TABLE custom_field_definitions_new RENAME TO custom_field_definitions;");
        console.log("custom_field_definitions table migrated successfully (FK removed).");
      }
    } catch (err) {
      // Table might not exist yet — that's fine, we'll create it below
      console.log("custom_field_definitions migration check:", err);
    }

    await client.execute(`
      CREATE TABLE IF NOT EXISTS custom_field_definitions (
        id TEXT PRIMARY KEY,
        institute_id TEXT NOT NULL,
        label TEXT NOT NULL,
        type TEXT NOT NULL,
        options TEXT DEFAULT '[]',
        required INTEGER DEFAULT 0,
        "order" INTEGER DEFAULT 0,
        applicable_streams TEXT DEFAULT '[]',
        created_at INTEGER
      );
    `);

      // Migration: drop legacy student_custom_fields if it has old columns (field_label, field_type)
      // This is safe because the table was only used in dev and data can be recreated.
      try {
        const tableInfo = await client.execute("PRAGMA table_info(student_custom_fields);");
        const columns = tableInfo.rows.map((r: any) => r.name);
        if (columns.includes("field_label") || columns.includes("field_type") || !columns.includes("definition_id")) {
          console.log("Migrating student_custom_fields to new schema (definition_id)...");
          await client.execute("DROP TABLE IF EXISTS student_custom_fields;");
        }
      } catch (_) {
        // Table might not exist yet — that's fine
      }

      await client.execute(`
        CREATE TABLE IF NOT EXISTS student_custom_fields (
          id TEXT PRIMARY KEY,
          student_id TEXT NOT NULL,
          definition_id TEXT NOT NULL,
          field_value TEXT DEFAULT '',
          created_at INTEGER,
          FOREIGN KEY (student_id) REFERENCES students(id),
          FOREIGN KEY (definition_id) REFERENCES custom_field_definitions(id)
        );
      `);

      await client.execute(`
        CREATE TABLE IF NOT EXISTS transactions (
          id TEXT PRIMARY KEY,
          student_id TEXT NOT NULL,
          student_name TEXT NOT NULL,
          course TEXT,
          category TEXT NOT NULL,
          mode TEXT NOT NULL,
          amount INTEGER NOT NULL,
          original_amount INTEGER NOT NULL DEFAULT 0,
          discount_percent INTEGER DEFAULT 0,
          discount INTEGER DEFAULT 0,
          status TEXT DEFAULT 'Completed' NOT NULL,
          institute_id TEXT NOT NULL,
          created_at INTEGER,
          FOREIGN KEY (student_id) REFERENCES students(id),
          FOREIGN KEY (institute_id) REFERENCES institutes(id)
        );
      `);

      // Migration: add discount to transactions
      try {
        const tableInfo = await client.execute("PRAGMA table_info(transactions);");
        const columns = tableInfo.rows.map((r: any) => r.name);
        if (!columns.includes("original_amount")) {
          console.log("Migrating transactions table to add original_amount column...");
          await client.execute("ALTER TABLE transactions ADD COLUMN original_amount INTEGER NOT NULL DEFAULT 0;");
        }
        if (!columns.includes("discount_percent")) {
          console.log("Migrating transactions table to add discount_percent column...");
          await client.execute("ALTER TABLE transactions ADD COLUMN discount_percent INTEGER DEFAULT 0;");
        }
        if (!columns.includes("discount")) {
          console.log("Migrating transactions table to add discount column...");
          await client.execute("ALTER TABLE transactions ADD COLUMN discount INTEGER DEFAULT 0;");
        }
      } catch (err) {
        console.error("Migration check for transactions columns failed:", err);
      }
    
      await client.execute(`
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          institute_id TEXT NOT NULL,
          student_id TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'general',
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          channel TEXT NOT NULL DEFAULT 'in_app',
          is_read INTEGER DEFAULT 0,
          sent_by TEXT,
          created_at INTEGER,
          FOREIGN KEY (institute_id) REFERENCES institutes(id),
          FOREIGN KEY (student_id) REFERENCES students(id)
        );
      `);

      await client.execute(`
        CREATE TABLE IF NOT EXISTS employees (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          phone TEXT,
          position TEXT,
          department TEXT,
          institute_id TEXT,
          created_at INTEGER,
          FOREIGN KEY (institute_id) REFERENCES institutes(id)
        );
      `);

    // Seed default admin if no admin accounts exist
    const adminCountResult = await client.execute("SELECT COUNT(*) as count FROM admins;");
    const count = Number(adminCountResult.rows[0]?.count ?? 0);
    
    if (count === 0) {
      const instituteId = crypto.randomUUID();
      const adminId = crypto.randomUUID();
      
      // Hash password "demo1234"
      const bcrypt = await import("bcryptjs");
      const passwordHash = bcrypt.default.hashSync("demo1234", 10);
      
      await client.execute({
        sql: "INSERT INTO institutes (id, name, email, created_at) VALUES (?, ?, ?, ?)",
        args: [instituteId, "EduPay Demo Institute", "admin@edupay.com", Date.now()],
      });
      
      await client.execute({
        sql: "INSERT INTO admins (id, email, password_hash, role, institute_id, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        args: [adminId, "admin@edupay.com", passwordHash, "admin", instituteId, Date.now()],
      });
      
      console.log("Database seeded successfully with default admin: admin@edupay.com / demo1234");
    }

    console.log("Persistent SQLite Database initialized successfully!");
  } catch (error) {
    console.error("Failed to initialize database tables:", error);
  }
}
