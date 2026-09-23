const NUMBER_FORMATTER = new Intl.NumberFormat("en-CY");

const CURRENCY_FORMATTER = new Intl.NumberFormat("en-CY", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const COMPACT_CURRENCY_FORMATTER = new Intl.NumberFormat("en-CY", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-CY", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatNumber(value: number): string {
  return NUMBER_FORMATTER.format(value);
}

export function formatCurrency(value: number): string {
  return CURRENCY_FORMATTER.format(value);
}

export function formatCompactCurrency(value: number): string {
  return COMPACT_CURRENCY_FORMATTER.format(value);
}

export function formatDate(value: Date | string | number): string {
  return DATE_FORMATTER.format(toDate(value));
}

export function formatDateTime(value: Date | string | number): string {
  const date = toDate(value);
  return `${DATE_FORMATTER.format(date)} · ${date.toLocaleTimeString("en-CY", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}
