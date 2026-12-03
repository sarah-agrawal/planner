import { Navigate, Route, Routes } from 'react-router-dom';

import AppLayout from './components/AppLayout';
import ResetPassword from './pages/ResetPassword';

import Dashboard from './pages/Dashboard';
import CreateTrip from './pages/CreateTrip';
import TripOverview from './pages/TripOverview';
import GroupPreferences from './pages/GroupPreferences';

import Invitations from './pages/Invitations';
import TripPlanner from './pages/TripPlanner';

export default function App() {
  return (
    <Routes>
      {/* Signed-out users see Auth from AuthGate, so /login only needs to send signed-in users onward. */}
      <Route path="/login" element={<Navigate to="/dashboard" replace />} />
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

        <Route
          path="/invitations"
          element={<Invitations />}
        />

        <Route
          path="/trips/:tripId/plan"
          element={<TripPlanner page="plan" />}
        />

        <Route
          path="/trips/:tripId/itineraries"
          element={<TripPlanner page="itineraries" />}
        />

        <Route
          path="/trips/:tripId/activities"
          element={<TripPlanner page="activities" />}
        />

        <Route
          path="/trips/:tripId/expenses"
          element={<TripPlanner page="expenses" />}
        />
      </Route>

      <Route
        path="*"
        element={<Navigate to="/dashboard" replace />}
      />
    </Routes>
  );
}
