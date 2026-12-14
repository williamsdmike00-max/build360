import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ImportWizard } from "@/components/crm/import-wizard";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Import contacts" };

export default async function ImportContactsPage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <div>
        <Link href="/dashboard/contacts" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> All contacts
        </Link>
        <p className="kicker mb-3 mt-4">CRM</p>
        <h1 className="display text-5xl leading-none">Import contacts</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Bring your list over from GoHighLevel, a spreadsheet or another CRM. In GoHighLevel, open Contacts, select all,
          and choose Export. Then upload that file here.
        </p>
      </div>
      <ImportWizard />
    </div>
  );
}
