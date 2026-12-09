import * as Location from 'expo-location';

export type PlaceResult = { latitude: number; longitude: number; address: string };

/** "Herzl St 10, Tel Aviv" style text from a reverse-geocoded address. */
export function formatAddress(a: Location.LocationGeocodedAddress): string {
  const street = [a.street, a.streetNumber].filter(Boolean).join(' ');
  const first = street || a.name || a.district || '';
  const city = a.city || a.subregion || a.region || '';
  const parts = [first, city].filter(Boolean);
  if (parts.length === 0) return a.formattedAddress ?? a.country ?? '';
  // Avoid "Tel Aviv, Tel Aviv"
  return parts.filter((p, i) => parts.indexOf(p) === i).join(', ');
}

export async function addressFor(latitude: number, longitude: number): Promise<string | null> {
  try {
    const [first] = await Location.reverseGeocodeAsync({ latitude, longitude });
    const text = first ? formatAddress(first) : '';
    return text || null;
  } catch {
    return null;
  }
}

/** Searches an address/place name; returns up to 5 matches with readable addresses. */
export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const hits = (await Location.geocodeAsync(query)).slice(0, 5);
  const out: PlaceResult[] = [];
  for (const h of hits) {
    const address = (await addressFor(h.latitude, h.longitude)) ?? query;
    if (!out.some((o) => o.address === address)) out.push({ latitude: h.latitude, longitude: h.longitude, address });
  }
  return out;
}
