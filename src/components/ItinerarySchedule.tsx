import MapLink from './MapLink';
import { itineraryDayLabel } from '../lib/itineraryDates';
import type { PlanningData } from '../lib/planning';

export default function ItinerarySchedule({ dates, stops, activityName, activityMapsUrl, resolveActivityMap, compact = false }: {
  compact?: boolean;
  dates: string[];
  stops: PlanningData['stops'];
  activityName: (id: string) => string | undefined;
  activityMapsUrl: (id: string) => string | undefined;
  resolveActivityMap: (id: string) => (() => Promise<string>) | undefined;
}) {
  const byDay = new Map<number, PlanningData['stops']>();
  for (const stop of stops) {
    const day = byDay.get(stop.day_number) ?? [];
    day.push(stop);
    byDay.set(stop.day_number, day);
  }
  const dayNumbers = [...new Set([...dates.map((_, index) => index + 1), ...byDay.keys()])].sort((a, b) => a - b);
  return <div className={`itinerary-schedule ${compact ? 'compact-schedule' : ''}`}>{dayNumbers.map((day) => <section className="itinerary-day" key={day}>
    {compact && <span className="compact-day-number" aria-hidden="true">{day}</span>}
    <h3>{itineraryDayLabel(day, dates)}</h3>
    {byDay.has(day) ? <ul>{byDay.get(day)?.map((stop) => {
      const name = activityName(stop.activity_id);
      const url = activityMapsUrl(stop.activity_id);
      return <li key={stop.id}>
        <div className="itinerary-stop-heading">
          <div>
            {stop.start_time && <time>{stop.start_time.slice(0, 5)}</time>}
            <strong>{name ?? 'Activity unavailable'}</strong>
          </div>
          {url && <MapLink href={url} place={name ?? 'stop'} resolveHref={resolveActivityMap(stop.activity_id)} />}
        </div>
      </li>; })}</ul> : <p className="muted">No stops scheduled</p>}
  </section>)}</div>;
}
