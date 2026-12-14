import { describe, expect, it } from "vitest";
import { guessMapping, normalizeStatus, parseCsv, rowsToContacts } from "./csv";
import { contactName, contactSchema, dealSchema, parseTags } from "./schemas";

describe("parseCsv", () => {
  it("handles quotes, commas, escaped quotes, CRLF and a BOM", () => {
    const rows = parseCsv('﻿name,notes\r\n"Doe, Jane","said ""hi"""\r\n\r\nBob,\n');
    expect(rows).toEqual([
      ["name", "notes"],
      ["Doe, Jane", 'said "hi"'],
      ["Bob", ""],
    ]);
  });
  it("keeps newlines inside quoted fields", () => {
    expect(parseCsv('a\n"line1\nline2"')).toEqual([["a"], ["line1\nline2"]]);
  });
  it("preserves the empty field after a trailing comma", () => {
    expect(parseCsv("Ann,")).toEqual([["Ann", ""]]);
  });
  it("keeps the last row without a trailing newline", () => {
    expect(parseCsv("first,last\nAnn,Lee")).toEqual([["first", "last"], ["Ann", "Lee"]]);
  });
  it("accepts a lone CR as a row separator", () => {
    expect(parseCsv("Ann\rBob\r")).toEqual([["Ann"], ["Bob"]]);
  });
  it("drops whitespace-only rows", () => {
    expect(parseCsv("Ann\n  \t\nBob\n \t ")).toEqual([["Ann"], ["Bob"]]);
  });
});

describe("guessMapping / rowsToContacts", () => {
  it("maps snake_case headers", () => {
    expect(guessMapping(["first_name", "email_address"])).toEqual({ first_name: 0, email: 1 });
  });
  it("maps a lone Name column to first_name", () => {
    expect(guessMapping(["Name"])).toEqual({ first_name: 0 });
  });
  it("maps a GoHighLevel-style export", () => {
    const headers = ["Contact Id", "First Name", "Last Name", "Phone", "Email", "Business Name", "Tags", "Source"];
    const m = guessMapping(headers);
    expect(m).toMatchObject({ first_name: 1, last_name: 2, phone: 3, email: 4, company: 5, tags: 6, source: 7 });
    const [c] = rowsToContacts([["x1", "Ann", "Lee", "555", "ANN@X.COM", "Lee Co", "vip,wholesale", ""]], m);
    expect(c).toMatchObject({ first_name: "Ann", last_name: "Lee", company: "Lee Co", source: "CSV import", status: "lead" });
    expect(contactSchema.parse(c)).toMatchObject({ email: "ann@x.com", tags: ["vip", "wholesale"] });
  });
  it("splits a single full-name column", () => {
    const m = guessMapping(["Full Name", "Status"]);
    const [c] = rowsToContacts([["Mary Ann Smith", "Client"]], m);
    expect(c).toMatchObject({ first_name: "Mary", last_name: "Ann Smith", status: "customer" });
  });
});

describe("normalizeStatus", () => {
  it.each([
    ["Won", "customer"],
    [" LOST ", "inactive"],
    [undefined, "lead"],
    ["unknown", "lead"],
  ])("normalizes %j to %s", (input, expected) => {
    expect(normalizeStatus(input)).toBe(expected);
  });
});

describe("contact validation", () => {
  it("requires some way to identify the contact", () => {
    expect(contactSchema.safeParse({ first_name: " ", tags: "" }).success).toBe(false);
    expect(contactSchema.safeParse({ company: "Acme", tags: "" }).success).toBe(true);
  });
  it("rejects a bad email and blanks become null", () => {
    expect(contactSchema.safeParse({ email: "nope", tags: "" }).success).toBe(false);
    expect(contactSchema.parse({ phone: "555", email: "", tags: "" }).email).toBeNull();
  });
  it("dedupes and normalizes tags", () => {
    expect(parseTags("VIP, wholesale ,vip;; Repeat  Buyer")).toEqual(["vip", "wholesale", "repeat buyer"]);
  });
  it("names contacts sensibly", () => {
    expect(contactName({ first_name: "Ann", last_name: null })).toBe("Ann");
    expect(contactName({ company: "Acme" })).toBe("Acme");
    expect(contactName({})).toBe("Unnamed contact");
  });
});

describe("deal validation", () => {
  const stage = "3f1c2b8e-1d2a-4b5c-9d8e-7f6a5b4c3d2e";
  it("parses money with symbols and allows a blank value", () => {
    expect(dealSchema.parse({ title: "Shirts", value: "$1,250.50", stage_id: stage }).value).toBe(1250.5);
    expect(dealSchema.parse({ title: "Shirts", value: "", stage_id: stage, contact_id: "" }).value).toBeNull();
  });
  it("rejects negative values", () => {
    expect(dealSchema.safeParse({ title: "x", value: "-5", stage_id: stage }).success).toBe(false);
  });
});

import { orderFor } from "./board";
describe("pipeline ordering", () => {
  const col = [
    { id: "a", sort_order: 0 },
    { id: "b", sort_order: 1 },
    { id: "c", sort_order: 2 },
  ];
  it("drops at the end, the start or between cards", () => {
    expect(orderFor([], null)).toBe(0);
    expect(orderFor(col, null)).toBe(3);
    expect(orderFor(col, "a")).toBe(-1);
    expect(orderFor(col, "c")).toBe(1.5);
    expect(orderFor(col, "missing")).toBe(3);
  });
});
