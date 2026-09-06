import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db';
import * as s from '../db/schema';

export const monthSchema = z.object({
	name: z.string().min(1),
	days: z.number().int().min(1).max(400),
	season: z.string().optional()
});
export const calendarInputSchema = z.object({
	name: z.string().min(1),
	daysPerWeek: z.number().int().min(1).max(30).default(7),
	weekDayNames: z.array(z.string()).default([]),
	months: z.array(monthSchema).min(1),
	currentYear: z.number().int().default(1),
	notes: z.string().nullable().optional()
});
export const holyDayInputSchema = z.object({
	name: z.string().min(1),
	deityId: z.number().int().nullable().optional(),
	monthIndex: z.number().int().min(0),
	day: z.number().int().min(1),
	description: z.string().nullable().optional()
});

export async function getCalendar(db: Db, worldId: number) {
	const cal = (
		await db.select().from(s.calendars).where(eq(s.calendars.worldId, worldId)).limit(1)
	)[0];
	if (!cal) return null;
	const holyDays = await db
		.select()
		.from(s.holyDays)
		.where(eq(s.holyDays.calendarId, cal.id))
		.orderBy(s.holyDays.monthIndex, s.holyDays.day);
	return { ...cal, holyDays };
}

/** One calendar per world in v1: upsert. */
export async function saveCalendar(db: Db, worldId: number, input: unknown) {
	const data = calendarInputSchema.parse(input);
	const existing = (
		await db.select().from(s.calendars).where(eq(s.calendars.worldId, worldId)).limit(1)
	)[0];
	if (existing) {
		const [row] = await db
			.update(s.calendars)
			.set(data)
			.where(eq(s.calendars.id, existing.id))
			.returning();
		return row;
	}
	const [row] = await db
		.insert(s.calendars)
		.values({ ...data, worldId })
		.returning();
	return row;
}

export async function addHolyDay(db: Db, worldId: number, input: unknown) {
	const cal = (
		await db.select().from(s.calendars).where(eq(s.calendars.worldId, worldId)).limit(1)
	)[0];
	if (!cal) throw new Error('Create a calendar first');
	const data = holyDayInputSchema.parse(input);
	if (data.monthIndex >= cal.months.length) throw new Error('monthIndex is outside the calendar');
	if (data.day > cal.months[data.monthIndex].days)
		throw new Error(`Day ${data.day} does not exist in ${cal.months[data.monthIndex].name}`);
	const [row] = await db
		.insert(s.holyDays)
		.values({ ...data, calendarId: cal.id })
		.returning();
	return row;
}

export async function deleteHolyDay(db: Db, worldId: number, id: number) {
	const cal = (
		await db.select().from(s.calendars).where(eq(s.calendars.worldId, worldId)).limit(1)
	)[0];
	if (!cal) return false;
	const rows = await db
		.delete(s.holyDays)
		.where(and(eq(s.holyDays.id, id), eq(s.holyDays.calendarId, cal.id)))
		.returning();
	return rows.length > 0;
}

/** Validate a year against the calendar (history events must not be in the future). */
export function validateYear(
	year: number | null | undefined,
	currentYear: number | null | undefined
): string | null {
	if (year === null || year === undefined) return null;
	if (currentYear !== null && currentYear !== undefined && year > currentYear)
		return `Year ${year} is after the current year ${currentYear}`;
	return null;
}
