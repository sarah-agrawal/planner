import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { currentMember, seedTrips, type Preferences, type Trip } from '../data/mockData';

type NewTrip = Pick<Trip, 'name' | 'destination' | 'startDate' | 'endDate' | 'description'>;
type TripContextValue = {
  trips: Trip[];
  createTrip: (input: NewTrip) => string;
  updatePreferences: (tripId: string, preferences: Preferences) => void;
  findTrip: (tripId: string | undefined) => Trip | undefined;
};
const TripContext = createContext<TripContextValue | undefined>(undefined);
const STORAGE_KEY = 'planner-pages-demo-v1';

function initialTrips(): Trip[] {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return seedTrips;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed as Trip[] : seedTrips;
  } catch {
    return seedTrips;
  }
}

export function TripProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<Trip[]>(initialTrips);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trips)); } catch { /* Browser storage unavailable */ }
  }, [trips]);

  const value = useMemo<TripContextValue>(() => ({
    trips,
    findTrip: (tripId) => trips.find((trip) => trip.id === tripId),
    createTrip: (input) => {
      const id = `trip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setTrips((previous) => [{ ...input, id, members: [currentMember], status: 'Planning', preferenceSubmissions: 0 }, ...previous]);
      return id;
    },
    updatePreferences: (id, preferences) => {
      setTrips((previous) => previous.map((trip) => trip.id !== id ? trip : {
        ...trip, preferences,
        preferenceSubmissions: Math.min(trip.members.length, trip.preferenceSubmissions + (trip.preferences ? 0 : 1)),
      }));
    },
  }), [trips]);

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrips(): TripContextValue {
  const context = useContext(TripContext);
  if (!context) throw new Error('useTrips must be used inside TripProvider');
  return context;
}
