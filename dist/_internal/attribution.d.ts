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
export declare const ATTRIBUTION_AD_PLATFORMS: readonly ['google', 'meta', 'tiktok', 'openai', 'microsoft', 'linkedin'];
export type AttributionAdPlatform = (typeof ATTRIBUTION_AD_PLATFORMS)[number];
/** Standard UTM parameters. */
export declare const ATTRIBUTION_UTM_KEYS: readonly ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
export type AttributionUtmKey = (typeof ATTRIBUTION_UTM_KEYS)[number];
/** Provider campaign id (`utm_campaignid`). Google's `gad_campaignid` carries the same value. */
export declare const ATTRIBUTION_CAMPAIGN_ID_KEY: 'utm_campaignid';
/**
 * The moreflow tracked-link token (`mf_link`): the id of the marketing link a short-link redirect merged into the
 * destination URL, so a visit and a lead resolve to the link (and its campaign) even when the UTMs were edited.
 */
export declare const ATTRIBUTION_MARKETING_LINK_KEY: 'mf_link';
/**
 * The moreflow email campaign token (`mf_ecid`): the id of the email campaign whose tagged link the visitor followed,
 * so a hosted checkout reached from the email credits the campaign directly, even for a recipient sent without
 * tracking consent. It carries no personal data, so it is kept in stored page URLs too.
 */
export declare const ATTRIBUTION_EMAIL_CAMPAIGN_KEY: 'mf_ecid';
/**
 * The deterministic campaign tokens of a landing URL: the provider campaign id, the moreflow link id and the moreflow
 * email campaign id.
 */
export declare const ATTRIBUTION_CAMPAIGN_TOKEN_KEYS: readonly ["utm_campaignid", "mf_link", "mf_ecid"];
/** Google Ads auto-tagging source parameter. */
export declare const ATTRIBUTION_GOOGLE_SOURCE_KEY: 'gad_source';
/** Google Ads auto-tagging parameters: the Google campaign id and source. */
export declare const ATTRIBUTION_GOOGLE_AD_PARAM_KEYS: readonly ['gad_campaignid', "gad_source"];
/** Ad click ids, each with the platform that issues it. */
export declare const ATTRIBUTION_CLICK_ID_PLATFORMS: {
    readonly gclid: 'google';
    readonly gbraid: 'google';
    readonly wbraid: 'google';
    readonly fbclid: 'meta';
    readonly ttclid: 'tiktok';
    /** OpenAI Ads (ChatGPT Ads) click reference, forwarded unmodified to the Conversions API. */
    readonly oppref: 'openai';
    readonly msclkid: 'microsoft';
    readonly li_fat_id: 'linkedin';
};
export type AttributionClickIdKey = keyof typeof ATTRIBUTION_CLICK_ID_PLATFORMS;
export declare const ATTRIBUTION_CLICK_ID_KEYS: AttributionClickIdKey[];
/** First-party ad cookies (read only with consent), each with its platform. */
export declare const ATTRIBUTION_AD_COOKIE_PLATFORMS: {
    readonly fbp: 'meta';
    readonly fbc: 'meta';
    readonly ttp: 'tiktok';
};
export type AttributionAdCookieKey = keyof typeof ATTRIBUTION_AD_COOKIE_PLATFORMS;
/** Platforms the server uploads conversions to; their click ids reach the provider. */
export declare const ATTRIBUTION_CONVERSION_PLATFORMS: readonly ['google', 'meta', 'tiktok', 'openai'];
/**
 * Platforms whose click ids a stored or forwarded page URL keeps: the conversion platforms plus Microsoft Ads.
 * Microsoft is not a conversion platform (no conversion upload), so its `msclkid` stays out of the consent-free
 * SDK keys, the analytics-ingest click ids and the analytics-tracker keys below.
 */
export declare const ATTRIBUTION_PAGE_URL_PLATFORMS: readonly ['google', 'meta', 'tiktok', 'openai', 'microsoft'];
type ClickIdOfPlatform<P extends AttributionAdPlatform> = {
    [K in AttributionClickIdKey]: (typeof ATTRIBUTION_CLICK_ID_PLATFORMS)[K] extends P ? K : never;
}[AttributionClickIdKey];
/** Click ids issued by the given platforms, in vocabulary order. */
export declare function attributionClickIdKeys<P extends AttributionAdPlatform>(platforms: readonly P[]): ClickIdOfPlatform<P>[];
/**
 * Everything one ad platform reads from a page or cookie: its click ids, its ad cookies and, for
 * Google, the Google Ads auto-tag parameters (`gad_source` is a source, not a campaign id, and is listed
 * with the Google keys).
 */
export declare function attributionPlatformKeys(platform: AttributionAdPlatform): string[];
/**
 * The click ids, ad cookies and Google source a CRM client stores, as its camelCase fields
 * (`gad_source` is `gadSource`). Each entry must be a vocabulary key; record field lists, client
 * update gates and model pruning spread this list instead of repeating it.
 */
export declare const ATTRIBUTION_CLIENT_FIELDS: readonly ["gclid", "gbraid", "wbraid", "gadSource", "fbclid", "fbp", "fbc", "ttclid", "ttp", "oppref"];
export type AttributionClientField = (typeof ATTRIBUTION_CLIENT_FIELDS)[number];
/** Every key of the vocabulary: UTMs, the campaign tokens, Google parameters, click ids and ad cookies. */
export declare const ATTRIBUTION_VOCABULARY: ReadonlySet<string>;
/**
 * Analytics tracker event keys: UTMs and conversion-platform click ids. Campaign id and Google ad
 * parameters are not sent as event attribution, and Microsoft's `msclkid` is not a conversion click id.
 */
export declare const ATTRIBUTION_ANALYTICS_TRACKER_KEYS: readonly ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", ...ClickIdOfPlatform<"google" | "meta" | "openai" | "tiktok">[]];
/**
 * The URL keys an SDK sends without consent: UTMs, the campaign tokens (`utm_campaignid`, `mf_link`, `mf_ecid`), Google
 * campaign parameters and conversion-platform click ids of the current page URL. Microsoft's `msclkid` is excluded
 * (see ATTRIBUTION_PAGE_URL_PLATFORMS).
 */
export declare const ATTRIBUTION_SDK_URL_KEYS: readonly ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_campaignid", "mf_link", "mf_ecid", "gad_campaignid", "gad_source", ...ClickIdOfPlatform<"google" | "meta" | "openai" | "tiktok">[]];
/**
 * The only query parameters a stored or forwarded page URL keeps: campaign UTMs, the email campaign id and ad click ids.
 * Meta, TikTok and OpenAI Ads match on these (`fbclid`, `ttclid`, `oppref`), and the campaign values
 * are also captured as top-level keys. Every other query parameter can carry personal data (email, name, token, search
 * terms) and is dropped.
 */
export declare const ATTRIBUTION_PAGE_URL_QUERY_ALLOWLIST: ReadonlySet<string>;
/**
 * Canonical page URL for attribution storage and provider forwarding (moreflow-mqbnr.28): an
 * absolute http(s) URL with no credentials, no fragment, and only the allowlisted query parameters.
 * Returns `undefined` for anything else, so callers drop the value instead of storing it.
 *
 * Uses only `url.searchParams` (no `new URLSearchParams()`): classic-script browser hosts may expose
 * `URL` without a global `URLSearchParams`, and this file is copied into those bundles.
 */
export declare function sanitizeAttributionPageUrl(value: string | null | undefined): string | undefined;
export {};
