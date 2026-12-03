import { MapPin } from 'lucide-react';

export default function MapLink({ href, place, resolveHref }: { href: string; place: string; resolveHref?: () => Promise<string> }) {
  const label = `Open ${place} in Google Maps`;
  return <a className="map-link" href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}
    onClick={resolveHref ? (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const tab = window.open('about:blank', '_blank');
      if (!tab) return;
      event.preventDefault();
      tab.opener = null;
      void resolveHref().then((url) => { tab.location.replace(url); }, () => { tab.location.replace(href); });
    } : undefined}>
    <MapPin size={17} aria-hidden="true" />
  </a>;
}
