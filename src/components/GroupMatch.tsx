import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, type Trip } from '../data/trips';
import { itineraryDates, tentativeTripDates } from '../lib/itineraryDates';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const months = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const memberColors = ['#645df1', '#05a77d', '#b97010', '#d44988'];
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function GroupMatch({ trip, base, generate, busy, generationLimitReached }: {
  trip: Trip; base: string; generate?: () => void; busy: boolean; generationLimitReached: boolean;
}) {
  const firstDate = trip.availability[0]?.date || trip.startDate || new Date().toISOString();
  const [month, setMonth] = useState(() => new Date(`${firstDate.slice(0, 7)}-01T00:00:00Z`));
  const days = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const counts = new Map(trip.availability.map(({ date, count }) => [date, count]));
  const total = trip.members.length;
  const sharedDates = itineraryDates(trip);
  const tentativeDates = trip.preferenceSubmissions === 0 ? new Set(tentativeTripDates(trip)) : new Set<string>();
  const low = Math.max(...trip.budgets.map(({ min }) => min));
  const high = Math.min(...trip.budgets.map(({ max }) => max));
  const budgetOverlaps = trip.budgets.length > 0 && low <= high;
  const budgetScale = Math.max(1, ...trip.budgets.map(({ max }) => max));

  function moveMonth(offset: number) {
    setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + offset, 1)));
  }

  return <>
    <div className="match-layout">
      <section className="card match-card">
        <div className="match-card-heading">
          <h2>Best Dates</h2>
        </div>
        <div className="match-month">
          <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button>
          <strong aria-live="polite">{months.format(month)}</strong>
          <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button>
        </div>
        <div className="match-calendar">
          {weekdays.map((day) => <span key={day} className="match-weekday">{day}</span>)}
          {Array.from({ length: month.getUTCDay() }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
          {Array.from({ length: days }, (_, index) => {
            const date = `${month.toISOString().slice(0, 8)}${String(index + 1).padStart(2, '0')}`;
            const count = counts.get(date) ?? 0;
            const tentative = tentativeDates.has(date);
            const level = tentative ? 'match-day-tentative' : count === 0 ? '' : count === total ? 'match-day-shared' : 'match-day-partial';
            const label = `${formatDate(date)} · ${tentative ? 'Tentative trip date' : `${count} of ${total} available`}`;
            return <span key={date} className={`match-day ${level}`} title={label} aria-label={label}>{index + 1}</span>;
          })}
        </div>
        <div className="match-date-summary">
          <strong>{sharedDates.length
            ? `${sharedDates.length} ${sharedDates.length === 1 ? 'day works' : 'days work'} for everyone`
            : tentativeDates.size ? 'Tentative trip dates' : 'No shared dates yet'}</strong>
          <Link className="btn btn-secondary" to={`${base}/preferences`}>Edit availability</Link>
        </div>
      </section>

      <div className="match-sidebar">
        <section className="card match-card match-budget">
          <h2>Budget Overlap</h2>
          {trip.budgets.length > 1 && <ul className="match-budget-ranges">
            {trip.budgets.map(({ userId, min, max }, index) => {
              const name = trip.members.find((member) => member.id === userId)?.name ?? 'Member';
              return <li key={userId} className="match-budget-range">
                <span className="match-budget-avatar" style={{ backgroundColor: memberColors[index % memberColors.length] }} title={name}>{name[0]}</span>
                <span className="match-budget-track" aria-hidden="true">
                  <span style={{ left: `${min / budgetScale * 100}%`, width: `${(max - min) / budgetScale * 100}%` }} />
                  {budgetOverlaps && <span className="match-budget-overlap" style={{ left: `${low / budgetScale * 100}%`, width: `${(high - low) / budgetScale * 100}%` }} />}
                </span>
                <small aria-label={name}>{money.format(min)}–{money.format(max)}</small>
              </li>;
            })}
          </ul>}
          <p className={budgetOverlaps ? 'match-budget-value' : 'muted'}>{budgetOverlaps ? `${money.format(low)}–${money.format(high)} per person`
            : trip.budgets.length ? 'Submitted budgets don’t overlap' : 'No budgets submitted'}</p>
        </section>
        <section className="card match-card">
          <div className="match-card-heading">
            <h2>Responses</h2>
            <strong>{trip.preferenceSubmissions}/{total}</strong>
          </div>
          <progress className="planner-progress green match-responses" aria-label="Preferences submitted"
            value={trip.preferenceSubmissions} max={Math.max(1, total)} />
          {trip.popularInterests.length > 0 && <ul className="match-interests" aria-label="Popular interests">
            {trip.popularInterests.map(({ interest }) => <li key={interest}>{interest}</li>)}
          </ul>}
        </section>
      </div>
    </div>
    <div className="match-actions">
      {generate && generationLimitReached && <p className="muted">12 options saved.</p>}
      {generate ? <button className="btn btn-primary" type="button" onClick={generate}
        disabled={busy || generationLimitReached || sharedDates.length === 0}>
        {busy ? 'Finding places…' : 'Generate itineraries'}
      </button> : <Link className="btn btn-primary" to={`${base}/itineraries`}>View itineraries</Link>}
    </div>
  </>;
}
