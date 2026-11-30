import test from 'node:test';
import assert from 'node:assert/strict';
import { loadState, saveState } from '../js/storage.js';

const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    clear: () => values.clear()
  };
};

test('location and radius persist alongside existing application state', () => {
  globalThis.localStorage = memoryStorage();
  const state = {
    mode: 'weight',
    radius: 2400,
    location: { latitude: 13.75, longitude: 100.5, label: 'Test location' },
    restaurants: [{ id: 'manual-1', name: 'Test restaurant', selected: true, weight: 2 }]
  };
  assert.equal(saveState(state), true);
  const restored = loadState();
  assert.deepEqual(restored.location, state.location);
  assert.equal(restored.radius, 2400);
  assert.equal(restored.restaurants[0].name, 'Test restaurant');
});

test('older saved state without location remains compatible', () => {
  globalThis.localStorage = memoryStorage();
  globalThis.localStorage.setItem('restaurant-randomizer-state-v1', JSON.stringify({
    mode: 'weight', restaurants: [{ id: 'manual-old', name: 'Older entry', selected: true, weight: 1 }]
  }));
  const restored = loadState();
  assert.equal(restored.location, null);
  assert.equal(restored.radius, 1000);
  assert.equal(restored.restaurants.length, 1);
});

test('imported OSM identity, coordinates, address, and probability persist', () => {
  globalThis.localStorage = memoryStorage();
  const state = {
    mode: 'weight', radius: 900,
    location: { latitude: 13.75, longitude: 100.5, label: 'Test location' },
    restaurants: [{
      id: 'osm-way-123', name: 'Imported place', source: 'osm', latitude: 13.751,
      longitude: 100.502, address: 'Main Road, Bangkok', amenity: 'restaurant', selected: false, weight: 4
    }]
  };
  assert.equal(saveState(state), true);
  const restored = loadState();
  assert.deepEqual(restored.restaurants[0], state.restaurants[0]);
});
