export type AttributionChannel = 'form' | 'chatbot' | 'meeting' | 'website' | 'product' | 'manual';

export type AttributionTouchpoint = {
  source?: string | undefined;
  medium?: string | undefined;
  campaign?: string | undefined;
  term?: string | undefined;
  content?: string | undefined;
  campaignId?: string | undefined;
  /** The moreflow tracked link (`mf_link`) the visitor arrived through: a marketing link id. */
  marketingLinkId?: string | undefined;
  gclid?: string | undefined;
  gbraid?: string | undefined;
  wbraid?: string | undefined;
  fbclid?: string | undefined;
  msclkid?: string | undefined;
  ttclid?: string | undefined;
  oppref?: string | undefined;
  landingPage?: string | undefined;
  referrer?: string | undefined;
  timestamp: string;
};

export type AttributionSnapshot = {
  visitorId?: string | undefined;
  sessionId?: string | undefined;
  channel: AttributionChannel;
  sourceEntityId?: string | undefined;
  pageUrl?: string | undefined;
  userAgent?: string | undefined;
  firstTouch?: AttributionTouchpoint | undefined;
  lastTouch?: AttributionTouchpoint | undefined;
};

/**
 * The one attribution vocabulary (moreflow-mqbnr.32.5). Every UTM, click-id and ad-cookie key list in
 * the repo is either this list or a named filter over it.
 *
 * The analytics-ingest image keeps its own small lists, pinned by `backend/processes/analytics-ingest/attribution-vocabulary.test.ts`.
 */

/** Ad platforms that issue the click ids and ad cookies below. */
export const ATTRIBUTION_AD_PLATFORMS = ['google', 'meta', 'tiktok', 'openai', 'microsoft', 'linkedin'] as const;
export type AttributionAdPlatform = (typeof ATTRIBUTION_AD_PLATFORMS)[number];

/** Standard UTM parameters. */
export const ATTRIBUTION_UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
export type AttributionUtmKey = (typeof ATTRIBUTION_UTM_KEYS)[number];

/** Provider campaign id (`utm_campaignid`). Google's `gad_campaignid` carries the same value. */
export const ATTRIBUTION_CAMPAIGN_ID_KEY = 'utm_campaignid' as const;
/**
 * The moreflow tracked-link token (`mf_link`): the id of the marketing link a short-link redirect merged into the
 * destination URL, so a visit and a lead resolve to the link (and its campaign) even when the UTMs were edited.
 */
export const ATTRIBUTION_MARKETING_LINK_KEY = 'mf_link' as const;
/**
 * The moreflow email campaign token (`mf_ecid`): the id of the email campaign whose tagged link the visitor followed,
 * so a hosted checkout reached from the email credits the campaign directly, even for a recipient sent without
 * tracking consent. It carries no personal data, so it is kept in stored page URLs too.
 */
export const ATTRIBUTION_EMAIL_CAMPAIGN_KEY = 'mf_ecid' as const;
/**
 * The deterministic campaign tokens of a landing URL: the provider campaign id, the moreflow link id and the moreflow
 * email campaign id.
 */
export const ATTRIBUTION_CAMPAIGN_TOKEN_KEYS = [
  ATTRIBUTION_CAMPAIGN_ID_KEY,
  ATTRIBUTION_MARKETING_LINK_KEY,
  ATTRIBUTION_EMAIL_CAMPAIGN_KEY,
] as const;
/** Google Ads auto-tagging source parameter. */
export const ATTRIBUTION_GOOGLE_SOURCE_KEY = 'gad_source' as const;
/** Google Ads auto-tagging parameters: the Google campaign id and source. */
export const ATTRIBUTION_GOOGLE_AD_PARAM_KEYS = ['gad_campaignid', ATTRIBUTION_GOOGLE_SOURCE_KEY] as const;

/** Ad click ids, each with the platform that issues it. */
export const ATTRIBUTION_CLICK_ID_PLATFORMS = {
  gclid: 'google',
  gbraid: 'google',
  wbraid: 'google',
  fbclid: 'meta',
  ttclid: 'tiktok',
  /** OpenAI Ads (ChatGPT Ads) click reference, forwarded unmodified to the Conversions API. */
  oppref: 'openai',
  msclkid: 'microsoft',
  li_fat_id: 'linkedin',
} as const satisfies Record<string, AttributionAdPlatform>;
export type AttributionClickIdKey = keyof typeof ATTRIBUTION_CLICK_ID_PLATFORMS;
export const ATTRIBUTION_CLICK_ID_KEYS = Object.keys(ATTRIBUTION_CLICK_ID_PLATFORMS) as AttributionClickIdKey[];

/** First-party ad cookies (read only with consent), each with its platform. */
export const ATTRIBUTION_AD_COOKIE_PLATFORMS = {
  fbp: 'meta',
  fbc: 'meta',
  ttp: 'tiktok',
} as const satisfies Record<string, AttributionAdPlatform>;
export type AttributionAdCookieKey = keyof typeof ATTRIBUTION_AD_COOKIE_PLATFORMS;

/** Platforms the server uploads conversions to; their click ids reach the provider. */
export const ATTRIBUTION_CONVERSION_PLATFORMS = ['google', 'meta', 'tiktok', 'openai'] as const;
/**
 * Platforms whose click ids a stored or forwarded page URL keeps: the conversion platforms plus Microsoft Ads.
 * Microsoft is not a conversion platform (no conversion upload), so its `msclkid` stays out of the consent-free
 * SDK keys, the analytics-ingest click ids and the analytics-tracker keys below.
 */
export const ATTRIBUTION_PAGE_URL_PLATFORMS = ['google', 'meta', 'tiktok', 'openai', 'microsoft'] as const;

type ClickIdOfPlatform<P extends AttributionAdPlatform> = {
  [K in AttributionClickIdKey]: (typeof ATTRIBUTION_CLICK_ID_PLATFORMS)[K] extends P ? K : never;
}[AttributionClickIdKey];

/** Click ids issued by the given platforms, in vocabulary order. */
export function attributionClickIdKeys<P extends AttributionAdPlatform>(
  platforms: readonly P[]
): ClickIdOfPlatform<P>[] {
  return ATTRIBUTION_CLICK_ID_KEYS.filter((key): key is ClickIdOfPlatform<P> =>
    (platforms as readonly AttributionAdPlatform[]).includes(ATTRIBUTION_CLICK_ID_PLATFORMS[key])
  );
}

/**
 * Everything one ad platform reads from a page or cookie: its click ids, its ad cookies and, for
 * Google, the Google Ads auto-tag parameters (`gad_source` is a source, not a campaign id, and is listed
 * with the Google keys).
 */
export function attributionPlatformKeys(platform: AttributionAdPlatform): string[] {
  const cookies = (Object.keys(ATTRIBUTION_AD_COOKIE_PLATFORMS) as AttributionAdCookieKey[]).filter(
    (key) => ATTRIBUTION_AD_COOKIE_PLATFORMS[key] === platform
  );
  const googleParams = platform === 'google' ? [...ATTRIBUTION_GOOGLE_AD_PARAM_KEYS] : [];
  return [...attributionClickIdKeys([platform]), ...cookies, ...googleParams];
}

type CamelCaseKey<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<CamelCaseKey<Tail>>}`
  : S;

/**
 * The click ids, ad cookies and Google source a CRM client stores, as its camelCase fields
 * (`gad_source` is `gadSource`). Each entry must be a vocabulary key; record field lists, client
 * update gates and model pruning spread this list instead of repeating it.
 */
export const ATTRIBUTION_CLIENT_FIELDS = [
  'gclid',
  'gbraid',
  'wbraid',
  'gadSource',
  'fbclid',
  'fbp',
  'fbc',
  'ttclid',
  'ttp',
  'oppref',
] as const satisfies readonly CamelCaseKey<
  AttributionClickIdKey | AttributionAdCookieKey | typeof ATTRIBUTION_GOOGLE_SOURCE_KEY
>[];
export type AttributionClientField = (typeof ATTRIBUTION_CLIENT_FIELDS)[number];

/** Every key of the vocabulary: UTMs, the campaign tokens, Google parameters, click ids and ad cookies. */
export const ATTRIBUTION_VOCABULARY: ReadonlySet<string> = new Set<string>([
  ...ATTRIBUTION_UTM_KEYS,
  ...ATTRIBUTION_CAMPAIGN_TOKEN_KEYS,
  ...ATTRIBUTION_GOOGLE_AD_PARAM_KEYS,
  ...ATTRIBUTION_CLICK_ID_KEYS,
  ...(Object.keys(ATTRIBUTION_AD_COOKIE_PLATFORMS) as AttributionAdCookieKey[]),
]);

/**
 * Analytics tracker event keys: UTMs and conversion-platform click ids. Campaign id and Google ad
 * parameters are not sent as event attribution, and Microsoft's `msclkid` is not a conversion click id.
 */
export const ATTRIBUTION_ANALYTICS_TRACKER_KEYS = [
  ...ATTRIBUTION_UTM_KEYS,
  ...attributionClickIdKeys(ATTRIBUTION_CONVERSION_PLATFORMS),
] as const;

/**
 * The URL keys an SDK sends without consent: UTMs, the campaign tokens (`utm_campaignid`, `mf_link`, `mf_ecid`), Google
 * campaign parameters and conversion-platform click ids of the current page URL. Microsoft's `msclkid` is excluded
 * (see ATTRIBUTION_PAGE_URL_PLATFORMS).
 */
export const ATTRIBUTION_SDK_URL_KEYS = [
  ...ATTRIBUTION_UTM_KEYS,
  ...ATTRIBUTION_CAMPAIGN_TOKEN_KEYS,
  ...ATTRIBUTION_GOOGLE_AD_PARAM_KEYS,
  ...attributionClickIdKeys(ATTRIBUTION_CONVERSION_PLATFORMS),
] as const;

/**
 * The only query parameters a stored or forwarded page URL keeps: campaign UTMs, the email campaign id and ad click ids.
 * Meta, TikTok and OpenAI Ads match on these (`fbclid`, `ttclid`, `oppref`), and the campaign values
 * are also captured as top-level keys. Every other query parameter can carry personal data (email, name, token, search
 * terms) and is dropped.
 */
export const ATTRIBUTION_PAGE_URL_QUERY_ALLOWLIST: ReadonlySet<string> = new Set<string>([
  ...ATTRIBUTION_UTM_KEYS,
  ATTRIBUTION_EMAIL_CAMPAIGN_KEY,
  ...attributionClickIdKeys(ATTRIBUTION_PAGE_URL_PLATFORMS),
]);

/**
 * Canonical page URL for attribution storage and provider forwarding (moreflow-mqbnr.28): an
 * absolute http(s) URL with no credentials, no fragment, and only the allowlisted query parameters.
 * Returns `undefined` for anything else, so callers drop the value instead of storing it.
 *
 * Uses only `url.searchParams` (no `new URLSearchParams()`): classic-script browser hosts may expose
 * `URL` without a global `URLSearchParams`, and this file is copied into those bundles.
 */
export function sanitizeAttributionPageUrl(value: string | null | undefined): string | undefined {
  if (typeof value !== 'string') return undefined;
  const raw = value.trim();
  if (!raw) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
  if (!url.hostname) return undefined;
  const kept: Array<[string, string]> = [];
  url.searchParams.forEach((parameterValue, key) => {
    if (ATTRIBUTION_PAGE_URL_QUERY_ALLOWLIST.has(key.toLowerCase())) kept.push([key, parameterValue]);
  });
  url.username = '';
  url.password = '';
  url.hash = '';
  url.search = '';
  for (const [key, parameterValue] of kept) url.searchParams.append(key, parameterValue);
  return url.toString();
}
