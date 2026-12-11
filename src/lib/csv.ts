function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);

  // Neutralize spreadsheet formula injection while leaving negative numbers intact.
  if (/^[=+@]/.test(str) || /^-[^\d.]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv<T extends Record<string, unknown>>(
  rows: readonly T[],
  columns: readonly (keyof T & string)[]
): string {
  const header = columns.map((col) => escapeCsvCell(col)).join(",");
  const lines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col])).join(",")
  );
  // UTF-8 BOM ensures Excel opens Unicode characters (such as ₹) cleanly.
  return `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
}
