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
