import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

export default function AppLayout() {
  return (
    <div
      className="app-shell"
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
        <Navbar />

        <main
          className="main-content"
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
