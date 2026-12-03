import { format } from "date-fns"

export function formatBranchClock(date: Date, ianaTimezone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ianaTimezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date)
}

export function formatBranchDate(date: Date, ianaTimezone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ianaTimezone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function formatShortDate(date: Date): string {
  return format(date, "dd MMM yyyy")
}
