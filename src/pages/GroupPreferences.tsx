import { CalendarDays, Check, ChevronLeft, ChevronRight, Heart, Landmark, Leaf, MapPin, Plus, ShoppingBag, Star, Utensils, Wallet, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTrips } from '../context/TripContext';

const interests = [
  { name: 'Food & Dining', icon: Utensils },
  { name: 'Sightseeing', icon: MapPin },
  { name: 'Nature', icon: Leaf },
  { name: 'Shopping', icon: ShoppingBag },
  { name: 'Museums', icon: Landmark },
];
const dateKey = (y: number, m: number, day: number) => `${y}-${String(m + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
function seededDateRange(from: string, to: string): string[] {
  if (!from || !to) return [];
  const a = new Date(`${from}T12:00:00`);
  const b = new Date(`${to}T12:00:00`);
  if (!Number.isFinite(+a) || !Number.isFinite(+b) || +b - +a > 60 * 86400000) return [];
  const dates: string[] = [];
  for (const date = new Date(a); date <= b; date.setDate(date.getDate() + 1)) dates.push(dateKey(date.getFullYear(), date.getMonth(), date.getDate()));
  return dates;
}

export default function GroupPreferences() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const { findTrip, updatePreferences } = useTrips();
  const trip = findTrip(tripId);
  const initialDate = trip?.startDate ? new Date(`${trip.startDate}T12:00:00`) : new Date(2027, 2, 1);
  const [year, setYear] = useState(initialDate.getFullYear());
  const [month, setMonth] = useState(initialDate.getMonth());
  const [selectedDates, setSelectedDates] = useState<string[]>(trip?.preferences?.dates || seededDateRange(trip?.startDate || '', trip?.endDate || ''));
  const [budgetMin, setBudgetMin] = useState(String(trip?.preferences?.budgetMin ?? 1000));
  const [budgetMax, setBudgetMax] = useState(String(trip?.preferences?.budgetMax ?? 2000));
  const [selectedInterests, setSelectedInterests] = useState<string[]>(trip?.preferences?.interests || ['Food & Dining', 'Sightseeing', 'Shopping']);
  const [activityInput, setActivityInput] = useState('');
  const [activities, setActivities] = useState<string[]>(trip?.preferences?.activities || []);
  const [error, setError] = useState('');
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
  const cells = useMemo(() => {
    const leading = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
    const count = new Date(year, month + 1, 0).getDate();
    const total = Math.ceil((leading + count) / 7) * 7;
    return Array.from({ length: total }, (_, i) => i >= leading && i < leading + count ? i - leading + 1 : null);
  }, [year, month]);
  useEffect(() => { setError(''); }, [tripId]);
  if (!trip) return <div className="page-wrap empty-state"><h1>Trip not found</h1><Link className="btn btn-primary" to="/dashboard">Dashboard</Link></div>;
  function changeMonth(delta: number) { const date = new Date(year, month + delta, 1); setYear(date.getFullYear()); setMonth(date.getMonth()); }
  function toggleDate(date: string) { setSelectedDates((prior) => prior.includes(date) ? prior.filter((d) => d !== date) : [...prior, date].sort()); }
  function toggleInterest(name: string) { setSelectedInterests((prior) => prior.includes(name) ? prior.filter((value) => value !== name) : [...prior, name]); }
  function addActivity() { const next = activityInput.trim(); if (next && !activities.includes(next)) setActivities((prior) => [...prior, next]); setActivityInput(''); }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const min = Number(budgetMin), max = Number(budgetMax);
    if (!selectedDates.length) { setError('Select at least one available date.'); return; }
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) { setError('Enter a valid budget range.'); return; }
    updatePreferences(trip!.id, { dates: selectedDates, budgetMin: min, budgetMax: max, interests: selectedInterests, activities: [...activities, ...(activityInput.trim() && !activities.includes(activityInput.trim()) ? [activityInput.trim()] : [])] });
    navigate(`/trips/${trip!.id}`);
  }
  return (
    <form onSubmit={save} className="page-wrap preferences-page">
      <div className="eyebrow">My Trips / {trip.name} / Preferences</div>
      <header className="page-heading"><h1>Group Preferences</h1><p>Tell us when you're available and what you'd love to do.</p></header>
      <div className="preferences-grid">
        <div className="preferences-column">
          <section className="card availability-card"><h2><CalendarDays size={22}/>Your Availability</h2><p className="muted">Select the dates you are available to travel.</p>
            <div className="calendar-nav"><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={19}/></button><strong>{monthName}</strong><button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={19}/></button></div>
            <div className="calendar-grid">{['M','T','W','Th','F','Sa','Su'].map((day) => <span key={day} className="calendar-weekday">{day}</span>)}
              {cells.map((day, i) => day ? <button key={`${year}-${month}-${day}`} type="button" aria-pressed={selectedDates.includes(dateKey(year, month, day))} className={`calendar-day ${selectedDates.includes(dateKey(year, month, day)) ? 'selected' : ''}`} onClick={() => toggleDate(dateKey(year, month, day))}>{day}</button> : <span className="calendar-empty" key={`blank-${i}`}/>)}
            </div>
            <p className="muted selection-note">{selectedDates.length} {selectedDates.length === 1 ? 'date' : 'dates'} selected</p>
          </section>
          <section className="card interests-card"><h2><Heart size={22}/>Travel Interests</h2><p className="muted">Select activities you enjoy. Choose as many as you like.</p>
            <div className="interest-chips">{interests.map(({ name, icon: Icon }) => <button type="button" key={name} className={`interest-chip ${selectedInterests.includes(name) ? 'selected' : ''}`} aria-pressed={selectedInterests.includes(name)} onClick={() => toggleInterest(name)}><Icon size={17}/>{name}</button>)}</div>
          </section>
        </div>
        <div className="preferences-column">
          <section className="card budget-card"><h2><Wallet size={22}/>Travel Budget</h2><p className="muted">What's your estimated budget per person?</p>
            <div className="budget-inputs"><label className="field"><span>Minimum</span><input type="number" min="0" step="50" value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} /></label><label className="field"><span>Maximum</span><input type="number" min="0" step="50" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} /></label></div>
            <small className="muted">Estimated total for the trip, per traveler (USD).</small>
          </section>
          <section className="card mustdo-card"><h2><Star size={22}/>Must-Do Activities</h2><p className="muted">Any places or experiences you don't want to miss?</p>
            <textarea value={activityInput} onChange={(e) => setActivityInput(e.target.value)} placeholder="e.g. Visit Shibuya Crossing, try authentic ramen..." rows={5}/>
            <button type="button" className="btn btn-secondary add-activity" onClick={addActivity}><Plus size={18}/>Add Activity</button>
            {activities.length > 0 && <div className="added-activities">{activities.map((a) => <span key={a}>{a}<button type="button" onClick={() => setActivities((old) => old.filter((s) => s !== a))} aria-label={`Remove ${a}`}><X size={14}/></button></span>)}</div>}
          </section>
        </div>
      </div>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="preferences-actions"><Link className="btn btn-secondary" to={`/trips/${trip.id}`}>Back to Overview</Link><button className="btn btn-primary" type="submit"><Check size={18}/>Save Preferences</button></div>
    </form>
  );
}
