import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Landmark,
  Leaf,
  MapPin,
  Plus,
  ShoppingBag,
  Star,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Link,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Trip = {
  id: string;
  name: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
};

type StoredPreferences = {
  min_budget: number | null;
  max_budget: number | null;
  interests: string[] | null;
  must_do_activities: string[] | null;
};

const interests = [
  { name: 'Food & Dining', icon: Utensils },
  { name: 'Sightseeing', icon: MapPin },
  { name: 'Nature', icon: Leaf },
  { name: 'Shopping', icon: ShoppingBag },
  { name: 'Museums', icon: Landmark },
];

const dateKey = (
  y: number,
  m: number,
  day: number
) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

function seededDateRange(
  from: string,
  to: string
): string[] {
  if (!from || !to) return [];

  const a = new Date(`${from}T12:00:00`);
  const b = new Date(`${to}T12:00:00`);

  if (
    !Number.isFinite(+a) ||
    !Number.isFinite(+b) ||
    b < a ||
    +b - +a > 60 * 86400000
  ) {
    return [];
  }

  const dates: string[] = [];

  for (
    const date = new Date(a);
    date <= b;
    date.setDate(date.getDate() + 1)
  ) {
    dates.push(
      dateKey(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      )
    );
  }

  return dates;
}

function errorMessage(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'message' in error
  ) {
    return String(error.message);
  }

  return 'An unexpected error occurred.';
}

export default function GroupPreferences() {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(2);

  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [budgetMin, setBudgetMin] = useState('1000');
  const [budgetMax, setBudgetMax] = useState('2000');

  const [selectedInterests, setSelectedInterests] =
    useState<string[]>([
      'Food & Dining',
      'Sightseeing',
      'Shopping',
    ]);

  const [activityInput, setActivityInput] = useState('');
  const [activities, setActivities] = useState<string[]>([]);

  const monthName = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month, 1));

  const cells = useMemo(() => {
    const leading =
      (new Date(year, month, 1).getDay() + 6) % 7;

    const count =
      new Date(year, month + 1, 0).getDate();

    const total =
      Math.ceil((leading + count) / 7) * 7;

    return Array.from({ length: total }, (_, i) =>
      i >= leading && i < leading + count
        ? i - leading + 1
        : null
    );
  }, [year, month]);

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      setLoading(true);
      setError('');
      setTrip(null);

      try {
        if (!tripId) {
          throw new Error('Missing trip ID.');
        }

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          throw new Error(
            'Please sign in to edit your preferences.'
          );
        }

        const { data: tripData, error: tripError } =
          await supabase
            .from('trips')
            .select(
              'id, name, destination, start_date, end_date'
            )
            .eq('id', tripId)
            .maybeSingle();

        if (tripError) throw tripError;

        if (!tripData) {
          throw new Error(
            'Trip not found or access denied.'
          );
        }

        const [preferencesResult, availabilityResult] =
          await Promise.all([
            supabase
              .from('trip_preferences')
              .select(
                'min_budget, max_budget, interests, must_do_activities'
              )
              .eq('trip_id', tripId)
              .eq('user_id', user.id)
              .maybeSingle(),

            supabase
              .from('member_availability')
              .select('available_date')
              .eq('trip_id', tripId)
              .eq('user_id', user.id),
          ]);

        if (preferencesResult.error) {
          throw preferencesResult.error;
        }

        if (availabilityResult.error) {
          throw availabilityResult.error;
        }

        if (!active) return;

        const currentTrip = tripData as Trip;

        const saved =
          preferencesResult.data as StoredPreferences | null;

        const savedDates = (
          availabilityResult.data ?? []
        )
          .map((row) => row.available_date as string)
          .sort();

        // Preselect tentative dates only for new preferences.
        const dates =
          savedDates.length > 0
            ? savedDates
            : saved
              ? []
              : seededDateRange(
                  currentTrip.start_date ?? '',
                  currentTrip.end_date ?? ''
                );

        setTrip(currentTrip);
        setSelectedDates(dates);

        setBudgetMin(
          String(saved?.min_budget ?? 1000)
        );

        setBudgetMax(
          String(saved?.max_budget ?? 2000)
        );

        setSelectedInterests(
          saved
            ? saved.interests ?? []
            : [
                'Food & Dining',
                'Sightseeing',
                'Shopping',
              ]
        );

        setActivities(
          saved?.must_do_activities ?? []
        );

        setActivityInput('');

        const focusDate =
          dates[0] ??
          currentTrip.start_date ??
          '2027-03-01';

        const parsedDate = new Date(
          `${focusDate}T12:00:00`
        );

        if (!Number.isNaN(parsedDate.getTime())) {
          setYear(parsedDate.getFullYear());
          setMonth(parsedDate.getMonth());
        }
      } catch (err) {
        if (!active) return;

        console.error(
          'Failed to load preferences:',
          err
        );

        setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPreferences();

    return () => {
      active = false;
    };
  }, [tripId]);

  function changeMonth(delta: number) {
    const date = new Date(
      year,
      month + delta,
      1
    );

    setYear(date.getFullYear());
    setMonth(date.getMonth());
  }

  function toggleDate(date: string) {
    setSelectedDates((prior) =>
      prior.includes(date)
        ? prior.filter((d) => d !== date)
        : [...prior, date].sort()
    );
  }

  function toggleInterest(name: string) {
    setSelectedInterests((prior) =>
      prior.includes(name)
        ? prior.filter((value) => value !== name)
        : [...prior, name]
    );
  }

  function addActivity() {
    const next = activityInput.trim();

    if (
      next &&
      !activities.includes(next)
    ) {
      setActivities((prior) => [...prior, next]);
    }

    setActivityInput('');
  }

  async function save(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving || !trip) return;

    setError('');

    const min = Number(budgetMin);
    const max = Number(budgetMax);

    if (!selectedDates.length) {
      setError('Select at least one available date.');
      return;
    }

    if (
      !budgetMin.trim() ||
      !budgetMax.trim() ||
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min < 0 ||
      max < min
    ) {
      setError('Enter a valid budget range.');
      return;
    }

    const pendingActivity = activityInput.trim();

    const finalActivities = [
      ...activities,
      ...(pendingActivity &&
      !activities.includes(pendingActivity)
        ? [pendingActivity]
        : []),
    ];

    setSaving(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        throw new Error(
          'Please sign in before saving.'
        );
      }

      // Save or update the member's budget and interests.
      const { error: preferencesError } =
        await supabase
          .from('trip_preferences')
          .upsert(
            {
              trip_id: trip.id,
              user_id: user.id,
              min_budget: min,
              max_budget: max,
              interests: selectedInterests,
              must_do_activities: finalActivities,
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: 'trip_id,user_id',
            }
          );

      if (preferencesError) {
        throw preferencesError;
      }

      // Retrieve existing availability.
      const {
        data: existingDates,
        error: availabilityError,
      } = await supabase
        .from('member_availability')
        .select('available_date')
        .eq('trip_id', trip.id)
        .eq('user_id', user.id);

      if (availabilityError) {
        throw availabilityError;
      }

      const existing = new Set(
        (existingDates ?? []).map(
          (row) => row.available_date as string
        )
      );

      const selected = new Set(selectedDates);

      const datesToAdd = selectedDates.filter(
        (date) => !existing.has(date)
      );

      const datesToRemove = [...existing].filter(
        (date) => !selected.has(date)
      );

      // Insert new dates without duplicating existing ones.
      if (datesToAdd.length > 0) {
        const { error: insertError } =
          await supabase
            .from('member_availability')
            .insert(
              datesToAdd.map((date) => ({
                trip_id: trip.id,
                user_id: user.id,
                available_date: date,
              }))
            );

        if (insertError) throw insertError;
      }

      // Remove dates the user has deselected.
      if (datesToRemove.length > 0) {
        const { error: deleteError } =
          await supabase
            .from('member_availability')
            .delete()
            .eq('trip_id', trip.id)
            .eq('user_id', user.id)
            .in('available_date', datesToRemove);

        if (deleteError) throw deleteError;
      }

      navigate(`/trips/${trip.id}`);
    } catch (err) {
      console.error(
        'Failed to save preferences:',
        err
      );

      setError(
        `Unable to finish saving preferences: ${errorMessage(err)}. ` +
        'Some changes may already have been saved. Please retry.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="page-wrap empty-state">
        <h1>Loading Preferences...</h1>
        <p>Retrieving your trip from Supabase.</p>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="page-wrap empty-state">
        <h1>Unable to load trip</h1>
        <p role="alert">
          {error || 'Trip not found.'}
        </p>

        <Link
          className="btn btn-primary"
          to="/dashboard"
        >
          Dashboard
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={save}
      className="page-wrap preferences-page"
    >
      <div className="eyebrow">
        My Trips / {trip.name} / Preferences
      </div>

      <header className="page-heading">
        <h1>Group Preferences</h1>
        <p>
          Tell us when you're available and what
          you'd love to do.
        </p>
      </header>

      <div className="preferences-grid">
        <div className="preferences-column">
          <section className="card availability-card">
            <h2>
              <CalendarDays size={22} />
              Your Availability
            </h2>

            <p className="muted">
              Select the dates you are available to travel.
            </p>

            <div className="calendar-nav">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
                disabled={saving}
              >
                <ChevronLeft size={19} />
              </button>

              <strong>{monthName}</strong>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => changeMonth(1)}
                disabled={saving}
              >
                <ChevronRight size={19} />
              </button>
            </div>

            <div className="calendar-grid">
              {[
                'M',
                'T',
                'W',
                'Th',
                'F',
                'Sa',
                'Su',
              ].map((day) => (
                <span
                  key={day}
                  className="calendar-weekday"
                >
                  {day}
                </span>
              ))}

              {cells.map((day, i) =>
                day ? (
                  <button
                    key={`${year}-${month}-${day}`}
                    type="button"
                    disabled={saving}
                    aria-pressed={selectedDates.includes(
                      dateKey(year, month, day)
                    )}
                    className={`calendar-day ${
                      selectedDates.includes(
                        dateKey(year, month, day)
                      )
                        ? 'selected'
                        : ''
                    }`}
                    onClick={() =>
                      toggleDate(
                        dateKey(year, month, day)
                      )
                    }
                  >
                    {day}
                  </button>
                ) : (
                  <span
                    className="calendar-empty"
                    key={`blank-${i}`}
                  />
                )
              )}
            </div>

            <p className="muted selection-note">
              {selectedDates.length}{' '}
              {selectedDates.length === 1
                ? 'date'
                : 'dates'}{' '}
              selected
            </p>
          </section>

          <section className="card interests-card">
            <h2>
              <Heart size={22} />
              Travel Interests
            </h2>

            <p className="muted">
              Select activities you enjoy.
              Choose as many as you like.
            </p>

            <div className="interest-chips">
              {interests.map(({ name, icon: Icon }) => (
                <button
                  type="button"
                  key={name}
                  disabled={saving}
                  className={`interest-chip ${
                    selectedInterests.includes(name)
                      ? 'selected'
                      : ''
                  }`}
                  aria-pressed={selectedInterests.includes(
                    name
                  )}
                  onClick={() => toggleInterest(name)}
                >
                  <Icon size={17} />
                  {name}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="preferences-column">
          <section className="card budget-card">
            <h2>
              <Wallet size={22} />
              Travel Budget
            </h2>

            <p className="muted">
              What's your estimated budget per person?
            </p>

            <div className="budget-inputs">
              <label className="field">
                <span>Minimum</span>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={budgetMin}
                  disabled={saving}
                  onChange={(e) =>
                    setBudgetMin(e.target.value)
                  }
                />
              </label>

              <label className="field">
                <span>Maximum</span>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={budgetMax}
                  disabled={saving}
                  onChange={(e) =>
                    setBudgetMax(e.target.value)
                  }
                />
              </label>
            </div>

            <small className="muted">
              Estimated total for the trip,
              per traveler (USD).
            </small>
          </section>

          <section className="card mustdo-card">
            <h2>
              <Star size={22} />
              Must-Do Activities
            </h2>

            <p className="muted">
              Any places or experiences you don't
              want to miss?
            </p>

            <textarea
              value={activityInput}
              disabled={saving}
              onChange={(e) =>
                setActivityInput(e.target.value)
              }
              placeholder="e.g. Visit Shibuya Crossing, try authentic ramen..."
              rows={5}
            />

            <button
              type="button"
              className="btn btn-secondary add-activity"
              disabled={saving}
              onClick={addActivity}
            >
              <Plus size={18} />
              Add Activity
            </button>

            {activities.length > 0 && (
              <div className="added-activities">
                {activities.map((activity) => (
                  <span key={activity}>
                    {activity}

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setActivities((old) =>
                          old.filter(
                            (item) => item !== activity
                          )
                        )
                      }
                      aria-label={`Remove ${activity}`}
                    >
                      <X size={14} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      <div className="preferences-actions">
        <Link
          className="btn btn-secondary"
          to={`/trips/${trip.id}`}
        >
          Back to Overview
        </Link>

        <button
          className="btn btn-primary"
          type="submit"
          disabled={saving}
        >
          <Check size={18} />
          {saving
            ? 'Saving...'
            : 'Save Preferences'}
        </button>
      </div>
    </form>
  );
}
