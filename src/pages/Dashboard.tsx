import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Luggage,
  MapPin,
  Plus,
  UsersRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Trip = {
  id: string;
  name: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  created_by: string;
};

type MemberRow = {
  trip_id: string;
  user_id: string;
};

const cardColors = [
  '#DBEAFE',
  '#EDE9FE',
  '#DCFCE7',
  '#FCE7F3',
  '#FEF3C7',
  '#CCFBF1',
];

function formatDate(date: string | null) {
  if (!date) return '';

  const parsed = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateRange(
  start: string | null,
  end: string | null
) {
  if (start && end) {
    return `${formatDate(start)} – ${formatDate(end)}`;
  }

  if (start) return `Starts ${formatDate(start)}`;
  if (end) return `Ends ${formatDate(end)}`;

  return 'Dates not finalized';
}

export default function Dashboard() {
  const [searchParams] = useSearchParams();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [memberCounts, setMemberCounts] =
    useState<Record<string, number>>({});
  const [pendingInvites, setPendingInvites] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          throw new Error('Please sign in to view your trips.');
        }

        if (!active) return;

        setUserId(user.id);

        const { data: tripData, error: tripError } =
          await supabase
            .from('trips')
            .select(
              'id, name, destination, start_date, end_date, created_at, created_by'
            )
            .order('created_at', { ascending: false });

        if (tripError) throw tripError;

        const fetchedTrips = (tripData ?? []) as Trip[];
        const tripIds = fetchedTrips.map((trip) => trip.id);

        const counts: Record<string, number> = {};
        let inviteCount = 0;

        if (tripIds.length > 0) {
          const { data: memberData, error: memberError } =
            await supabase
              .from('trip_members')
              .select('trip_id, user_id')
              .in('trip_id', tripIds)
              .eq('status', 'joined');

          if (memberError) {
            console.error(
              'Unable to retrieve trip members:',
              memberError
            );
          } else {
            for (const member of
              (memberData ?? []) as MemberRow[]) {
              counts[member.trip_id] =
                (counts[member.trip_id] ?? 0) + 1;
            }
          }
        }

        const { data: inviteData, error: inviteError } =
          await supabase
            .from('trip_members')
            .select('trip_id')
            .eq('user_id', user.id)
            .eq('status', 'invited');

        if (inviteError) {
          console.error(
            'Unable to retrieve invitations:',
            inviteError
          );
        } else {
          inviteCount = inviteData?.length ?? 0;
        }

        if (!active) return;

        setTrips(fetchedTrips);
        setMemberCounts(counts);
        setPendingInvites(inviteCount);
      } catch (err) {
        if (!active) return;

        console.error('Dashboard error:', err);

        const message =
          err instanceof Error
            ? err.message
            : (err as { message?: string })?.message ??
              'Unable to load dashboard.';

        setError(message);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const today = new Date();

  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');

  const upcomingTrips = trips.filter((trip) => {
    const lastDate = trip.end_date || trip.start_date;
    return lastDate !== null && lastDate >= todayString;
  });

  const tripsWithFriends = trips.filter(
    (trip) => (memberCounts[trip.id] ?? 0) > 1
  );

  const recentTrips = trips
    .filter((trip) => trip.created_by === userId)
    .slice(0, 3);

  // Search filtering from teammate's Dashboard.
  const searchQuery = (
    searchParams.get('q') ?? ''
  ).trim().toLowerCase();

  const filteredTrips = trips.filter((trip) =>
    `${trip.name} ${trip.destination}`
      .toLowerCase()
      .includes(searchQuery)
  );

  return (
    <div className="planner-dashboard">
      <header className="pd-heading">
        <h1>Good Morning!</h1>
        <p>Your next adventure starts here.</p>
      </header>

      {error && (
        <div className="pd-alert" role="alert">
          {error}
          <Link to="/login"> Sign in</Link>
        </div>
      )}

      <section className="pd-stats">
        <div className="pd-stat-card">
          <span>Upcoming Trips</span>
          <strong>
            {loading
              ? '...'
              : String(upcomingTrips.length).padStart(2, '0')}
          </strong>
        </div>

        <div className="pd-stat-card">
          <span>Trips with Friends</span>
          <strong>
            {loading
              ? '...'
              : String(tripsWithFriends.length).padStart(2, '0')}
          </strong>
        </div>

        <div className="pd-stat-card">
          <span>Pending Invites</span>
          <strong>
            {loading
              ? '...'
              : String(pendingInvites).padStart(2, '0')}
          </strong>
        </div>
      </section>

      <section className="pd-trips-section">
        <div className="pd-section-header">
          <h2>My Trips</h2>

          <Link to="/trips/new" className="pd-new-trip">
            New trip <Plus size={18} />
          </Link>
        </div>

        {loading ? (
          <div className="pd-empty">
            Loading your trips...
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="pd-empty">
            <MapPin size={36} />

            <h3>
              {searchQuery
                ? 'No matching trips'
                : 'No trips yet'}
            </h3>

            <p>
              {searchQuery
                ? 'Try searching for another trip or destination.'
                : 'Create your first trip to start planning.'}
            </p>

            {searchQuery ? (
              <Link
                to="/dashboard"
                className="pd-action-secondary"
              >
                Clear Search
              </Link>
            ) : (
              <Link
                to="/trips/new"
                className="pd-action-button"
              >
                <Plus size={17} />
                Create Trip
              </Link>
            )}
          </div>
        ) : (
          <div className="pd-trip-grid">
            {filteredTrips.map((trip, index) => {
              const count =
                memberCounts[trip.id] ?? 0;

              const city =
                trip.destination.split(',')[0].trim() ||
                trip.destination;

              return (
                <article
                  className="pd-trip-card"
                  key={trip.id}
                >
                  <div
                    className="pd-trip-cover"
                    style={{
                      backgroundColor:
                        cardColors[index % cardColors.length],
                    }}
                  >
                    <MapPin size={30} strokeWidth={2.3} />
                  </div>

                  <div className="pd-trip-body">
                    <div className="pd-trip-title-row">
                      <h3>{city}</h3>

                      <span className="pd-status">
                        Planning
                      </span>
                    </div>

                    <p className="pd-trip-name">
                      {trip.name}
                    </p>

                    <p className="pd-trip-date">
                      <CalendarDays size={15} />
                      {formatDateRange(
                        trip.start_date,
                        trip.end_date
                      )}
                    </p>

                    <div className="pd-trip-footer">
                      <span>
                        <UsersRound size={16} />
                        {count}{' '}
                        {count === 1 ? 'member' : 'members'}
                      </span>

                      <Link to={`/trips/${trip.id}`}>
                        View trip
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="pd-bottom-grid">
        <div className="pd-panel">
          <h2>Planning Activity</h2>
          <p className="pd-subtitle">Recent Activity</p>

          {recentTrips.length === 0 ? (
            <p className="pd-placeholder">
              Your recent trip activity will appear here.
            </p>
          ) : (
            <div className="pd-activity-list">
              {recentTrips.map((trip) => (
                <div
                  className="pd-activity"
                  key={trip.id}
                >
                  <div className="pd-activity-icon">
                    <Clock3 size={18} />
                  </div>

                  <div>
                    <strong>Trip created</strong>
                    <p>{trip.name}</p>
                  </div>

                  <Link to={`/trips/${trip.id}`}>
                    View
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pd-panel">
          <h2>Quick Actions</h2>
          <p className="pd-subtitle">Trip Actions</p>

          <div className="pd-actions">
            <Link
              to="/trips/new"
              className="pd-action-button"
            >
              <Plus size={18} />
              Create New Trip
            </Link>

            <Link
              to="/invitations"
              className="pd-action-secondary"
            >
              <Luggage size={18} />
              Invitations
              <ArrowRight size={16} />
            </Link>

            {trips.length > 0 && (
              <Link
                to={`/trips/${trips[0].id}/preferences`}
                className="pd-action-secondary"
              >
                <UsersRound size={18} />
                Set Preferences
              </Link>
            )}
          </div>
        </div>
      </section>

      <style>{`
        .planner-dashboard {
          width: 100%;
          max-width: 1250px;
          margin: 0 auto;
          padding: 32px;
          color: #0F172A;
          font-family: Inter, sans-serif;
        }

        .pd-heading h1 {
          font-size: 32px;
          font-weight: 700;
          margin: 0;
        }

        .pd-heading p {
          font-size: 16px;
          color: #64748B;
          margin: 4px 0 36px;
        }

        .pd-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 30px;
        }

        .pd-stat-card,
        .pd-trip-card,
        .pd-panel {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
        }

        .pd-stat-card {
          height: 108px;
          padding: 18px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .pd-stat-card span {
          color: #475569;
          font-size: 14px;
        }

        .pd-stat-card strong {
          color: #0F172A;
          font-size: 30px;
        }

        .pd-section-header,
        .pd-trip-title-row,
        .pd-trip-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }

        .pd-section-header {
          margin-bottom: 20px;
        }

        .pd-section-header h2 {
          font-size: 26px;
          margin: 0;
        }

        .pd-new-trip {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #2563EB;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
        }

        .pd-trip-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
        }

        .pd-trip-card {
          overflow: hidden;
          min-width: 0;
        }

        .pd-trip-cover {
          height: 160px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pd-trip-body {
          padding: 18px;
          min-height: 160px;
          display: flex;
          flex-direction: column;
        }

        .pd-trip-title-row h3 {
          font-size: 20px;
          margin: 0;
        }

        .pd-status {
          background: #EFF6FF;
          color: #2563EB;
          padding: 4px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
        }

        .pd-trip-name {
          font-size: 13px;
          color: #64748B;
          margin: 4px 0 8px;
        }

        .pd-trip-date,
        .pd-trip-footer span,
        .pd-trip-footer a {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
        }

        .pd-trip-date {
          color: #64748B;
          margin: 0 0 20px;
        }

        .pd-trip-footer {
          margin-top: auto;
          gap: 8px;
        }

        .pd-trip-footer span {
          color: #64748B;
        }

        .pd-trip-footer a {
          color: #2563EB;
          font-weight: 600;
          text-decoration: none;
        }

        .pd-bottom-grid {
          display: grid;
          grid-template-columns: 1.7fr 1fr;
          gap: 16px;
          margin-top: 32px;
        }

        .pd-panel {
          padding: 24px;
          min-height: 220px;
        }

        .pd-panel h2 {
          font-size: 20px;
          margin: 0;
        }

        .pd-subtitle {
          color: #64748B;
          font-size: 13px;
          margin: 4px 0 20px;
        }

        .pd-activity-list,
        .pd-actions {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .pd-activity {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .pd-activity-icon {
          background: #EFF6FF;
          color: #2563EB;
          padding: 9px;
          border-radius: 10px;
        }

        .pd-activity strong {
          font-size: 14px;
        }

        .pd-activity p {
          font-size: 12px;
          color: #64748B;
          margin: 3px 0 0;
        }

        .pd-activity a {
          margin-left: auto;
          color: #2563EB;
          font-size: 13px;
        }

        .pd-action-button,
        .pd-action-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 12px 16px;
          border-radius: 9px;
          text-decoration: none;
          font-size: 14px;
          font-weight: 600;
        }

        .pd-action-button {
          background: #2563EB;
          color: white;
        }

        .pd-action-secondary {
          border: 1px solid #CBD5E1;
          color: #334155;
          background: white;
        }

        .pd-empty {
          border: 1px dashed #CBD5E1;
          border-radius: 16px;
          padding: 40px 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          color: #64748B;
          text-align: center;
        }

        .pd-empty h3 {
          color: #0F172A;
          margin: 0;
        }

        .pd-empty p {
          margin: 0 0 8px;
        }

        .pd-placeholder {
          font-size: 14px;
          color: #94A3B8;
        }

        .pd-alert {
          background: #FEF2F2;
          color: #B91C1C;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 20px;
          font-size: 14px;
        }

        @media (max-width: 1050px) {
          .pd-trip-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .pd-bottom-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 650px) {
          .planner-dashboard {
            padding: 20px 14px;
          }

          .pd-stats {
            grid-template-columns: 1fr;
          }

          .pd-trip-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
