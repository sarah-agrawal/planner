import { CalendarDays, CheckCircle2, Circle, ClipboardList, Copy, MapPin, SlidersHorizontal, UserRound, UserRoundPlus, UsersRound, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTrips } from '../context/TripContext';
import { formatDateRange } from '../data/mockData';

export default function TripOverview() {
  const { tripId } = useParams();
  const { findTrip } = useTrips();
  const trip = findTrip(tripId);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!trip) return <section className="page-wrap empty-state"><h1>Trip not found</h1><p>Return to your dashboard to select a trip.</p><Link className="btn btn-primary" to="/dashboard">Dashboard</Link></section>;
  const count = trip.members.length;
  const submitted = trip.preferenceSubmissions;
  const pct = count > 0 ? Math.min(100, Math.round(submitted / count * 100)) : 0;
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/trips/${trip!.id}`);
      setCopied(true);
    } catch { setCopied(false); }
  }
  return (
    <div className="page-wrap">
      <div className="eyebrow">My Trips / {trip.name}</div>
      <header className="page-heading"><h1>Trip Overview</h1><p>Manage your group trip and keep everyone on the same page.</p></header>
      <section className="trip-banner">
        <span className="status-pill">{trip.status}</span>
        <h2>{trip.name}</h2>
        <p><MapPin size={16}/>{trip.destination}</p>
        <p><CalendarDays size={16}/>{formatDateRange(trip.startDate, trip.endDate)} · Tentative</p>
        <div className="banner-actions"><button className="btn btn-secondary" onClick={() => setInviteOpen(true)}><UserRoundPlus size={18}/>Invite Friends</button><Link className="btn btn-primary" to={`/trips/${trip.id}/preferences`}><SlidersHorizontal size={18}/>Set Preferences</Link></div>
      </section>
      <div className="overview-grid">
        <section className="card members-card"><div className="card-title-row"><h2>Group Members</h2><span className="muted small">{count} {count === 1 ? 'member' : 'members'}</span></div>
          <div className="member-grid">{trip.members.map((member) => <div className="member" key={member.id}>
            <span className="member-icon" style={{ color: member.color }}><UserRound size={26}/></span>
            <div><strong>{member.name}</strong><small>{member.role}</small></div>
          </div>)}</div>
        </section>
        <section className="card details-card"><h2>Trip Details</h2><div className="detail-rows"><p><MapPin size={16}/>{trip.destination}</p><p><CalendarDays size={16}/>{formatDateRange(trip.startDate, trip.endDate)}</p><p>Budget: {trip.preferences ? `$${trip.preferences.budgetMin.toLocaleString()}–$${trip.preferences.budgetMax.toLocaleString()}` : 'Not finalized'}</p></div></section>
        <section className="card progress-card"><div className="card-title-row"><h2>Planning Progress</h2><strong className="blue-text">{submitted} of {count} submitted</strong></div>
          <div className="progress-track" role="progressbar" aria-label="Preferences submitted" aria-valuenow={submitted} aria-valuemin={0} aria-valuemax={count}><div className="progress-fill" style={{ width: `${pct}%` }}/></div>
          <div className="milestones"><div><CheckCircle2 size={17}/>Trip created</div><div><CheckCircle2 size={17}/>Friends invited</div><div><Circle size={17}/>Preferences collected</div><div><Circle size={17}/>Dates finalized</div></div>
        </section>
        <section className="card next-card"><h2>What's Next?</h2><p className="muted">Help your group move forward with trip planning.</p>
          <div className="next-item"><ClipboardList size={18}/><div><strong>Complete your preferences</strong><small>Add availability, budget and activities.</small></div></div>
          <div className="next-item"><UsersRound size={18}/><div><strong>Get everyone involved</strong><small>Remind friends to submit preferences.</small></div></div>
          <Link to={`/trips/${trip.id}/preferences`} className="btn btn-primary next-cta">Continue Planning</Link>
        </section>
      </div>
      {inviteOpen && <div className="modal-backdrop" role="presentation" onClick={() => setInviteOpen(false)}><div role="dialog" aria-modal="true" aria-labelledby="invite-title" className="modal card" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" type="button" aria-label="Close" onClick={() => setInviteOpen(false)}><X size={20}/></button>
        <h2 id="invite-title">Invite Friends</h2><p className="muted">Copy this preview link. Joining trips will require a backend integration.</p>
        <div className="copy-preview">{`${window.location.origin}/trips/${trip.id}`}</div>
        <button type="button" className="btn btn-primary" onClick={copyInvite}><Copy size={16}/>{copied ? 'Copied!' : 'Copy Invite Link'}</button>
      </div></div>}
    </div>
  );
}
