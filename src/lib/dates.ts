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

/**
 * Formats an ISO timestamp into `YYYY-MM-DDTHH:mm` in local time
 * for `<input type="datetime-local">`.
 */
export function toLocalDateTimeInputValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Converts a `<input type="datetime-local">` value in local time to UTC ISO string.
 */
export function fromLocalDateTimeInputValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}
