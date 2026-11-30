import test from 'node:test';
import assert from 'node:assert/strict';
import { getProbabilityState } from '../js/probability.js';
import { weightedRandom } from '../js/randomizer.js';

const sample = [
  { id: 'a', selected: true, weight: 5 },
  { id: 'b', selected: true, weight: 3 },
  { id: 'c', selected: true, weight: 2 }
];

test('weight mode normalizes weights to probabilities', () => {
  const result = getProbabilityState(sample, 'weight');
  assert.equal(result.valid, true);
  assert.equal(result.probabilities.get('a'), 0.5);
  assert.equal(result.probabilities.get('b'), 0.3);
  assert.equal(result.probabilities.get('c'), 0.2);
});

test('percentage mode requires included values to total 100', () => {
  const percentages = sample.map((r, i) => ({ ...r, weight: [50, 30, 20][i] }));
  assert.equal(getProbabilityState(percentages, 'percentage').valid, true);
  const excluded = percentages.map((r, i) => ({ ...r, selected: i !== 2 }));
  const result = getProbabilityState(excluded, 'percentage');
  assert.equal(result.valid, false);
  assert.equal(result.remaining, 20);
});

test('zero weights are valid but not eligible', () => {
  const restaurants = [{ id: 'a', selected: true, weight: 0 }, { id: 'b', selected: true, weight: 10 }];
  assert.equal(getProbabilityState(restaurants, 'weight').valid, true);
  assert.equal(weightedRandom(restaurants, () => 0).id, 'b');
});

test('all-zero weights are invalid', () => {
  assert.equal(getProbabilityState(sample.map((r) => ({ ...r, weight: 0 })), 'weight').valid, false);
});

test('cumulative selection respects interval boundaries', () => {
  assert.equal(weightedRandom(sample, () => 0).id, 'a');
  assert.equal(weightedRandom(sample, () => 0.5).id, 'b');
  assert.equal(weightedRandom(sample, () => 0.8).id, 'c');
  assert.equal(weightedRandom(sample, () => 0.999999).id, 'c');
});

test('empty eligible pool throws', () => {
  assert.throws(() => weightedRandom([{ id: 'x', selected: false, weight: 1 }]), /No eligible/);
});
