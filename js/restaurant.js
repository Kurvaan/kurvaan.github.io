export function createRestaurant(name) {
  return {
    id: `manual-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`,
    name: name.trim(),
    latitude: null,
    longitude: null,
    source: 'manual',
    weight: 1,
    selected: true
  };
}
