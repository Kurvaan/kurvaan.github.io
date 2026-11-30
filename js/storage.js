const STORAGE_KEY = 'restaurant-randomizer-state-v1';

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || !Array.isArray(state.restaurants) || !['weight', 'percentage'].includes(state.mode)) return null;
    const location = state.location && Number.isFinite(state.location.latitude) && Number.isFinite(state.location.longitude)
      ? { latitude: state.location.latitude, longitude: state.location.longitude, label: typeof state.location.label === 'string' ? state.location.label.slice(0, 200) : 'Selected location' }
      : null;
    const radius = Number.isFinite(state.radius) ? Math.min(5000, Math.max(100, state.radius)) : 1000;
    return {
      mode: state.mode,
      location,
      radius,
      restaurants: state.restaurants.filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string').map((r) => ({
        id: r.id,
        name: r.name.slice(0, 100),
        source: r.source === 'osm' ? 'osm' : 'manual',
        latitude: Number.isFinite(r.latitude) ? r.latitude : null,
        longitude: Number.isFinite(r.longitude) ? r.longitude : null,
        address: typeof r.address === 'string' ? r.address.slice(0, 200) : '',
        amenity: typeof r.amenity === 'string' ? r.amenity.slice(0, 40) : '',
        selected: r.selected !== false,
        weight: r.weight === null ? NaN : (Number.isFinite(r.weight) ? r.weight : 1)
      }))
    };
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      mode: state.mode,
      location: state.location,
      radius: state.radius,
      restaurants: state.restaurants.map(({ id, name, source, latitude, longitude, address, amenity, selected, weight }) => ({
        id, name, source, latitude, longitude, address, amenity, selected, weight
      }))
    }));
    return true;
  } catch {
    return false;
  }
}
