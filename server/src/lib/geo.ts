import { Prisma } from '@prisma/client';
import { z } from 'zod';

export const latSchema = z.coerce.number().min(-90).max(90);
export const lngSchema = z.coerce.number().min(-180).max(180);

/** PostGIS point. Note the order: longitude, latitude. */
export const point = (lat: number, lng: number) =>
  Prisma.sql`ST_SetSRID(ST_MakePoint(${lng}::float8, ${lat}::float8), 4326)::geography`;

export const likePattern = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

type Shift = { dayOfWeek: number; openMinute: number; closeMinute: number };
type Special = { date: Date; isClosed: boolean; openMinute: number | null; closeMinute: number | null };

/** Opening hours are local Phnom Penh time (UTC+7, no daylight saving). */
export function isOpenAt(hours: Shift[], special: Special[], at: Date = new Date()): boolean {
  const local = new Date(at.getTime() + 7 * 3600_000);
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();

  const shiftsFor = (day: Date) => {
    const key = day.toISOString().slice(0, 10);
    const override = special.find((s) => s.date.toISOString().slice(0, 10) === key);
    if (override) {
      if (override.isClosed || override.openMinute === null || override.closeMinute === null) return [];
      return [{ openMinute: override.openMinute, closeMinute: override.closeMinute }];
    }
    const iso = day.getUTCDay() || 7;
    return hours.filter((h) => h.dayOfWeek === iso);
  };

  const today = shiftsFor(local).some((s) =>
    s.closeMinute > s.openMinute
      ? minute >= s.openMinute && minute < s.closeMinute
      : minute >= s.openMinute,
  );
  if (today) return true;
  // A shift that started yesterday and runs past midnight.
  return shiftsFor(new Date(local.getTime() - 86_400_000)).some(
    (s) => s.closeMinute <= s.openMinute && minute < s.closeMinute,
  );
}
