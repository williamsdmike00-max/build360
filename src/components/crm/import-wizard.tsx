"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { CONTACT_FIELDS, guessMapping, parseCsv, rowsToContacts, type ContactField } from "@/lib/crm/csv";
import { importContacts, type ImportResult } from "@/app/dashboard/crm-actions";

const FIELD_LABEL: Record<ContactField, string> = {
  first_name: "First name (or full name)",
  last_name: "Last name",
  email: "Email",
  phone: "Phone",
  company: "Company",
  source: "Lead source",
  tags: "Tags",
  status: "Status",
};

const MAX_BYTES = 5 * 1024 * 1024;

export function ImportWizard() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [table, setTable] = useState<string[][] | null>(null);
  const [mapping, setMapping] = useState<Partial<Record<ContactField, number>>>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  const headers = table?.[0] ?? [];
  const body = useMemo(() => table?.slice(1) ?? [], [table]);
  const preview = useMemo(() => rowsToContacts(body.slice(0, 5), mapping), [body, mapping]);

  async function onFile(file: File | undefined) {
    setError(null);
    setResult(null);
    if (!file) return;
    if (file.size > MAX_BYTES) return setError("That file is over 5 MB. Split it into smaller files.");
    const rows = parseCsv(await file.text());
    if (rows.length < 2) return setError("We couldn't find any rows. Make sure the first line has column names.");
    setFileName(file.name);
    setTable(rows);
    setMapping(guessMapping(rows[0]));
  }

  function runImport() {
    setError(null);
    start(async () => {
      const res = await importContacts(rowsToContacts(body, mapping));
      if (res.error) setError(res.error);
      setResult(res);
    });
  }

  const mappedAny = mapping.first_name !== undefined || mapping.last_name !== undefined || mapping.email !== undefined || mapping.phone !== undefined || mapping.company !== undefined;

  return (
    <div className="space-y-8">
      <div>
        <Label htmlFor="csv-file">CSV file</Label>
        <label htmlFor="csv-file" className="mt-2 flex cursor-pointer items-center gap-3 border border-dashed border-rule px-5 py-6 text-sm hover:bg-muted/50">
          <Upload className="size-4" />
          {fileName ? <span>{fileName} — {body.length.toLocaleString()} rows. Choose another file</span> : <span>Choose a .csv file exported from GoHighLevel, a spreadsheet or another CRM</span>}
        </label>
        <input id="csv-file" type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {table && !result?.created && (
        <>
          <section className="space-y-4">
            <h2 className="kicker">Match your columns</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {CONTACT_FIELDS.map((f) => (
                <div key={f}>
                  <Label htmlFor={`map-${f}`}>{FIELD_LABEL[f]}</Label>
                  <Select
                    id={`map-${f}`}
                    value={mapping[f] ?? ""}
                    onChange={(e) => setMapping((m) => ({ ...m, [f]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                  >
                    <option value="">Skip</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Column ${i + 1}`}
                      </option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="kicker">Preview</h2>
            <div className="overflow-x-auto border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-rule">
                  <tr>
                    {["Name", "Email", "Phone", "Company", "Tags", "Status"].map((h) => (
                      <th key={h} className="kicker px-3 py-2 font-normal">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {preview.map((c, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2">{[c.first_name, c.last_name].filter(Boolean).join(" ") || "—"}</td>
                      <td className="px-3 py-2">{c.email || "—"}</td>
                      <td className="px-3 py-2">{c.phone || "—"}</td>
                      <td className="px-3 py-2">{c.company || "—"}</td>
                      <td className="px-3 py-2">{c.tags || "—"}</td>
                      <td className="px-3 py-2 capitalize">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">Contacts whose email is already in BUILD360 are skipped, so it&apos;s safe to import the same file twice.</p>
          </section>

          <Button onClick={runImport} disabled={pending || !mappedAny}>
            {pending ? "Importing…" : `Import ${body.length.toLocaleString()} contacts`}
          </Button>
        </>
      )}

      {result && !result.error && (
        <Alert tone="success">
          Imported {result.created?.toLocaleString()} contacts.
          {result.skippedDuplicates ? ` Skipped ${result.skippedDuplicates.toLocaleString()} already in your list.` : ""}
          {result.invalid?.length ? ` ${result.invalid.length} rows had problems (listed below).` : ""}{" "}
          <Link href="/dashboard/contacts" className="underline">
            View contacts
          </Link>
        </Alert>
      )}
      {!!result?.invalid?.length && (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {result.invalid.map((r) => (
            <li key={r.row}>
              Row {r.row} ({r.label}): {r.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
