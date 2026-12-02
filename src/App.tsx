import { Navigate, Route, Routes } from 'react-router-dom';

import AppLayout from './components/AppLayout';
import Auth from './pages/Auth';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import CreateTrip from './pages/CreateTrip';
import TripOverview from './pages/TripOverview';
import GroupPreferences from './pages/GroupPreferences';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Auth />} />

      <Route
        path="/reset-password"
        element={<ResetPassword />}
      />

      <Route element={<AppLayout />}>
        <Route
          path="/"
          element={<Navigate to="/dashboard" replace />}
        />

        <Route path="/dashboard" element={<Dashboard />} />

        <Route path="/trips/new" element={<CreateTrip />} />

        <Route
          path="/trips/:tripId"
          element={<TripOverview />}
        />

        <Route
          path="/trips/:tripId/preferences"
          element={<GroupPreferences />}
        />
      </Route>

      <Route
        path="*"
        element={<Navigate to="/dashboard" replace />}
      />
    </Routes>
  );
}
