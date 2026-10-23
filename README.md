# Photo Library

An Angular photo library with a paginated photostream, persistent favorites and individual photo pages. Select a photo in **Photos** to save it; select a photo in **Favorites** to open its details.

## Requirements

- Node.js **22.22.3+ (22.x)**, **24.15.0+ (24.x)**, or **26+**. `.nvmrc` pins the development version.
- npm 10 or later.
- Internet access to `picsum.photos` and its image CDN for live photos.

Angular 22.2.3, Material/CDK 22.2.4, TypeScript 6.0.3 and the test tools are pinned in `package.json` and `package-lock.json`. The lockfile makes dependency installation reproducible.

## Run

```sh
npm ci
npm start
```

Open http://localhost:4200. Routes: `/`, `/favorites`, `/photos/:id`.

## Verify

```sh
npm test                 # Vitest unit and routed integration tests; exits after the run
npm run lint
npm run format:check
npm run build            # production output: dist/photo-library/browser
npx playwright install chromium
npm run test:e2e         # isolated desktop, phone and tablet browser tests
```

`npm run check` runs all checks. Browser tests start and stop their own development server, use one worker and intercept remote photos; they do not depend on Picsum uptime. Set `PORT` if the default test port 4397 is occupied. Linux may require `npx playwright install --with-deps chromium` during CI image setup.

For focused feedback:

```sh
npx ng test --watch=false --include=src/app/core/favorites.service.spec.ts
```

## Design

- Standalone, lazy-loaded route components with OnPush change detection and SCSS.
- Angular Material buttons, ripple and progress spinner, with semantic links/buttons for keyboard access.
- Signals expose view state. RxJS owns asynchronous request composition and cancellation.
- Stable Picsum IDs identify photos. Pages are shuffled internally; metadata remains sequentially paginated so entries are not skipped.
- A custom IntersectionObserver sentinel loads the next page. A keyboard-accessible **Load more photos** button provides the same action.
- Favorites are stored as validated, versioned metadata in localStorage. Storage failure leaves the session usable and displays a warning.

See [architecture](docs/ARCHITECTURE.md) and [acceptance checklist](docs/ACCEPTANCE-CHECKLIST.md).

## Deployment and limits

Deploy only `dist/photo-library/browser` to a static host. Configure an SPA fallback to `index.html` for `/favorites` and `/photos/*`; otherwise a direct URL refresh can return a server 404. No application backend or secrets are required. Keep HTTPS enabled. Image and API requests require external network access; saved metadata does not cache the image bytes for offline use.

Picsum is a finite catalogue. The app stops on an empty page rather than recycling duplicate photos forever. Randomness is within each page, not a uniform sample of the full catalogue. The loaded grid grows with the number of photos; virtualization would be a separate scalability change. Returning to Photos starts a fresh stream; favorites survive navigation and reloads. Simultaneous tabs use independent in-memory state and last-write-wins storage; cross-tab merging is not implemented.

The submitted source is assessment-confidential. Keep the supplied `IMPORTANT` and `devskiller.marker` files and use the assessment repository for delivery. Study notes and third-party research are deliberately outside this repository.
