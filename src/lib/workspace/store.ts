import "server-only";
import { createClient } from "@/lib/supabase/server";
import { schemas, type WorkspaceModule, type ModuleData } from "@/lib/workspace/schemas";

function validate<M extends WorkspaceModule>(module: M, data: unknown): ModuleData<M> {
  if (!Object.hasOwn(schemas, module)) throw new Error("Unknown workspace module");
  return schemas[module].parse(data) as ModuleData<M>;
}

const columns = "data, revision, updated_at, updated_by";

export async function getRecord<M extends WorkspaceModule>(businessId: string, module: M) {
  if (!Object.hasOwn(schemas, module)) throw new Error("Unknown workspace module");
  const client = await createClient();
  const { data: row, error } = await client.from("workspace_records")
    .select(columns)
    .eq("business_id", businessId)
    .eq("module", module)
    .maybeSingle();
  if (error) throw error;
  return row && { ...row, data: validate(module, row.data) };
}

export async function saveRecord<M extends WorkspaceModule>(
  businessId: string,
  module: M,
  data: unknown,
  expectedRevision: number,
) {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision >= 2147483647)
    throw new RangeError("Invalid workspace revision");

  const parsed = validate(module, data);
  const client = await createClient();
  const table = client.from("workspace_records");
  const query = expectedRevision === 0
    ? table.insert({ business_id: businessId, module, data: parsed })
    : table.update({ data: parsed, revision: expectedRevision + 1 })
        .eq("business_id", businessId)
        .eq("module", module)
        .eq("revision", expectedRevision);

  const { data: row, error } = await query.select(columns).maybeSingle();
  if (error && !(expectedRevision === 0 && error.code === "23505")) throw error;
  if (error || !row) return { ok: false, reason: "conflict" } as const;
  return { ok: true, record: { ...row, data: validate(module, row.data) } } as const;
}
