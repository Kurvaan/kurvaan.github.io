const STORAGE_KEY = 'restaurant-randomizer-state-v1';

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || !Array.isArray(state.restaurants) || !['weight', 'percentage'].includes(state.mode)) return null;
    return {
      mode: state.mode,
      restaurants: state.restaurants.filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string').map((r) => ({
        id: r.id,
        name: r.name.slice(0, 100),
        source: 'manual',
        latitude: null,
        longitude: null,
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
      restaurants: state.restaurants.map(({ id, name, selected, weight }) => ({ id, name, selected, weight }))
    }));
    return true;
  } catch {
    return false;
  }
}
