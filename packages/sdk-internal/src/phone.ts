import {
  AsYouType,
  type CountryCode,
  getCountryCallingCode,
  Metadata,
  type NumberingPlan,
  type PhoneNumber,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';

/**
 * How a number without "+" or "00" is read. Never fall back to a fixed country,
 * because a wrong one turns the number into a stranger's.
 * - a country: read as a national number of that country.
 * - `unconfirmed`: the seller has not confirmed a country yet. Only German mobile numbers are read, see
 *   {@link readUnconfirmedNationalNumber}.
 * - `international`: refuse it. For stored and provider numbers, which always carry their country.
 */
export type PhoneCountry = CountryCode | 'unconfirmed' | 'international';

export type PhoneNumberCountryOptions = {
  /** Required, because the same digits are a valid number of somebody else in another country. */
  defaultCountry: PhoneCountry;
};

function libraryCountry(country: PhoneCountry): CountryCode | undefined {
  return country === 'unconfirmed' || country === 'international' ? undefined : country;
}

export type NormalizedPhoneNumber =
  | { status: 'empty' }
  | { status: 'valid'; e164: string }
  | { status: 'invalid'; input: string };

/**
 * Normalizes a raw phone number into E.164. National numbers ("0151...")
 * are interpreted against `defaultCountry`; numbers with "+" or "00" never are.
 *
 * Where domestic numbers start with the trunk prefix "0" (DE, AT, CH, GB, …),
 * digits without "+", "00" or a leading "0" that begin with the country's own
 * calling code ("49 152 21322502") are read as international: reading them
 * nationally doubles the code into a different, still valid-looking number
 * (+49 491…). Other bare digits ("170 1234567") keep the national reading.
 * A number that already carries the doubled code ("+49 49 152…") is repaired
 * by {@link withoutDoubledCountryCode}.
 */
export function normalizePhoneNumber(
  raw: string | null | undefined,
  options: PhoneNumberCountryOptions
): NormalizedPhoneNumber {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed || trimmed === '+') return { status: 'empty' };

  const defaultCountry = libraryCountry(options.defaultCountry);
  // "00" is written worldwide, but only some countries dial it, so it is not left to the country's own prefix.
  const input = trimmed.startsWith('00') ? `+${trimmed.slice(2)}` : trimmed;
  // extract: false rejects phone numbers embedded in surrounding prose; only
  // an input that is entirely one phone number (plus formatting) is valid.
  const parsed =
    (defaultCountry ? parseBareOwnCountryCode(input, defaultCountry) : undefined) ??
    parsePhoneNumberFromString(input, { ...(defaultCountry ? { defaultCountry } : {}), extract: false });
  if (!parsed?.isValid()) {
    return options.defaultCountry === 'unconfirmed'
      ? readUnconfirmedNationalNumber(trimmed)
      : { status: 'invalid', input: trimmed };
  }
  return { status: 'valid', e164: withoutDoubledCountryCode(parsed) };
}

/**
 * National numbers of a seller without a confirmed country. These sellers signed up while moreflow read every number
 * as German, so they may keep typing "0171 1234567". Only the ranges Germany uses for mobiles are read; 0161, for
 * example, is Manchester. A US number never has this form: no US area code starts with 1, and US numbers are not
 * written with a leading 0. The 0 and the 1 must stand together: "01 512 555 1234" is an American number with a stray
 * 0, not 0151 25551234. German landlines are refused, since "0415 5552671" is also a US number dialled with 0.
 */
function readUnconfirmedNationalNumber(input: string): NormalizedPhoneNumber {
  const isGermanMobile =
    /^\(?01[567][\d\s()/.-]*$/.test(input) && /^01(?:5[125679]|6[023]|7\d)\d{7,8}$/.test(input.replace(/\D/g, ''));
  return isGermanMobile ? normalizePhoneNumber(input, { defaultCountry: 'DE' }) : { status: 'invalid', input };
}

function parseBareOwnCountryCode(trimmed: string, country: CountryCode): PhoneNumber | undefined {
  const digits = trimmed.replace(/[^\d]/g, '');
  if (
    trimmed.startsWith('+') ||
    digits.startsWith('0') ||
    !digits.startsWith(getCountryCallingCode(country)) ||
    nationalTrunkPrefix(country) !== '0'
  ) {
    return undefined;
  }
  // Prose around the digits ("call me at 4915…") is not a bare number, so the
  // whole input must still be one phone number under extract: false.
  if (!parsePhoneNumberFromString(trimmed, { defaultCountry: country, extract: false })) {
    return undefined;
  }
  const parsed = parsePhoneNumberFromString(`+${digits}`, { extract: false });
  return parsed?.isValid() ? parsed : undefined;
}

/**
 * Mobile national numbers per country calling code, for spotting a calling
 * code typed twice. libphonenumber's bundled metadata carries no number types,
 * so the ranges are explicit: German mobile numbers are 015x, 016x and 017x.
 */
const doubledCountryCodeMobileRanges: Partial<Record<string, RegExp>> = {
  '49': /^1[5-7]\d{8,9}$/,
};

/**
 * A lead typing "49 152 21322502" into a phone field already set to Germany
 * submits "+49 49 152…": a valid-looking number in Leer (0491) that carriers
 * reject as unassigned. When the national number repeats the calling code and
 * the rest is a valid mobile number, the repeat is dropped. Only mobile
 * remainders qualify, so real numbers in the 049x area codes (Leer, Emden,
 * Aurich, …) are kept.
 */
function withoutDoubledCountryCode(parsed: PhoneNumber): string {
  const callingCode = parsed.countryCallingCode;
  const mobileRange = doubledCountryCodeMobileRanges[callingCode];
  if (!mobileRange || !parsed.nationalNumber.startsWith(callingCode)) return parsed.number;
  const remainder = parsed.nationalNumber.slice(callingCode.length);
  if (!mobileRange.test(remainder)) return parsed.number;
  const corrected = parsePhoneNumberFromString(`+${callingCode}${remainder}`);
  return corrected?.isValid() ? corrected.number : parsed.number;
}

function nationalTrunkPrefix(country: CountryCode): string | undefined {
  const metadata = new Metadata();
  metadata.selectNumberingPlan(country);
  // The published NumberingPlan type omits nationalPrefix(), which the runtime class provides.
  const plan = metadata.numberingPlan as (NumberingPlan & { nationalPrefix?: () => string | undefined }) | undefined;
  return plan?.nationalPrefix?.() || undefined;
}

export function normalizePhoneToE164(
  raw: string | null | undefined,
  options: PhoneNumberCountryOptions
): string | null {
  const result = normalizePhoneNumber(raw, options);
  return result.status === 'valid' ? result.e164 : null;
}

export interface PhoneInputParts {
  /** Detected country, or the default country for national input; undefined for an unrecognized international prefix. */
  country: CountryCode | undefined;
  /** Country calling code without the leading `+` (for example `"49"`). */
  callingCode: string | undefined;
  /** National significant number typed so far (no calling code, no leading zero). */
  nationalNumber: string;
  /** E.164 value once the input is a complete, valid number. */
  e164: string | undefined;
  isValid: boolean;
}

/**
 * Decomposes a (possibly partial) phone input into country, calling code, and
 * national number, for building split country-selector + number inputs without
 * hand-rolled dial-code tables. Accepts `00` international prefixes and
 * numbers with or without a `+`; national input is interpreted against
 * `defaultCountry`.
 */
export function describePhoneInput(
  raw: string | null | undefined,
  options: PhoneNumberCountryOptions
): PhoneInputParts {
  const trimmed = raw?.trim() ?? '';
  const input = trimmed.startsWith('00') ? `+${trimmed.slice(2)}` : trimmed;
  const defaultCountry = libraryCountry(options.defaultCountry);
  const international = input.startsWith('+');

  const formatter = new AsYouType(defaultCountry);
  formatter.input(input);
  const parsed = formatter.getNumber();

  const country = parsed?.country ?? formatter.getCountry() ?? (international ? undefined : defaultCountry);
  const callingCode =
    parsed?.countryCallingCode ?? formatter.getCallingCode() ?? (country ? getCountryCallingCode(country) : undefined);
  const nationalNumber = (parsed?.nationalNumber ?? '').replace(/^0+/u, '');
  const isValid = parsed?.isValid() ?? false;

  return {
    country,
    callingCode,
    nationalNumber,
    e164: isValid && parsed ? parsed.number : undefined,
    isValid,
  };
}

/**
 * Builds a `+<callingCode><nationalNumber>` value from a country and the
 * digits of a national number (leading zeros and formatting are stripped) —
 * the inverse of {@link describePhoneInput} for split phone inputs.
 */
export function composePhoneNumber(country: CountryCode, nationalNumber: string): string {
  const digits = nationalNumber.replace(/\D+/gu, '').replace(/^0+/u, '');
  return `+${getCountryCallingCode(country)}${digits}`;
}

/** Country calling code without the leading `+` (for example `countryCallingCode('DE') === '49'`). */
export function countryCallingCode(country: CountryCode): string {
  return getCountryCallingCode(country);
}
