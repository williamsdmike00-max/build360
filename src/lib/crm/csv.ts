/** Minimal RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF/LF, BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export const CONTACT_FIELDS = ["first_name", "last_name", "email", "phone", "company", "source", "tags", "status"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];

const ALIASES: Record<ContactField, string[]> = {
  first_name: ["first name", "firstname", "first", "given name"],
  last_name: ["last name", "lastname", "last", "surname", "family name"],
  email: ["email", "email address", "e-mail", "emails"],
  phone: ["phone", "phone number", "mobile", "cell", "telephone", "phones"],
  company: ["company", "company name", "business", "business name", "organization", "organisation"],
  source: ["source", "lead source", "contact source"],
  tags: ["tags", "tag", "labels"],
  status: ["status", "type", "contact type", "lifecycle stage"],
};

/** Guess which CSV column feeds each contact field (works with GoHighLevel exports). */
export function guessMapping(headers: string[]): Partial<Record<ContactField, number>> {
  const norm = headers.map((h) => h.trim().toLowerCase().replace(/[_\s]+/g, " "));
  const out: Partial<Record<ContactField, number>> = {};
  for (const field of CONTACT_FIELDS) {
    const idx = norm.findIndex((h) => ALIASES[field].includes(h));
    if (idx >= 0) out[field] = idx;
  }
  // "Name" / "Full name" column when there is no first/last split.
  if (out.first_name === undefined && out.last_name === undefined) {
    const idx = norm.findIndex((h) => h === "name" || h === "full name" || h === "contact name");
    if (idx >= 0) out.first_name = idx;
  }
  return out;
}

export function normalizeStatus(v: string | undefined): "lead" | "customer" | "inactive" {
  const s = (v ?? "").trim().toLowerCase();
  if (["customer", "client", "won", "active customer"].includes(s)) return "customer";
  if (["inactive", "lost", "churned", "archived"].includes(s)) return "inactive";
  return "lead";
}

/** Turn mapped CSV rows into contact records. Splits a full name when only one name column is mapped. */
export function rowsToContacts(rows: string[][], mapping: Partial<Record<ContactField, number>>) {
  const get = (r: string[], f: ContactField) => (mapping[f] === undefined ? "" : (r[mapping[f]!] ?? "").trim());
  return rows.map((r) => {
    let first = get(r, "first_name");
    let last = get(r, "last_name");
    if (mapping.last_name === undefined && first.includes(" ")) {
      const parts = first.split(/\s+/);
      first = parts.shift()!;
      last = parts.join(" ");
    }
    return {
      first_name: first,
      last_name: last,
      email: get(r, "email"),
      phone: get(r, "phone"),
      company: get(r, "company"),
      source: get(r, "source") || "CSV import",
      tags: get(r, "tags"),
      status: normalizeStatus(get(r, "status")),
    };
  });
}
