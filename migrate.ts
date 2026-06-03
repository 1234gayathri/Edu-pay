import { createClient } from "@libsql/client";

const client = createClient({
  url: "file:local.db",
});

async function run() {
  try {
    await client.execute("ALTER TABLE institutes ADD COLUMN is_active INTEGER DEFAULT 1");
    console.log("Added is_active to institutes");
  } catch (e: any) {
    console.log(e.message);
  }
  
  try {
    await client.execute("ALTER TABLE institutes ADD COLUMN stream_access TEXT DEFAULT '[]'");
    console.log("Added stream_access to institutes");
  } catch (e: any) {
    console.log(e.message);
  }

  try {
    await client.execute("ALTER TABLE admins ADD COLUMN is_active INTEGER DEFAULT 1");
    console.log("Added is_active to admins");
  } catch (e: any) {
    console.log(e.message);
  }
}

run();
