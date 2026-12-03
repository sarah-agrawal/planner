type Coordinates = [latitude: number, longitude: number];

function coordinates(value: string): Coordinates | null {
  const parts = value.split(',');
  if (parts.length !== 2 || parts.some((part) => !part.trim())) return null;
  const [latitude, longitude] = parts.map(Number);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [latitude, longitude] : null;
}

function distance(a: Coordinates | null, b: Coordinates | null) {
  if (!a || !b) return Infinity;
  const radians = Math.PI / 180;
  const latitude = Math.sin((b[0] - a[0]) * radians / 2);
  const longitude = Math.sin((b[1] - a[1]) * radians / 2);
  const arc = latitude ** 2 + Math.cos(a[0] * radians) * Math.cos(b[0] * radians) * longitude ** 2;
  return 2 * Math.asin(Math.sqrt(Math.min(1, arc)));
}

export function groupStopsByDay<T extends { place: { coordinates: string } }>(stops: T[], availableDays: number) {
  const remaining = stops.map((stop) => ({ stop, location: coordinates(stop.place.coordinates) }));
  const activeDays = Math.min(stops.length, availableDays);
  return Array.from({ length: activeDays }, (_, day) => {
    const size = Math.ceil(remaining.length / (activeDays - day));
    let bestRoute: typeof remaining = [];
    let bestDistance = Infinity;

    for (const start of remaining) {
      const route = [start];
      let totalDistance = 0;
      while (route.length < size) {
        let nearest: (typeof remaining)[number] | undefined;
        let shortest = Infinity;
        const last = route[route.length - 1];
        for (const next of remaining) {
          if (route.includes(next)) continue;
          const gap = distance(last.location, next.location);
          if (!nearest || gap < shortest) {
            nearest = next;
            shortest = gap;
          }
        }
        if (!nearest) break;
        route.push(nearest);
        totalDistance += shortest;
      }
      if (!bestRoute.length || totalDistance < bestDistance) {
        bestRoute = route;
        bestDistance = totalDistance;
      }
    }

    for (const entry of bestRoute) remaining.splice(remaining.indexOf(entry), 1);
    return bestRoute.map(({ stop }) => stop);
  });
}
