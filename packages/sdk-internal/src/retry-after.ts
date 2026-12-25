/**
 * Seconds from a `Retry-After` header: delta seconds (`120`) or an HTTP date.
 * A blank, malformed or negative value is `undefined`; a date in the past is `0`.
 */
export function parseRetryAfterSeconds(
  header: string | null | undefined,
  now: number = Date.now()
): number | undefined {
  const value = header?.trim();
  if (!value) return undefined;
  if (/^\d+$/u.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) ? seconds : undefined;
  }
  // Date.parse reads malformed numbers such as `1.5` or `-1` as calendar dates; an HTTP date has letters.
  if (!/[a-z]/iu.test(value)) return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? Math.max(0, Math.ceil((timestamp - now) / 1000)) : undefined;
}
