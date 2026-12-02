import { Bell, ChevronRight, CircleUserRound, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

function titleForPath(path: string): { parent: string; title: string } {
  if (path === '/trips/new') return { parent: 'My Trips', title: 'Create Trip' };
  if (path.endsWith('/preferences')) return { parent: 'My Trips', title: 'Group Preferences' };
  if (path.startsWith('/trips/')) return { parent: 'My Trips', title: 'Trip Overview' };
  return { parent: 'Home', title: 'Dashboard' };
}

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { parent, title } = titleForPath(location.pathname);
  const [query, setQuery] = useState('');
  const [openPanel, setOpenPanel] = useState<'notifications' | 'account' | null>(null);
  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate(`/dashboard${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}#my-trips`);
  }
  return (
    <header className="topbar">
      <div className="breadcrumbs"><Link to="/dashboard">{parent}</Link><ChevronRight size={15}/><strong>{title}</strong></div>
      <div className="topbar-right">
        <form className="top-search" role="search" onSubmit={onSearch}>
          <Search size={19}/>
          <input aria-label="Search trips" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search trips..." />
        </form>
        <div className="top-action-wrap">
          <button className="icon-button" type="button" aria-label="Notifications" onClick={() => setOpenPanel(openPanel === 'notifications' ? null : 'notifications')}><Bell size={23}/></button>
          {openPanel === 'notifications' && <div className="top-popover"><strong>Notifications</strong><p>Group notifications will appear here when the backend is connected.</p></div>}
        </div>
        <div className="top-action-wrap">
          <button className="icon-button" type="button" aria-label="Account" onClick={() => setOpenPanel(openPanel === 'account' ? null : 'account')}><CircleUserRound size={26}/></button>
          {openPanel === 'account' && <div className="top-popover"><strong>Demo account</strong><p>User profile and authentication will be connected later.</p></div>}
        </div>
      </div>
    </header>
  );
}
