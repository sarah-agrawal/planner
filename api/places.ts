import type { IncomingMessage, ServerResponse } from 'node:http';

type GuidePage = { title: string; revisions?: { slots?: { main?: { content?: string } } }[] };
async function guidePages(titles: string[]) {
  const params = new URLSearchParams({
    action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main',
    redirects: '1', format: 'json', formatversion: '2', titles: titles.join('|'),
  });
  const response = await fetch(`https://en.wikivoyage.org/w/api.php?${params}`, {
    headers: { 'User-Agent': 'Planner/1.0 (https://github.com/sarah-agrawal/planner)' },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) return [];
  const { query } = await response.json() as { query?: { pages?: GuidePage[] } };
  return (query?.pages ?? []).map((page) => ({
    title: page.title, source: page.revisions?.[0]?.slots?.main?.content ?? '',
  }));
}

const countryGuideCities = new Map<string, Promise<string | undefined>>();

function countryGuideCity(destination: string) {
  const cached = countryGuideCities.get(destination);
  if (cached) return cached;
  const lookup = guidePages([destination]).then(([page]) => {
    const cities = page?.source.match(/^==\s*Cities\s*==\s*([\s\S]*?)(?=^==)/m)?.[1] ?? '';
    const cleaned = cities.replace(/<!--[^]*?-->/g, '').replace(/^\[\[(?:File|Image):.*$/gim, '');
    return cleaned.match(/\[\[([^\]|:#]+)(?:\|[^\]]*)?\]\]/)?.[1];
  }).catch(() => {
    countryGuideCities.delete(destination);
    return undefined;
  });
  countryGuideCities.set(destination, lookup);
  return lookup;
}

type GuideListing = { name: string; lat: number; lon: number; kind: string; source: string };
const guideListingsCache = new Map<string, Promise<GuideListing[]>>();

function normalizedName(name: string) {
  return name.normalize('NFKD').toLowerCase().replace(/\p{M}|[^\p{L}\p{N}]+/gu, '');
}

function localGuideListings(destination: string) {
  const cached = guideListingsCache.get(destination);
  if (cached) return cached;
  const load = (async () => {
    const [city] = await guidePages([destination]);
    if (!city?.source) return [];
    const districts = [...new Set([...city.source.matchAll(/\[\[([^\]|#]+\/[^\]|#]+)(?:\||\]\])/g)]
      .map(([, title]) => title).filter((title) => title.startsWith(city.title + '/')))].slice(0, 8);
    const districtPages = districts.length ? await guidePages(districts) : [];
    return [city, ...districtPages].flatMap(({ title, source }) =>
      [...source.matchAll(/\{\{(eat|see|do|buy)\b([\s\S]*?)\}\}/gi)].flatMap(([, kind, body]) => {
        const fields = new Map([...body.matchAll(/\|\s*(name|lat|long)\s*=\s*([^|\n]*)/gi)]
          .map(([, key, value]) => [key.toLowerCase(), value.trim()]));
        const name = fields.get('name');
        const latitude = fields.get('lat');
        const longitude = fields.get('long');
        if (!name || !latitude || !longitude || /[{}\[\]<>]/.test(name)) return [];
        const lat = Number(latitude);
        const lon = Number(longitude);
        if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return [];
        return [{ name, lat, lon, kind: kind.toLowerCase(),
          source: `https://en.wikivoyage.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}` }];
      }));
  })().catch(() => {
    guideListingsCache.delete(destination);
    return [];
  });
  if (guideListingsCache.size >= 64) guideListingsCache.clear();
  guideListingsCache.set(destination, load);
  return load;
}

function nearbyGuideMatch(place: GeoapifyPlace, guide: GuideListing) {
  const longitudeDistance = (place.lon - guide.lon) * Math.cos(guide.lat * Math.PI / 180);
  return Boolean(place.name && normalizedName(place.name) === normalizedName(guide.name) &&
    Math.hypot(place.lat - guide.lat, longitudeDistance) <= .00165);
}

type GeoapifyPlace = {
  place_id: string;
  name?: string;
  formatted: string;
  result_type?: string;
  country_code?: string;
  lat: number;
  lon: number;
  wiki_and_media?: { image?: string; wikipedia?: string; wikidata?: string };
  website?: string;
  datasource?: { raw?: { 'name:en'?: string; 'official_name:en'?: string; 'brand:en'?: string; website?: string; 'contact:website'?: string } };
};

const categories = new Map([
  ['museum', 'entertainment.museum'],
  ['park', 'leisure.park'],
  ['restaurant', 'catering.restaurant'],
  ['food and dining', 'catering.restaurant,catering.cafe,catering.fast_food'],
  ['cafe', 'catering.cafe'],
  ['tourist attraction', 'tourism.sights,tourism.attraction'],
  ['parks and nature attraction', 'leisure.park,natural'],
  ['shopping market', 'commercial.marketplace,commercial.shopping_mall'],
  // Interest names from the preferences page, which are also the suggested searches.
  ['sightseeing', 'tourism.sights,tourism.attraction'],
  ['food & dining', 'catering.restaurant,catering.cafe,catering.fast_food'],
  ['nature', 'leisure.park,natural'],
  ['shopping', 'commercial.marketplace,commercial.shopping_mall'],
]);

const wikiRequest = {
  headers: { 'User-Agent': 'Planner/1.0 (https://github.com/sarah-agrawal/planner)' },
};

async function englishPlaceName(id: string | undefined) {
  if (!id || !/^Q\d+$/.test(id)) return undefined;
  const params = new URLSearchParams({ action: 'wbgetentities', ids: id, props: 'labels', languages: 'en', format: 'json' });
  const response = await fetch(`https://www.wikidata.org/w/api.php?${params}`, {
    ...wikiRequest, signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) return undefined;
  const { entities } = await response.json() as { entities?: Record<string, { labels?: { en?: { value: string } } }> };
  return entities?.[id]?.labels?.en?.value;
}

async function wikidataPhoto(id: string | undefined) {
  if (!id || !/^Q\d+$/.test(id)) return null;
  const params = new URLSearchParams({ action: 'wbgetclaims', entity: id, property: 'P18', format: 'json' });
  const claimsResponse = await fetch(`https://www.wikidata.org/w/api.php?${params}`, {
    ...wikiRequest, signal: AbortSignal.timeout(4000),
  });
  if (!claimsResponse.ok) return null;
  const { claims } = await claimsResponse.json() as {
    claims?: { P18?: { mainsnak: { datavalue?: { value: string } } }[] };
  };
  const file = claims?.P18?.find(({ mainsnak }) => mainsnak.datavalue?.value)?.mainsnak.datavalue?.value;
  if (!file) return null;

  const imageParams = new URLSearchParams({
    action: 'query', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '640',
    titles: `File:${file}`, format: 'json', formatversion: '2',
  });
  const imageResponse = await fetch(`https://commons.wikimedia.org/w/api.php?${imageParams}`, {
    ...wikiRequest, signal: AbortSignal.timeout(4000),
  });
  if (!imageResponse.ok) return null;
  const { query } = await imageResponse.json() as {
    query?: { pages?: { imageinfo?: { thumburl?: string }[] }[] };
  };
  const photo = query?.pages?.[0]?.imageinfo?.[0]?.thumburl;
  return photo && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(photo) ? photo : null;
}

async function wikipediaPhoto(reference: string | undefined) {
  const [, language, title] = /^([a-z-]+):(.+)$/.exec(reference ?? '') ?? [];
  if (!language || !title) return null;
  const url = new URL(`https://${language}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({
    action: 'query', format: 'json', prop: 'pageimages', titles: title,
    redirects: '1', pilicense: 'free', piprop: 'thumbnail', pithumbsize: '640',
  }).toString();
  const response = await fetch(url, {
    ...wikiRequest,
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return null;
  const { query } = await response.json() as { query?: { pages: Record<string, { thumbnail?: { source: string } }> } };
  const photo = Object.values(query?.pages ?? {})[0]?.thumbnail?.source;
  return photo && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(photo) ? photo : null;
}

function taggedEnglishName(place: GeoapifyPlace | undefined) {
  const tags = place?.datasource?.raw;
  return tags?.['name:en']?.trim() || tags?.['official_name:en']?.trim() || tags?.['brand:en']?.trim();
}

export function placesHandler(geoapifyKey: string | undefined, supabaseUrl: string, publishableKey: string) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    function respond(status: number, body: unknown) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    }

    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return respond(405, { error: 'Use GET to search for places.' });
    }
    if (!req.headers.authorization?.startsWith('Bearer ')) return respond(401, { error: 'Sign in to search for places.' });
    const params = new URL(req.url ?? '/', 'http://localhost').searchParams;
    const tripId = params.get('tripId') ?? '';
    const query = (params.get('q') ?? '').trim();
    const addressPlaceId = params.get('addressPlaceId');
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(tripId) ||
      (addressPlaceId ? !/^[a-z0-9]{1,512}$/i.test(addressPlaceId) : !query || query.length > 80)) {
      return respond(400, { error: 'Enter a search term of up to 80 characters for this trip.' });
    }
    if (!geoapifyKey) return respond(503, { error: 'Place search is unavailable because Geoapify is not configured.' });

    try {
      const tripUrl = new URL('/rest/v1/trips', supabaseUrl);
      tripUrl.search = new URLSearchParams({ id: `eq.${tripId}`, select: 'destination', limit: '1' }).toString();
      // The signed-in user's RLS policies determine whether they can access this trip.
      const tripResponse = await fetch(tripUrl, {
        headers: { apikey: publishableKey, Authorization: req.headers.authorization },
        signal: AbortSignal.timeout(8000),
      });
      if (!tripResponse.ok) return respond(403, { error: 'You need access to this trip to search for places.' });
      const [trip] = await tripResponse.json() as { destination: string }[];
      if (!trip) return respond(404, { error: 'Trip not found.' });

      const geoapify = async (path: string, params: Record<string, string>) => {
        const url = new URL(path, 'https://api.geoapify.com');
        url.search = new URLSearchParams({ ...params, apiKey: geoapifyKey }).toString();
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error('Geoapify request failed.');
        return response;
      };

      if (addressPlaceId) {
        const response = await geoapify('/v2/place-details', { id: addressPlaceId });
        const { features } = await response.json() as { features: { properties: GeoapifyPlace }[] };
        return respond(200, { address: features[0]?.properties?.formatted ?? '' });
      }

      const itinerary = params.get('itinerary') === '1';
      const categoryKey = query.toLowerCase().replace(/s$/, '');
      const category = categories.get(categoryKey);
      // Always look up the trip's destination so every search stays inside it.
      let area: GeoapifyPlace | undefined;
      {
        const destination = await geoapify('/v1/geocode/search', {
          text: trip.destination, format: 'json', lang: 'en', limit: '1',
        });
        ({ results: [area] } = await destination.json() as { results: GeoapifyPlace[] });
        if (!area?.place_id) return respond(200, { places: [] });
      }
      if ((category || itinerary) && area?.result_type === 'country' && area.country_code) {
        const city = await countryGuideCity(area.name || trip.destination);
        if (city) {
          const cityResponse = await geoapify('/v1/geocode/search', {
            text: city, type: 'city', filter: `countrycode:${area.country_code}`, lang: 'en', format: 'json', limit: '1',
          });
          const { results: [cityArea] } = await cityResponse.json() as { results: GeoapifyPlace[] };
          if (cityArea?.place_id) area = cityArea;
        }
      }
      const guideKind = category?.startsWith('catering.') ? 'eat' :
        ['tourist attraction', 'sightseeing'].includes(categoryKey) ? 'see' :
        ['shopping market', 'shopping'].includes(categoryKey) ? 'buy' : undefined;
      const guideDestination = area?.name || area?.formatted?.split(',')[0] || trip.destination.split(',')[0];
      const guideRequest = guideKind && area
        ? localGuideListings(guideDestination.trim()).then((listings) => listings.filter(({ kind }) => kind === guideKind))
        : Promise.resolve([]);
      let results: GeoapifyPlace[];
      if (category && area) {
        const nearby = await geoapify('/v2/places', {
          categories: category, filter: `place:${area.place_id}`,
          bias: `proximity:${area.lon},${area.lat}`, lang: 'en', limit: itinerary ? '60' : '36',
        });
        const { features } = await nearby.json() as { features: { properties: GeoapifyPlace }[] };
        results = features.map(({ properties }) => properties);
      } else {
        const matches = await geoapify('/v1/geocode/search', {
          text: area ? query : `${query}, ${trip.destination}`, type: 'amenity', lang: 'en', format: 'json', limit: '8',
          ...(area ? { filter: `place:${area.place_id}`, bias: `proximity:${area.lon},${area.lat}` } : {}),
        });
        ({ results } = await matches.json() as { results: GeoapifyPlace[] });
      }

      const guide = await guideRequest;
      const guideSources = new Map<string, string>();
      for (const place of results) {
        const match = guide.find((listing) => nearbyGuideMatch(place, listing));
        if (match) guideSources.set(place.place_id, match.source);
      }
      if (category && area && guideSources.size < 6 && guide.length) {
        const boundary = area.place_id;
        const matchedNames = new Set(results.filter((place) => guideSources.has(place.place_id)).map((place) => normalizedName(place.name ?? '')));
        const unmatched = guide.filter(({ name }) => !matchedNames.has(normalizedName(name)));
        for (let offset = 0; offset < Math.min(unmatched.length, 16) && guideSources.size < 6; offset += 4) {
          const matched = await Promise.all(unmatched.slice(offset, offset + 4).map(async (listing) => {
            try {
              const response = await geoapify('/v2/places', {
                categories: category, name: listing.name, filter: `place:${boundary}`,
                bias: `proximity:${listing.lon},${listing.lat}`, lang: 'en', limit: '3',
              });
              const { features } = await response.json() as { features: { properties: GeoapifyPlace }[] };
              const place = features.map(({ properties }) => properties).find((item) => nearbyGuideMatch(item, listing));
              return place?.place_id ? { place, source: listing.source } : null;
            } catch {
              return null;
            }
          }));
          for (const item of matched) {
            if (!item || guideSources.has(item.place.place_id)) continue;
            guideSources.set(item.place.place_id, item.source);
            results.push(item.place);
          }
        }
      }

      const candidates = results.filter((place) => place.place_id &&
        Number.isFinite(place.lat) && Number.isFinite(place.lon) &&
        (category || !itinerary || place.result_type === 'amenity'))
        .sort((a, b) => Number(guideSources.has(b.place_id)) - Number(guideSources.has(a.place_id)));
      async function checkPlace(place: GeoapifyPlace) {
        const directName = taggedEnglishName(place);
        const guideSource = guideSources.get(place.place_id);

        let details: GeoapifyPlace | undefined;
        try {
          const response = await geoapify('/v2/place-details', { id: place.place_id });
          const { features } = await response.json() as { features: { properties: GeoapifyPlace }[] };
          details = features[0]?.properties;
        } catch {
          // A failed details lookup should not discard a search result.
        }
        const media = { ...place.wiki_and_media, ...details?.wiki_and_media };
        const website = details?.website || place.website || details?.datasource?.raw?.website ||
          details?.datasource?.raw?.['contact:website'] || place.datasource?.raw?.website;
        if (!guideSource && !media.wikipedia && !media.wikidata && !/^https?:\/\//i.test(website ?? '')) return null;
        const displayName = taggedEnglishName(details) || directName ||
          place.name?.trim() || details?.name?.trim() ||
          (await englishPlaceName(media.wikidata).catch(() => undefined))?.trim() ||
          /^en:(.+)$/.exec(media.wikipedia ?? '')?.[1]?.replace(/_/g, ' ').trim();
        if (!displayName) return null;
        return { place, displayName, media, guideSource };
      }

      const wanted = itinerary ? 12 : 8;
      const qualifying: NonNullable<Awaited<ReturnType<typeof checkPlace>>>[] = [];
      const seen = new Set<string>();
      for (let i = 0; i < candidates.length && qualifying.length < wanted; i += 15) {
        const checked = await Promise.all(candidates.slice(i, i + 15).map(checkPlace));
        for (const result of checked) {
          if (!result || seen.has(result.place.place_id)) continue;
          seen.add(result.place.place_id);
          qualifying.push(result);
        }
      }

      const places = await Promise.all(qualifying.slice(0, wanted).map(async ({ place, displayName, media, guideSource }) => ({
        id: `geoapify:${place.place_id}`,
        name: displayName,
        ...(guideSource ? { guideSource } : {}),
        address: place.formatted,
        coordinates: `${place.lat},${place.lon}`,
        photoUrl: media.image?.startsWith('https://') ? media.image :
          (await wikipediaPhoto(media.wikipedia).catch(() => null)) ??
          (await wikidataPhoto(media.wikidata).catch(() => null)),
      })));
      return respond(200, { places });
    } catch {
      return respond(502, { error: 'Could not complete the place search. Try again.' });
    }
  };
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return placesHandler(
    process.env.GEOAPIFY_API_KEY,
    process.env.VITE_SUPABASE_URL || 'https://ppduhkxmmnhvdfjwuwws.supabase.co',
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_89YSyIgUIWjT0xXPlHupnA_x961osk3',
  )(req, res);
}
