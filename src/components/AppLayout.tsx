import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const planning = /^\/trips\/[^/]+\/(plan|itineraries|activities|expenses)$/.test(pathname);
  return (
    <div className={planning ? "app-shell planner-shell" : "app-shell"}>
      <Sidebar />
      <div className="app-main">
        {!planning && <Navbar />}
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
