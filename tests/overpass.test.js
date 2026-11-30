import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOverpassQuery, importNearbyRestaurants } from '../js/overpass.js';

const location = { latitude: 13.75, longitude: 100.5 };

test('builds a bounded query for restaurant and fast-food amenities', () => {
  const query = buildOverpassQuery(location, 1200);
  assert.match(query, /around:1200,13\.75,100\.5/);
  assert.match(query, /restaurant\|fast_food/);
  assert.match(query, /out center tags/);
});

test('rejects invalid coordinates and radius', () => {
  assert.throws(() => buildOverpassQuery({ latitude: 100, longitude: 0 }, 1000), /valid reference location/);
  assert.throws(() => buildOverpassQuery(location, 50), /between 100 m and 5 km/);
});

test('imports normalized data through the first available endpoint', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ elements: [{ type: 'node', id: 77, lat: 13.75, lon: 100.5, tags: { name: 'Test Eatery', amenity: 'restaurant' } }] }) };
  };
  const result = await importNearbyRestaurants(location, 1000, { fetchImpl, endpoints: ['https://first.test/api'], timeoutMs: 1000 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(result.restaurants[0].id, 'osm-node-77');
  assert.equal(result.endpoint, 'https://first.test/api');
});

test('tries one fallback endpoint after a service failure', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (calls.length === 1) return { ok: false, status: 503 };
    return { ok: true, json: async () => ({ elements: [] }) };
  };
  const result = await importNearbyRestaurants(location, 1000, {
    fetchImpl,
    endpoints: ['https://first.test/api', 'https://second.test/api', 'https://third.test/api'],
    timeoutMs: 1000
  });
  assert.deepEqual(calls, ['https://first.test/api', 'https://second.test/api']);
  assert.equal(result.restaurants.length, 0);
});

test('reports service failure after bounded endpoint attempts', async () => {
  let calls = 0;
  await assert.rejects(
    importNearbyRestaurants(location, 1000, {
      fetchImpl: async () => { calls += 1; throw new Error('offline'); },
      endpoints: ['https://first.test/api', 'https://second.test/api', 'https://third.test/api'],
      timeoutMs: 1000
    }),
    /offline/
  );
  assert.equal(calls, 2);
});
