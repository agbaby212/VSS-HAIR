import { lagosDateString } from "../../../lib/lagosDate";

// A month is "2026-12". Anything else becomes the fallback
export function parseMonth(text: string | null, fallback: string): string {
  return text !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(text) ? text : fallback;
}

function parts(month: string): [number, number] {
  const [year, number] = month.split("-").map(Number);
  return [year, number];
}

// First and last day of the month, as "YYYY-MM-DD"
export function monthRange(month: string): { from: string; to: string } {
  const [year, number] = parts(month);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate(); // day 0 of next month = last day of this one
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function shiftMonth(month: string, delta: number): string {
  const [year, number] = parts(month);
  const moved = new Date(Date.UTC(year, number - 1 + delta, 1));
  return `${moved.getUTCFullYear()}-${String(moved.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function daysInMonth(month: string): string[] {
  const last = Number(monthRange(month).to.slice(8));
  return Array.from({ length: last }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
}

// Blank cells before the 1st in a week that starts on Monday
export function leadingBlanks(month: string): number {
  const [year, number] = parts(month);
  return (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
}

export function monthTitle(month: string): string {
  const [year, number] = parts(month);
  return new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, number - 1, 1)));
}

// Groups bookings by the Lagos date they start on. A 11:30 pm booking stays on its own day
export function groupByDay<T extends { startAt: string }>(items: T[]): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const item of items) {
    const day = lagosDateString(Date.parse(item.startAt));
    (groups[day] ??= []).push(item);
  }
  for (const list of Object.values(groups)) list.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  return groups;
}