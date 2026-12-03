const lookups = new Map<string, Promise<string | null>>();
const wikimediaImage = /^https:\/\/(upload|thumb)\.wikimedia\.org\//;

function normalizeTitle(value: string) {
  return value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

async function wikiQuery(host: string, params: Record<string, string>) {
  const query = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...params });
  const response = await fetch(`https://${host}/w/api.php?${query}`, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) return [];
  const payload = await response.json() as { query?: { pages?: {
    title: string;
    thumbnail?: { source: string };
    imageinfo?: { thumburl?: string; mime?: string }[];
  }[] } };
  return payload.query?.pages ?? [];
}

async function lookupPhoto(name: string, coordinates: string) {
  const title = normalizeTitle(name);
  if (!title) return null;
  const area = { generator: 'geosearch', ggscoord: coordinates.replace(',', '|'), ggsradius: '500', ggslimit: '30' };
  const pages = await wikiQuery('en.wikipedia.org', {
    ...area, prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '640', pilicense: 'free',
  }).catch(() => []);
  const articlePhoto = pages.find((page) => normalizeTitle(page.title) === title)?.thumbnail?.source;
  if (articlePhoto && wikimediaImage.test(articlePhoto)) return articlePhoto;

  // Require both proximity and a name match so a nearby landmark cannot stand in for a different stop.
  if (title.length < 5) return null;
  const photos = await wikiQuery('commons.wikimedia.org', {
    ...area, ggsnamespace: '6', prop: 'imageinfo', iiprop: 'url|mime', iiurlwidth: '640',
  });
  for (const photo of photos) {
    const filename = normalizeTitle(photo.title.replace(/^File:/i, '').replace(/\.[^.]+$/, ''));
    const image = photo.imageinfo?.[0];
    if (` ${filename} `.includes(` ${title} `) && !/\b(map|logo|flag|sign|diagram)\b/.test(filename) &&
      image?.thumburl && /^image\/(jpeg|png|webp)$/.test(image.mime ?? '') && wikimediaImage.test(image.thumburl)) {
      return image.thumburl;
    }
  }
  return null;
}

export function findNearbyPlacePhoto(name: string, coordinates: string) {
  const key = `${name}:${coordinates}`;
  const cached = lookups.get(key);
  if (cached) return cached;

  const lookup = lookupPhoto(name, coordinates).catch(() => {
    lookups.delete(key);
    return null;
  });
  lookups.set(key, lookup);
  return lookup;
}

const nearbyCoverLookups = new Map<string, Promise<{ url: string; name: string }[]>>();

export function findNearbyCoverPhotos(coordinates: string) {
  const cached = nearbyCoverLookups.get(coordinates);
  if (cached) return cached;

  const request = wikiQuery('en.wikipedia.org', {
    generator: 'geosearch', ggscoord: coordinates.replace(',', '|'), ggsradius: '3000', ggslimit: '30',
    prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '640', pilicense: 'free',
  }).then((pages) => pages.flatMap(({ title, thumbnail }) => {
    const url = thumbnail?.source;
    if (!url || !wikimediaImage.test(url) || /(?:flag|logo|icon|map|diagram|crest|coat.of.arms)/i.test(new URL(url).pathname)) return [];
    return [{ url, name: title }];
  })).catch(() => {
    nearbyCoverLookups.delete(coordinates);
    return [];
  });
  nearbyCoverLookups.set(coordinates, request);
  return request;
}
