import { Navigate, Route, Routes } from 'react-router-dom';

import AppLayout from './components/AppLayout';
import Auth from './pages/Auth';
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
