const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The calendar day of a Date on this device, as YYYY-MM-DD */
export function toDateOnly(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Read a timestamp or a YYYY-MM-DD day. `new Date('2026-03-05')` would mean
 * midnight UTC, which is still March 4 in the Americas.
 */
export function parseDate(text: string): Date {
  const match = DATE_ONLY.exec(text);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : new Date(text);
}

export function formatDate(text: string): string {
  return parseDate(text).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
