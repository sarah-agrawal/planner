import {
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardList,
  Copy,
  MapPin,
  SlidersHorizontal,
  UserRound,
  UserRoundPlus,
  UsersRound,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { formatDateRange } from '../data/mockData';

type Trip = {
  id: string;
  name: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  created_by: string;
};

type MemberRow = {
  user_id: string;
  role: string;
  status: string;
};

type Member = {
  id: string;
  name: string;
  role: string;
  color: string;
};

type PreferenceRow = {
  user_id: string;
  min_budget: number | null;
  max_budget: number | null;
};

const memberColors = [
  '#F59E0B',
  '#A855F7',
  '#2563EB',
  '#14B8A6',
  '#EC4899',
];

export default function TripOverview() {
  const { tripId } = useParams<{ tripId: string }>();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [submitted, setSubmitted] = useState(0);
  const [budget, setBudget] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadTrip() {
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
          throw new Error('Please sign in to view this trip.');
        }

        const { data: tripData, error: tripError } =
          await supabase
            .from('trips')
            .select(
              'id, name, destination, start_date, end_date, description, created_by'
            )
            .eq('id', tripId)
            .maybeSingle();

        if (tripError) throw tripError;

        if (!tripData) {
          throw new Error(
            'Trip not found or you do not have permission to view it.'
          );
        }

        const [memberResult, preferenceResult] =
          await Promise.all([
            supabase
              .from('trip_members')
              .select('user_id, role, status')
              .eq('trip_id', tripId)
              .eq('status', 'joined'),

            supabase
              .from('trip_preferences')
              .select('user_id, min_budget, max_budget')
              .eq('trip_id', tripId),
          ]);

        if (memberResult.error) throw memberResult.error;
        if (preferenceResult.error) {
          throw preferenceResult.error;
        }

        const memberRows =
          (memberResult.data ?? []) as MemberRow[];

        const preferenceRows =
          (preferenceResult.data ?? []) as PreferenceRow[];

        const memberIds = memberRows.map(
          (member) => member.user_id
        );

        const profileMap = new Map<string, string>();

        if (memberIds.length > 0) {
          const { data: profiles, error: profileError } =
            await supabase
              .from('profiles')
              .select('id, full_name')
              .in('id', memberIds);

          if (profileError) {
            console.warn(
              'Unable to load member profiles:',
              profileError
            );
          } else {
            for (const profile of profiles ?? []) {
              if (profile.full_name) {
                profileMap.set(
                  profile.id,
                  profile.full_name
                );
              }
            }
          }
        }

        const currentUserName =
          typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : user.email?.split('@')[0];

        const formattedMembers: Member[] =
          memberRows.map((member, index) => ({
            id: member.user_id,
            name:
              profileMap.get(member.user_id) ||
              (member.user_id === user.id
                ? currentUserName
                : undefined) ||
              `Member ${index + 1}`,
            role:
              member.role === 'organizer'
                ? 'Organizer'
                : 'Joined',
            color:
              memberColors[index % memberColors.length],
          }));

        const submittedCount = new Set(
          preferenceRows.map(
            (preference) => preference.user_id
          )
        ).size;

        const ownPreferences = preferenceRows.find(
          (preference) => preference.user_id === user.id
        );

        let budgetLabel: string | null = null;

        if (
          ownPreferences?.min_budget != null &&
          ownPreferences?.max_budget != null
        ) {
          budgetLabel =
            `$${Number(ownPreferences.min_budget).toLocaleString()}` +
            `–$${Number(ownPreferences.max_budget).toLocaleString()}`;
        }

        if (cancelled) return;

        setTrip(tripData as Trip);
        setMembers(formattedMembers);
        setSubmitted(submittedCount);
        setBudget(budgetLabel);
      } catch (err) {
        if (cancelled) return;

        console.error('Failed to load trip:', err);

        setError(
          err instanceof Error
            ? err.message
            : String(
                (err as { message?: string })?.message ??
                'Unable to load trip.'
              )
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadTrip();

    return () => {
      cancelled = true;
    };
  }, [tripId]);

  if (loading) {
    return (
      <section className="page-wrap empty-state">
        <h1>Loading trip...</h1>
        <p>Retrieving your trip from Supabase.</p>
      </section>
    );
  }

  if (error || !trip) {
    return (
      <section className="page-wrap empty-state">
        <h1>Unable to load trip</h1>
        <p role="alert">{error || 'Trip not found.'}</p>
        <Link className="btn btn-primary" to="/dashboard">
          Dashboard
        </Link>
      </section>
    );
  }

  const count = members.length;
  const pct =
    count > 0
      ? Math.min(100, Math.round((submitted / count) * 100))
      : 0;

  const dateRange = formatDateRange(
    trip.start_date ?? '',
    trip.end_date ?? ''
  );

  const preferencesComplete =
    count > 0 && submitted >= count;

  const inviteLink =
    `${window.location.origin}/trips/${trip.id}`;

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="page-wrap">
      <div className="eyebrow">
        My Trips / {trip.name}
      </div>

      <header className="page-heading">
        <h1>Trip Overview</h1>
        <p>
          Manage your group trip and keep everyone on
          the same page.
        </p>
      </header>

      <section className="trip-banner">
        <span className="status-pill">Planning</span>

        <h2>{trip.name}</h2>

        <p>
          <MapPin size={16} />
          {trip.destination}
        </p>

        <p>
          <CalendarDays size={16} />
          {dateRange} · Tentative
        </p>

        <div className="banner-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setInviteOpen(true)}
          >
            <UserRoundPlus size={18} />
            Invite Friends
          </button>

          <Link
            className="btn btn-primary"
            to={`/trips/${trip.id}/preferences`}
          >
            <SlidersHorizontal size={18} />
            Set Preferences
          </Link>
        </div>
      </section>

      <div className="overview-grid">
        <section className="card members-card">
          <div className="card-title-row">
            <h2>Group Members</h2>

            <span className="muted small">
              {count} {count === 1 ? 'member' : 'members'}
            </span>
          </div>

          <div className="member-grid">
            {members.map((member) => (
              <div className="member" key={member.id}>
                <span
                  className="member-icon"
                  style={{ color: member.color }}
                >
                  <UserRound size={26} />
                </span>

                <div>
                  <strong>{member.name}</strong>
                  <small>{member.role}</small>
                </div>
              </div>
            ))}
          </div>

          {count === 0 && (
            <p className="muted">
              No joined members found.
            </p>
          )}
        </section>

        <section className="card details-card">
          <h2>Trip Details</h2>

          <div className="detail-rows">
            <p>
              <MapPin size={16} />
              {trip.destination}
            </p>

            <p>
              <CalendarDays size={16} />
              {dateRange}
            </p>

            <p>
              Your budget: {budget ?? 'Not finalized'}
            </p>
          </div>
        </section>

        <section className="card progress-card">
          <div className="card-title-row">
            <h2>Planning Progress</h2>

            <strong className="blue-text">
              {submitted} of {count} submitted
            </strong>
          </div>

          <div
            className="progress-track"
            role="progressbar"
            aria-label="Preferences submitted"
            aria-valuenow={submitted}
            aria-valuemin={0}
            aria-valuemax={count}
          >
            <div
              className="progress-fill"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="milestones">
            <div>
              <CheckCircle2 size={17} />
              Trip created
            </div>

            <div>
              {count > 1 ? (
                <CheckCircle2 size={17} />
              ) : (
                <Circle size={17} />
              )}
              Friends joined
            </div>

            <div>
              {preferencesComplete ? (
                <CheckCircle2 size={17} />
              ) : (
                <Circle size={17} />
              )}
              Preferences collected
            </div>

            <div>
              <Circle size={17} />
              Dates finalized
            </div>
          </div>
        </section>

        <section className="card next-card">
          <h2>What's Next?</h2>

          <p className="muted">
            Help your group move forward with trip planning.
          </p>

          <div className="next-item">
            <ClipboardList size={18} />

            <div>
              <strong>Complete your preferences</strong>
              <small>
                Add availability, budget and activities.
              </small>
            </div>
          </div>

          <div className="next-item">
            <UsersRound size={18} />

            <div>
              <strong>Get everyone involved</strong>
              <small>
                Remind friends to submit preferences.
              </small>
            </div>
          </div>

          <Link
            to={`/trips/${trip.id}/preferences`}
            className="btn btn-primary next-cta"
          >
            Continue Planning
          </Link>
        </section>
      </div>

      {inviteOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setInviteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-title"
            className="modal card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Close"
              onClick={() => setInviteOpen(false)}
            >
              <X size={20} />
            </button>

            <h2 id="invite-title">Invite Friends</h2>

            <p className="muted">
              This is a trip preview link. Your friend
              must be added as a trip member before
              they can access the trip.
            </p>

            <div className="copy-preview">
              {inviteLink}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={copyInvite}
            >
              <Copy size={16} />
              {copied ? 'Copied!' : 'Copy Preview Link'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
