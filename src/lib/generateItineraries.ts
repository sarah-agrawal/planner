import { hasVerifiedPlace } from './placeLinks';
import { samePlace } from './placeIdentity';
import { groupStopsByDay } from './itineraryStops';
import { itineraryDates } from './itineraryDates';
import type { Trip } from '../data/trips';
import type { PlanningData } from './planning';
import { placeIdentity, placeReference, requestPlaces, type Place } from './places';
import { supabase, unwrap } from './supabase';

export const itineraryLimit = 12;
export const itineraryBatchSize = 3;

export async function checkItineraryCapacity(tripId: string, requested: number) {
  const response = await supabase.from('itineraries').select('id', { head: true, count: 'exact' }).eq('trip_id', tripId);
  if (response.error) throw new Error(response.error.message);
  if (response.count === null) throw new Error('Could not verify the number of saved options. Try refreshing.');
  if (response.count + requested > itineraryLimit) throw new Error('Each trip can save up to 12 itinerary options.');
}

export async function generateItineraries(trip: Trip, data: PlanningData) {
  if (data.itineraries.length + itineraryBatchSize > itineraryLimit) {
    throw new Error('There is not enough room for three more options. Each trip can save up to 12.');
  }
  const days = itineraryDates(trip).length;
  if (!days) throw new Error('No dates work for everyone. Ask each traveler to update their availability.');
  const searchTerms: Record<string, string> = {
    'Food & Dining': 'food and dining', Sightseeing: 'tourist attractions',
    Nature: 'parks and nature attractions', Shopping: 'shopping markets', Museums: 'museums',
  };
  const categories = [...new Set([...trip.popularInterests.map(({ interest }) => interest), ...trip.mustDoActivities]
    .map((category) => category.trim().slice(0, 80)).filter(Boolean))];
  if (categories.length === 0) throw new Error('Ask at least one traveler to save interests or must-do activities first.');

  const results = await Promise.all(categories.map((category) =>
    requestPlaces(trip.id, searchTerms[category] ?? category, true)));
  const dining = 'Food & Dining';
  const diningIndex = categories.indexOf(dining);
  const distinctPlaces: Place[] = [];
  function collectPlaces(places: Place[], category: string) {
    return places.flatMap((place) => {
      if (distinctPlaces.some((other) => samePlace(place, other))) return [];
      distinctPlaces.push(place);
      return [{ place, category }];
    });
  }
  const buckets = results.map((places, index) => collectPlaces(places, categories[index]));
  const nonDiningCount = buckets.flat().filter(({ category }) => category !== dining).length;
  if (distinctPlaces.length < days || (diningIndex >= 0 && nonDiningCount < itineraryBatchSize)) {
    const supplemental = Object.keys(searchTerms).filter((category) => !categories.includes(category));
    const extra = await Promise.all(supplemental.map((category) => requestPlaces(trip.id, searchTerms[category], true)));
    buckets.push(...extra.map((places, index) => collectPlaces(places, supplemental[index])));
  }

  const existingGeneratedCount = data.itineraries.filter(({ title }) => /^Option \d+ · /.test(title)).length;
  const batch = Math.floor(existingGeneratedCount / itineraryBatchSize);
  const rankedBuckets = buckets.map((bucket) => {
    const ranked = [bucket.filter(({ place }) => place.guideSource), bucket.filter(({ place }) => !place.guideSource)];
    return ranked.flatMap((group) => {
      const offset = batch % Math.max(1, group.length);
      return [...group.slice(offset), ...group.slice(0, offset)];
    });
  });
  const candidateCount = distinctPlaces.length;
  const count = itineraryBatchSize;
  if (candidateCount < Math.max(days, count)) {
    throw new Error(`Found ${candidateCount} distinct places for ${days} shared days. Try a more specific destination or add more interests.`);
  }
  const pool = rankedBuckets.flat();
  const used = new Set<string>();
  const plans = Array.from({ length: count }, (_, option) => {
    const placesPerOption = Math.min(days * 3, Math.max(days, Math.ceil((candidateCount - used.size) / (count - option))));
    const chosen: { place: Place; category: string }[] = [];
    const available = pool.filter(({ place }) => !used.has(place.id));
    const previouslyUsed = pool.filter(({ place }) => used.has(place.id));
    const nonDining = available.filter(({ category }) => category !== dining);
    const lead = nonDining.find(({ place }) => place.photoUrl) ?? nonDining[0] ??
      available.find(({ place }) => place.photoUrl) ?? available[0];
    if (lead) {
      chosen.push(lead);
      used.add(lead.place.id);
    }
    const diningLimit = nonDining.length > 0 ? Math.ceil(placesPerOption / 3) : placesPerOption;
    let diningCount = lead?.category === dining ? 1 : 0;
    const nonDiningLimit = Math.ceil(nonDining.length / (count - option));
    for (let rank = 0; rank < Math.max(...rankedBuckets.map((bucket) => bucket.length)) && chosen.length < placesPerOption; rank++) {
      for (const bucket of rankedBuckets) {
        if (rank >= bucket.length) continue;
        const candidate = bucket[rank];
        if (used.has(candidate.place.id)) continue;
        if (candidate.category === dining ? diningCount >= diningLimit : chosen.length - diningCount >= nonDiningLimit) continue;
        chosen.push(candidate);
        used.add(candidate.place.id);
        if (candidate.category === dining) diningCount++;
        if (chosen.length === placesPerOption) break;
      }
    }
    // Fill missing days with unused venues first, then reuse across alternatives only.
    const chosenIds = new Set(chosen.map(({ place }) => place.id));
    const remaining = [...available, ...previouslyUsed];
    for (const candidate of remaining) {
      if (chosen.length >= days) break;
      if (chosenIds.has(candidate.place.id)) continue;
      chosen.push(candidate);
      chosenIds.add(candidate.place.id);
      used.add(candidate.place.id);
    }
    return chosen;
  });
  const existing = new Map(data.activities.filter((activity) => hasVerifiedPlace(activity.google_place_id))
    .map((activity) => [placeIdentity(activity.google_place_id), activity.id]));
  const candidates = [...new Map(plans.flat().map((candidate) => [candidate.place.id, candidate])).values()];
  for (const { place } of candidates) {
    if (existing.has(place.id)) continue;
    const previous = data.activities.find((activity) => placeIdentity(activity.google_place_id) === place.id);
    if (!previous) continue;
    unwrap(await supabase.from('activities').update({ name: place.name, google_place_id: placeReference(place) })
      .eq('trip_id', trip.id).eq('id', previous.id).select('id').single());
    existing.set(place.id, previous.id);
  }
  const needed = candidates.filter(({ place }) => !existing.has(place.id));
  if (needed.length) {
    const saved = unwrap(await supabase.from('activities').upsert(needed.map(({ place, category }) => ({
      trip_id: trip.id, google_place_id: placeReference(place), category, name: place.name,
    })), { onConflict: 'trip_id,google_place_id', ignoreDuplicates: true }).select('id,google_place_id'));
    for (const { id, google_place_id } of saved) existing.set(placeIdentity(google_place_id), id);
    if (needed.some(({ place }) => !existing.has(place.id))) {
      const linked = unwrap(await supabase.from('activities').select('id,google_place_id').eq('trip_id', trip.id)
        .in('google_place_id', needed.map(({ place }) => placeReference(place))));
      for (const { id, google_place_id } of linked) existing.set(placeIdentity(google_place_id), id);
    }
  }

  const rows = plans.map((plan, index) => ({
    id: crypto.randomUUID(), trip_id: trip.id,
    title: `Option ${data.itineraries.length + index + 1} · ${[...new Set(plan.map(({ category }) => category))].join(' + ')}`,
  }));
  const stops = plans.flatMap((plan, index) => groupStopsByDay(plan, days).flatMap((dayStops, day) =>
    dayStops.map(({ place }, position) => {
      const activity = existing.get(place.id);
      if (!activity) throw new Error('A saved place could not be loaded. Refresh and try again.');
      return { trip_id: trip.id, itinerary_id: rows[index].id, activity_id: activity,
        day_number: day + 1, stop_order: position + 1 };
    })));
  await checkItineraryCapacity(trip.id, rows.length);
  unwrap(await supabase.from('itineraries').insert(rows));
  const result = await supabase.from('itinerary_activities').insert(stops);
  if (result.error) {
    const cleanup = await supabase.from('itineraries').delete().eq('trip_id', trip.id).in('id', rows.map(({ id }) => id));
    if (cleanup.error) throw new Error('Options were saved without stops. Check the options before trying again.');
  }
  unwrap(result);
}
