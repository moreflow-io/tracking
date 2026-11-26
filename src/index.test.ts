import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  acquisitionTouchpoint,
  acquisitionTrackingStorageKey,
  captureAcquisitionTouches,
  captureAcquisitionTracking,
  clearAcquisitionTracking,
  configureAcquisitionTracking,
  createMemoryStorage,
  resolveStorage,
  type StorageLike
} from './index';

afterEach(() => {
  vi.unstubAllGlobals();
  configureAcquisitionTracking();
});

const day = 86_400_000;

function stubBrowser() {
  const sessionStorage = createMemoryStorage();
  const localStorage = createMemoryStorage();
  vi.stubGlobal('window', {});
  vi.stubGlobal('sessionStorage', sessionStorage);
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('document', { cookie: '', referrer: 'https://google.test/' });
  vi.stubGlobal('navigator', { userAgent: 'MoreflowTestUA/1.0' });
  return { sessionStorage, localStorage };
}

describe('@moreflow/tracking', () => {
  it('captures and persists acquisition signals without losing cookie identifiers', () => {
    const storage = createMemoryStorage();
    const first = captureAcquisitionTracking({
      location: {
        href: 'https://example.test/meeting?utm_source=google&gclid=click-1&fbclid=meta-1'
      },
      cookie: '_fbp=fb.1.123.456; _fbc=fb.1.123.meta-1',
      referrer: 'https://google.test/',
      storage
    });

    expect(first).toMatchObject({
      utm_source: 'google',
      gclid: 'click-1',
      fbclid: 'meta-1',
      fbp: 'fb.1.123.456',
      fbc: 'fb.1.123.meta-1',
      referrer: 'https://google.test/'
    });

    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/meeting' }, storage })
    ).toMatchObject({ gclid: 'click-1', utm_source: 'google' });
  });

  it('stores and returns the landing page URL without personal query parameters', () => {
    const storage = createMemoryStorage();
    const raw =
      'https://user:pw@example.test/angebot?utm_source=meta&email=jane%40example.test&fbclid=f1&gad_campaignid=9#top';
    const touches = captureAcquisitionTouches({ location: { href: raw }, storage });

    expect(touches.tracking.page_url).toBe('https://example.test/angebot?utm_source=meta&fbclid=f1');
    expect(touches.tracking.gad_campaignid).toBe('9');
    expect(acquisitionTouchpoint(touches.lastTouch!).landingPage).toBe(
      'https://example.test/angebot?utm_source=meta&fbclid=f1'
    );
    expect(storage.getItem(acquisitionTrackingStorageKey)).not.toContain('jane');
  });

  it('sanitizes a full landing URL an older version stored', () => {
    const storage = createMemoryStorage();
    storage.setItem(
      acquisitionTrackingStorageKey,
      JSON.stringify({
        first_touch: { utm_source: 'google', page_url: 'https://example.test/?utm_source=google&token=secret', captured_at: Date.now() },
        last_touch: { utm_source: 'google', page_url: 'https://example.test/?utm_source=google&token=secret', captured_at: Date.now() }
      })
    );

    const touches = captureAcquisitionTouches({ location: { href: 'https://example.test/next' }, storage });

    expect(touches.tracking.page_url).toBe('https://example.test/?utm_source=google');
    expect(storage.getItem(acquisitionTrackingStorageKey)).not.toContain('secret');
  });

  it("reads TikTok's _ttp cookie and lets it follow the current browser", () => {
    const storage = createMemoryStorage();
    const first = captureAcquisitionTracking({
      location: { href: 'https://example.test/?ttclid=tt-click&ttp=from-url' },
      cookie: '_ttp=tt-cookie-1',
      storage
    });
    const later = captureAcquisitionTracking({
      location: { href: 'https://example.test/pricing' },
      cookie: '_ttp=tt-cookie-2',
      storage
    });

    expect(first).toMatchObject({ ttclid: 'tt-click', ttp: 'tt-cookie-1' });
    expect(later).toMatchObject({ ttclid: 'tt-click', ttp: 'tt-cookie-2' });
    expect(
      captureAcquisitionTracking({
        location: { href: 'https://example.test/?ttp=url-only' },
        cookie: '',
        storage: createMemoryStorage()
      })
    ).toMatchObject({ ttp: 'url-only' });
  });

  it("captures OpenAI Ads' oppref click reference verbatim and keeps it in the landing page URL", () => {
    const storage = createMemoryStorage();
    const href = 'https://example.test/?oppref=opp_AbC-123.x&email=jane@example.com';
    const tracking = captureAcquisitionTracking({ location: { href }, cookie: '', storage });
    const later = captureAcquisitionTracking({ location: { href: 'https://example.test/pricing' }, cookie: '', storage });

    expect(tracking).toMatchObject({ oppref: 'opp_AbC-123.x', page_url: 'https://example.test/?oppref=opp_AbC-123.x' });
    expect(later).toMatchObject({ oppref: 'opp_AbC-123.x' });
    expect(
      acquisitionTouchpoint({ tracking: { oppref: 'opp_AbC-123.x' }, capturedAt: Date.parse('2026-11-16T00:00:00.000Z') })
    ).toEqual({ oppref: 'opp_AbC-123.x', timestamp: '2026-11-16T00:00:00.000Z' });
  });

  it('uses the in-memory fallback when embedded storage is unavailable', () => {
    const blockedStorage: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      }
    };
    const storage = resolveStorage(blockedStorage);

    expect(() => storage.setItem('key', 'value')).not.toThrow();
    expect(storage.getItem('key')).toBe('value');
  });

  it('captures document referrer and navigator user agent without configuration', () => {
    vi.stubGlobal('document', { cookie: '', referrer: 'https://google.test/' });
    vi.stubGlobal('navigator', { userAgent: 'MoreflowTestUA/1.0' });

    const tracking = captureAcquisitionTracking({
      location: { href: 'https://example.test/meeting' },
      storage: createMemoryStorage()
    });

    expect(tracking.referrer).toBe('https://google.test/');
    expect(tracking.user_agent).toBe('MoreflowTestUA/1.0');
  });

  it('clears the persisted values so the next capture starts empty', () => {
    const storage = createMemoryStorage();
    captureAcquisitionTracking({
      location: { href: 'https://example.test/?utm_source=google' },
      storage
    });
    expect(storage.getItem(acquisitionTrackingStorageKey)).toContain('google');

    clearAcquisitionTracking({ storage });

    expect(storage.getItem(acquisitionTrackingStorageKey)).toBeNull();
    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/' }, storage })
    ).not.toHaveProperty('utm_source');
  });

  it('clears a value that was diverted to the memory fallback', () => {
    vi.stubGlobal('window', {});
    const blockedStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      }
    };
    captureAcquisitionTracking({
      location: { href: 'https://example.test/?gclid=click-1' },
      storage: blockedStorage
    });
    expect(resolveStorage(blockedStorage).getItem(acquisitionTrackingStorageKey)).toContain(
      'click-1'
    );

    clearAcquisitionTracking({ storage: blockedStorage });

    expect(resolveStorage(blockedStorage).getItem(acquisitionTrackingStorageKey)).toBeNull();
  });

  it('keeps the landing page, referrer and campaign across route changes (first-touch)', () => {
    const storage = createMemoryStorage();
    const landing = captureAcquisitionTracking({
      location: { href: 'https://example.test/landing?utm_source=google&gclid=click-1' },
      referrer: 'https://google.test/',
      storage,
      model: 'first-touch',
      now: 1_000
    });

    const afterRouteChange = captureAcquisitionTracking({
      location: { href: 'https://example.test/pricing?utm_source=newsletter' },
      referrer: 'https://example.test/landing',
      storage,
      model: 'first-touch',
      now: 2_000
    });

    expect(afterRouteChange).toEqual(landing);
    expect(afterRouteChange).toMatchObject({
      page_url: 'https://example.test/landing?utm_source=google&gclid=click-1',
      referrer: 'https://google.test/',
      utm_source: 'google',
      gclid: 'click-1'
    });
  });

  it('replaces the whole visit only when a new campaign arrives (last-touch)', () => {
    const storage = createMemoryStorage();
    const options = { storage, model: 'last-touch' as const };
    captureAcquisitionTracking({
      ...options,
      location: { href: 'https://example.test/a?utm_source=google&gclid=click-1' },
      referrer: 'https://google.test/'
    });

    expect(
      captureAcquisitionTracking({
        ...options,
        location: { href: 'https://example.test/b' },
        referrer: 'https://example.test/a'
      })
    ).toMatchObject({
      page_url: 'https://example.test/a?utm_source=google&gclid=click-1',
      referrer: 'https://google.test/',
      gclid: 'click-1'
    });

    const nextCampaign = captureAcquisitionTracking({
      ...options,
      location: { href: 'https://example.test/c?utm_source=meta&fbclid=meta-1' },
      referrer: 'https://facebook.test/',
      userAgent: 'MoreflowTestUA/1.0',
      now: 5_000
    });
    expect(nextCampaign).toEqual({
      utm_source: 'meta',
      fbclid: 'meta-1',
      fbc: 'fb.1.5000.meta-1',
      page_url: 'https://example.test/c?utm_source=meta&fbclid=meta-1',
      referrer: 'https://facebook.test/',
      user_agent: 'MoreflowTestUA/1.0'
    });
  });

  it('follows the current browser for Meta cookies and the user agent', () => {
    const storage = createMemoryStorage();
    captureAcquisitionTracking({
      location: { href: 'https://example.test/?fbclid=meta-1' },
      userAgent: 'OldUA',
      storage,
      now: 1_000
    });

    expect(
      captureAcquisitionTracking({
        location: { href: 'https://example.test/next' },
        cookie: '_fbp=fb.1.2.3; _fbc=fb.1.2.meta-1',
        userAgent: 'NewUA',
        storage,
        now: 2_000
      })
    ).toMatchObject({ fbp: 'fb.1.2.3', fbc: 'fb.1.2.meta-1', user_agent: 'NewUA', fbclid: 'meta-1' });
  });

  it('starts a new visit once the stored one is older than ttlDays', () => {
    const storage = createMemoryStorage();
    const options = { storage, ttlDays: 30, model: 'first-touch' as const };
    captureAcquisitionTracking({
      ...options,
      location: { href: 'https://example.test/?utm_source=google' },
      now: 0
    });

    expect(
      captureAcquisitionTracking({
        ...options,
        location: { href: 'https://example.test/?utm_source=bing' },
        now: 29 * day
      })
    ).toMatchObject({ utm_source: 'google' });
    expect(
      captureAcquisitionTracking({
        ...options,
        location: { href: 'https://example.test/?utm_source=meta' },
        now: 31 * day
      })
    ).toMatchObject({ utm_source: 'bing' });
    expect(
      captureAcquisitionTracking({
        ...options,
        location: { href: 'https://example.test/?utm_source=meta' },
        now: 60 * day
      })
    ).toMatchObject({ utm_source: 'meta' });
  });

  it('keeps a stored record without a capture time and starts its TTL on the first read', () => {
    const storage = createMemoryStorage();
    storage.setItem(
      acquisitionTrackingStorageKey,
      JSON.stringify({ utm_source: 'legacy', gclid: 'click-legacy', fbp: 'fb.1.1.1' })
    );

    const touches = captureAcquisitionTouches({
      location: { href: 'https://example.test/' },
      storage,
      now: 10 * day
    });
    expect(touches.tracking).toMatchObject({ utm_source: 'legacy', gclid: 'click-legacy', fbp: 'fb.1.1.1' });
    expect(touches.firstTouch).toMatchObject({ capturedAt: 10 * day });
    expect(JSON.parse(storage.getItem(acquisitionTrackingStorageKey) ?? '{}')).toMatchObject({
      captured_at: 10 * day,
      first_touch: { utm_source: 'legacy', captured_at: 10 * day },
      last_touch: { utm_source: 'legacy', captured_at: 10 * day }
    });

    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/' }, storage, now: 99 * day })
    ).toMatchObject({ utm_source: 'legacy' });
    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/' }, storage, now: 101 * day })
    ).not.toHaveProperty('utm_source');
  });

  it('keeps a stored first touch without a capture time next to a stamped last touch', () => {
    const storage = createMemoryStorage();
    storage.setItem(
      acquisitionTrackingStorageKey,
      JSON.stringify({
        first_touch: { utm_source: 'legacy' },
        last_touch: { utm_source: 'bing', captured_at: 5 * day }
      })
    );

    const touches = captureAcquisitionTouches({
      location: { href: 'https://example.test/' },
      storage,
      now: 10 * day
    });
    expect(touches.firstTouch).toMatchObject({ tracking: { utm_source: 'legacy' }, capturedAt: 10 * day });
    expect(touches.lastTouch).toMatchObject({ tracking: { utm_source: 'bing' }, capturedAt: 5 * day });
  });

  it('reads the sessionStorage record of an earlier version when localStorage has none', () => {
    const { sessionStorage, localStorage } = stubBrowser();
    const legacy = JSON.stringify({ utm_source: 'google', gclid: 'click-1', captured_at: 1_000 });
    sessionStorage.setItem(acquisitionTrackingStorageKey, legacy);

    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/pricing' }, now: 2_000 })
    ).toMatchObject({ utm_source: 'google', gclid: 'click-1' });
    expect(JSON.parse(localStorage.getItem(acquisitionTrackingStorageKey) ?? '{}')).toMatchObject({
      utm_source: 'google',
      gclid: 'click-1',
      captured_at: 1_000
    });
    expect(sessionStorage.getItem(acquisitionTrackingStorageKey)).toBe(legacy);
  });

  it('prefers the localStorage record over a sessionStorage one', () => {
    const { sessionStorage, localStorage } = stubBrowser();
    sessionStorage.setItem(
      acquisitionTrackingStorageKey,
      JSON.stringify({ utm_source: 'session', captured_at: 1_000 })
    );
    localStorage.setItem(
      acquisitionTrackingStorageKey,
      JSON.stringify({ utm_source: 'local', captured_at: 1_000 })
    );

    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/' }, now: 2_000 })
    ).toMatchObject({ utm_source: 'local' });
  });

  it('does not read sessionStorage for an explicit storage', () => {
    const { sessionStorage } = stubBrowser();
    sessionStorage.setItem(
      acquisitionTrackingStorageKey,
      JSON.stringify({ utm_source: 'session', captured_at: 1_000 })
    );

    expect(
      captureAcquisitionTracking({
        location: { href: 'https://example.test/' },
        storage: createMemoryStorage(),
        now: 2_000
      })
    ).not.toHaveProperty('utm_source');
  });

  it("persists to localStorage with persistence: 'local'", () => {
    const { sessionStorage, localStorage } = stubBrowser();

    captureAcquisitionTracking({
      location: { href: 'https://example.test/?utm_source=google' },
      persistence: 'local'
    });

    expect(localStorage.getItem(acquisitionTrackingStorageKey)).toContain('google');
    expect(sessionStorage.getItem(acquisitionTrackingStorageKey)).toBeNull();
  });

  it('applies configureAcquisitionTracking to later captures, with per-call options winning', () => {
    const { sessionStorage, localStorage } = stubBrowser();
    configureAcquisitionTracking({
      persistence: 'local',
      model: 'last-touch',
      persistenceKey: 'site:acquisition'
    });

    captureAcquisitionTracking({ location: { href: 'https://example.test/?utm_source=google' } });
    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/?utm_source=bing' } })
    ).toMatchObject({ utm_source: 'bing' });
    expect(localStorage.getItem('site:acquisition')).toContain('bing');

    captureAcquisitionTracking({
      location: { href: 'https://example.test/?utm_source=meta' },
      persistence: 'session'
    });
    expect(sessionStorage.getItem('site:acquisition')).toContain('meta');

    clearAcquisitionTracking();
    expect(localStorage.getItem('site:acquisition')).toBeNull();
    expect(sessionStorage.getItem('site:acquisition')).toBeNull();
  });

  it('never carries values from one server-side capture into the next', () => {
    vi.stubGlobal('window', undefined);
    captureAcquisitionTracking({
      location: { href: 'https://example.test/?utm_source=visitor-a&gclid=click-a' }
    });

    const next = captureAcquisitionTracking({ location: { href: 'https://example.test/' } });
    expect(next.page_url).toBe('https://example.test/');
    expect(next).not.toHaveProperty('utm_source');
    expect(next).not.toHaveProperty('gclid');
  });

  it('keeps blocked-storage fallbacks per call on a server', () => {
    vi.stubGlobal('window', undefined);
    const blockedStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => undefined
    };
    captureAcquisitionTracking({
      location: { href: 'https://example.test/?gclid=click-a' },
      storage: blockedStorage
    });

    expect(
      captureAcquisitionTracking({ location: { href: 'https://example.test/' }, storage: blockedStorage })
    ).not.toHaveProperty('gclid');
  });
});

describe('first and last touch', () => {
  const landing = 'https://example.test/landing?utm_source=google&utm_campaign=spring&gclid=click-1';

  it('keeps first and last touch in localStorage by default, crediting the last touch', () => {
    const { sessionStorage, localStorage } = stubBrowser();
    captureAcquisitionTouches({ location: { href: landing }, now: 1 * day });
    captureAcquisitionTouches({ location: { href: 'https://example.test/pricing' }, now: 2 * day });
    const touches = captureAcquisitionTouches({
      location: { href: 'https://example.test/offer?utm_source=meta&fbclid=meta-1' },
      referrer: 'https://facebook.test/',
      now: 3 * day
    });

    expect(touches.firstTouch).toEqual({
      tracking: { utm_source: 'google', utm_campaign: 'spring', gclid: 'click-1', page_url: landing, referrer: 'https://google.test/' },
      capturedAt: 1 * day
    });
    expect(touches.lastTouch).toEqual({
      tracking: {
        utm_source: 'meta',
        fbclid: 'meta-1',
        page_url: 'https://example.test/offer?utm_source=meta&fbclid=meta-1',
        referrer: 'https://facebook.test/'
      },
      capturedAt: 3 * day
    });
    expect(touches.tracking).toMatchObject({ utm_source: 'meta', fbclid: 'meta-1', fbc: `fb.1.${3 * day}.meta-1` });
    expect(touches.tracking).not.toHaveProperty('gclid');
    expect(sessionStorage.getItem(acquisitionTrackingStorageKey)).toBeNull();
    expect(JSON.parse(localStorage.getItem(acquisitionTrackingStorageKey) ?? 'null')).toMatchObject({
      utm_source: 'meta',
      captured_at: 3 * day,
      first_touch: { utm_source: 'google', gclid: 'click-1', captured_at: 1 * day },
      last_touch: { utm_source: 'meta', fbclid: 'meta-1', captured_at: 3 * day }
    });
  });

  it('carries an earlier ad click into a conversion in a new session', () => {
    const { localStorage } = stubBrowser();
    captureAcquisitionTracking({ location: { href: landing }, now: 0 });

    // A later visit: a new tab with empty sessionStorage, landing without campaign parameters.
    vi.stubGlobal('sessionStorage', createMemoryStorage());
    vi.stubGlobal('document', { cookie: '', referrer: '' });
    const conversion = captureAcquisitionTouches({
      location: { href: 'https://example.test/book' },
      now: 12 * day
    });

    expect(conversion.tracking).toMatchObject({ gclid: 'click-1', utm_source: 'google', page_url: landing });
    expect(conversion.firstTouch?.capturedAt).toBe(0);
    expect(conversion.lastTouch?.tracking.gclid).toBe('click-1');
    expect(localStorage.getItem(acquisitionTrackingStorageKey)).toContain('click-1');
  });

  it('does not restart the last touch when the same campaign URL is reloaded', () => {
    const storage = createMemoryStorage();
    captureAcquisitionTouches({ storage, location: { href: landing }, now: 1_000 });
    const reloaded = captureAcquisitionTouches({ storage, location: { href: landing }, now: 9_000 });

    expect(reloaded.lastTouch?.capturedAt).toBe(1_000);
    expect(reloaded.firstTouch?.capturedAt).toBe(1_000);
  });

  it('drops expired touches when read: an expired first touch gives way to the live last touch', () => {
    const storage = createMemoryStorage();
    captureAcquisitionTouches({ storage, location: { href: landing }, now: 0 });
    captureAcquisitionTouches({
      storage,
      location: { href: 'https://example.test/?utm_source=bing&gclid=click-2' },
      cookie: '_fbp=fb.1.1.1',
      now: 60 * day
    });

    const afterFirstExpired = captureAcquisitionTouches({
      storage,
      location: { href: 'https://example.test/' },
      now: 100 * day
    });
    expect(afterFirstExpired.firstTouch?.tracking).toMatchObject({ utm_source: 'bing', gclid: 'click-2' });
    expect(afterFirstExpired.lastTouch?.tracking).toMatchObject({ utm_source: 'bing', gclid: 'click-2' });
    expect(afterFirstExpired.tracking.fbp).toBe('fb.1.1.1');

    const afterBothExpired = captureAcquisitionTouches({
      storage,
      location: { href: 'https://example.test/later' },
      referrer: '',
      now: 200 * day
    });
    expect(afterBothExpired.firstTouch?.tracking).toEqual({ page_url: 'https://example.test/later' });
    expect(afterBothExpired.tracking).not.toHaveProperty('gclid');
    expect(afterBothExpired.tracking).not.toHaveProperty('fbp');
  });

  it('reads a single-visit record from an older version as both touches', () => {
    const storage = createMemoryStorage();
    storage.setItem(
      acquisitionTrackingStorageKey,
      JSON.stringify({ utm_source: 'legacy', gclid: 'old-click', fbp: 'fb.1.2.3', captured_at: 5 * day })
    );

    const touches = captureAcquisitionTouches({ storage, location: { href: 'https://example.test/' }, now: 6 * day });
    expect(touches.firstTouch).toEqual({ tracking: { utm_source: 'legacy', gclid: 'old-click' }, capturedAt: 5 * day });
    expect(touches.lastTouch).toEqual(touches.firstTouch);
    expect(touches.tracking).toMatchObject({ utm_source: 'legacy', gclid: 'old-click', fbp: 'fb.1.2.3' });
  });

  it('maps a touch to the attribution snapshot touchpoint', () => {
    expect(
      acquisitionTouchpoint({
        tracking: {
          utm_source: 'google',
          utm_medium: 'cpc',
          utm_campaign: 'spring',
          utm_term: 'mpu',
          utm_content: 'ad-1',
          gad_campaignid: '456',
          gclid: 'g-1',
          gbraid: 'gb-1',
          wbraid: 'wb-1',
          fbclid: 'fb-1',
          ttclid: 'tt-1',
          page_url: 'https://example.test/?gclid=g-1',
          referrer: 'https://google.test/'
        },
        capturedAt: Date.UTC(2026, 10, 2)
      })
    ).toEqual({
      source: 'google',
      medium: 'cpc',
      campaign: 'spring',
      term: 'mpu',
      content: 'ad-1',
      campaignId: '456',
      gclid: 'g-1',
      gbraid: 'gb-1',
      wbraid: 'wb-1',
      fbclid: 'fb-1',
      ttclid: 'tt-1',
      landingPage: 'https://example.test/?gclid=g-1',
      referrer: 'https://google.test/',
      timestamp: '2026-11-02T00:00:00.000Z'
    });
    expect(
      acquisitionTouchpoint({ tracking: { utm_campaignid: 'tagged', gad_campaignid: 'auto' }, capturedAt: 0 }).campaignId
    ).toBe('tagged');
  });
});
