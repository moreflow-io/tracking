export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}
/** The storage key `captureAcquisitionTracking` persists under by default. */
export declare const acquisitionTrackingStorageKey = "moreflow:acquisition:v1";
export declare function createMemoryStorage(): StorageLike;
/** Guard browser storage because embedded third-party contexts can deny it. */
export declare function guardStorage(primary: StorageLike): StorageLike;
/** Where `captureAcquisitionTracking` keeps values when no `storage` is passed. */
export type AcquisitionTrackingPersistence = 'session' | 'local';
/**
 * Resolve storage once at a browser-facing package boundary. Without `storage`
 * it uses `sessionStorage` (or `localStorage` for `'local'`) in a browser, and
 * a fresh, call-scoped memory storage where there is no `window`.
 */
export declare function resolveStorage(storage: StorageLike | undefined, persistence?: AcquisitionTrackingPersistence | undefined): StorageLike;
export declare const trackingKeys: readonly ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_campaignid', 'mf_link', 'mf_ecid', 'gad_campaignid', 'gclid', 'gbraid', 'wbraid', 'gad_source', 'fbclid', 'fbp', 'fbc', 'ttclid', 'ttp', 'oppref', 'page_url', 'referrer', 'user_agent'];
export type TrackingKey = (typeof trackingKeys)[number];
/**
 * The landing `page_url` sanitizer is the canonical attribution one: only the UTM and page-URL click
 * ids in the shared attribution vocabulary survive.
 */
export { sanitizeAttributionPageUrl } from './_internal/attribution.js';
export type AcquisitionTracking = Partial<Record<TrackingKey, string>>;
/**
 * Which stored visit `captureAcquisitionTracking` returns. Every capture keeps
 * both the first and the last touch; the model only picks the one it returns.
 *
 * - `'last-touch'` (default): the latest visit whose URL carried campaign
 *   parameters (any UTM parameter or ad click id), or the first visit when none
 *   did. A page view with new campaign parameters replaces it as a whole; page
 *   views without them, such as client-side route changes, keep it.
 * - `'first-touch'`: the first visit. Later captures never replace its campaign
 *   parameters, landing `page_url`, or `referrer`.
 *
 * In both models the browser identifiers `fbp`, `fbc`, `ttp` (from the `_ttp`
 * cookie) and `user_agent` follow the current browser.
 */
export type AcquisitionTrackingModel = 'first-touch' | 'last-touch';
/** How long a stored touch counts, unless `ttlDays` says otherwise. */
export declare const defaultAcquisitionTrackingTtlDays = 90;
/** Settings `configureAcquisitionTracking` applies to every later capture. */
export interface AcquisitionTrackingConfig {
    /** `'local'` (default) keeps values across visits; `'session'` keeps them for the tab only. */
    persistence?: AcquisitionTrackingPersistence | undefined;
    model?: AcquisitionTrackingModel | undefined;
    /**
     * Drop stored touches older than this many days (default 90). `0` keeps them
     * as long as the storage does.
     */
    ttlDays?: number | undefined;
    persistenceKey?: string | undefined;
}
export interface TrackingCaptureOptions extends AcquisitionTrackingConfig {
    location?: {
        href?: string;
        search?: string;
    } | undefined;
    cookie?: string | undefined;
    referrer?: string | undefined;
    userAgent?: string | undefined;
    now?: number | undefined;
    /** Replaces the storage `persistence` selects. */
    storage?: StorageLike | undefined;
}
/** One visit: what brought the visitor, and when. */
export interface AcquisitionTouch {
    /** The visit's UTM parameters, ad click ids, landing `page_url` and `referrer`. */
    readonly tracking: AcquisitionTracking;
    /** Capture time in milliseconds since the epoch; `undefined` only for a record stored without one. */
    readonly capturedAt: number | undefined;
}
/** Everything one capture knows about how the visitor arrived. */
export interface AcquisitionTouches {
    /** What `captureAcquisitionTracking` returns: the touch the `model` credits plus the browser identifiers. */
    readonly tracking: AcquisitionTracking;
    /** The earliest visit still within `ttlDays`. */
    readonly firstTouch: AcquisitionTouch | undefined;
    /** The latest visit with campaign parameters, or the first visit when none had any. */
    readonly lastTouch: AcquisitionTouch | undefined;
}
/**
 * Set the persistence, model, TTL and key every later capture uses, including
 * the ones `@moreflow/forms`, `@moreflow/meetings` and `@moreflow/chatbots`
 * make with `acquisitionTracking: true`. Call it once at startup; each call
 * replaces the previous settings, and options passed to a single capture still
 * win. It stores no visitor data and captures nothing by itself.
 */
export declare function configureAcquisitionTracking(config?: AcquisitionTrackingConfig): void;
type PageOptions = Pick<TrackingCaptureOptions, 'location' | 'cookie' | 'referrer' | 'userAgent' | 'now'>;
/** Current page only, without reading or writing acquisition history. Legacy forms send the original URL and raw cookies. */
export declare function capturePageTracking(options?: PageOptions): AcquisitionTracking;
export declare function persistedTrackingId(storage: StorageLike, key: string, create: () => string): string;
/**
 * Capture the current page view and return the first touch, the last touch and
 * the values `captureAcquisitionTracking` returns. Each capture keeps both
 * touches in storage: the first visit stays the first touch until it is older
 * than `ttlDays`; a page view whose URL carries new campaign parameters (any UTM
 * parameter or ad click id) becomes the last touch. Expired touches are dropped
 * when read. Options left out fall back to `configureAcquisitionTracking`.
 *
 * Without `window` (server rendering) nothing is persisted between calls, so
 * one request's values never reach another.
 *
 * It reads Meta's `_fbp`/`_fbc` and TikTok's `_ttp` cookies and writes browser
 * storage, which in the EU needs the visitor's consent: call it only after the
 * visitor agreed.
 */
export declare function captureAcquisitionTouches(captureOptions?: TrackingCaptureOptions): AcquisitionTouches;
/**
 * Capture and persist browser attribution without making network requests,
 * and return the touch the `model` credits plus the browser identifiers.
 * Explicit values take precedence over browser globals to keep callers testable.
 * Safe to call on every route change: the stored touches only change as
 * `captureAcquisitionTouches` describes. Options left out fall back to
 * `configureAcquisitionTracking`.
 *
 * Without `window` (server rendering) nothing is persisted between calls, so
 * one request's values never reach another.
 *
 * It reads Meta's `_fbp`/`_fbc` and TikTok's `_ttp` cookies and writes browser
 * storage, which in the EU needs the visitor's consent: call it only after the
 * visitor agreed.
 */
export declare function captureAcquisitionTracking(captureOptions?: TrackingCaptureOptions): AcquisitionTracking;
/**
 * One touch in the attribution snapshot shape moreflow's booking and chatbot
 * operations accept (`attribution.firstTouch` / `attribution.lastTouch`).
 */
export interface AcquisitionTouchpoint {
    source?: string | undefined;
    medium?: string | undefined;
    campaign?: string | undefined;
    term?: string | undefined;
    content?: string | undefined;
    campaignId?: string | undefined;
    gclid?: string | undefined;
    gbraid?: string | undefined;
    wbraid?: string | undefined;
    fbclid?: string | undefined;
    ttclid?: string | undefined;
    /** OpenAI Ads (ChatGPT Ads) click reference. */
    oppref?: string | undefined;
    landingPage?: string | undefined;
    referrer?: string | undefined;
    /** ISO 8601 capture time. */
    timestamp: string;
}
/**
 * Map a touch to the attribution snapshot shape. `campaignId` is the tagged
 * `utm_campaignid`, or Google's auto-tagged `gad_campaignid` without one.
 */
export declare function acquisitionTouchpoint(touch: AcquisitionTouch, now?: number): AcquisitionTouchpoint;
/**
 * Remove the persisted acquisition values, for example when a visitor withdraws
 * consent. Without `storage` it clears the key in both `sessionStorage` and
 * `localStorage`, and values captured into the page-lived memory fallback too.
 */
export declare function clearAcquisitionTracking(clearOptions?: Pick<TrackingCaptureOptions, 'storage' | 'persistenceKey'>): void;
