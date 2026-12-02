/**
 * Builds the CSV an owner downloads from the customer list. Plain RFC 4180:
 * comma separated, CRLF line ends, double quotes around cells that need them.
 * It starts with a UTF-8 byte order mark so Excel shows accents (José, Muñoz)
 * correctly; Zoho, HubSpot and Google Sheets ignore it.
 */

export type CsvCell = string | number | null | undefined;

/**
 * A spreadsheet runs a cell that starts with = @ + or - as a formula, so a
 * customer named "=HYPERLINK(...)" could attack whoever opens the file. Such
 * cells get a leading apostrophe. Phone numbers ("+1 239 ...") and negative
 * numbers stay as they are: they are values, not formulas.
 */
function neutralize(text: string): string {
  if (/^[=@\t\r]/.test(text)) return `'${text}`;
  if (/^[+-]/.test(text) && !/^[+-][\d\s().-]*$/.test(text)) return `'${text}`;
  return text;
}

function cell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  const text = neutralize(String(value));
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One CSV document from a header row and data rows. */
export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [header, ...rows].map((row) => row.map(cell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** `clientes-cafe-demo-2026-12-02.csv`: who and when, safe for any file system. */
export function exportFileName(slug: string, now: Date): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/g, "") || "negocio";
  return `clientes-${safeSlug}-${now.toISOString().slice(0, 10)}.csv`;
}
