# Restaurant Randomizer — Stage 1

A lightweight, client-side restaurant decision tool. This increment implements the core manual-entry and probability workflow; it deliberately has no map, GPS, geocoding, or OSM dependency yet.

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

- Add and remove manual restaurant entries.
- Include or exclude entries from the randomization pool.
- Configure relative weights or explicit percentages.
- Weight mode derives probabilities from the included restaurants' weights.
- Percentage mode requires included entries to total 100%; excluded entries retain their configured values and are not silently redistributed.
- Weighted selection uses cumulative weights and `Math.random()`.
- State persists in browser `localStorage`.
- No pop-ups or modal result dialogs.

## Test the probability engine

Requires Node.js 18+:

```bash
node --experimental-default-type=module --test tests/*.test.js
```

## Planned next stages

- Stage 2: location search, map selection, GPS, and search radius.
- Stage 3: OpenStreetMap / Overpass restaurant import and conservative duplicate detection.
- Stage 4: humorous product-key screen and final polish.

The Stage 1 application is usable without any of those external services.
