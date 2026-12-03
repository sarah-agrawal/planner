import type { Trip } from '../data/trips';

const formatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

export function itineraryDates(trip: Trip): string[] {
  const total = trip.members.length;
  if (total === 0) return [];
  return trip.availability
    .filter(({ count }) => count === total)
    .map(({ date }) => date)
    .sort();
}

export function tentativeTripDates({ startDate, endDate }: Pick<Trip, 'startDate' | 'endDate'>) {
  if (!startDate && !endDate) return [];
  const start = Date.parse(startDate || endDate);
  const end = Date.parse(endDate || startDate);
  const day = 86_400_000;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || end - start > 366 * day) return [];
  return Array.from({ length: Math.floor((end - start) / day) + 1 },
    (_, index) => new Date(start + index * day).toISOString().slice(0, 10));
}

export function itineraryDayLabel(day: number, dates: string[]) {
  const date = dates[day - 1];
  return date ? `Day ${day} · ${formatter.format(new Date(date))}` : `Day ${day}`;
}
