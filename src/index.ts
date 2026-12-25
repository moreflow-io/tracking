import { ATTRIBUTION_SDK_URL_KEYS, sanitizeAttributionPageUrl } from '@moreflow/sdk-internal/attribution';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The storage key `captureAcquisitionTracking` persists under by default. */
export const acquisitionTrackingStorageKey = 'moreflow:acquisition:v1';

export function createMemoryStorage(): StorageLike {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

// One page-lived fallback shared by every helper call in a browser, so values
// diverted away from a failing storage stay visible to later calls on the page.
// Never used without `window`: on a server one module instance serves many
// visitors, and a shared fallback would leak one request's values into the next.
const sharedMemoryFallback = createMemoryStorage();

function hasWindow(): boolean {
  return typeof globalThis.window !== 'undefined';
}

function memoryFallback(): StorageLike {
  return hasWindow() ? sharedMemoryFallback : createMemoryStorage();
}

/** Guard browser storage because embedded third-party contexts can deny it. */
export function guardStorage(primary: StorageLike): StorageLike {
  const fallback = memoryFallback();
  return {
    getItem: (key) => {
      try {
        return primary.getItem(key) ?? fallback.getItem(key);
      } catch {
        return fallback.getItem(key);
      }
    },
    setItem: (key, value) => {
      try {
        primary.setItem(key, value);
      } catch {
        fallback.setItem(key, value);
        return;
      }
      fallback.removeItem(key);
    },
    removeItem: (key) => {
      try {
        primary.removeItem(key);
      } catch {
        // The diverted copy below is removed either way.
      }
      fallback.removeItem(key);
    },
  };
}

/** Where `captureAcquisitionTracking` keeps values when no `storage` is passed. */
export type AcquisitionTrackingPersistence = 'session' | 'local';

function createDefaultStorage(persistence: AcquisitionTrackingPersistence = 'session'): StorageLike {
  if (!hasWindow()) return createMemoryStorage();
  try {
    const browserStorage = persistence === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
    if (typeof browserStorage !== 'undefined') return guardStorage(browserStorage);
  } catch {
    // Access to browser storage can throw when third-party storage is blocked.
  }
  return sharedMemoryFallback;
}

/**
 * Resolve storage once at a browser-facing package boundary. Without `storage`
 * it uses `sessionStorage` (or `localStorage` for `'local'`) in a browser, and
 * a fresh, call-scoped memory storage where there is no `window`.
 */
export function resolveStorage(
  storage: StorageLike | undefined,
  persistence?: AcquisitionTrackingPersistence | undefined
): StorageLike {
  return storage ? guardStorage(storage) : createDefaultStorage(persistence);
}

export const trackingKeys = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_campaignid',
  'mf_link',
  'mf_ecid',
  'gad_campaignid',
  'gclid',
  'gbraid',
  'wbraid',
  'gad_source',
  'fbclid',
  'fbp',
  'fbc',
  'ttclid',
  'ttp',
  'oppref',
  'page_url',
  'referrer',
  'user_agent',
] as const;

export type TrackingKey = (typeof trackingKeys)[number];

/**
 * The landing `page_url` sanitizer is the canonical attribution one: only the UTM and page-URL click
 * ids in the shared attribution vocabulary survive.
 */
export { sanitizeAttributionPageUrl } from '@moreflow/sdk-internal/attribution';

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
export const defaultAcquisitionTrackingTtlDays = 90;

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
  location?: { href?: string; search?: string } | undefined;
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

// Kept on globalThis under a registered symbol, so every copy of this package
// on a page (the app's own, and the ones bundled into the forms, chatbots and
// meetings script-tag builds) reads the same settings. It holds settings only,
// never visitor values.
const configSymbol = Symbol.for('@moreflow/tracking/config');

function configuredDefaults(): AcquisitionTrackingConfig {
  const config: unknown = Reflect.get(globalThis, configSymbol);
  return config && typeof config === 'object' ? (config as AcquisitionTrackingConfig) : {};
}

/**
 * Set the persistence, model, TTL and key every later capture uses, including
 * the ones `@moreflow/forms`, `@moreflow/meetings` and `@moreflow/chatbots`
 * make with `acquisitionTracking: true`. Call it once at startup; each call
 * replaces the previous settings, and options passed to a single capture still
 * win. It stores no visitor data and captures nothing by itself.
 */
export function configureAcquisitionTracking(config: AcquisitionTrackingConfig = {}): void {
  Reflect.set(globalThis, configSymbol, Object.freeze({ ...config }));
}

function resolveCaptureOptions(options: TrackingCaptureOptions): TrackingCaptureOptions {
  const defaults = configuredDefaults();
  return {
    ...options,
    persistence: options.persistence ?? defaults.persistence ?? 'local',
    model: options.model ?? defaults.model ?? 'last-touch',
    ttlDays: options.ttlDays ?? defaults.ttlDays ?? defaultAcquisitionTrackingTtlDays,
    persistenceKey: options.persistenceKey ?? defaults.persistenceKey,
  };
}

function readCookie(cookie: string, name: string, decode: boolean): string | undefined {
  for (const pair of cookie.split(';')) {
    const separator = pair.indexOf('=');
    if (separator < 0 || pair.slice(0, separator).trim() !== name) continue;
    const value = pair.slice(separator + 1).trim();
    if (!decode) return value;
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}

const contextKeys = new Set<TrackingKey>(['page_url', 'referrer', 'user_agent']);
const cookieKeys = new Set<TrackingKey>(['fbp', 'fbc']);
/** Keys read from the landing URL: UTM parameters and ad click ids. */
const campaignKeys = trackingKeys.filter((key) => !contextKeys.has(key) && !cookieKeys.has(key));
/** Keys that describe the visit, as opposed to the browser. */
const touchKeys: readonly TrackingKey[] = [...campaignKeys, 'page_url', 'referrer'];
/** Keys that describe the browser and follow it across visits. */
const browserKeys: readonly TrackingKey[] = ['fbp', 'fbc', 'ttp', 'user_agent'];

const capturedAtKey = 'captured_at';
const firstTouchKey = 'first_touch';
const lastTouchKey = 'last_touch';
const dayMs = 86_400_000;

interface PersistedTracking {
  browser: AcquisitionTracking;
  first: AcquisitionTouch | undefined;
  last: AcquisitionTouch | undefined;
}

function pick(source: object, keys: readonly TrackingKey[]): AcquisitionTracking {
  const picked: AcquisitionTracking = {};
  for (const key of keys) {
    const value: unknown = Reflect.get(source, key);
    if (typeof value === 'string' && value.length > 0) picked[key] = value;
  }
  return picked;
}

function readTouch(value: unknown): AcquisitionTouch | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const tracking = pick(value, touchKeys);
  // A record stored by an older version may hold the full landing URL.
  const pageUrl = sanitizeAttributionPageUrl(tracking.page_url);
  if (pageUrl) tracking.page_url = pageUrl;
  else delete tracking.page_url;
  if (Object.keys(tracking).length === 0) return undefined;
  const capturedAt: unknown = Reflect.get(value, capturedAtKey);
  return {
    tracking,
    capturedAt: typeof capturedAt === 'number' && Number.isFinite(capturedAt) ? capturedAt : undefined,
  };
}

function readPersistedTracking(storage: StorageLike, key: string): PersistedTracking | undefined {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? 'null');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
    // A record written before first and last touch were kept holds one visit.
    const hasTouches = firstTouchKey in parsed || lastTouchKey in parsed;
    const legacy = hasTouches ? undefined : readTouch(parsed);
    return {
      browser: pick(parsed, browserKeys),
      first: hasTouches ? readTouch(Reflect.get(parsed, firstTouchKey)) : legacy,
      last: hasTouches ? readTouch(Reflect.get(parsed, lastTouchKey)) : legacy,
    };
  } catch {
    return undefined;
  }
}

/**
 * A touch stored before captures were stamped has no capture time. Its age is
 * unknown, so it is kept and its TTL starts now instead of dropping it.
 */
function stamped(touch: AcquisitionTouch | undefined, now: number): AcquisitionTouch | undefined {
  return touch && touch.capturedAt === undefined ? { ...touch, capturedAt: now } : touch;
}

function isExpired(touch: AcquisitionTouch, ttlDays: number | undefined, now: number): boolean {
  if (ttlDays === undefined || !Number.isFinite(ttlDays) || ttlDays <= 0) return false;
  return touch.capturedAt !== undefined && now - touch.capturedAt > ttlDays * dayMs;
}

/**
 * Versions before 0.3.0 kept values in `sessionStorage` by default. With
 * `persistence: 'local'` and nothing stored in `localStorage` yet, the record a tab still
 * holds is read instead of being lost. It stays in `sessionStorage` until the
 * tab closes, so blocked `localStorage` cannot strand it in page memory.
 */
function readPersistedOrSessionTracking(
  storage: StorageLike,
  options: TrackingCaptureOptions,
  key: string
): PersistedTracking | undefined {
  const stored = readPersistedTracking(storage, key);
  if (stored || options.storage || options.persistence !== 'local') return stored;
  const sessionStorage = resolveStorage(undefined, 'session');
  return sessionStorage === storage ? undefined : readPersistedTracking(sessionStorage, key);
}

function readCampaignParams(
  pageLocation: TrackingCaptureOptions['location'],
  mode: 'acquisition' | 'legacy-form'
): AcquisitionTracking {
  const legacyForm = mode === 'legacy-form';
  const params: AcquisitionTracking = {};
  try {
    const searchParams = new URL(
      pageLocation?.href ?? pageLocation?.search ?? '',
      legacyForm ? undefined : 'https://moreflow.invalid'
    ).searchParams;
    for (const trackingKey of legacyForm ? ATTRIBUTION_SDK_URL_KEYS : campaignKeys) {
      const raw = searchParams.get(trackingKey);
      const value = legacyForm ? raw?.trim() : raw;
      if (value) params[trackingKey] = value;
    }
  } catch {
    // A malformed location should not prevent a public embed from continuing.
  }
  return params;
}

function facebookClickCookie(fbclid: AcquisitionTracking['fbclid'], now: number) {
  return fbclid ? `fb.1.${now}.${fbclid}` : undefined;
}

type PageOptions = Pick<TrackingCaptureOptions, 'location' | 'cookie' | 'referrer' | 'userAgent' | 'now'>;

function readPage(options: PageOptions, mode: 'acquisition' | 'legacy-form') {
  const pageLocation = options.location ?? globalThis.location;
  const cookie = options.cookie ?? globalThis.document?.cookie ?? '';
  const decode = mode === 'acquisition';
  return {
    pageLocation,
    campaign: readCampaignParams(pageLocation, mode),
    referrer: options.referrer ?? globalThis.document?.referrer,
    userAgent: options.userAgent ?? globalThis.navigator?.userAgent,
    now: options.now ?? Date.now(),
    fbp: readCookie(cookie, '_fbp', decode),
    fbc: readCookie(cookie, '_fbc', decode),
    ttp: readCookie(cookie, '_ttp', decode),
  };
}

/** Current page only, without reading or writing acquisition history. Legacy forms send the original URL and raw cookies. */
export function capturePageTracking(options: PageOptions = {}): AcquisitionTracking {
  const { pageLocation, campaign, referrer, userAgent, now, fbp, fbc: cookie, ttp } = readPage(options, 'legacy-form');
  const href = pageLocation?.href;
  const fbc = cookie ?? facebookClickCookie(campaign.fbclid, now);
  return {
    ...campaign,
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
    ...(ttp ? { ttp } : {}),
    ...(href ? { page_url: href } : {}),
    ...(referrer ? { referrer } : {}),
    ...(userAgent ? { user_agent: userAgent } : {}),
  };
}

export function persistedTrackingId(storage: StorageLike, key: string, create: () => string): string {
  const existing = storage.getItem(key)?.trim();
  if (existing) return existing;
  const id = create();
  storage.setItem(key, id);
  return id;
}

function sameCampaign(touch: AcquisitionTouch, campaign: AcquisitionTracking): boolean {
  const stored = pick(touch.tracking, campaignKeys);
  const keys = Object.keys(stored) as TrackingKey[];
  return keys.length === Object.keys(campaign).length && keys.every((key) => stored[key] === campaign[key]);
}

function serializeTouch(touch: AcquisitionTouch): Record<string, string | number> {
  return {
    ...touch.tracking,
    ...(touch.capturedAt !== undefined ? { [capturedAtKey]: touch.capturedAt } : {}),
  };
}

function frozenTouch(touch: AcquisitionTouch | undefined): AcquisitionTouch | undefined {
  return touch && Object.keys(touch.tracking).length > 0
    ? Object.freeze({ tracking: Object.freeze({ ...touch.tracking }), capturedAt: touch.capturedAt })
    : undefined;
}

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
export function captureAcquisitionTouches(captureOptions: TrackingCaptureOptions = {}): AcquisitionTouches {
  const options = resolveCaptureOptions(captureOptions);
  const page = readPage(options, 'acquisition');
  const { pageLocation, campaign, referrer, userAgent, now } = page;
  const storage = resolveStorage(options.storage, options.persistence);
  const persistenceKey = options.persistenceKey ?? acquisitionTrackingStorageKey;

  const stored = readPersistedOrSessionTracking(storage, options, persistenceKey);
  const live = (touch: AcquisitionTouch | undefined) => {
    const current = stamped(touch, now);
    return current && !isExpired(current, options.ttlDays, now) ? current : undefined;
  };
  const storedLast = live(stored?.last);
  // The first touch is never younger than the last, so a live last touch
  // outlives an expired first touch and takes its place.
  const storedFirst = live(stored?.first) ?? storedLast;
  const pageUrl = sanitizeAttributionPageUrl(pageLocation?.href);
  const lastTouch: AcquisitionTouch =
    storedLast && (Object.keys(campaign).length === 0 || sameCampaign(storedLast, campaign))
      ? storedLast
      : {
          tracking: {
            ...campaign,
            ...(pageUrl ? { page_url: pageUrl } : {}),
            ...(referrer ? { referrer } : {}),
          },
          capturedAt: now,
        };
  const firstTouch = storedFirst ?? lastTouch;
  const credited = options.model === 'first-touch' ? firstTouch : lastTouch;
  const creditedIsNew = credited === lastTouch && lastTouch !== storedLast;

  // Browser identifiers of an expired record go with it.
  const previous = storedLast ? (stored?.browser ?? {}) : {};
  const fbclid = credited.tracking.fbclid;
  const derivedFbc = facebookClickCookie(fbclid, credited.capturedAt ?? now);
  const fbp = page.fbp ?? previous.fbp;
  // Meta's cookie wins; a new touch's click id beats one derived for an older visit.
  const fbc = page.fbc ?? (creditedIsNew ? derivedFbc : undefined) ?? previous.fbc ?? derivedFbc;
  // TikTok's `_ttp` cookie wins over a `ttp` URL parameter or stored value.
  const ttp = page.ttp ?? credited.tracking.ttp ?? previous.ttp;
  const currentUserAgent = userAgent || previous.user_agent;

  const tracking: AcquisitionTracking = {
    ...credited.tracking,
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
    ...(ttp ? { ttp } : {}),
    ...(currentUserAgent ? { user_agent: currentUserAgent } : {}),
  };
  // The top-level keys stay readable by copies of this package that predate
  // first and last touch.
  storage.setItem(
    persistenceKey,
    JSON.stringify({
      ...tracking,
      ...(credited.capturedAt !== undefined ? { [capturedAtKey]: credited.capturedAt } : {}),
      [firstTouchKey]: serializeTouch(firstTouch),
      [lastTouchKey]: serializeTouch(lastTouch),
    })
  );
  return Object.freeze({
    tracking: Object.freeze(tracking),
    firstTouch: frozenTouch(firstTouch),
    lastTouch: frozenTouch(lastTouch),
  });
}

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
export function captureAcquisitionTracking(captureOptions: TrackingCaptureOptions = {}): AcquisitionTracking {
  return captureAcquisitionTouches(captureOptions).tracking;
}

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
export function acquisitionTouchpoint(touch: AcquisitionTouch, now: number = Date.now()): AcquisitionTouchpoint {
  const values = touch.tracking;
  const touchpoint: AcquisitionTouchpoint = {
    timestamp: new Date(touch.capturedAt ?? now).toISOString(),
  };
  const fields: ReadonlyArray<readonly [Exclude<keyof AcquisitionTouchpoint, 'timestamp'>, string | undefined]> = [
    ['source', values.utm_source],
    ['medium', values.utm_medium],
    ['campaign', values.utm_campaign],
    ['term', values.utm_term],
    ['content', values.utm_content],
    ['campaignId', values.utm_campaignid ?? values.gad_campaignid],
    ['gclid', values.gclid],
    ['gbraid', values.gbraid],
    ['wbraid', values.wbraid],
    ['fbclid', values.fbclid],
    ['ttclid', values.ttclid],
    ['oppref', values.oppref],
    ['landingPage', values.page_url],
    ['referrer', values.referrer],
  ];
  for (const [field, value] of fields) {
    if (value) touchpoint[field] = value;
  }
  return touchpoint;
}

/**
 * Remove the persisted acquisition values, for example when a visitor withdraws
 * consent. Without `storage` it clears the key in both `sessionStorage` and
 * `localStorage`, and values captured into the page-lived memory fallback too.
 */
export function clearAcquisitionTracking(
  clearOptions: Pick<TrackingCaptureOptions, 'storage' | 'persistenceKey'> = {}
): void {
  const persistenceKey =
    clearOptions.persistenceKey ?? configuredDefaults().persistenceKey ?? acquisitionTrackingStorageKey;
  if (clearOptions.storage) {
    resolveStorage(clearOptions.storage).removeItem(persistenceKey);
    return;
  }
  resolveStorage(undefined, 'session').removeItem(persistenceKey);
  resolveStorage(undefined, 'local').removeItem(persistenceKey);
}
