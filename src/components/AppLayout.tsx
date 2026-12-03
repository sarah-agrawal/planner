import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

export default function AppLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const planning =
    /^\/trips\/[^/]+\/(plan|itineraries|activities|expenses)$/.test(
      pathname
    );

  return (
    <div
      className={
        planning
          ? 'app-shell planner-shell'
          : 'app-shell'
      }
      style={{
        display: 'flex',
        minHeight: '100vh',
      }}
    >
      <Sidebar />

      <div
        className="app-main"
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minWidth: 0,
        }}
      >
        {!planning && <Navbar />}

        <main
          className={
            planning
              ? 'page-content'
              : 'main-content'
          }
          style={{
            flex: 1,
            backgroundColor: '#F8FAFC',
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
