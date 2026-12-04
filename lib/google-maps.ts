export async function checkMapAddress(address: string) {
  const key = process.env.GOOGLE_MAPS_API;
  if (!key) return 'unavailable';
  const query = new URLSearchParams({ address, key, language: 'sv', region: 'se' });
  try {
    const response = await fetch('https://maps.googleapis.com/maps/api/geocode/json?' + query, {
      cache: 'no-store', signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return 'unavailable';
    const result = await response.json();
    if (result.status === 'ZERO_RESULTS') return 'not-found';
    return result.status === 'OK' && result.results?.length ? 'found' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
