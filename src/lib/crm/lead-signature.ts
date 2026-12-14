import { randomUUID, createHash, createHmac, timingSafeEqual } from "node:crypto";

function digest(secret: string, value: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

// Only the digest is stored on the form. The proof travels server-to-server.
export function submissionProof(secret: string, id: string) {
  return digest(secret, "submit:" + id.toLowerCase());
}

export function proofDigest(secret: string, id: string) {
  return createHash("sha256").update(submissionProof(secret, id)).digest("hex");
}

export function leadToken(secret: string, id: string, now = Date.now()) {
  const scope = now + "." + randomUUID();
  return scope + "." + digest(secret, "form:" + id + ":" + scope);
}

export function verifyLeadToken(secret: string, id: string, token: unknown, now = Date.now()) {
  if (typeof token !== "string" || !/^[1-9]\d{12}\.[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.[a-f0-9]{64}$/.test(token)) return false;
  const issued = Number(token.slice(0, 13));
  const age = now - issued;
  const [timestamp, submission, signature] = token.split(".");
  const expected = digest(secret, "form:" + id + ":" + timestamp + "." + submission);
  return age >= 2000 && age <= 3600000 && timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    ? submission : false;
}

export function leadIpHash(secret: string, headers: Headers) {
  // The ingress must overwrite forwarded headers. Use the nearest hop.
  const ip = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || headers.get("x-real-ip") || "unknown";
  return digest(secret, "ip:" + ip);
}
