import { getProbabilityState, formatNumber } from './probability.js';
import { weightedRandom } from './randomizer.js';
import { loadState, saveState } from './storage.js';
import { createRestaurant } from './restaurant.js';
import { importNearbyRestaurants, mergeImportedRestaurants } from './overpass.js';
import { initializeLocationManager } from './location.js';
import { validateProductKey, hasUnlockedAccess, rememberUnlockedAccess } from './product-key.js';

const $ = (selector) => document.querySelector(selector);
const keyScreen = $('#key-screen');
const appShell = $('#app-shell');
const keyForm = $('#key-form');
const keyInput = $('#product-key');
const keyMessage = $('#key-message');

function revealApplication() {
  keyScreen.hidden = true;
  appShell.hidden = false;
  document.body.classList.add('is-unlocked');
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}

if (hasUnlockedAccess()) {
  revealApplication();
} else {
  appShell.hidden = true;
  keyInput.focus();
}

keyInput.addEventListener('input', () => {
  keyInput.removeAttribute('aria-invalid');
  keyMessage.textContent = '';
});

keyForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!validateProductKey(keyInput.value)) {
    keyMessage.textContent = 'That key does not unlock this particular destiny.';
    keyInput.setAttribute('aria-invalid', 'true');
    keyInput.focus();
    return;
  }
  rememberUnlockedAccess();
  keyMessage.textContent = '';
  keyInput.removeAttribute('aria-invalid');
  revealApplication();
});
const form = $('#restaurant-form');
const nameInput = $('#restaurant-name');
const list = $('#restaurant-list');
const template = $('#restaurant-row-template');
const count = $('#restaurant-count');
const summary = $('#probability-summary');
const hint = $('#probability-hint');
const validation = $('#validation-message');
const randomizeButton = $('#randomize-button');
const resultArea = $('#result-area');
const resultMeta = $('#result-meta');
const decisionFootnote = $('#decision-footnote');
const importButton = $('#import-button');
const importMessage = $('#import-message');

const restored = loadState();
const state = {
  restaurants: restored?.restaurants ?? [],
  mode: restored?.mode ?? 'weight',
  location: restored?.location ?? null,
  radius: restored?.radius ?? 1000,
  resultId: null
};

function persist() {
  const saved = saveState(state);
  if (!saved) validation.textContent = 'Your browser could not save this session. Check its local storage settings.';
}

initializeLocationManager({
  initialLocation: state.location,
  initialRadius: state.radius,
  onChange: ({ location, radius }) => {
    state.location = location;
    state.radius = radius;
    importButton.disabled = !state.location;
    if (!state.location) importMessage.textContent = 'Set a reference location to import nearby places.';
    else if (!importButton.dataset.busy) importMessage.textContent = `Ready to search within ${(state.radius / 1000).toFixed(1)} km.`;
    persist();
  }
});

function render() {
  list.replaceChildren();
  count.textContent = `${state.restaurants.length} ${state.restaurants.length === 1 ? 'place' : 'places'}`;
  if (state.restaurants.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = '<span class="empty-symbol" aria-hidden="true">∅</span><p>Your pool is empty.</p><span>Add at least one restaurant to begin.</span>';
    list.append(empty);
  }

  const probability = getProbabilityState(state.restaurants, state.mode);
  for (const restaurant of state.restaurants) {
    const row = template.content.firstElementChild.cloneNode(true);
    const checkbox = row.querySelector('.restaurant-selected');
    const weight = row.querySelector('.restaurant-weight');
    const name = row.querySelector('.restaurant-name');
    const status = row.querySelector('.restaurant-status');
    const inputLabel = row.querySelector('.probability-label');
    const unit = row.querySelector('.probability-unit');
    const chance = row.querySelector('.restaurant-chance');

    name.textContent = restaurant.name;
    checkbox.checked = restaurant.selected;
    checkbox.setAttribute('aria-label', `Include ${restaurant.name} in randomization`);
    weight.value = Number.isFinite(restaurant.weight) ? restaurant.weight : '';
    weight.setAttribute('aria-label', `${state.mode === 'weight' ? 'Weight' : 'Percentage'} for ${restaurant.name}`);
    inputLabel.textContent = state.mode === 'weight' ? 'Weight' : 'Percentage';
    unit.textContent = state.mode === 'percentage' ? '%' : '';
    status.textContent = `${restaurant.source === 'osm' ? 'OSM' : 'MANUAL'} · ${restaurant.selected ? 'IN THE POOL' : 'EXCLUDED'}`;
    const detail = row.querySelector('.restaurant-detail');
    detail.textContent = restaurant.address || (restaurant.source === 'osm' ? 'OpenStreetMap entry' : '');
    detail.hidden = !detail.textContent;
    row.classList.toggle('is-excluded', !restaurant.selected);
    row.querySelector('.remove-button').setAttribute('aria-label', `Remove ${restaurant.name}`);
    const p = probability.probabilities.get(restaurant.id);
    chance.textContent = p === undefined ? '—' : `${formatNumber(p * 100)}%`;

    checkbox.addEventListener('change', () => {
      restaurant.selected = checkbox.checked;
      state.resultId = null;
      persist();
      render();
    });
    weight.addEventListener('change', () => {
      const value = weight.value.trim() === '' ? NaN : Number(weight.value);
      restaurant.weight = value;
      state.resultId = null;
      persist();
      render();
    });
    weight.addEventListener('input', () => {
      const value = weight.value.trim() === '' ? NaN : Number(weight.value);
      restaurant.weight = value;
      state.resultId = null;
      persist();
      updateSummary();
      randomizeButton.disabled = !getProbabilityState(state.restaurants, state.mode).valid;
      resultArea.innerHTML = '<span class="result-placeholder">Your next meal is<br>not decided yet.</span>';
      resultMeta.textContent = '';
    });
    row.querySelector('.remove-button').addEventListener('click', () => {
      state.restaurants = state.restaurants.filter((item) => item.id !== restaurant.id);
      state.resultId = null;
      persist();
      render();
    });
    list.append(row);
  }

  document.querySelectorAll('[data-mode]').forEach((button) => {
    const active = button.dataset.mode === state.mode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  updateSummary();
  const valid = getProbabilityState(state.restaurants, state.mode);
  randomizeButton.disabled = !valid.valid;
  validation.textContent = valid.valid ? '' : valid.reason;
  if (state.resultId) showResult(state.resultId);
  else {
    resultArea.innerHTML = '<span class="result-placeholder">Your next meal is<br>not decided yet.</span>';
    resultMeta.textContent = '';
  }
}

function updateSummary() {
  const selected = state.restaurants.filter((r) => r.selected);
  const total = selected.reduce((sum, r) => sum + (Number.isFinite(r.weight) ? r.weight : 0), 0);
  const valid = getProbabilityState(state.restaurants, state.mode);
  if (state.mode === 'weight') {
    const values = selected.map((r) => r.weight);
    summary.innerHTML = `<span>Relative weights · ${selected.length} included</span><span class="summary-value">${values.length ? values.map((v) => Number.isFinite(v) ? formatNumber(v) : '—').join(' : ') : '—'}</span>`;
    hint.textContent = 'Weights are relative. A weight of zero gives that restaurant no chance.';
  } else {
    const remaining = 100 - total;
    summary.innerHTML = `<span>${remaining >= -1e-8 ? 'Remaining' : 'Over by'}</span><span class="summary-value">${formatNumber(Math.abs(remaining))}%</span>`;
    hint.textContent = 'Included restaurants must total 100%. Excluded restaurants keep their percentages and are not silently adjusted.';
  }
  if (!valid.valid) randomizeButton.disabled = true;
  else randomizeButton.disabled = false;
}

function distanceBetweenMeters(a, b) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatDistance(meters) {
  return meters < 1000 ? `${Math.round(meters)} m from reference point` : `${(meters / 1000).toFixed(2)} km from reference point`;
}

function showResult(id) {
  const restaurant = state.restaurants.find((r) => r.id === id);
  if (!restaurant) return;
  const probability = getProbabilityState(state.restaurants, state.mode);
  const chance = probability.probabilities.get(id);
  resultArea.replaceChildren();
  const name = document.createElement('div');
  name.className = 'result-name';
  name.textContent = restaurant.name;
  resultArea.append(name);
  if (restaurant.address) {
    const address = document.createElement('div');
    address.className = 'result-address';
    address.textContent = restaurant.address;
    resultArea.append(address);
  }
  if (state.location && Number.isFinite(restaurant.latitude) && Number.isFinite(restaurant.longitude)) {
    const distance = document.createElement('div');
    distance.className = 'result-distance';
    distance.textContent = formatDistance(distanceBetweenMeters(state.location, restaurant));
    resultArea.append(distance);
  }
  if (Number.isFinite(restaurant.latitude) && Number.isFinite(restaurant.longitude)) {
    const mapLink = document.createElement('a');
    mapLink.className = 'result-map-link';
    mapLink.href = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(restaurant.latitude)}&mlon=${encodeURIComponent(restaurant.longitude)}#map=18/${encodeURIComponent(restaurant.latitude)}/${encodeURIComponent(restaurant.longitude)}`;
    mapLink.target = '_blank';
    mapLink.rel = 'noopener noreferrer';
    mapLink.textContent = 'VIEW ON OPENSTREETMAP ↗';
    resultArea.append(mapLink);
  }
  resultMeta.textContent = chance === undefined ? '' : `SELECTION PROBABILITY · ${formatNumber(chance * 100)}%`;
  decisionFootnote.textContent = 'A decision has been made. Please direct all complaints to probability.';
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) return;
  const duplicate = state.restaurants.some((r) => r.name.localeCompare(name, undefined, { sensitivity: 'accent' }) === 0);
  if (duplicate) {
    validation.textContent = 'That restaurant is already in your pool.';
    nameInput.focus();
    return;
  }
  state.restaurants.push(createRestaurant(name));
  state.resultId = null;
  nameInput.value = '';
  persist();
  render();
  nameInput.focus();
});

document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => {
    if (state.mode === button.dataset.mode) return;
    state.mode = button.dataset.mode;
    state.resultId = null;
    persist();
    render();
  });
});

randomizeButton.addEventListener('click', () => {
  const probability = getProbabilityState(state.restaurants, state.mode);
  if (!probability.valid) {
    validation.textContent = probability.reason;
    return;
  }
  const normalized = state.restaurants.map((restaurant) => ({
    ...restaurant,
    weight: probability.probabilities.get(restaurant.id) ?? 0
  }));
  const selected = weightedRandom(normalized);
  state.resultId = selected.id;
  showResult(selected.id);
});


importButton.addEventListener('click', async () => {
  if (!state.location || importButton.dataset.busy === 'true') return;
  importButton.dataset.busy = 'true';
  importButton.disabled = true;
  importButton.textContent = 'SEARCHING…';
  importMessage.textContent = 'Contacting OpenStreetMap data services. This may take a moment.';
  try {
    const result = await importNearbyRestaurants(state.location, state.radius);
    const merged = mergeImportedRestaurants(result.restaurants, state.restaurants);
    state.restaurants = merged.restaurants;
    state.resultId = null;
    persist();
    render();
    const skippedText = result.skipped ? ` ${result.skipped} incomplete entr${result.skipped === 1 ? 'y was' : 'ies were'} skipped.` : '';
    if (result.restaurants.length === 0) {
      importMessage.textContent = `No named restaurants with usable coordinates were found in this area.${skippedText}`;
    } else {
      importMessage.textContent = `${merged.added} added · ${merged.duplicates} duplicate${merged.duplicates === 1 ? '' : 's'} skipped.${skippedText}`;
    }
  } catch (error) {
    importMessage.textContent = `${error.message} You can still add restaurants manually.`;
  } finally {
    delete importButton.dataset.busy;
    importButton.textContent = 'IMPORT NEARBY RESTAURANTS ↗';
    importButton.disabled = !state.location;
  }
});


importButton.disabled = !state.location;
if (state.location) importMessage.textContent = `Ready to search within ${(state.radius / 1000).toFixed(1)} km.`;
render();
