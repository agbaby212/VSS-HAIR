import { lagosDateString } from "./lagosDate";
const dateMedium = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });

// "2026-11-24T14:00:00+01:00" becomes something like "24 Nov 2026"
const wholeNaira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});
const nairaAndKobo = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Input is KOBO (whole number). 4500000 becomes "₦45,000"; 125050 becomes "₦1,250.50"
export function naira(kobo: number): string {
  const value = kobo / 100;
  return (Number.isInteger(value) ? wholeNaira : nairaAndKobo).format(value);
}
const timeOnly = new Intl.DateTimeFormat("en-NG", { timeStyle: "short", timeZone: "Africa/Lagos" });
const dateLong = new Intl.DateTimeFormat("en-NG", { dateStyle: "full", timeZone: "Africa/Lagos" });

// "2026-12-02T10:00:00+01:00" becomes something like "10:00 am"
export function formatTime(iso: string): string {
  return timeOnly.format(new Date(iso));
}

// "2026-12-02" becomes something like "Wednesday, 2 December 2026". Noon avoids any midnight edge case
export function formatDateLong(date: string): string {
  return dateLong.format(new Date(`${date}T12:00:00+01:00`));
}

export function formatDateShort(iso: string): string {
  return dateMedium.format(new Date(iso));
}

// ...becomes something like "Tuesday, 24 November 2026, 2:00 pm". Always Lagos time
export function formatDateTime(iso: string): string {
  return `${formatDateLong(lagosDateString(Date.parse(iso)))}, ${formatTime(iso)}`;
}