/**
 * Neutralizes spreadsheet formula injection (CWE-1236) in CSV cells by prefixing
 * values that start with =, +, -, @, tab, or carriage return with a leading apostrophe.
 */
export function neutralizeCsvFormula(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return value >= 0 ? String(value) : `'${String(value)}`;
  }

  const str = String(value);
  if (!str) return "";

  if (/^[\t\r\n\s]*[=+\-@|]|^[\t\r\n]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Escapes and quotes a single CSV cell safely after formula neutralization.
 */
export function escapeCsvCell(value: unknown): string {
  const safe = neutralizeCsvFormula(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Builds a complete CSV document with RFC-4180 quoting and CWE-1236 formula protection.
 */
export function buildSafeCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
  const dataLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(",")
  );
  return [headerLine, ...dataLines].join("\n");
}
