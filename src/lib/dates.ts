/**
 * Returns true if an active artifact's deadline falls within the next
 * 3 calendar days in the user's local timezone (and has not already passed).
 */
export function isWithinNextThreeCalendarDays(
  deadlineIso: string | null,
  now = new Date()
): boolean {
  if (!deadlineIso) return false;
  const deadline = new Date(deadlineIso);
  if (Number.isNaN(deadline.getTime())) return false;

  const endOfWindow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 3,
    23,
    59,
    59,
    999
  );

  return deadline.getTime() >= now.getTime() && deadline.getTime() <= endOfWindow.getTime();
}

/*
 * Due dates have no time of day. They're stored as 23:59:59 local time on
 * their calendar day and only the date is ever shown or edited.
 */

/** Formats an ISO timestamp as `YYYY-MM-DD` in local time, for `<input type="date">`. */
export function toDateInputValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Converts a `<input type="date">` value to an ISO string at 23:59:59 local time that day. */
export function fromDateInputValue(value: string): string | null {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const endOfDay = new Date(y, m - 1, d, 23, 59, 59);
  return Number.isNaN(endOfDay.getTime()) ? null : endOfDay.toISOString();
}

/** `YYYY-MM-DD` for today plus `days`, in local time. */
export function dateInputValueFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateInputValue(date.toISOString());
}
