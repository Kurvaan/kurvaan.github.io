function makeId(prefix) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
}

export function createRestaurant(name) {
  return {
    id: makeId('manual'),
    name: name.trim(),
    latitude: null,
    longitude: null,
    address: '',
    source: 'manual',
    weight: 1,
    selected: true
  };
}

function addressFromTags(tags) {
  if (typeof tags['addr:full'] === 'string' && tags['addr:full'].trim()) return tags['addr:full'].trim();
  const parts = [
    [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' '),
    tags['addr:suburb'] || tags['addr:quarter'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:village']
  ].filter(Boolean);
  return parts.join(', ');
}

export function normalizeOsmElements(elements) {
  const restaurants = [];
  let skipped = 0;
  const seenIds = new Set();

  for (const element of elements ?? []) {
    const type = element?.type;
    const id = element?.id;
    const tags = element?.tags;
    if (!['node', 'way', 'relation'].includes(type) || !Number.isSafeInteger(id) || !tags || typeof tags.name !== 'string' || !tags.name.trim()) {
      skipped += 1;
      continue;
    }

    const latitude = type === 'node' ? element.lat : element.center?.lat;
    const longitude = type === 'node' ? element.lon : element.center?.lon;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      skipped += 1;
      continue;
    }

    const osmId = `${type}-${id}`;
    if (seenIds.has(osmId)) continue;
    seenIds.add(osmId);
    restaurants.push({
      id: `osm-${osmId}`,
      name: tags.name.trim().slice(0, 100),
      latitude,
      longitude,
      address: addressFromTags(tags).slice(0, 200),
      source: 'osm',
      amenity: typeof tags.amenity === 'string' ? tags.amenity : '',
      weight: 1,
      selected: true
    });
  }

  return { restaurants, skipped };
}

function normalizedName(value) {
  return value.normalize('NFKC').trim().toLocaleLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
}

function distanceMeters(a, b) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Exact OSM identity is definitive. Name + very close coordinates is a conservative
// cross-source heuristic; similar names at different locations remain separate.
export function findRestaurantDuplicate(candidate, existing) {
  const exactId = existing.find((item) => item.id === candidate.id);
  if (exactId) return { match: exactId, reason: 'osm-id' };

  if (!Number.isFinite(candidate.latitude) || !Number.isFinite(candidate.longitude)) return null;
  const candidateName = normalizedName(candidate.name);
  if (!candidateName) return null;

  const match = existing.find((item) => {
    if (!Number.isFinite(item.latitude) || !Number.isFinite(item.longitude)) return false;
    if (normalizedName(item.name) !== candidateName) return false;
    return distanceMeters(candidate, item) <= 25;
  });
  return match ? { match, reason: 'same-name-and-location' } : null;
}
