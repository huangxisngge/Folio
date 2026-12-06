const DAY_MS = 24 * 60 * 60 * 1000;

export function toLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfLocalDay(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function formatShortDate(timestamp: number | string | Date): string {
  const date =
    typeof timestamp === "string" ? new Date(timestamp) : new Date(timestamp);
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatRelativeDate(timestamp: number): string {
  const target = startOfLocalDay(new Date(timestamp));
  const today = startOfLocalDay();
  const difference = Math.round((target.getTime() - today.getTime()) / DAY_MS);

  if (difference < 0) return `已逾期 ${Math.abs(difference)} 天`;
  if (difference === 0) return "今天";
  if (difference === 1) return "明天";
  if (difference < 7) return `${difference} 天后`;
  return formatShortDate(timestamp);
}

export function getMonthMatrix(year: number, month: number): Array<Date | null> {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const mondayOffset = (first.getDay() + 6) % 7;
  const result: Array<Date | null> = Array.from(
    { length: mondayOffset },
    () => null,
  );

  for (let day = 1; day <= daysInMonth; day += 1) {
    result.push(new Date(year, month, day));
  }

  while (result.length % 7 !== 0) result.push(null);
  return result;
}

export function diffCalendarDays(from: Date, to: Date): number {
  return Math.round(
    (startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime()) / DAY_MS,
  );
}
