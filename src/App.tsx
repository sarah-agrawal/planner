import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import Dashboard from './pages/Dashboard';
import CreateTrip from './pages/CreateTrip';
import TripOverview from './pages/TripOverview';
import GroupPreferences from './pages/GroupPreferences';

export default function App() {
  return <AppLayout><Routes>
    <Route path="/dashboard" element={<Dashboard/>}/>
    <Route path="/trips/new" element={<CreateTrip/>}/>
    <Route path="/trips/:tripId" element={<TripOverview/>}/>
    <Route path="/trips/:tripId/preferences" element={<GroupPreferences/>}/>
    <Route path="*" element={<Navigate replace to="/dashboard"/>}/>
  </Routes></AppLayout>;
}
