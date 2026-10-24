# Architecture

## Responsibilities

| Location                    | Responsibility                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `core/photo.ts`             | Framework-free photo type, runtime metadata validation and aspect-preserving image URLs                       |
| `core/photo-api.service.ts` | Typed boundary around untrusted Picsum responses, page shuffling, bounded HTTP requests and transient retries |
| `core/simulated-latency.ts` | Cancellable 200–300 ms delay, with injectable randomness for deterministic tests                              |
| `core/favorites.service.ts` | Application-wide favorites and validated localStorage persistence                                             |
| `features/photos`           | Page-scoped stream with a random start page, loading/error/end states and save actions                        |
| `features/favorites`        | Saved collection with links to details; no pagination                                                         |
| `features/photo-details`    | Route parameter resolution, stale-request cancellation and removal                                            |
| `shared`                    | Presentational photo cards/grid/images, header, loader and observer directive                                 |

The root shell owns the header and main landmark. Route components are lazy-loaded. No global state library, generic repository abstraction or custom design system is needed for these three views.

## Data flow

```mermaid
flowchart TD
  Sentinel[IntersectionObserver or Load more] --> Feed[Page-scoped PhotoFeed]
  Feed --> Latency[RxJS timer]
  Latency --> API[HttpClient / Picsum]
  API --> Validate[Validate and shuffle page]
  Validate --> Feed
  Feed --> Grid[Read-only signal / PhotoGrid]
  Grid --> Save[Add favorite]
  Save --> Favorites[Root FavoritesService]
  Favorites --> Storage[Versioned localStorage]
  Favorites --> Saved[Favorite grid]
  Saved --> Details[Route photo ID / details]
  Details --> Remove[Remove and navigate to Favorites]
  Remove --> Favorites
```

## State and asynchronous work

Favorites live for the application lifetime. The feed is scoped to PhotosPage so leaving it destroys its pending work. Signals are read-only outside their owner; computed values such as saved IDs are derived, not mirrored with effects.

The feed starts at a random page among the first 80, wraps to page 1 after the first empty page and ends before the start page repeats. It treats scroll events as load requests, permits only one request in flight and advances the page after a successful response. It deduplicates by ID across the accumulated stream and inside each page. A failed page is retried explicitly at the same page number. An empty response after the wrap means end of catalogue, while a non-empty page containing duplicates must not accidentally end it.

The observer is a trigger, not the owner of network state. It disconnects while loading, when disabled and on destruction. Re-enabling observation after rendering makes an underfilled viewport trigger again without requiring the user to scroll. Without IntersectionObserver, the explicit button remains available.

The API delay runs before HTTP and is separate from network time. Unsubscribing cancels both a pending timer and an active HttpClient request. HTTP work has a 15-second timeout. Network errors, timeouts, 429 and 5xx responses are retried twice (after 1 s and 2 s) before the error state; 404 and invalid metadata fail at once. A rejected response remains an error instead of being disguised as an empty catalogue. Fisher–Yates shuffling changes only ordering within one page.

Details use `switchMap` over distinct route IDs and retry events. Saved metadata resolves immediately; otherwise the service fetches `/id/:id/info`. A changed route cancels the earlier subscription, preventing stale responses from replacing the new view. HTTP 404 and malformed IDs have a not-found state; network failure has an explicit retry state. Removing a favorite updates the shared state and returns to Favorites.

## Persistence boundary

The storage token permits a small in-memory test adapter and handles denied localStorage access. The payload has a version and a photo array. Parsing checks structure and each record, filters invalid records and duplicate IDs, and reconstructs only the domain fields. Broken JSON produces a visible warning. Reads do not overwrite the stored payload; an explicit add/remove writes the current collection. A failed write preserves the in-memory selection and warns that it is session-only.

Only metadata is stored. URLs are derived from validated numeric IDs; untrusted URLs from JSON do not become image sources. There is no backend. Favorites are local to the browser origin and profile.

## UI decisions

The reference layout has two centered navigation controls, a three-column list and one large detail image with a centered remove action. The implementation retains this structure, uses two columns on tablets and one on narrow phones, and adds small captions and state messages. The header is sticky and stays in the root shell. The Favorites navigation remains highlighted on detail pages.

Cards use native buttons to save and native links to navigate; a saved card is named "saved to favorites" rather than exposing a toggle state it does not have. Header links have an explicit focus ring because Material buttons remove the browser outline. Image placeholders reserve geometry, images load lazily in the grid, `track photo.id` retains DOM identity, and details preserve the image aspect ratio. Broken image delivery leaves an accessible placeholder without destroying saved metadata. The application uses a Material theme and real Material controls.

## Deliberate trade-offs

- A random start page plus per-page shuffling is reproducible in tests (injected random source) and does not skip catalogue entries; it is not global random sampling.
- The finite API ends cleanly. Infinite scrolling describes the interaction, not an unlimited source.
- PhotosPage resets on navigation; maintaining/restoring a large stream and scroll position would require a longer-lived cache.
- localStorage is synchronous and finite. It is sufficient for metadata here, not large binary images or concurrent collaborative state.
- The app is client-rendered. Static hosting needs an SPA fallback; SSR is unnecessary for this private interactive exercise.
- API availability and image delivery are separate: metadata success cannot guarantee CDN success.
