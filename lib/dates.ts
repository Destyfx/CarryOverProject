const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPlanningStartISO(): string {
  const today = getTodayISO();
  // If we're still in late 2026, default planning weeks into Jan 2027 while keeping Today grounded
  return today < '2027-01-01' ? '2027-01-04' : getMondayISO(today);
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toLocalISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMondayISO(iso: string): string {
  const date = parseLocalDate(iso);
  const day = date.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toLocalISO(date);
}

export function addDaysISO(iso: string, days: number): string {
  const date = parseLocalDate(iso);
  date.setDate(date.getDate() + days);
  return toLocalISO(date);
}

export function formatFriendlyDate(iso: string): string {
  if (!iso) return 'No date yet';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${SHORT_MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function formatShortMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${SHORT_MONTH_NAMES[m - 1]} ${y}`;
}

export function formatWeekRange(weekStart: string): string {
  if (!weekStart) return 'Flexible week';
  const start = parseLocalDate(weekStart);
  const end = parseLocalDate(addDaysISO(weekStart, 6));
  const startMonth = SHORT_MONTH_NAMES[start.getMonth()];
  const endMonth = SHORT_MONTH_NAMES[end.getMonth()];
  if (start.getMonth() === end.getMonth()) {
    return `${startMonth} ${start.getDate()}–${end.getDate()}`;
  }
  return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}`;
}

export function weeksBetween(startISO: string, endISO: string): number {
  const s = parseLocalDate(startISO).getTime();
  const e = parseLocalDate(endISO).getTime();
  if (e <= s) return 1;
  return Math.max(1, Math.round((e - s) / (7 * 24 * 60 * 60 * 1000)));
}

export function getMonthOptions2027(): Array<{ value: string; label: string }> {
  return MONTH_NAMES.map((name, idx) => ({
    value: `2027-${String(idx + 1).padStart(2, '0')}`,
    label: `${name} 2027`,
  }));
}

export function getUpcomingWeeks(count = 16): Array<{ value: string; label: string }> {
  const start = getPlanningStartISO();
  const out: Array<{ value: string; label: string }> = [];
  for (let i = 0; i < count; i++) {
    const monday = addDaysISO(start, i * 7);
    out.push({ value: monday, label: formatWeekRange(monday) });
  }
  return out;
}

export function isEarlierThanToday(iso: string): boolean {
  return Boolean(iso && iso < getTodayISO());
}

export function isEarlierWeek(weekStart: string): boolean {
  return Boolean(weekStart && weekStart < getMondayISO(getTodayISO()));
}

export function isEarlierMonth(monthKey: string): boolean {
  const currentMonth = getTodayISO().slice(0, 7);
  return Boolean(monthKey && monthKey < currentMonth);
}
