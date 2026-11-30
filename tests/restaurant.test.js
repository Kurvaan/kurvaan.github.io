import test from 'node:test';
import assert from 'node:assert/strict';
import { findRestaurantDuplicate, normalizeOsmElements } from '../js/restaurant.js';
import { mergeImportedRestaurants } from '../js/overpass.js';

const node = (id, name, lat, lon, extra = {}) => ({
  type: 'node', id, lat, lon,
  tags: { name, amenity: 'restaurant', ...extra }
});

test('normalizes named OSM nodes and way/relation center coordinates', () => {
  const result = normalizeOsmElements([
    node(101, 'Noodle House', 13.75, 100.5, { 'addr:street': 'Main Road', 'addr:city': 'Bangkok' }),
    { type: 'way', id: 202, center: { lat: 13.76, lon: 100.51 }, tags: { name: 'Food Court', amenity: 'fast_food' } },
    { type: 'relation', id: 303, center: { lat: 13.77, lon: 100.52 }, tags: { name: 'Market Eatery', amenity: 'restaurant' } }
  ]);
  assert.equal(result.restaurants.length, 3);
  assert.equal(result.restaurants[0].id, 'osm-node-101');
  assert.equal(result.restaurants[1].latitude, 13.76);
  assert.equal(result.restaurants[2].source, 'osm');
  assert.equal(result.restaurants[0].address, 'Main Road, Bangkok');
  assert.equal(result.skipped, 0);
});

test('skips unnamed or coordinate-less OSM objects safely', () => {
  const result = normalizeOsmElements([
    node(1, '', 13.7, 100.5),
    { type: 'way', id: 2, tags: { name: 'No center', amenity: 'restaurant' } },
    node(3, 'Invalid point', 100, 200)
  ]);
  assert.equal(result.restaurants.length, 0);
  assert.equal(result.skipped, 3);
});

test('same OSM identifier is an exact duplicate', () => {
  const a = node(11, 'Cafe A', 13.7, 100.5);
  const [normalized] = normalizeOsmElements([a]).restaurants;
  assert.equal(findRestaurantDuplicate(normalized, [normalized]).reason, 'osm-id');
});

test('same normalized name within 25 m is treated as a likely duplicate', () => {
  const imported = normalizeOsmElements([node(12, 'Noodle House', 13.75, 100.5)]).restaurants[0];
  const existing = { id: 'manual-1', name: ' Noodle-House ', latitude: 13.75001, longitude: 100.5, source: 'manual' };
  assert.equal(findRestaurantDuplicate(imported, [existing]).reason, 'same-name-and-location');
});

test('same name at a different location is retained', () => {
  const imported = normalizeOsmElements([node(13, 'Noodle House', 13.75, 100.5)]).restaurants[0];
  const existing = { id: 'manual-2', name: 'Noodle House', latitude: 13.8, longitude: 100.5 };
  assert.equal(findRestaurantDuplicate(imported, [existing]), null);
});

test('merge keeps existing entries and reports duplicate count', () => {
  const existing = [{ id: 'osm-node-14', name: 'Existing', latitude: 13.7, longitude: 100.5, source: 'osm', weight: 7, selected: false }];
  const imported = normalizeOsmElements([
    node(14, 'Existing', 13.7, 100.5),
    node(15, 'New Place', 13.71, 100.51)
  ]).restaurants;
  const result = mergeImportedRestaurants(imported, existing);
  assert.equal(result.added, 1);
  assert.equal(result.duplicates, 1);
  assert.equal(result.restaurants.length, 2);
  assert.equal(result.restaurants[0].weight, 7);
  assert.equal(result.restaurants[0].selected, false);
});
