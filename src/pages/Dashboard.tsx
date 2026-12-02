import { ArrowRight, CalendarDays, Luggage, MapPin, Plus, UserRoundPlus, UsersRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatDateRange, type Trip } from '../data/mockData';
import { useTrips } from '../context/TripContext';

function StatCard({ title, value }: { title: string; value: number }) {
  return <div className="card stat-card"><span className="stat-label">{title}</span><strong>{String(value).padStart(2, '0')}</strong></div>;
}
function TripCard({ trip, index }: { trip: Trip; index: number }) {
  return (
    <article className="card trip-card">
      <div className={`trip-placeholder trip-color-${index % 3}`}><MapPin size={27} strokeWidth={2.2}/></div>
      <div className="trip-card-body">
        <div className="trip-name-row"><h3>{trip.destination.split(',')[0]}</h3><span className="trip-status">{trip.status}</span></div>
        <p className="muted trip-subtitle"><CalendarDays size={14}/>{formatDateRange(trip.startDate, trip.endDate)}</p>
        <div className="trip-footer"><span><UsersRound size={15}/> {trip.members.length} members</span><Link to={`/trips/${trip.id}`}>View trip <ArrowRight size={15}/></Link></div>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const { trips } = useTrips();
  const [params] = useSearchParams();
  const query = (params.get('q') || '').toLowerCase();
  const filteredTrips = trips.filter((trip) => `${trip.name} ${trip.destination}`.toLowerCase().includes(query));
  const upcoming = trips.length;
  const groupTrips = trips.filter((trip) => trip.members.length > 1).length;
  return (
    <div className="page-wrap dashboard-page">
      <section className="page-heading dashboard-heading">
        <div><h1>Good Morning!</h1><p>Your next adventure starts here.</p></div>
        <Link className="btn btn-primary" to="/trips/new"><Plus size={18}/>Create Trip</Link>
      </section>
      <section aria-label="Trip statistics" className="stats-grid">
        <StatCard title="Upcoming Trips" value={upcoming}/>
        <StatCard title="Trips with Friends" value={groupTrips}/>
        <StatCard title="Pending Invites" value={1}/>
      </section>
      <section id="my-trips" className="trips-section">
        <div className="section-row"><h2>My Trips</h2><Link to="/trips/new" className="text-link">New trip <Plus size={16}/></Link></div>
        {filteredTrips.length ? <div className="trip-grid">{filteredTrips.map((trip, index) => <TripCard trip={trip} index={index} key={trip.id}/>)}</div> : <div className="card empty-state">No trips match your search. <Link to="/dashboard">Clear search</Link></div>}
      </section>
      <section className="dashboard-bottom">
        <div className="card activity-card"><h2>Planning Activity</h2><p className="muted">Recent group updates</p>
          <div className="activity-list">
            <div><UserRoundPlus size={19}/><span>Sarah submitted her travel preferences.</span><small>10 min ago</small></div>
            <div><CalendarDays size={19}/><span>Your Tokyo trip is awaiting two responses.</span><small>1 hr ago</small></div>
            <div><UsersRound size={19}/><span>Ryan joined the Japan trip.</span><small>3 hrs ago</small></div>
          </div>
        </div>
        <div className="card quick-card"><h2>Quick Actions</h2><p className="muted">Trip shortcuts</p>
          <Link to="/trips/new"><Luggage size={18}/> Create a new trip <ArrowRight size={16}/></Link>
          <Link to="/trips/tokyo"><UsersRound size={18}/> View group members <ArrowRight size={16}/></Link>
          <Link to="/trips/tokyo/preferences"><CalendarDays size={18}/> Set travel preferences <ArrowRight size={16}/></Link>
        </div>
      </section>
    </div>
  );
}
