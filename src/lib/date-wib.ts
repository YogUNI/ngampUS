import { differenceInCalendarDays, parseISO } from "date-fns";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Returns a Date shifted by +7 hours so UTC getters match Asia/Jakarta (WIB) wall-clock values.
 */
function getWibShiftedDate(baseDate: Date = new Date()): Date {
  return new Date(baseDate.getTime() + WIB_OFFSET_MS);
}

/**
 * Current WIB calendar date in YYYY-MM-DD format regardless of server timezone.
 */
export function getWibTodayStr(baseDate: Date = new Date()): string {
  return getWibShiftedDate(baseDate).toISOString().slice(0, 10);
}

/**
 * WIB calendar date offset by `days` in YYYY-MM-DD format.
 */
export function getWibDateOffsetStr(days: number, baseDate: Date = new Date()): string {
  const shifted = getWibShiftedDate(baseDate);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Current hour (0-23) in WIB.
 */
export function getWibHour(baseDate: Date = new Date()): number {
  return getWibShiftedDate(baseDate).getUTCHours();
}

/**
 * Current ISO day of week in WIB: 1 (Mon) .. 7 (Sun).
 */
export function getWibTodayDayNumber(baseDate: Date = new Date()): number {
  const jsDay = getWibShiftedDate(baseDate).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

/**
 * Difference in calendar days between a YYYY-MM-DD string and today's WIB date.
 */
export function wibCalendarDayDiff(dateStr: string, baseDate: Date = new Date()): number {
  return differenceInCalendarDays(parseISO(dateStr), parseISO(getWibTodayStr(baseDate)));
}
