import Decimal from "decimal.js";

/**
 * A dedicated Decimal constructor for money math. Never use JavaScript
 * floating point numbers for monetary arithmetic in BUILD360.
 */
export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Dec = InstanceType<typeof D>;

export type NumericInput = string | number | null | undefined;

export type CalcErrorCode =
  | "MISSING_INPUT"
  | "INVALID_INPUT"
  | "NEGATIVE_INPUT"
  | "DIVIDE_BY_ZERO"
  | "NEGATIVE_CONTRIBUTION_MARGIN"
  | "OUT_OF_RANGE";

export interface CalcError {
  code: CalcErrorCode;
  message: string;
  field?: string;
}

export type CalcResult<T> =
  | { ok: true; value: T; warnings: string[] }
  | { ok: false; error: CalcError };

export function ok<T>(value: T, warnings: string[] = []): CalcResult<T> {
  return { ok: true, value, warnings };
}

export function fail<T>(code: CalcErrorCode, message: string, field?: string): CalcResult<T> {
  return { ok: false, error: { code, message, field } };
}

/** Thrown internally by parse helpers and converted to a CalcResult by `calc`. */
class InputError extends Error {
  constructor(public readonly calcError: CalcError) {
    super(calcError.message);
  }
}

interface ParseOptions {
  /** Allow values below zero (e.g. a net loss). Default false. */
  allowNegative?: boolean;
}

/**
 * Parse a user-supplied number. Accepts numbers or strings such as
 * "1,250.50", "$1,250.50" or " 12 ". Rejects blanks and garbage.
 */
export function parse(field: string, input: NumericInput, opts: ParseOptions = {}): Dec {
  if (input === null || input === undefined || (typeof input === "string" && input.trim() === "")) {
    throw new InputError({ code: "MISSING_INPUT", message: `${field} is required.`, field });
  }
  let value: Dec;
  try {
    const cleaned = typeof input === "string" ? input.replace(/[$,\s%]/g, "") : input;
    value = new D(cleaned);
  } catch {
    throw new InputError({ code: "INVALID_INPUT", message: `${field} must be a number.`, field });
  }
  if (!value.isFinite()) {
    throw new InputError({ code: "INVALID_INPUT", message: `${field} must be a finite number.`, field });
  }
  if (!opts.allowNegative && value.isNegative() && !value.isZero()) {
    throw new InputError({ code: "NEGATIVE_INPUT", message: `${field} cannot be negative.`, field });
  }
  return value;
}

/** Run a calculation body and turn input errors into a failed CalcResult. */
export function calc<T>(body: () => CalcResult<T>): CalcResult<T> {
  try {
    return body();
  } catch (e) {
    if (e instanceof InputError) return { ok: false, error: e.calcError };
    throw e;
  }
}

/** Round a monetary value to cents and return it as a string. */
export function money(value: Dec): string {
  return value.toDecimalPlaces(2, D.ROUND_HALF_UP).toFixed(2);
}

/** Round a percentage to two decimal places and return it as a string. */
export function pct(value: Dec): string {
  return value.toDecimalPlaces(2, D.ROUND_HALF_UP).toFixed(2);
}

/** Format a money string for display, e.g. formatMoney("1234.5", "USD") -> "$1,234.50". */
export function formatMoney(value: string | number, currency = "USD", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(Number(value));
}
