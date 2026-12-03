import { useEffect, useState } from 'react';
import { findNearbyCoverPhotos, findNearbyPlacePhoto } from '../lib/placePhotos';

function photoSource(url: string) {
  const source = new URL(url);
  const flickrId = source.pathname.match(/\/(\d+)_[^/]+\.[a-z]+$/i)?.[1];
  if (source.hostname.endsWith('.staticflickr.com') && flickrId) {
    return { label: 'Flickr', href: `https://www.flickr.com/photo.gne?id=${flickrId}` };
  }
  const commonsFile = source.pathname.match(/\/wikipedia\/commons\/(?:thumb\/)?[^/]+\/[^/]+\/([^/]+)/)?.[1];
  if (['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(source.hostname) && commonsFile) {
    return { label: 'Wikimedia Commons', href: `https://commons.wikimedia.org/wiki/File:${commonsFile}` };
  }
  return { label: 'Photo source', href: url };
}

type PhotoCandidate = { name: string; coordinates: string; url?: string | null };

type Props = { url: string | null; caption: string; coordinates?: string; showCaption?: boolean; alternatives?: PhotoCandidate[]; nearbyCover?: boolean };

export default function PlacePhoto(props: Props) {
  return <Photo key={JSON.stringify([props.url, props.caption, props.coordinates, props.alternatives, props.nearbyCover])} {...props} />;
}

function Photo({ url, caption, coordinates, alternatives, nearbyCover = false, showCaption = true }: Props) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [fallbacks, setFallbacks] = useState<{ url: string; name: string; nearby?: boolean }[]>([]);
  const stored: { url: string; name: string; nearby?: boolean }[] = [
    ...(url ? [{ url, name: caption }] : []),
    ...(alternatives ?? []).flatMap((candidate) => candidate.url ? [{ url: candidate.url, name: candidate.name }] : []),
  ];
  const storedPhoto = stored.find((photo) => !failedUrls.includes(photo.url));
  useEffect(() => {
    if (storedPhoto) return;
    const candidates = [...(coordinates ? [{ name: caption, coordinates }] : []), ...(alternatives ?? [])];
    const location = coordinates ?? alternatives?.[0]?.coordinates;
    let active = true;
    async function loadFallbacks() {
      const matches = await Promise.all(candidates.map(async ({ name, coordinates: candidateCoordinates }) => {
        const photo = await findNearbyPlacePhoto(name, candidateCoordinates);
        return photo ? [{ url: photo, name }] : [];
      }));
      if (!active) return;
      setFallbacks(matches.flat());
      if (nearbyCover && location) {
        const nearby = await findNearbyCoverPhotos(location);
        if (active) setFallbacks([...matches.flat(), ...nearby.map((photo) => ({ ...photo, nearby: true }))]);
      }
    }
    void loadFallbacks();
    return () => { active = false; };
  }, [alternatives, caption, coordinates, nearbyCover, storedPhoto?.url]);

  const image = storedPhoto ?? fallbacks.find((photo) => !failedUrls.includes(photo.url));
  if (!image) return null;
  const { url: imageUrl, name: imageCaption } = image;
  const source = photoSource(imageUrl);
  return <figure className="place-photo">
    <a className="place-photo-image" href={source.href} target="_blank" rel="noreferrer"
      aria-label={`View photo of ${imageCaption} on ${source.label}`}>
      <img key={imageUrl} src={imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer"
        onError={() => setFailedUrls((previous) => [...previous, imageUrl])} />
    </a>
    {(showCaption || image.nearby) && <figcaption className={image.nearby ? 'nearby-cover-caption' : undefined}>{imageCaption}</figcaption>}
  </figure>;
}
