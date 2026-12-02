import { CalendarDays, Copy, Lightbulb, MapPin, Plus, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTrips } from '../context/TripContext';

export default function CreateTrip() {
  const navigate = useNavigate();
  const { createTrip } = useTrips();
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !destination.trim()) { setError('Please enter a trip name and destination.'); return; }
    if (startDate && endDate && startDate > endDate) { setError('End date must be on or after start date.'); return; }
    const id = createTrip({ name: name.trim(), destination: destination.trim(), startDate, endDate, description: description.trim() });
    navigate(`/trips/${id}`);
  }
  return (
    <div className="page-wrap">
      <header className="page-heading"><h1>Create a New Trip</h1><p>Start planning your next adventure with friends.</p></header>
      <div className="two-col-form">
        <form className="card create-form" onSubmit={handleSubmit}>
          <h2>Trip Details</h2><p className="muted">Tell us where you're headed.</p>
          <div className="form-stack">
            <label className="field"><span>Trip Name <b>*</b></span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Spring Break in Japan" required /></label>
            <label className="field"><span>Destination <b>*</b></span><span className="input-icon"><MapPin size={18}/><input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Search for a destination" required /></span></label>
            <div className="field"><span>Tentative Travel Dates</span><div className="date-row">
              <label className="date-input"><input type="date" aria-label="Start Date" value={startDate} onChange={(e) => setStartDate(e.target.value)}/><CalendarDays size={18}/></label>
              <label className="date-input"><input type="date" aria-label="End Date" value={endDate} onChange={(e) => setEndDate(e.target.value)}/><CalendarDays size={18}/></label>
            </div><small>Your group will finalize the dates together.</small></div>
            <label className="field"><span>Trip Description (Optional)</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your trip..." rows={4}/></label>
          </div>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="form-actions"><Link className="btn btn-ghost" to="/dashboard">Cancel</Link><button className="btn btn-primary" type="submit"><Plus size={17}/>Create Trip</button></div>
        </form>
        <aside className="create-aside">
          <div className="card invite-card"><h2><Users size={21}/>Invite Friends</h2><p className="muted">Once your trip is created, you'll receive a shareable invitation link.</p><div className="disabled-field">Available after creating trip</div><button className="btn btn-disabled" disabled type="button">Copy Invite Link <Copy size={16}/></button></div>
          <div className="tip-card"><h2><Lightbulb size={20}/>What's Next?</h2><p>Invite your friends, collect everyone's travel preferences, and build an itinerary together.</p></div>
        </aside>
      </div>
    </div>
  );
}
