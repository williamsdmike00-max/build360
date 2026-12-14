import { leadClient } from "@/lib/crm/lead-client";
import { formIdSchema, leadPayload } from "@/lib/crm/lead-forms";
import { leadIpHash, leadToken, submissionProof, verifyLeadToken } from "@/lib/crm/lead-signature";

type Context = { params: Promise<{ formId: string }> };
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function GET(_: Request, { params }: Context) {
  const { formId } = await params;
  const secret = process.env.LEAD_FORM_IP_SALT;
  if (!secret || !formIdSchema.safeParse(formId).success) return new Response(null, { status: 400, headers });
  return Response.json({ token: leadToken(secret, formId) }, { headers });
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 65536) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Response(new Blob(chunks), { headers: request.headers });
  if (request.headers.get("content-type")?.split(";")[0] === "application/json") return body.json();
  return Object.fromEntries(await body.formData());
}

export async function POST(request: Request, { params }: Context) {
  const { formId } = await params;
  const secret = process.env.LEAD_FORM_IP_SALT;
  const reply = (code: string, status: number) => {
    if (request.headers.get("accept")?.includes("text/html") && formIdSchema.safeParse(formId).success) {
      return new Response(null, { status: 303, headers: { ...headers, Location: `/f/${formId}?result=${code}` } });
    }
    return Response.json({ code }, { status, headers });
  };
  if (!formIdSchema.safeParse(formId).success) return reply("invalid", 400);
  const input = await readBody(request).catch(() => null);
  if (input?.website) return reply("ok", 200);
  if (!secret) return reply("invalid", 503);
  const parsed = leadPayload.safeParse(input);
  const submission = verifyLeadToken(secret, formId, input?.token);
  if (!parsed.success || !submission) return reply("invalid", 400);

  const { data, error } = await leadClient().rpc("submit_lead_form", {
    form_id: formId,
    submission_id: submission,
    payload: { ...parsed.data, proof: submissionProof(secret, formId) },
    ip_hash: leadIpHash(secret, request.headers),
  });
  if (error) return reply("invalid", 503);
  if (data === "limited") return reply("limited", 429);
  return data === "ok" ? reply("ok", 200) : reply("invalid", 400);
}
