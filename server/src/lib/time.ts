const LAGOS_OFFSET_MS = 60 * 60 * 1000;

export function lagosIso(value: Date | string | number): string {
  const milliseconds = value instanceof Date ? value.getTime() : typeof value === "number" ? value : Date.parse(value);
  return new Date(milliseconds + LAGOS_OFFSET_MS).toISOString().replace(/\.\d{3}Z$/, "+01:00");
}

export function lagosDate(value: Date | string | number): string {
  const milliseconds = value instanceof Date ? value.getTime() : typeof value === "number" ? value : Date.parse(value);
  return new Date(milliseconds + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
}

export function lagosTimeToIso(date: string, time: string): string {
  return `${date}T${time}:00+01:00`;
}

export function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(kobo / 100);
}
