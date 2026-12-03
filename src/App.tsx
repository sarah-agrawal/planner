import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import Dashboard from './pages/Dashboard';
import CreateTrip from './pages/CreateTrip';
import TripOverview from './pages/TripOverview';
import Invitations from './pages/Invitations';
import TripPlanner from './pages/TripPlanner';
import GroupPreferences from './pages/GroupPreferences';

export default function App() {
  return <AppLayout><Routes>
    <Route path="/dashboard" element={<Dashboard/>}/>
    <Route path="/trips/new" element={<CreateTrip/>}/>
    <Route path="/trips/:tripId" element={<TripOverview/>}/>
    <Route path="/trips/:tripId/preferences" element={<GroupPreferences/>}/>
    <Route path="/invitations" element={<Invitations/>}/>
    <Route path="/trips/:tripId/plan" element={<TripPlanner page="plan"/>}/>
    <Route path="/trips/:tripId/itineraries" element={<TripPlanner page="itineraries"/>}/>
    <Route path="/trips/:tripId/activities" element={<TripPlanner page="activities"/>}/>
    <Route path="/trips/:tripId/expenses" element={<TripPlanner page="expenses"/>}/>
    <Route path="*" element={<Navigate replace to="/dashboard"/>}/>
  </Routes></AppLayout>;
}
