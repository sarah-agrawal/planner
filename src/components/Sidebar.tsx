import { House, Luggage, Mail, Settings, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export default function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Main navigation">
      <NavLink className="brand" to="/dashboard">Planner</NavLink>
      <nav className="sidebar-links">
        <NavLink to="/dashboard" className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}>
          <House size={18}/><span>Dashboard</span>
        </NavLink>
        <NavLink to="/dashboard#my-trips" className="sidebar-link">
          <Luggage size={18}/><span>My Trips</span>
        </NavLink>
        <span className="sidebar-link is-placeholder" title="Invitations page will be built later" aria-disabled="true">
          <Mail size={18}/><span>Invitations</span>
        </span>
        <span className="sidebar-link is-placeholder" title="Settings page will be built later" aria-disabled="true">
          <Settings size={18}/><span>Settings</span>
        </span>
      </nav>
      <div className="sidebar-footer">
        <div className="profile-icon"><UserRound size={22}/></div>
        <div><strong>User</strong><small>Account</small></div>
      </div>
    </aside>
  );
}
