import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTrips } from '../context/TripContext';
import { errorMessage } from '../lib/supabase';

export default function Invitations() {
  const { invitations, user, accept, trips, refresh } = useTrips();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState('');

  // Load invitations sent since sign-in.
  useEffect(() => {
    void refresh().catch((failure) => setError(errorMessage(failure)));
  }, [refresh]);

  async function join(id: string) {
    setBusy(true);
    setError('');
    try {
      await accept(id);
      setJoined(id);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <div className="page-wrap invitations-page">
    <header className="page-heading"><h1>Invitations</h1><p>Share your account ID with a trip organizer so they can invite you.</p></header>
    <section className="card form-stack">
      <label className="field">Your account ID<input value={user.id} readOnly /></label>
      <div className="card-title-row"><h2>Pending invitations</h2>
        <button className="btn btn-secondary" disabled={busy} onClick={async () => {
          setBusy(true);
          setError('');
          try { await refresh(); } catch (failure) { setError(errorMessage(failure)); } finally { setBusy(false); }
        }}>Refresh invitations</button>
      </div>
      {error && <p role="alert" className="form-error">{error}</p>}
      {joined && <p role="status">Joined. <Link to={`/trips/${joined}`}>Open {trips.find((trip) => trip.id === joined)?.name ?? 'trip'}</Link></p>}
      {invitations.length === 0 && <p className="muted">You have no pending invitations.</p>}
      {invitations.map(({ trip_id }) => <div className="card-title-row" key={trip_id}>
        <span className="invitation-name">{trips.find((trip) => trip.id === trip_id)?.name ?? `Trip ${trip_id}`}</span><button className="btn btn-primary" disabled={busy} onClick={() => void join(trip_id)}>Accept</button>
      </div>)}
    </section>
  </div>;
}
