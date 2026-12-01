import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCESS_STORAGE_KEY, hasUnlockedAccess, rememberUnlockedAccess, validateProductKey } from '../js/product-key.js';

const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
};

test('accepts the intended key without case or surrounding-space sensitivity', () => {
  assert.equal(validateProductKey('EAT-FOOD-STOP-THINKING'), true);
  assert.equal(validateProductKey('  eat-food-stop-thinking  '), true);
});

test('rejects empty, partial, and non-string keys', () => {
  assert.equal(validateProductKey(''), false);
  assert.equal(validateProductKey('EAT-FOOD'), false);
  assert.equal(validateProductKey(null), false);
});

test('remembers unlock state locally', () => {
  const storage = memoryStorage();
  assert.equal(hasUnlockedAccess(storage), false);
  assert.equal(rememberUnlockedAccess(storage), true);
  assert.equal(storage.getItem(ACCESS_STORAGE_KEY), 'true');
  assert.equal(hasUnlockedAccess(storage), true);
});

test('handles unavailable storage without crashing', () => {
  const brokenStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(hasUnlockedAccess(brokenStorage), false);
  assert.equal(rememberUnlockedAccess(brokenStorage), false);
});

test('handles a browser that throws while exposing localStorage', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  try {
    assert.equal(hasUnlockedAccess(), false);
    assert.equal(rememberUnlockedAccess(), false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});
