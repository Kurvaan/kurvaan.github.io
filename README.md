# Restaurant Randomizer — Stage 4

A lightweight, client-side restaurant decision tool. Stage 4 completes the classroom MVP with the humorous product-key screen and final usability refinements. It preserves the Stage 1 probability workflow, Stage 2 location manager, and Stage 3 OpenStreetMap import.

## Run locally

Because the app uses JavaScript ES modules, serve the folder over HTTP rather than opening `index.html` directly. For example:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Deploy to GitHub Pages

1. Push the contents of this folder to a GitHub repository.
2. In repository Settings → Pages, select the deployment branch and root folder.
3. Open the published Pages URL. No build step is required.

## Current behavior

- Show a humorous product-key screen before the application. The key is intentionally visible in tiny text; this is not real payment or secure authentication. Unlock state is remembered locally.
- Add and remove manual restaurant entries.
- Include or exclude entries from the randomization pool.
- Configure relative weights or explicit percentages.
- Weight mode derives probabilities from the included restaurants' weights.
- Percentage mode requires included entries to total 100%; excluded entries retain their configured values and are not silently redistributed.
- Weighted selection uses cumulative weights and `Math.random()`.
- State persists in browser `localStorage`, including imported OSM identity, coordinates, address, inclusion state, and weight.
- No pop-ups or modal result dialogs.
- Search for a reference location using the public Nominatim search endpoint (one explicit request per submission; no autocomplete).
- Select a reference point by clicking the Leaflet map.
- Request GPS only after the user presses the GPS button.
- Adjust the search radius from 100 m to 5 km.
- Import nearby `amenity=restaurant` and `amenity=fast_food` objects after an explicit button press.
- Normalize OSM nodes, ways, and relations to a common restaurant record. Ways and relations use Overpass center coordinates.
- Entries without a usable name or coordinate are skipped and counted.
- Exact OSM IDs are treated as duplicates. A matching normalized name within 25 m is treated as a likely duplicate; same-name restaurants farther apart are retained.
- Existing manual/imported records are preserved during import, including their probability settings. New imported entries start with weight 1 and are included by default.
- One alternate Overpass endpoint is attempted if the first endpoint fails. Repeated background queries are not performed.
- Manual restaurant entry and randomization remain available if geographical services fail.
- Restaurant result view shows available address, distance from the reference point, and an OpenStreetMap link.
- OpenStreetMap contributors are attributed for both map tiles and imported data.

## Test

Requires Node.js 18+:

```bash
node --experimental-default-type=module --test tests/*.test.js
```

The tests cover product-key validation, probability calculations, weighted random selection, Stage 2 state compatibility, OSM normalization, duplicate handling, bounded endpoint fallback, and imported-record persistence. Network integration tests use mocked responses; live Overpass availability depends on the public service.

## Stage 4 notes

The product key is a deliberately trivial client-side classroom joke. It must not be used to protect paid content or sensitive functionality. The unlock flag is stored in localStorage; clearing site data resets the gate.

## External service notes

- Restaurant data is provided by OpenStreetMap contributors under the Open Database License (ODbL). Attribution is displayed in the interface.
- Overpass instances are shared public services, not guaranteed production services. Queries are made only after an explicit import action, are bounded by the selected radius, and use a server-side query timeout. At most one alternate endpoint is attempted.
- The map uses the standard OpenStreetMap raster tile endpoint. Tile availability is best-effort and subject to its usage policy.
- Address search uses the public Nominatim service only after an explicit user submission. There is no autocomplete or background geocoding.
- Browser geolocation generally requires HTTPS (GitHub Pages provides HTTPS) and explicit user permission.
- If any location or import service is unavailable, the manual restaurant pool and randomizer remain usable.

Review current service policies before public deployment:
- <https://operations.osmfoundation.org/policies/tiles/>
- <https://operations.osmfoundation.org/policies/nominatim/>
- <https://wiki.openstreetmap.org/wiki/Overpass_API>
