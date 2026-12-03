export function samePlace(
  a: { id: string | null; name: string; coordinates?: string },
  b: { id: string | null; name: string; coordinates?: string },
) {
  if (a.id && a.id === b.id) return true;
  if (!a.coordinates || !b.coordinates) return false;
  const [latA, lonA] = a.coordinates.split(',').map(Number);
  const [latB, lonB] = b.coordinates.split(',').map(Number);
  return a.name.trim().localeCompare(b.name.trim(), undefined, { sensitivity: 'base' }) === 0 &&
    Math.abs(latA - latB) < 0.001 && Math.abs(lonA - lonB) < 0.001;
}
