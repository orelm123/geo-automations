// Geometry for places drawn by hand on the map.

export type LatLng = { lat: number; lng: number };

/** Even-odd ray casting. Works for any drawn outline, even if it crosses itself. */
export function pointInShape(p: LatLng, shape: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i];
    const b = shape[j];
    const crosses = a.lat > p.lat !== b.lat > p.lat && p.lng < ((b.lng - a.lng) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lng;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * The smallest easy circle around a drawn shape (center of its bounding box).
 * Phones can only watch circles, so this circle is what the phone watches;
 * the exact border is then checked with GPS while you are inside the circle.
 */
export function boundingCircle(shape: LatLng[], margin = 40): { latitude: number; longitude: number; radius: number } {
  const lats = shape.map((p) => p.lat);
  const lngs = shape.map((p) => p.lng);
  const latitude = (Math.min(...lats) + Math.max(...lats)) / 2;
  const longitude = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const far = Math.max(...shape.map((p) => distanceMeters({ latitude, longitude }, { latitude: p.lat, longitude: p.lng })));
  return { latitude, longitude, radius: Math.ceil(far + margin) };
}

/** Rough width of the shape in meters, for display. */
export function shapeSpan(shape: LatLng[]): number {
  let max = 0;
  for (let i = 0; i < shape.length; i++) {
    for (let j = i + 1; j < shape.length; j++) {
      max = Math.max(max, distanceMeters({ latitude: shape[i].lat, longitude: shape[i].lng }, { latitude: shape[j].lat, longitude: shape[j].lng }));
    }
  }
  return Math.round(max);
}
