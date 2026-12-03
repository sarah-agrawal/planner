import { House, Luggage, Mail, Settings } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useTrips } from '../context/TripContext';
import { NavLink, useLocation } from 'react-router-dom';

export default function Sidebar() {
  const { user, invitations } = useTrips();
  const { pathname } = useLocation();
  const [accountError, setAccountError] = useState('');
  const displayName = user.user_metadata.full_name || 'Account';
  return (
    <aside className="sidebar" aria-label="Main navigation">
      <NavLink className="brand" to="/dashboard">Planner</NavLink>
      <nav className="sidebar-links">
        <NavLink end to="/dashboard" className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}>
          <House size={18}/><span>Dashboard</span>
        </NavLink>
        <NavLink to="/dashboard#my-trips" className={`sidebar-link ${pathname.startsWith('/trips/') ? 'is-active' : ''}`}>
          <Luggage size={18}/><span>My Trips</span>
        </NavLink>
        <NavLink to="/invitations" className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}>
          <Mail size={18}/><span>Invitations {invitations.length > 0 && `(${invitations.length})`}</span>
        </NavLink>
        <details className="sidebar-settings">
          <summary className="sidebar-link"><Settings size={18}/><span>Settings</span></summary>
          <button type="button" className="btn btn-ghost" onClick={async () => {
            const { error } = await supabase.auth.signOut();
            if (error) setAccountError(error.message);
          }}>Sign out</button>
          {accountError && <p className="form-error" role="alert">{accountError}</p>}
        </details>
      </nav>
      <div className="sidebar-footer">
        <div className="profile-icon" aria-hidden="true">{displayName.charAt(0).toUpperCase()}</div>
        <strong>{displayName}</strong>
      </div>
    </aside>
  );
}
