import "server-only";
import { snapshotFields } from "./planning";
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
  takeSnapshot = false,
) {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision >= 2147483647)
    throw new RangeError("Invalid workspace revision");

  const parsed = validate(module, data);
  const client = await createClient();
  const args = { target_business: businessId, expected_revision: expectedRevision };
  const query = module === "assessment"
    ? client.rpc("save_assessment", {
        ...args, draft: snapshotFields(parsed as ModuleData<"assessment">), take_snapshot: takeSnapshot,
      })
    : client.rpc("save_workspace_record", { ...args, target_module: module, new_data: parsed });

  const { data: row, error } = await query.maybeSingle<{ revision: number }>();
  if (error) throw error;
  if (!row) return { ok: false, reason: "conflict" } as const;
  return { ok: true, record: { revision: row.revision, data: parsed } } as const;
}
