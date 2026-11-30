import { findRestaurantDuplicate, normalizeOsmElements } from './restaurant.js';

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

export function buildOverpassQuery({ latitude, longitude }, radius) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    throw new TypeError('A valid reference location is required.');
  }
  if (!Number.isFinite(radius) || radius < 100 || radius > 5000) {
    throw new RangeError('Search radius must be between 100 m and 5 km.');
  }

  return `[out:json][timeout:25];\n(\n  nwr["amenity"~"^(restaurant|fast_food)$"](around:${Math.round(radius)},${latitude},${longitude});\n);\nout center tags;`;
}

async function requestEndpoint(endpoint, query, fetchImpl, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const body = new URLSearchParams({ data: query });
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'Accept': 'application/json' },
      body,
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}.`);
    const payload = await response.json();
    if (!payload || !Array.isArray(payload.elements)) throw new Error('Overpass returned an unexpected response.');
    return payload.elements;
  } finally {
    clearTimeout(timeout);
  }
}

export async function importNearbyRestaurants(location, radius, {
  fetchImpl = globalThis.fetch,
  endpoints = OVERPASS_ENDPOINTS,
  timeoutMs = 35000
} = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('This browser does not support network requests.');
  const query = buildOverpassQuery(location, radius);
  const failures = [];

  for (const endpoint of endpoints.slice(0, 2)) {
    try {
      const elements = await requestEndpoint(endpoint, query, fetchImpl, timeoutMs);
      const normalized = normalizeOsmElements(elements);
      return { ...normalized, endpoint };
    } catch (error) {
      failures.push(error?.name === 'AbortError' ? 'The restaurant service took too long to respond.' : (error?.message || 'The restaurant service could not be reached.'));
    }
  }

  throw new Error(failures.length ? [...new Set(failures)].join(' ') : 'No Overpass service is currently available.');
}

export function mergeImportedRestaurants(imported, existing) {
  const additions = [];
  let duplicates = 0;
  for (const candidate of imported) {
    const duplicate = findRestaurantDuplicate(candidate, [...existing, ...additions]);
    if (duplicate) {
      duplicates += 1;
      continue;
    }
    additions.push(candidate);
  }
  return { restaurants: [...existing, ...additions], added: additions.length, duplicates };
}
