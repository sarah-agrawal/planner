import { supabase } from './supabase';

export type Place = {
  id: string;
  name: string;
  address: string;
  coordinates: string;
  photoUrl: string | null;
  guideSource?: string;
};

export async function requestPlaces(tripId: string, query: string, itinerary = false): Promise<Place[]> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Sign in to search for places.');
  const params = new URLSearchParams({ tripId, q: query, ...(itinerary ? { itinerary: '1' } : {}) });
  const response = await fetch(`/api/places?${params}`, {
    headers: { Authorization: `Bearer ${data.session.access_token}` },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? 'Search failed.');
  return payload.places;
}

export function placeReference(place: Place) {
  return `${place.id}:${place.coordinates}:verified:address=${encodeURIComponent(place.address ?? '')}:${place.photoUrl ?? ''}`;
}

export function placeIdentity(reference: string | null) {
  return reference?.startsWith('geoapify:') ? reference.split(':', 2).join(':') : reference;
}


const addressRequests = new Map<string, Promise<string | undefined>>();

export function requestPlaceAddress(tripId: string, placeId: string) {
  const key = `${tripId}:${placeId}`;
  const cached = addressRequests.get(key);
  if (cached) return cached;
  const request = supabase.auth.getSession().then(async ({ data }) => {
    if (!data.session) return undefined;
    const params = new URLSearchParams({ tripId, addressPlaceId: placeId });
    const response = await fetch(`/api/places?${params}`, {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Place address unavailable');
    const { address } = await response.json() as { address?: string };
    return address?.trim() || undefined;
  }).catch(() => {
    addressRequests.delete(key);
    return undefined;
  });
  addressRequests.set(key, request);
  return request;
}
