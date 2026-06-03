import { createClient } from "@libsql/client";

const client = createClient({
  url: "file:local.db",
});

async function run() {
  try {
    const studentsRes = await client.execute("SELECT * FROM students");
    console.log("=== STUDENTS ===");
    console.log(JSON.stringify(studentsRes.rows, null, 2));

    const definitionsRes = await client.execute("SELECT * FROM custom_field_definitions");
    console.log("=== CUSTOM FIELD DEFINITIONS ===");
    console.log(JSON.stringify(definitionsRes.rows, null, 2));

    const valuesRes = await client.execute("SELECT * FROM student_custom_fields");
    console.log("=== STUDENT CUSTOM FIELD VALUES ===");
    console.log(JSON.stringify(valuesRes.rows, null, 2));
  } catch (err) {
    console.error(err);
  }
}

run();
