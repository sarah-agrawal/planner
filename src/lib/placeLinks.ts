export function googleMapsUrl(query: string, googlePlaceId?: string) {
  const params = new URLSearchParams({ api: '1', query });
  if (googlePlaceId) params.set('query_place_id', googlePlaceId);
  return `https://www.google.com/maps/search/?${params}`;
}

export function namedPlaceMapUrl(name: string, location: string) {
  const query = [name.trim(), location.trim()].filter(Boolean).join(', ');
  return googleMapsUrl(query);
}

export function activityMapUrl(name: string, placeRef: string, destination: string) {
  if (placeRef.startsWith('geoapify:')) return namedPlaceMapUrl(name, activityAddress(placeRef) ?? destination);
  return googleMapsUrl(name, placeRef);
}

export function activityAddress(placeRef: string | null) {
  const encoded = placeRef?.split(':')[4];
  if (!encoded?.startsWith('address=')) return undefined;
  try {
    return decodeURIComponent(encoded.slice('address='.length)) || undefined;
  } catch {
    return undefined;
  }
}

export function activityPhotoUrl(placeRef: string | null) {
  if (!placeRef?.startsWith('geoapify:')) return null;
  const photo = placeRef.split(':').slice(3).join(':').replace(/^verified(?:-en)?:/, '').replace(/^address=[^:]*:/, '');
  return photo.startsWith('https://') ? photo : null;
}


export function activityCoordinates(placeRef: string | null | undefined) {
  return placeRef?.startsWith('geoapify:') ? placeRef.split(':')[2] : undefined;
}


export function hasVerifiedPlace(placeRef: string | null) {
  return placeRef?.startsWith('geoapify:') === true && /^verified(?:-en)?$/.test(placeRef.split(':')[3]);
}
