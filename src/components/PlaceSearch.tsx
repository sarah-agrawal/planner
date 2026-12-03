import MapLink from './MapLink';
import { useState, type FormEvent } from 'react';
import { namedPlaceMapUrl } from '../lib/placeLinks';
import { requestPlaces, type Place } from '../lib/places';
import { errorMessage } from '../lib/supabase';

export default function PlaceSearch({ tripId, destination, savedIds, onChoose, suggestedQueries }: {
  tripId: string;
  destination: string;
  savedIds: string[];
  suggestedQueries?: string[];
  onChoose?: (place: Place) => void;
}) {
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('query') ?? '').trim();
    if (!query) return;
    setBusy(true);
    setPlaces(null);
    setError('');
    try {
      setPlaces(await requestPlaces(tripId, query));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <section className="card form-stack">
    <h2>Find activities</h2>
    <form className="form-stack" onSubmit={search}>
      <label className="field">Search in {destination}
        <input list="place-suggestions" name="query" placeholder="Museums, parks, or a place name" maxLength={80} required />
      </label>
      <datalist id="place-suggestions">{suggestedQueries?.map((query) => <option key={query} value={query} />)}</datalist>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Searching…' : 'Search places'}</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    {places?.length === 0 && <p role="status">No places found. Try another search.</p>}
    {places && places.length > 0 && <div className="form-stack">
      <p className="muted">Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a>
        {' · '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>
      {places.map((place) => <article className="place-result" key={place.id}>
        <h3>{place.name}</h3>
        {place.address && place.address !== place.name && <p>{place.address}</p>}
        <div className="planner-tabs">
          <MapLink href={namedPlaceMapUrl(place.name, place.address || destination)} place={place.name} />
          {onChoose && <button className="btn btn-secondary" type="button" disabled={savedIds.includes(place.id)}
            onClick={() => onChoose(place)}>{savedIds.includes(place.id) ? 'Added' : 'Add to planner'}</button>}
        </div>
      </article>)}
    </div>}
  </section>;
}
