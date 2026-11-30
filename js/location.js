const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

export function initializeLocationManager({ initialLocation, initialRadius, onChange }) {
  const $ = (selector) => document.querySelector(selector);
  const form = $('#location-search-form');
  const query = $('#location-query');
  const gpsButton = $('#gps-button');
  const clearButton = $('#clear-location-button');
  const radiusInput = $('#search-radius');
  const radiusValue = $('#radius-value');
  const status = $('#location-status');
  const message = $('#location-message');
  const mapElement = $('#location-map');

  let location = initialLocation ? { ...initialLocation } : null;
  let radius = Number.isFinite(initialRadius) ? initialRadius : 1000;
  let marker = null;
  let circle = null;
  let map = null;
  let lastGeocodingRequestAt = 0;

  radiusInput.value = String(radius);
  updateRadiusLabel();

  function updateRadiusLabel() {
    radiusValue.textContent = `${(radius / 1000).toFixed(1)} km`;
  }

  function notify() {
    onChange({ location: location ? { ...location } : null, radius });
  }

  function updateMap() {
    if (!map || !location) return;
    const point = [location.latitude, location.longitude];
    if (!marker) marker = L.marker(point).addTo(map);
    else marker.setLatLng(point);
    if (!circle) circle = L.circle(point, { radius, color: '#6f7d4a', fillColor: '#d5fa67', fillOpacity: 0.12, weight: 1.5 }).addTo(map);
    else circle.setLatLng(point).setRadius(radius);
    map.setView(point, Math.max(map.getZoom(), 14));
  }

  function setLocation(latitude, longitude, label, sourceMessage) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      message.textContent = 'That location returned invalid coordinates. Please try another point.';
      return;
    }
    location = { latitude, longitude, label: label || 'Selected location' };
    status.textContent = location.label.length > 24 ? `${location.label.slice(0, 21)}…` : location.label;
    message.textContent = sourceMessage || `${location.label} · ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    updateMap();
    notify();
  }

  if (window.L) {
    map = L.map(mapElement, { scrollWheelZoom: false }).setView([15, 0], 2);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      minZoom: 1,
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>'
    }).addTo(map);
    map.on('click', (event) => setLocation(event.latlng.lat, event.latlng.lng, 'Map point', 'Reference point selected from the map.'));
    if (location) {
      updateMap();
      status.textContent = location.label;
      message.textContent = `${location.label} · ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`;
    }
    setTimeout(() => map.invalidateSize(), 0);
  } else {
    mapElement.classList.add('map-unavailable');
    mapElement.textContent = 'The map library could not be loaded. Location search and GPS may still work.';
    message.textContent = 'Map unavailable. You can still search for an address or use GPS.';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const searchText = query.value.trim();
    if (!searchText) {
      message.textContent = 'Enter a place or address to search.';
      return;
    }
    const elapsed = Date.now() - lastGeocodingRequestAt;
    if (elapsed < 1000) {
      message.textContent = 'Please wait a moment before searching again.';
      return;
    }
    lastGeocodingRequestAt = Date.now();
    message.textContent = 'Searching…';
    const searchButton = form.querySelector('button[type="submit"]');
    searchButton.disabled = true;
    try {
      const params = new URLSearchParams({ q: searchText, format: 'jsonv2', limit: '1' });
      const response = await fetch(`${NOMINATIM_URL}?${params.toString()}`, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Geocoding service returned ${response.status}.`);
      const results = await response.json();
      if (!results.length) {
        message.textContent = 'No matching location found. Try a more specific address or select a point on the map.';
        return;
      }
      const result = results[0];
      setLocation(Number(result.lat), Number(result.lon), result.name || result.display_name || 'Search result', result.display_name || 'Location found.');
    } catch (error) {
      message.textContent = error.name === 'TypeError'
        ? 'Could not contact the location search service. Check your connection or select a point on the map.'
        : `Location search failed: ${error.message}`;
    } finally {
      searchButton.disabled = false;
    }
  });

  gpsButton.addEventListener('click', () => {
    if (!('geolocation' in navigator)) {
      message.textContent = 'Geolocation is not supported by this browser.';
      return;
    }
    gpsButton.disabled = true;
    message.textContent = 'Requesting your location…';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        gpsButton.disabled = false;
        setLocation(position.coords.latitude, position.coords.longitude, 'Current GPS location', 'Your current GPS location has been selected.');
      },
      (error) => {
        gpsButton.disabled = false;
        const reasons = {
          1: 'Location permission was denied. You can search for an address or select a map point instead.',
          2: 'Your location could not be determined. Try again or select a map point.',
          3: 'The location request timed out. Try again or select a map point.'
        };
        message.textContent = reasons[error.code] || 'Unable to obtain your location. Try another method.';
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });

  clearButton.addEventListener('click', () => {
    location = null;
    status.textContent = 'Not set';
    message.textContent = 'Location cleared. Search for a place, use GPS, or select a point on the map.';
    if (marker) { map.removeLayer(marker); marker = null; }
    if (circle) { map.removeLayer(circle); circle = null; }
    notify();
  });

  radiusInput.addEventListener('input', () => {
    radius = Number(radiusInput.value);
    updateRadiusLabel();
    if (circle) circle.setRadius(radius);
    notify();
  });

  return { getLocation: () => location ? { ...location } : null, getRadius: () => radius };
}
