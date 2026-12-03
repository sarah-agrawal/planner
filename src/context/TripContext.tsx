import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { type Preferences, type Trip } from '../data/trips';
import { supabase, errorMessage, unwrap } from '../lib/supabase';

type NewTrip = Pick<Trip, 'name' | 'destination' | 'startDate' | 'endDate' | 'description'>;
type Invitation = { trip_id: string };
type TripContextValue = {
  trips: Trip[];
  user: User;
  invitations: Invitation[];
  refresh: () => Promise<void>;
  createTrip: (input: NewTrip) => Promise<string>;
  updatePreferences: (tripId: string, preferences: Preferences) => Promise<void>;
  ensureOrganizerMembership: (tripId: string) => Promise<void>;
  invite: (tripId: string, userId: string) => Promise<void>;
  accept: (tripId: string) => Promise<void>;
  findTrip: (tripId: string | undefined) => Trip | undefined;
};
const TripContext = createContext<TripContextValue | undefined>(undefined);

export function TripProvider({ children, user }: { children: ReactNode; user: User }) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const client = supabase;
  const userId = user.id;

  const refresh = useCallback(async () => {
    const [tripResult, memberResult, preferencesResult, datesResult, profilesResult] = await Promise.all([
      client.from('trips').select('*').order('created_at', { ascending: false }),
      client.from('trip_members').select('*'),
      client.from('trip_preferences').select('*'),
      client.from('member_availability').select('*').order('available_date'),
      client.from('profiles').select('id,full_name'),
    ]);
    const members = unwrap(memberResult);
    const preferences = unwrap(preferencesResult);
    const dates = unwrap(datesResult);
    const profiles = new Map(unwrap(profilesResult).map((profile) => [profile.id, profile.full_name]));
    setTrips(unwrap(tripResult).map((row): Trip => {
      const tripPreferences = preferences.filter((record) => record.trip_id === row.id);
      const own = tripPreferences.find((record) => record.user_id === userId);
      const tripDates = dates.filter((date) => date.trip_id === row.id);
      const availability = new Map<string, number>();
      const interests = new Map<string, number>();
      for (const date of tripDates) {
        availability.set(date.available_date, (availability.get(date.available_date) ?? 0) + 1);
      }
      for (const preference of tripPreferences) {
        for (const interest of new Set<string>(preference.interests)) {
          interests.set(interest, (interests.get(interest) ?? 0) + 1);
        }
      }
      return {
        id: row.id, ownerId: row.created_by, selectedItineraryId: row.selected_itinerary_id,
        name: row.name, destination: row.destination, startDate: row.start_date ?? '',
        endDate: row.end_date ?? '', description: row.description ?? '',
        status: row.selected_itinerary_id ? 'Confirmed' : 'Preferences open',
        preferenceSubmissions: tripPreferences.length,
        budgets: tripPreferences.flatMap((record) => record.min_budget != null && record.max_budget != null
          ? [{ userId: record.user_id, min: record.min_budget, max: record.max_budget }] : []),
        availability: Array.from(availability, ([date, count]) => ({ date, count })).sort((a, b) => b.count - a.count),
        mustDoActivities: [...new Set<string>(tripPreferences.flatMap((record) => record.must_do_activities ?? []))],
        popularInterests: Array.from(interests, ([interest, count]) => ({ interest, count })).sort((a, b) => b.count - a.count),
        members: members.filter((member) => member.trip_id === row.id && member.status === 'joined').map((member) => ({
          id: member.user_id, name: profiles.get(member.user_id) || (member.user_id === userId ? 'You' : `Member ${member.user_id.slice(0, 6)}`),
          role: member.role === 'organizer' ? 'Organizer' : 'Joined', color: '#2563EB',
        })),
        preferences: own ? {
          dates: tripDates.filter((date) => date.user_id === userId).map((date) => date.available_date),
          budgetMin: own.min_budget ?? null, budgetMax: own.max_budget ?? null,
          interests: own.interests, activities: own.must_do_activities,
        } : undefined,
      };
    }));
    setInvitations(members.filter((member) => member.user_id === userId && member.status === 'invited'));
    setError('');
    setLoading(false);
  }, [client, userId]);

  useEffect(() => {
    let active = true;
    async function initialize() {
      unwrap(await client.from('profiles').upsert(
        { id: userId, full_name: user.user_metadata.full_name || user.email?.split('@')[0] },
        { onConflict: 'id', ignoreDuplicates: true },
      ));
      if (active) await refresh();
    }
    void initialize().catch((failure) => {
      if (!active) return;
      setError(errorMessage(failure));
      setLoading(false);
    });
    return () => { active = false; };
  }, [client, refresh, user.email, user.user_metadata.full_name, userId]);

  async function ensureOrganizerMembership(tripId: string) {
    const existing = unwrap(await client.from('trip_members').select('user_id')
      .eq('trip_id', tripId).eq('user_id', userId).maybeSingle());
    if (existing) return;
    const result = await client.from('trip_members').insert({
      trip_id: tripId, user_id: userId, role: 'organizer', status: 'joined',
    });
    if (result.error?.code !== '23505') unwrap(result);
  }

  const value: TripContextValue = {
    trips, user, invitations, refresh, ensureOrganizerMembership,
    findTrip: (id) => trips.find((trip) => trip.id === id),
    async createTrip(input) {
      const id = crypto.randomUUID();
      unwrap(await client.from('trips').insert({
        id, created_by: userId, name: input.name, destination: input.destination,
        start_date: input.startDate || null, end_date: input.endDate || null, description: input.description || null,
      }));
      try {
        await ensureOrganizerMembership(id);
      } catch (failure) {
        await refresh();
        throw new Error(`Trip created. Open it from the dashboard to retry joining as organizer. ${errorMessage(failure)}`);
      }
      await refresh();
      return id;
    },
    async updatePreferences(tripId, preferences) {
      if (trips.find((trip) => trip.id === tripId)?.ownerId === userId) await ensureOrganizerMembership(tripId);
      const keys = { trip_id: tripId, user_id: userId };
      unwrap(await client.from('trip_preferences').upsert({
        ...keys, min_budget: preferences.budgetMin, max_budget: preferences.budgetMax,
        interests: preferences.interests, must_do_activities: preferences.activities, updated_at: new Date().toISOString(),
      }, { onConflict: 'trip_id,user_id' }));
      unwrap(await client.from('member_availability').upsert(
        preferences.dates.map((date) => ({ ...keys, available_date: date })),
        { onConflict: 'trip_id,user_id,available_date', ignoreDuplicates: true },
      ));
      const keep = `(${preferences.dates.join(',')})`;
      unwrap(await client.from('member_availability').delete().match(keys).not('available_date', 'in', keep));
      await refresh();
    },
    async invite(tripId, invitedUserId) {
      unwrap(await client.from('trip_members').insert({
        trip_id: tripId, user_id: invitedUserId, role: 'member', status: 'invited',
      }));
    },
    async accept(tripId) {
      unwrap(await client.from('trip_members').update({ status: 'joined' })
        .eq('trip_id', tripId).eq('user_id', userId).eq('status', 'invited'));
      await refresh();
    },
  };

  if (loading) return <main className="page-wrap empty-state" role="status">Loading trips…</main>;
  if (error) return <main className="page-wrap empty-state">
    <p role="alert">{error}</p>
    <button className="btn btn-primary" onClick={() => void refresh().catch((failure) => setError(errorMessage(failure)))}>Retry</button>
  </main>;
  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrips() {
  const context = useContext(TripContext);
  if (!context) throw new Error('useTrips must be used inside TripProvider');
  return context;
}
