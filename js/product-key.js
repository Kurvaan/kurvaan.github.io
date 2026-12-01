export const PRODUCT_KEY = 'EAT-FOOD-STOP-THINKING';
export const ACCESS_STORAGE_KEY = 'restaurant-randomizer-unlocked-v1';

export function validateProductKey(value) {
  return typeof value === 'string' && value.trim().toUpperCase() === PRODUCT_KEY;
}

export function hasUnlockedAccess(storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    return store?.getItem(ACCESS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function rememberUnlockedAccess(storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    store?.setItem(ACCESS_STORAGE_KEY, 'true');
    return true;
  } catch {
    return false;
  }
}
