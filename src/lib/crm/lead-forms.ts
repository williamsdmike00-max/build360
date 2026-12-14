import { z } from "zod";
import { parseTags } from "./schemas";

export const formIdSchema = z.string().uuid();
export const optionalFields = ["phone", "company", "message"] as const;
export type LeadFields = Record<(typeof optionalFields)[number], boolean>;
export const defaultFields: LeadFields = { phone: true, company: false, message: true };
export const defaultSuccess = "Thanks! We received your message.";

const clean = (max: number) => z.string().trim().max(max).refine((v) => !v.includes("\0"));
export const leadPayload = z.object({
  name: clean(100).min(1).transform((v) => v.replace(/\s+/g, " ")),
  email: clean(254).toLowerCase().email().regex(/^[a-z0-9_+'%-]+(\.[a-z0-9_+'%-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/),
  phone: clean(40).optional(),
  company: clean(200).optional(),
  message: clean(4000).optional(),
});

export const formSettings = z.object({
  name: clean(89).min(1, "Enter a form name."),
  success_message: clean(500).min(1, "Enter a confirmation message."),
  tags: z.string().transform(parseTags),
  stage_id: z.union([formIdSchema, z.literal("")]).transform((v) => v || null),
  phone: z.literal("on").optional(),
  company: z.literal("on").optional(),
  message: z.literal("on").optional(),
}).transform(({ phone, company, message, ...form }) => ({
  ...form, fields: { phone: !!phone, company: !!company, message: !!message },
}));

export function leadEmbeds(site: string, id: string, fields: LeadFields) {
  const url = new URL(site);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid site URL");
  const base = url.origin;
  const link = `${base}/f/${formIdSchema.parse(id)}`;
  const iframe = `<iframe src="${link}" title="Contact form" width="100%" height="780" style="border:0"></iframe>`;
  const html = [
    `<form action="${base}/api/lead-forms/${id}" method="post">`,
    '  <label>Name <input name="name" maxlength="100" required></label>',
    '  <label>Email <input type="email" name="email" maxlength="254" required></label>',
    fields.phone && '  <label>Phone <input type="tel" name="phone" maxlength="40"></label>',
    fields.company && '  <label>Company <input name="company" maxlength="200"></label>',
    fields.message && '  <label>Message <textarea name="message" maxlength="4000"></textarea></label>',
    '  <input name="website" hidden tabindex="-1" autocomplete="off">',
    '  <input type="hidden" name="token">',
    '  <button disabled type="submit">Send</button>',
    '  <output></output>',
    '  <script>',
    '    (async (form) => {',
    '      try {',
    '        const response = await fetch(form.action, { credentials: "omit" });',
    '        if (!response.ok) throw new Error();',
    '        form.elements.token.value = (await response.json()).token;',
    '        setTimeout(() => { form.querySelector("button").disabled = false; }, 2000);',
    '      } catch { form.querySelector("output").textContent = "Please reload to try again."; }',
    '    })(document.currentScript.closest("form"));',
    '  </script>',
    '</form>',
  ].filter(Boolean).join("\n");
  return { link, iframe, html };
}
