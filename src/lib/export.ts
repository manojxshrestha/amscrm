function escapeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatHeader(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

export function toCsv<T extends object>(data: T[], headers?: string[]): string {
  if (data.length === 0) return "";
  const keys = headers ?? Object.keys(data[0]);
  const titleRow = keys.map(escapeCell).join(",");
  const rows = data.map((row) =>
    keys.map((key) => escapeCell((row as Record<string, unknown>)[key])).join(","),
  );
  return [titleRow, ...rows].join("\r\n");
}

export function downloadCsv<T extends object>(
  data: T[],
  filename: string,
  options?: { headers?: string[]; headerLabels?: string[] },
): void {
  if (data.length === 0) {
    console.warn("No data to export");
    return;
  }

  const keys = options?.headers ?? Object.keys(data[0]);
  const labels =
    options?.headerLabels ?? keys.map((key) => formatHeader(key));
  const csv = toCsv(
    data.map((row) => {
      const out: Record<string, unknown> = {};
      keys.forEach((key, i) => {
        out[labels[i] ?? key] = (row as Record<string, unknown>)[key];
      });
      return out;
    }),
    labels,
  );

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
