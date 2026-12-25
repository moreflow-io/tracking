/**
 * The retry timing every Moreflow SDK shares: the server's `Retry-After` delay
 * and a jittered exponential backoff that stops waiting the moment the caller aborts.
 */

import { parseRetryAfterSeconds } from './retry-after.js';

export { parseRetryAfterSeconds };

/** A structured retry delay in seconds (for example `details.retryAfterSeconds`); anything else is `undefined`. */
export function retryDelaySeconds(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** The server's delay from the header, else from the error details. */
export function retryAfterSecondsFrom(
  header: string | null | undefined,
  details: Record<string, unknown>
): number | undefined {
  return parseRetryAfterSeconds(header) ?? retryDelaySeconds(details.retryAfterSeconds);
}

export interface RetryDelayInput {
  /** Zero-based number of the attempt that just failed. */
  attempt: number;
  baseDelayMs: number;
  maxDelayMs: number;
  /** The server's delay; used as-is (capped) instead of the backoff. */
  retryAfterSeconds?: number | undefined;
  /** Returns [0, 1); defaults to `Math.random` (jitter needs no cryptographic randomness). */
  random?: (() => number) | undefined;
}

/**
 * Milliseconds to wait before the next attempt: the server's `Retry-After` when present,
 * else full-jitter exponential backoff between half and all of `baseDelayMs * 2^attempt`.
 * Never more than `maxDelayMs`.
 */
export function retryDelayMs(input: RetryDelayInput): number {
  if (input.retryAfterSeconds !== undefined) return Math.min(input.retryAfterSeconds * 1000, input.maxDelayMs);
  const backoff = Math.min(input.baseDelayMs * 2 ** input.attempt, input.maxDelayMs);
  const random = (input.random ?? Math.random)();
  return Math.round(backoff / 2 + (backoff / 2) * random);
}

/**
 * Waits `milliseconds`, or rejects with the signal's reason as soon as it aborts
 * (immediately when it already has). Clears its timer either way.
 */
export function abortableSleep(milliseconds: number, signal?: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
