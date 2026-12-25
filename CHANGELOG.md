# Changelog

All notable changes to `@moreflow/tracking` are documented in this file.

## Unreleased

## 0.4.0

- **Breaking — requires the next minor release:** the minimum Node.js version is 22.12. Node.js 18 and 20 no longer receive security fixes. Browser support is unchanged (moreflow-d28s0o.2).
- The package also loads through `require()`, so CommonJS projects can use it without a dynamic import (moreflow-d28s0o.2).
- Fix: the repository, issue and README links on npm open this package's own repository instead of a missing page (moreflow-d28s0o.1).

## 0.3.3

- Share browser acquisition capture helpers across public SDKs and bundle private shared helpers without runtime internal dependencies (moreflow-jd3ixy.5).

## 0.3.2

- Docs: the script-tag snippet loads the browser build from `https://api.moreflow.io/public/sdk/tracking/browser.js` instead of jsDelivr, so site visitors contact no public CDN (moreflow-g273wy).
- Docs: README links point to the developer docs pages (for example `docs.moreflow.io/api/sdks`) instead of the retired one-page `docs.moreflow.io/#…` anchors (moreflow-rgpflh).

## 0.3.1

- Fix: attribution stored by an earlier version is no longer dropped after upgrading to 0.3.0. A stored touch without a capture time (written by 0.1.x and carried forward by 0.2.x) was treated as expired and deleted on the next visit; it is now kept, and its `ttlDays` clock starts at the capture that first reads it. Setting `ttlDays: 0` to keep such records is no longer needed.
- Fix: with `persistence: 'local'` (the default since 0.3.0) and nothing in `localStorage` yet, a capture reads the record an earlier version kept in `sessionStorage` (the default before 0.3.0) and stores it in `localStorage`, so a visitor with a tab open across the upgrade keeps their campaign and ad click ids. An explicit `storage` option is never combined with `sessionStorage`.

## 0.3.0

- Capture OpenAI Ads' (ChatGPT Ads) click reference `oppref` from the landing URL like the other ad click ids: it is a tracking key, kept in each touch (`AcquisitionTouchpoint.oppref`) and in the sanitized landing `page_url`.
- The landing `page_url` (and each touch's `landingPage`) keeps only UTM parameters and the ad click ids `gclid`, `gbraid`, `wbraid`, `fbclid`, `ttclid` and `msclkid`; other query parameters, credentials and the fragment are dropped before it is stored or returned, because they can carry personal data. A full URL stored by an older version is cleaned on the next capture. Add `sanitizeAttributionPageUrl(url)`, the same sanitizer the moreflow platform uses for stored page URLs.
- **Breaking — requires the next minor release:** captures keep acquisition across visits by default and credit the latest campaign. The defaults change from `persistence: 'session'`, `model: 'first-touch'` and no TTL to `persistence: 'local'`, `model: 'last-touch'` and `ttlDays: 90`, so a conversion in a later visit still carries the ad click id of an earlier visit, and touches older than 90 days are dropped when read. A record stored without a capture time now counts as expired unless `ttlDays: 0`. To keep the previous behaviour, call `configureAcquisitionTracking({ persistence: 'session', model: 'first-touch', ttlDays: 0 })` once at startup. `@moreflow/forms`, `@moreflow/meetings` and `@moreflow/chatbots` use these defaults for their consented capture once they depend on this release.
- Every capture keeps both the first and the last touch under `moreflow:acquisition:v1` (`first_touch`, `last_touch`, each with its `captured_at`); the top-level keys still hold the touch the `model` credits, so older copies of the package keep reading them. A record from an older version is read as both touches. Reloading the same campaign URL no longer restarts the last touch.
- Add `captureAcquisitionTouches(options)`, returning `{ tracking, firstTouch, lastTouch }`, the `AcquisitionTouch` and `AcquisitionTouches` types, `acquisitionTouchpoint(touch)` to map a touch to moreflow's attribution snapshot shape (`AcquisitionTouchpoint`), and `defaultAcquisitionTrackingTtlDays`.
- `captureAcquisitionTracking` also reads TikTok's `_ttp` cookie into `ttp`. Like Meta's `_fbp`, it follows the current browser and wins over a `ttp` URL parameter or stored value.
- **Breaking — requires the next minor release:** `@moreflow/forms`, `@moreflow/meetings` and `@moreflow/chatbots` now send the UTM parameters and ad click ids of the current page URL without consent, where they sent nothing before, with no cookie or storage access. Their next minor releases depend on this release.

## 0.2.0

- Next minor browser distribution: add the self-contained `dist/browser.js` IIFE (`window.MoreflowTracking`), `@moreflow/tracking/browser` export, and unpkg/jsDelivr entries.
- **Breaking — requires the next minor release (companion SDK migration):** the forms, chatbots, and meetings capture override is consistently named `trackingCapture`, accepting capture options or a callback behind `acquisitionTracking`. Replace their former `trackingOptions`, chatbot `metadataCapture`, and forms session/submission `tracking` options; direct `captureAcquisitionTracking(options)` keeps its API.

- Document the common request-SDK error table and cross-package `isMoreflowError` guard. Tracking itself continues to degrade to memory when storage is blocked and has no SDK error class.

- Fix: repeated captures no longer overwrite the landing `page_url` and `referrer`. Previously each call replaced them (and any UTM parameter or click id in the current URL), so a site that captures on every route change reported its last page instead of the landing page.
- Add `model: 'first-touch' | 'last-touch'`. `'first-touch'` (default) keeps the first visit; `'last-touch'` replaces the stored visit as a whole when a URL carries campaign parameters and keeps it otherwise. `fbp`, `fbc` and `user_agent` follow the current browser in both models.
- Add `persistence: 'session' | 'local'` (default `'session'`) and `ttlDays`. The stored record carries its capture time as `captured_at`; a record without one counts as expired once `ttlDays` is set.
- Add `configureAcquisitionTracking({ persistence, model, ttlDays, persistenceKey })`: page-wide settings for every later capture, including the ones `@moreflow/forms`, `@moreflow/meetings` and `@moreflow/chatbots` make with `acquisitionTracking: true`, and shared by every copy of the package on the page. Per-call options win. Export the `AcquisitionTrackingConfig`, `AcquisitionTrackingModel` and `AcquisitionTrackingPersistence` types.
- Fix: without `window` (server rendering) nothing is shared between calls. Previously the default storage and the blocked-storage fallback were one module-wide memory store, so values captured for one request appeared in later requests for other visitors. `resolveStorage(storage, persistence?)` returns call-scoped memory there.
- `clearAcquisitionTracking()` without `storage` clears the key in both `sessionStorage` and `localStorage`.
- Add `clearAcquisitionTracking({ storage?, persistenceKey? })` to remove the persisted values, for example when a visitor withdraws consent, and export the default key as `acquisitionTrackingStorageKey`.
- Document that `captureAcquisitionTracking` reads Meta's `_fbp`/`_fbc` cookies and writes `sessionStorage`, so it needs the visitor's consent in the EU, and add a stored-data table to the README.
- Correct the 0.1.0 entry: captured values are kept in `sessionStorage`, which lasts only for one tab on one origin, not across tabs or visits.

## 0.1.1

- Documentation-only release: remove internal maintainer release instructions from the README shown on the npm package page; no code changes.

## 0.1.0

- Initial release, extracted from `@moreflow/forms` so every moreflow embed package shares one acquisition-tracking implementation.
- `captureAcquisitionTracking` captures utm parameters, ad click ids (`gclid`/`gbraid`/`wbraid`, `fbclid`/`fbp`/`fbc`, `ttclid`/`ttp`), page url, referrer, and user agent, persisted under `moreflow:acquisition:v1` in `sessionStorage`, so later pages in the same tab and on the same origin see them (not other tabs or later visits).
- Canonical `AcquisitionTracking` shape plus the `trackingKeys` list and `TrackingKey` type.
- Storage utilities: `StorageLike`, `createMemoryStorage`, `guardStorage`, and `resolveStorage` with a session-lived memory fallback when browser storage throws or is blocked.
