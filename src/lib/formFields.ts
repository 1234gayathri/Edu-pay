import { useState, useEffect } from "react";

type FieldType = "text" | "dropdown" | "date" | "number" | "checkbox";
export type Field = { id: string; type: FieldType; label: string; required?: boolean; options?: string[] };

const STORAGE_KEY = "edupay_custom_fields";

export function getStoredFields(): Field[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [
    { id: "1", type: "text", label: "Blood Group", required: true },
    { id: "2", type: "dropdown", label: "Hostel Block", options: ["A", "B", "C"] },
    { id: "3", type: "date", label: "Admission Date" },
  ];
}

export function setStoredFields(fields: Field[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fields));
}

export function useFormFields() {
  const [fields, setFieldsState] = useState<Field[]>(getStoredFields);

  useEffect(() => {
    setStoredFields(fields);
  }, [fields]);

  const setFields = (next: Field[] | ((prev: Field[]) => Field[])) => {
    setFieldsState(next);
  };

  const addField = (type: FieldType) => {
    const newField: Field = { id: String(Date.now()), type, label: `New ${type} field` };
    setFields((prev) => [...prev, newField]);
    return newField;
  };

  const removeField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const updateField = (id: string, patch: Partial<Field>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  return { fields, setFields, addField, removeField, updateField };
}
