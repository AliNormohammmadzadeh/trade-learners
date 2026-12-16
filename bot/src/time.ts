import { CONFIG } from "./config";

export type TehranClock = {
  day: string;
  hour: number;
  minute: number;
};

export function tehranParts(date: Date): TehranClock {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((part) => [part.type, part.value]));
  let hour = Number(parts.hour);
  if (hour === 24) hour = 0;
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour,
    minute: Number(parts.minute),
  };
}

export function tehranDay(date: Date): string {
  return tehranParts(date).day;
}

/** First run after 21:00 Asia/Tehran, with a two-hour window if the scheduler is late. */
export function inDailySummaryWindow(date: Date): boolean {
  const { hour } = tehranParts(date);
  return hour >= CONFIG.summaryStartHour && hour < CONFIG.summaryEndHour;
}
