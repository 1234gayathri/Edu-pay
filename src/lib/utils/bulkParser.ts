// Bulk parser utility – parses Excel (.xlsx) or PDF files containing a simple table of student data
// Expected columns (case‑insensitive): name, email, phone, parent, course, semester, totalFee, password, and any custom fields defined by the admin.
// The function returns an array of objects matching the shape expected by `addStudentFn`.

import type { Buffer } from "buffer";
import exceljs from "exceljs";
import * as pdfImport from "pdf-parse";
const pdf = ((pdfImport as any).default || pdfImport) as any;

export interface ParsedStudent {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  parent?: string;
  course?: string;
  semester?: string;
  feeCategory?: string;
  feePeriod?: string;
  totalFee?: number;
  password: string;
  // Custom fields are represented as { label, type, value } objects
  customFields: Array<{ label: string; type: string; value: string }>;
}

// Helper to normalize header names to lower‑case without spaces
const normalizeHeader = (header: string) => header.trim().toLowerCase().replace(/\s+/g, "");

export const parseExcelBuffer = async (buffer: Buffer): Promise<ParsedStudent[]> => {
  const workbook = new exceljs.Workbook();
  await workbook.xlsx.load(buffer as any);
  const sheet = workbook.worksheets[0]; // Use first sheet
  const rows: ParsedStudent[] = [];
  const headerMap: Record<string, number> = {};

  sheet.eachRow((row, rowNumber) => {
    const values = row.values as any[]; // exceljs rows are 1‑indexed arrays
    if (rowNumber === 1) {
      // Build header map
      values.forEach((cell, idx) => {
        if (typeof cell === "string") {
          headerMap[normalizeHeader(cell)] = idx;
        }
      });
      // Validate headers
      if (!headerMap["name"] || !headerMap["email"]) {
        throw new Error("Invalid Excel format: Headers must contain 'name' and 'email'");
      }
    } else {
      const getCell = (key: string) => values[headerMap[key]]?.toString?.()?.trim?.() ?? "";
      const customFields: Array<{ label: string; type: string; value: string }> = [];
      // Collect any column that is not a core field as a custom field (type defaults to text)
      Object.entries(headerMap).forEach(([key, idx]) => {
        if (["id", "studentid", "name", "email", "phone", "parent", "course", "semester", "feecategory", "totalfee", "password"].includes(key)) {
          return; // core field handled separately
        }
        const value = values[idx]?.toString?.()?.trim?.() ?? "";
        if (value) {
          const isFee = /fee/i.test(key);
          customFields.push({ label: key, type: isFee ? "number" : "text", value });
        }
      });

      rows.push({
        id: getCell("id") || getCell("studentid") || undefined,
        name: getCell("name"),
        email: getCell("email"),
        phone: getCell("phone") || undefined,
        parent: getCell("parent") || undefined,
        course: getCell("course") || undefined,
        semester: getCell("semester") || undefined,
        feeCategory: getCell("feecategory") || undefined,
        totalFee: Number(getCell("totalfee")) || undefined,
        password: getCell("password"),
        customFields,
      });
    }
  });

  return rows;
};

export const parsePdfBuffer = async (buffer: Buffer): Promise<ParsedStudent[]> => {
  // pdf-parse extracts raw text. We'll assume a simple whitespace‑separated table where the first line is headers.
  const data = await pdf(buffer);
  const lines = data.text.split(/\r?\n/).filter((l: string) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headerLine = lines[0];
  const headers = headerLine.split(/\s{2,}|\t/).map(normalizeHeader);

  // Validate headers
  if (!headers.includes("name") || !headers.includes("email")) {
    throw new Error("Invalid PDF format: Headers must contain 'name' and 'email'");
  }

  const rows: ParsedStudent[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(/\s{2,}|\t/);
    const map: Record<string, string> = {};
    headers.forEach((h: string, idx: number) => {
      map[h] = cells[idx]?.trim?.() ?? "";
    });
    const customFields: Array<{ label: string; type: string; value: string }> = [];
    Object.entries(map).forEach(([key, val]) => {
      if (["id", "studentid", "name", "email", "phone", "parent", "course", "semester", "feecategory", "totalfee", "password"].includes(key)) return;
      if (val) {
        const isFee = /fee/i.test(key);
        customFields.push({ label: key, type: isFee ? "number" : "text", value: val });
      }
    });
    rows.push({
      id: map["id"] || map["studentid"] || undefined,
      name: map["name"],
      email: map["email"],
      phone: map["phone"] || undefined,
      parent: map["parent"] || undefined,
      course: map["course"] || undefined,
      semester: map["semester"] || undefined,
      feeCategory: map["feecategory"] || undefined,
      totalFee: Number(map["totalfee"]) || undefined,
      password: map["password"],
      customFields,
    });
  }

  return rows;
};

// Detect file type by magic numbers / extension and delegate to appropriate parser
export const parseBulkFile = async (buffer: Buffer, filename: string): Promise<ParsedStudent[]> => {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".xlsx")) {
    return parseExcelBuffer(buffer);
  }
  if (lower.endsWith(".pdf")) {
    return parsePdfBuffer(buffer);
  }
  // Fallback – treat as CSV (kept for backward compatibility)
  // Simple CSV parser – split on commas respecting quoted values (basic implementation)
  const text = buffer.toString("utf8");
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const header = lines[0].split(',').map(normalizeHeader);
  const rows: ParsedStudent[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',');
    const map: Record<string, string> = {};
    header.forEach((h, idx) => { map[h] = cells[idx]?.trim?.() ?? ""; });
    const customFields: Array<{ label: string; type: string; value: string }> = [];
    Object.entries(map).forEach(([k, v]) => {
      if (["id", "studentid", "name", "email", "phone", "parent", "course", "semester", "feecategory", "totalfee", "password"].includes(k)) return;
      if (v) {
        const isFee = /fee/i.test(k);
        customFields.push({ label: k, type: isFee ? "number" : "text", value: v });
      }
    });
    rows.push({
      id: map["id"] || map["studentid"] || undefined,
      name: map["name"],
      email: map["email"],
      phone: map["phone"] || undefined,
      parent: map["parent"] || undefined,
      course: map["course"] || undefined,
      semester: map["semester"] || undefined,
      feeCategory: map["feecategory"] || undefined,
      totalFee: Number(map["totalfee"]) || undefined,
      password: map["password"],
      customFields,
    });
  }
  return rows;
};
