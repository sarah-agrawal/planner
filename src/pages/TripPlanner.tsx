import { samePlace } from '../lib/placeIdentity';
import MapLink from '../components/MapLink';
import PlacePhoto from '../components/PlacePhoto';
import { activityAddress, activityCoordinates, activityMapUrl, activityPhotoUrl, googleMapsUrl, hasVerifiedPlace, namedPlaceMapUrl } from '../lib/placeLinks';
import ItinerarySchedule from '../components/ItinerarySchedule';
import { itineraryDates, itineraryDayLabel } from '../lib/itineraryDates';
import { placeIdentity, placeReference, requestPlaceAddress, type Place } from '../lib/places';
import { checkItineraryCapacity, generateItineraries, itineraryBatchSize, itineraryLimit } from '../lib/generateItineraries';
import GroupMatch from '../components/GroupMatch';
import PlaceSearch from '../components/PlaceSearch';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { useTrips } from '../context/TripContext';
import { formatDateRange, type Trip } from '../data/trips';
import { loadPlanning, type PlanningData } from '../lib/planning';
import { supabase, errorMessage, unwrap } from '../lib/supabase';

const legacyPlace = / · Google Maps place$/i;
const pages = { plan: 'Group Match', itineraries: 'Itinerary Options', activities: 'Activities', expenses: 'Final Trip' };
type PlannerPage = keyof typeof pages;
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const expenseCategories = ['lodging', 'transport', 'activities', 'food', 'other'];
const text = (form: FormData, field: string) => String(form.get(field) ?? '').trim();
const optionalCost = (form: FormData, field: string) => text(form, field) === '' ? null : Number(form.get(field));

function sameActivity(a: PlanningData['activities'][number], b: PlanningData['activities'][number]) {
  return a.id === b.id || samePlace(
    { id: placeIdentity(a.google_place_id), name: a.name, coordinates: activityCoordinates(a.google_place_id) },
    { id: placeIdentity(b.google_place_id), name: b.name, coordinates: activityCoordinates(b.google_place_id) },
  );
}

export default function TripPlanner({ page }: { page: PlannerPage }) {
  const { tripId } = useParams();
  const { findTrip, refresh } = useTrips();
  const [ready, setReady] = useState(false);
  // Pages 1-4 save trips and preferences straight to Supabase, so reload the shared trip list first.
  useEffect(() => {
    let active = true;
    void refresh().catch(() => undefined).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [refresh, tripId]);
  const trip = findTrip(tripId);
  if (!trip && !ready) return <section className="page-wrap empty-state" role="status">Loading trip…</section>;
  if (!trip) return <section className="page-wrap empty-state"><h1>Trip not found</h1><Link to="/dashboard">Dashboard</Link></section>;
  return <Planner key={trip.id} trip={trip} page={page} />;
}

function Planner({ trip, page }: { trip: Trip; page: PlannerPage }) {
  const navigate = useNavigate();
  const { user, refresh, ensureOrganizerMembership } = useTrips();
  const [data, setData] = useState<PlanningData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const [category, setCategory] = useState('');
  const [day, setDay] = useState(1);
  const [shareMessage, setShareMessage] = useState('');
  const tripId = trip.id;
  const base = `/trips/${tripId}`;
  const organizer = trip.ownerId === user.id;
  const client = supabase;

  const reload = useCallback(async () => setData(await loadPlanning(tripId)), [tripId]);
  useEffect(() => {
    let active = true;
    void loadPlanning(tripId).then((result) => { if (active) setData(result); })
      .catch((failure) => { if (active) setError(errorMessage(failure)); });
    return () => { active = false; };
  }, [tripId]);

  const watchingVotes = page === 'itineraries' || page === 'activities';
  useEffect(() => {
    if (!watchingVotes) return;
    let active = true;
    let inFlight = false;
    async function updateVotes() {
      if (!active || inFlight || document.visibilityState === 'hidden') return;
      inFlight = true;
      try {
        const [itineraryVotes, activityVotes] = await Promise.all([
          client.from('itinerary_votes').select('user_id,itinerary_id').eq('trip_id', tripId),
          client.from('activity_votes').select('user_id,activity_id,vote').eq('trip_id', tripId),
        ]);
        if (active && !itineraryVotes.error && !activityVotes.error) {
          setData((current) => current && { ...current, itineraryVotes: itineraryVotes.data, activityVotes: activityVotes.data });
        }
      } finally {
        inFlight = false;
      }
    }
    const refreshVotes = () => { void updateVotes().catch(() => {}); };
    const channel = client.channel(`planner-votes:${tripId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'itinerary_votes', filter: `trip_id=eq.${tripId}` }, refreshVotes)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'activity_votes', filter: `trip_id=eq.${tripId}` }, refreshVotes)
      .subscribe();
    const timer = window.setInterval(refreshVotes, 5000);
    document.addEventListener('visibilitychange', refreshVotes);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVotes);
      void client.removeChannel(channel);
    };
  }, [client, tripId, watchingVotes]);

  async function run(action: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await action();
      await reload();
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>, action: (form: FormData) => Promise<void>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await run(() => action(new FormData(form)))) form.reset();
  }

  function editor(title: string, fields: ReactNode, action: (form: FormData) => Promise<void>, button: string, extraClass = '') {
    return <form className={`card form-stack ${extraClass}`} onSubmit={(event) => void submit(event, action)}>
      <h2>{title}</h2>{fields}<button className="btn btn-primary" disabled={busy}>{button}</button>
    </form>;
  }

  async function voteForItinerary(itineraryId: string) {
    if (organizer) await ensureOrganizerMembership(tripId);
    const existing = data?.itineraryVotes.find((vote) => vote.user_id === user.id);
    if (existing?.itinerary_id === itineraryId) {
      unwrap(await client.from('itinerary_votes').delete().match({ trip_id: tripId, user_id: user.id }));
      return;
    }
    unwrap(await client.from('itinerary_votes').upsert({ trip_id: tripId, user_id: user.id, itinerary_id: itineraryId }));
  }

  async function voteForActivity(activityId: string, vote: number) {
    if (organizer) await ensureOrganizerMembership(tripId);
    const keys = { trip_id: tripId, user_id: user.id, activity_id: activityId };
    const current = data?.activityVotes.find((row) => row.user_id === user.id && row.activity_id === activityId);
    if (current?.vote === vote) {
      unwrap(await client.from('activity_votes').delete().match(keys));
      return;
    }
    unwrap(await client.from('activity_votes').upsert({ ...keys, vote }));
  }

  async function splitExpense(expenseId: string, amount: number) {
    const members = [...trip.members].sort((a, b) => a.id.localeCompare(b.id));
    if (!members.length) throw new Error('At least one joined member is needed to split an expense.');
    const cents = Math.round(amount * 100);
    const share = Math.floor(cents / members.length);
    const remainder = cents % members.length;
    unwrap(await client.from('expense_splits').upsert(members.map(({ id }, index) => ({
      trip_id: tripId, expense_id: expenseId, user_id: id,
      amount_owed: (share + (index < remainder ? 1 : 0)) / 100,
    }))));
  }

  const selected = data?.itineraries.find((item) => item.id === trip.selectedItineraryId);
  const expenses = data?.expenses ?? [];
  const actualExpenses = expenses.filter((expense) => !expense.is_estimate);
  const estimatedExpenses = expenses.filter((expense) => expense.is_estimate);
  const displayedExpenses = actualExpenses.length ? actualExpenses : estimatedExpenses;
  const recordedEstimate = estimatedExpenses.reduce((total, expense) => total + Number(expense.amount), 0);
  const actualTotal = actualExpenses.reduce((total, expense) => total + Number(expense.amount), 0);

  const activityRows = data?.activities ?? [];
  const eligibleActivities = activityRows.filter((item) =>
    !legacyPlace.test(item.name) && hasVerifiedPlace(item.google_place_id));
  const visibleActivities = eligibleActivities.filter((item, index) =>
    eligibleActivities.findIndex((other) => sameActivity(item, other)) === index);
  const categories = [...new Set(visibleActivities.map((activity) => activity.category))].sort();
  function distinctStops(itineraryId: string | undefined) {
    if (!itineraryId) return [];
    const seen: PlanningData['activities'] = [];
    return (data?.stops ?? []).filter((stop) => {
      if (stop.itinerary_id !== itineraryId) return false;
      const activity = eligibleActivities.find(({ id }) => id === stop.activity_id);
      if (!activity) return false;
      if (seen.some((other) => sameActivity(activity, other))) return false;
      seen.push(activity);
      return true;
    });
  }
  const chosenStops = distinctStops(selected?.id);
  const scheduledCosts = chosenStops.flatMap((stop) => {
    const cost = activityRows.find(({ id }) => id === stop.activity_id)?.estimated_cost;
    return cost == null ? [] : [Number(cost)];
  });
  const perPersonEstimate = selected?.estimated_cost_per_person ??
    (scheduledCosts.length ? scheduledCosts.reduce((total, cost) => total + cost, 0) : null);
  const groupEstimate = estimatedExpenses.length ? recordedEstimate :
    perPersonEstimate == null ? null : Number(perPersonEstimate) * Math.max(1, trip.members.length);
  const dayStops = chosenStops.filter((stop) => stop.day_number === day);
  const dates = itineraryDates(trip);
  const savedOptions = data?.itineraries ?? [];
  const currentOptions = savedOptions.slice(-itineraryBatchSize);
  const olderOptions = savedOptions.slice(0, -itineraryBatchSize);
  const generationLimitReached = savedOptions.length + itineraryBatchSize > itineraryLimit;
  const optionVotes = new Map(currentOptions.map((option) => [option.id,
    data?.itineraryVotes.filter((vote) => vote.itinerary_id === option.id) ?? []]));
  const votesCast = [...optionVotes.values()].reduce((total, votes) => total + votes.length, 0);
  const mostVotes = Math.max(0, ...[...optionVotes.values()].map((votes) => votes.length));
  const leaders = currentOptions.filter(({ id }) => mostVotes > 0 && optionVotes.get(id)?.length === mostVotes);
  const winner = leaders.length === 1 ? leaders[0] : undefined;
  const optionName = (option: PlanningData['itineraries'][number]) => {
    const index = savedOptions.findIndex(({ id }) => id === option.id);
    return /^Option \d+ · /.test(option.title) ? `Option ${index + 1}` : option.title;
  };
  const findActivity = (id: string) => data?.activities.find((activity) => activity.id === id);
  const activityName = (id: string) => findActivity(id)?.name.replace(legacyPlace, ' · unidentified stop');
  const stopCoordinates = (id: string) => activityCoordinates(findActivity(id)?.google_place_id);
  const activityPhoto = (id: string) => activityPhotoUrl(findActivity(id)?.google_place_id ?? null);
  function itineraryCover(stops: PlanningData['stops']) {
    const cover = stops.find((stop) => activityPhoto(stop.activity_id)) ??
      stops.find((stop) => stopCoordinates(stop.activity_id));
    if (!cover) return null;
    const alternatives = stops.filter(({ id }) => id !== cover.id).flatMap(({ activity_id }) => {
      const name = activityName(activity_id);
      const coordinates = stopCoordinates(activity_id);
      return name && coordinates ? [{ name, coordinates, url: activityPhoto(activity_id) }] : [];
    }).slice(0, 4);
    return <div className="option-cover">
      <PlacePhoto url={activityPhoto(cover.activity_id)} caption={activityName(cover.activity_id) ?? trip.destination}
        coordinates={stopCoordinates(cover.activity_id)} alternatives={alternatives} nearbyCover showCaption={false} />
    </div>;
  }
  function activityMapsUrl(id: string) {
    const activity = findActivity(id);
    if (!activity) return undefined;
    const name = activityName(id) ?? trip.destination;
    return activity.google_place_id
      ? activityMapUrl(legacyPlace.test(activity.name) ? trip.destination : name, activity.google_place_id, trip.destination)
      : googleMapsUrl(`${name}, ${trip.destination}`);
  }
  function resolveActivityMap(id: string) {
    const activity = findActivity(id);
    const reference = activity?.google_place_id;
    if (!activity || !reference?.startsWith('geoapify:') || activityAddress(reference)) return undefined;
    const placeId = reference.split(':')[1];
    return async () => namedPlaceMapUrl(activity.name, (await requestPlaceAddress(tripId, placeId)) ?? trip.destination);
  }
  const dayTotal = dayStops.reduce((total, stop) => total + (data?.activities.find((activity) => activity.id === stop.activity_id)?.estimated_cost ?? 0), 0);

  async function addDayStop(activityId: string) {
    if (!selected || dayStops.some((stop) => {
      const scheduled = findActivity(stop.activity_id);
      const candidate = findActivity(activityId);
      return scheduled && candidate && sameActivity(scheduled, candidate);
    })) return;
    unwrap(await client.from('itinerary_activities').insert({
      trip_id: tripId, itinerary_id: selected.id, activity_id: activityId, day_number: day,
      stop_order: Math.max(0, ...(data?.stops ?? []).filter((stop) => stop.itinerary_id === selected.id && stop.day_number === day).map((stop) => stop.stop_order)) + 1,
    }));
  }

  function setFinalPlan(itineraryId: string | null) {
    if (!organizer) return;
    void run(async () => {
      unwrap(await client.from('trips').update({ selected_itinerary_id: itineraryId })
        .eq('id', tripId).select('id').single());
      await refresh();
    });
  }

  async function generateOptions() {
    const saved = await run(async () => {
      await generateItineraries(trip, await loadPlanning(tripId));
    });
    if (!saved) return;
    if (page !== 'itineraries') navigate(`${base}/itineraries`);
  }

  return <div className={`page-wrap planner-view planner-view-${page}`}>
    <Link className="eyebrow" to={base}>My trips / {trip.name}</Link>
    <nav className="planner-tabs planner-navigation print-hide" aria-label="Trip planner">
      {Object.entries(pages).map(([path, label]) => <NavLink className={({ isActive }) => `btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
        key={path} to={`${base}/${path}`}>{label}</NavLink>)}
    </nav>
    <header className="page-heading planner-heading">
      <div>
        <h1>{page === 'expenses' ? trip.name : page === 'activities' ? 'Activity Recommendations' : pages[page]}</h1>
        {page === 'expenses' && <p>{formatDateRange(trip.startDate, trip.endDate)} · {trip.destination} · {trip.members.length} travelers</p>}
      </div>
      {page === 'expenses' && <div className="planner-tabs print-hide">
        <button className="btn btn-secondary" onClick={() => window.print()}>Export PDF</button>
        <button className="btn btn-primary" onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            setShareMessage('Trip link copied.');
          } catch {
            setShareMessage('Copy this page’s address to share it with trip members.');
          }
        }}>Share Trip</button>
      </div>}
    </header>
    {page === 'expenses' && shareMessage && <p role="status">{shareMessage}</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    {!data && (error ? <button className="btn btn-secondary" disabled={busy} onClick={() => void run(async () => {})}>Retry</button> : <p role="status">Loading trip plan…</p>)}
    {data && <>
      {page === 'plan' && <GroupMatch trip={trip} base={base} busy={busy} generationLimitReached={generationLimitReached}
        generate={organizer ? generateOptions : undefined} />}
      {page === 'itineraries' && <div className="itinerary-workspace">
        {currentOptions.length ? <div className="itinerary-grid">
          {currentOptions.map((option) => {
            const votes = optionVotes.get(option.id) ?? [];
            const voted = votes.some(({ user_id }) => user_id === user.id);
            const final = option.id === selected?.id;
            const stops = distinctStops(option.id);
            return <section className={`card voting-card ${voted || final ? 'highlight' : ''}`} key={option.id}>
              {itineraryCover(stops)}
              <div className="option-heading">
                <h2>{optionName(option)}</h2>
                {final ? <span className="planner-chip green">Final plan</span> :
                  winner?.id === option.id && <span className="planner-chip green">Leading</span>}
              </div>
              {(option.match_score != null || option.estimated_cost_per_person != null) && <div className="planner-tabs option-metrics">
                {option.match_score != null && <span className="planner-chip">{option.match_score}% group match</span>}
                {option.estimated_cost_per_person != null && <span className="planner-chip amber">{dollars.format(option.estimated_cost_per_person)} / person</span>}
              </div>}
              {stops.length === 0 && <p className="muted">No verified places in this option.</p>}
              {option.description && option.description !== 'Built from the group’s preferences and real places found near the destination.' &&
                <p className="muted">{option.description}</p>}
              {stops.length > 0 && <details className="option-schedule">
                <summary>View itinerary</summary>
                <ItinerarySchedule dates={dates} stops={stops} activityName={activityName}
                  activityMapsUrl={activityMapsUrl} resolveActivityMap={resolveActivityMap} />
              </details>}
              <footer className="option-voting">
                <div className="option-vote-line">
                  {votes.length > 0 && <div className="option-voters" aria-label="Voters">
                    {votes.map(({ user_id }) => {
                      const member = trip.members.find(({ id }) => id === user_id);
                      return <span key={user_id} className="option-voter" title={member?.name}
                        style={{ backgroundColor: member?.color }}>{member?.name.charAt(0) ?? '?'}</span>;
                    })}
                  </div>}
                  <strong>{votes.length} {votes.length === 1 ? 'vote' : 'votes'}</strong>
                </div>
                <progress className="planner-progress" aria-label="Votes" value={votes.length} max={Math.max(trip.members.length, 1)} />
                <button className={`btn ${voted ? 'btn-primary' : 'btn-secondary'}`} disabled={busy}
                  aria-pressed={voted} onClick={() => void run(() => voteForItinerary(option.id))}>
                  {voted ? 'Withdraw vote' : 'Vote for this plan'}
                </button>
              </footer>
            </section>;
          })}
        </div> : <p className="card">No itinerary options yet.</p>}
        <section className="card option-summary">
          <div>
            <strong>{currentOptions.length > 0 ? 'Voting' : 'Itinerary options'}</strong>
            {currentOptions.length > 0 && <p className="muted">{votesCast} of {trip.members.length} members voted</p>}
            {generationLimitReached && organizer && <p className="muted">{savedOptions.length} of {itineraryLimit} options saved</p>}
          </div>
          <div className="planner-tabs">
            {organizer && <button className="btn btn-secondary" disabled={busy || generationLimitReached}
              onClick={() => void generateOptions()}>{busy ? 'Working…' : 'Generate 3 new options'}</button>}
            {organizer && currentOptions.length > 0 && !selected && <button className="btn btn-primary"
              disabled={busy || !winner} title={!winner ? 'A plan must lead the vote' : undefined}
              onClick={() => winner && setFinalPlan(winner.id)}>Lock in winner</button>}
            {selected && <Link className="btn btn-primary" to={`${base}/activities`}>Plan activities</Link>}
            {selected && organizer && <button className="btn btn-ghost" disabled={busy} onClick={() => setFinalPlan(null)}>Clear final plan</button>}
          </div>
        </section>
        {olderOptions.length > 0 && <details className="card earlier-options">
          <summary>Earlier options ({olderOptions.length})</summary>
          {olderOptions.map((option) => {
            const isFinal = option.id === selected?.id;
            const stops = distinctStops(option.id);
            return <div className="earlier-option" key={option.id}>
              <details name={`earlier-itineraries-${tripId}`}>
                <summary>{optionName(option)}{isFinal && <span className="planner-chip green">Final plan</span>}</summary>
                {stops.length > 0
                  ? <ItinerarySchedule dates={dates} stops={stops} activityName={activityName}
                      activityMapsUrl={activityMapsUrl} resolveActivityMap={resolveActivityMap} compact />
                  : <p className="muted">No verified stops in this option.</p>}
              </details>
              {organizer && !isFinal && <button className="btn btn-secondary" disabled={busy}
                onClick={() => setFinalPlan(option.id)}>Lock in</button>}
            </div>;
          })}
        </details>}
        {organizer && <details className="card manual-itinerary-tools print-hide">
          <summary>Manual itinerary tools</summary>
          <div className="planner-tools">
          {savedOptions.length < itineraryLimit && editor('Add itinerary', <>
            <label className="field">Title<input name="title" required /></label>
            <label className="field">Description<textarea name="description" rows={3} /></label>
            <label className="field">Estimated cost per person<input type="number" min="0" step="0.01" name="cost" /></label>
          </>, async (form) => {
            await checkItineraryCapacity(tripId, 1);
            unwrap(await client.from('itineraries').insert({
              trip_id: tripId, title: text(form, 'title'), description: text(form, 'description') || null,
              estimated_cost_per_person: optionalCost(form, 'cost'),
            }));
          }, 'Add itinerary')}
          {data.itineraries.length > 0 && visibleActivities.length > 0 && editor('Add itinerary stop', <>
            <label className="field">Itinerary<select name="itinerary" required>{data.itineraries.map((item) => <option key={item.id} value={item.id}>{optionName(item)}</option>)}</select></label>
            <label className="field">Activity<select name="activity" required>{visibleActivities.map((item) => <option key={item.id} value={item.id}>{activityName(item.id)}</option>)}</select></label>
            <label className="field">Day number<input name="day" type="number" min="1" defaultValue="1" required /></label>
            <label className="field">Stop order<input name="order" type="number" min="1" defaultValue="1" required /></label>
          </>, async (form) => {
            unwrap(await client.from('itinerary_activities').insert({
              trip_id: tripId, itinerary_id: text(form, 'itinerary'), activity_id: text(form, 'activity'),
              day_number: Number(form.get('day')), stop_order: Number(form.get('order')),
            }));
          }, 'Add stop')}
          </div>
        </details>}
      </div>}
      {page === 'activities' && <>
        {categories.length > 0 && <div className="activity-filters" role="group" aria-label="Filter activities by category">
          {['', ...categories].map((value) => <button type="button" className="activity-filter"
            aria-pressed={category === value || (!value && !categories.includes(category))}
            onClick={() => setCategory(value)} key={value}>{value || 'All'}</button>)}
        </div>}
        <div className={`activity-layout ${selected ? 'with-schedule' : ''}`}>
          <div className="activity-group-grid">
            {visibleActivities.length === 0 && <p className="card muted">No verified places yet.</p>}
            {visibleActivities.filter((item) => !categories.includes(category) || item.category === category).map((item) => {
              const votes = data.activityVotes.filter((row) => row.activity_id === item.id);
              const own = votes.find((row) => row.user_id === user.id)?.vote;
              const mapsUrl = activityMapsUrl(item.id);
              const scheduled = dayStops.some((stop) => {
                const saved = findActivity(stop.activity_id);
                return saved && sameActivity(saved, item);
              });
              return <article className="card activity-row" key={item.id} draggable={organizer && !!selected}
                onDragStart={(event) => event.dataTransfer.setData('text/plain', item.id)}>
                <div className="activity-card-heading">
                  <h2>{item.name}</h2>
                  {mapsUrl && <MapLink href={mapsUrl} place={item.name} resolveHref={resolveActivityMap(item.id)} />}
                </div>
                <div className="activity-meta">
                  <span className="planner-chip">{item.category}</span>
                  {item.estimated_cost != null && <strong>{item.estimated_cost === 0 ? 'Free' : dollars.format(item.estimated_cost)}</strong>}
                </div>
                <div className="activity-row-actions">
                  {[1, -1].map((vote) => <button key={vote} className={`btn ${own === vote ? 'btn-primary' : 'btn-secondary'}`} disabled={busy}
                    aria-pressed={own === vote} onClick={() => void run(() => voteForActivity(item.id, vote))}>
                    {vote === 1 ? 'Like' : 'Dislike'} ({votes.filter((value) => value.vote === vote).length})
                  </button>)}
                </div>
                {organizer && selected && <button className="btn btn-secondary activity-add" disabled={busy || scheduled}
                  onClick={() => void run(() => addDayStop(item.id))}>{scheduled ? `On Day ${day}` : `+ Add to Day ${day}`}</button>}
              </article>;
            })}
          </div>
          {selected && <aside className="card form-stack activity-schedule">
          <h2>{itineraryDayLabel(day, dates)} · {trip.destination}</h2>
            <label className="field">Day number<input type="number" min="1" value={day} onChange={(event) => setDay(Math.max(1, Number(event.target.value)))} /></label>
            <ol className="day-schedule">{dayStops.map((stop) => <li key={stop.id}>{stop.start_time && <p className="muted"><time>{stop.start_time.slice(0, 5)}</time></p>}{activityName(stop.activity_id)}</li>)}</ol>
            {organizer && <div className="planner-drop" onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData('text/plain');
                if (!busy && visibleActivities.some((activity) => activity.id === id)) void run(() => addDayStop(id));
              }}>+ Drag an activity here</div>}
            <div className="card-title-row"><span className="muted">Day total</span><strong>{dollars.format(dayTotal)} / person</strong></div>
        </aside>}
        </div>
        <div className="planner-tools print-hide">
        <PlaceSearch tripId={tripId} destination={trip.destination}
          suggestedQueries={trip.popularInterests.map(({ interest }) => interest)}
          savedIds={eligibleActivities.flatMap((activity) => {
            const id = placeIdentity(activity.google_place_id);
            return id ? [id] : [];
          })}
          onChoose={organizer ? setPlace : undefined} />
        {organizer && place && editor('Add activity', <>
          {place && <p role="status">Linked to {place.name}.
            <button className="btn btn-ghost" type="button" onClick={() => setPlace(null)}>Remove link</button>
          </p>}
          <label className="field">Category<input name="category" required /></label>
          <label className="field">Estimated cost<input type="number" min="0" step="0.01" name="cost" /></label>
        </>, async (form) => {
          const values = {
            trip_id: tripId, name: place.name, category: text(form, 'category'),
            estimated_cost: optionalCost(form, 'cost'), google_place_id: placeReference(place),
          };
          const previous = activityRows.find((item) => placeIdentity(item.google_place_id) === place.id);
          if (previous) {
            unwrap(await client.from('activities').update(values).eq('trip_id', tripId).eq('id', previous.id).select('id').single());
          } else {
            unwrap(await client.from('activities').insert(values));
          }
          setPlace(null);
        }, 'Add activity')}
        </div>
      </>}
      {page === 'expenses' && <div className="final-layout">
        <section className="card form-stack final-itinerary">
          <h2>Itinerary</h2>
          {selected && itineraryCover(chosenStops)}
          {selected && chosenStops.length > 0
            ? <ItinerarySchedule dates={dates} stops={chosenStops} activityName={activityName} activityMapsUrl={activityMapsUrl} resolveActivityMap={resolveActivityMap} compact />
            : <p className="muted">{selected ? 'No verified places in this option.' : 'Select an itinerary to finalize the trip.'}</p>}
        </section>
        <div className="form-stack final-sidebar">
          <section className="card form-stack"><h2>Cost Breakdown</h2>
            {expenseCategories.map((category) => {
              const total = displayedExpenses.filter((expense) => expense.category === category)
                .reduce((sum, expense) => sum + Number(expense.amount), 0);
              return total > 0 && <div key={category} className="card-title-row final-cost-category"><span>{category}</span><strong>{dollars.format(total)}</strong></div>;
            })}
            {actualExpenses.length > 0 ? <>
              <div className="card-title-row final-cost-total"><strong>Actual total</strong><strong>{dollars.format(actualTotal)}</strong></div>
              {groupEstimate != null && <div className="card-title-row muted"><span>Estimated total</span><span>{dollars.format(groupEstimate)}</span></div>}
            </> : groupEstimate != null
              ? <div className="card-title-row final-cost-total"><strong>Estimated total</strong><strong>{dollars.format(groupEstimate)}</strong></div>
              : <p className="muted">No costs recorded yet.</p>}
          </section>
          <section className="card form-stack">
          <h2>Who Owes What</h2>
          {data.expenses.length === 0 && <p className="muted">No expenses yet.</p>}
          {data.expenses.map((item) => {
            const splits = data.splits.filter((split) => split.expense_id === item.id);
            return <div className="expense-detail form-stack" key={item.id}>
              <h3>{item.name}</h3>
              <p>{item.category} · {dollars.format(item.amount)} · {item.is_estimate ? 'Estimate' : 'Actual'}</p>
              {item.paid_by && <p>Paid by {trip.members.find((member) => member.id === item.paid_by)?.name ?? 'Trip member'}</p>}
              {splits.length > 0 && <ul className="planner-stop-list">{splits.map((split) => <li key={split.user_id}>
                {trip.members.find((member) => member.id === split.user_id)?.name ?? 'Trip member'} · {dollars.format(split.amount_owed)}
              </li>)}</ul>}
              {organizer && splits.length === 0 && <button className="btn btn-secondary" disabled={busy} onClick={() => void run(() => splitExpense(item.id, item.amount))}>Split equally</button>}
            </div>;
          })}
          </section>
          {organizer && editor('Add expense', <div className="expense-fields">
            <label className="field expense-wide">Expense name<input name="name" required /></label>
            <label className="field">Amount (USD)<input type="number" min="0.01" step="0.01" name="amount" required /></label>
            <label className="field">Category<select name="category">{expenseCategories.map((category) =>
              <option key={category} value={category}>{category.charAt(0).toUpperCase() + category.slice(1)}</option>)}</select></label>
            <label className="field">Type<select name="type"><option value="actual">Actual expense</option><option value="estimate">Estimate</option></select></label>
            <label className="field">Paid by<select name="payer"><option value="">Unassigned</option>{trip.members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
          </div>, async (form) => {
            const name = text(form, 'name');
            const amount = Number(text(form, 'amount'));
            if (!name || !Number.isFinite(amount) || amount <= 0) throw new Error('Enter an expense name and a positive amount.');
            unwrap(await client.from('expenses').insert({
              trip_id: tripId, name, category: text(form, 'category'), amount,
              is_estimate: text(form, 'type') === 'estimate', paid_by: text(form, 'payer') || null,
            }).select('id').single());
          }, 'Add expense', 'expense-editor print-hide')}

        </div>
      </div>}
    </>}
  </div>;
}
