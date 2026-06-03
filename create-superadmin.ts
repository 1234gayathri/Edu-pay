import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const client = createClient({
  url: "file:local.db",
});

async function run() {
  const email = "superadmin@edupay.com";
  const password = "password123";
  const hash = await bcrypt.hash(password, 10);
  const id = crypto.randomUUID();

  try {
    await client.execute({
      sql: `INSERT INTO admins (id, email, password_hash, role, is_active) VALUES (?, ?, ?, 'superadmin', 1)`,
      args: [id, email, hash],
    });
    console.log(`Superadmin created: ${email} / ${password}`);
  } catch (e: any) {
    if (e.message.includes("UNIQUE constraint failed")) {
      console.log("Superadmin already exists.");
    } else {
      console.log(e.message);
    }
  }
}

run();
