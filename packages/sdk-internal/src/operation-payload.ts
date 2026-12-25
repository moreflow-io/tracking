import { isRecord } from './values';

/**
 * The data of a Moreflow operation response: `{ success: true, data }` unwraps to `data`,
 * `{ success: false, error }` throws `toError(payload)` unchanged, and any other payload
 * is a direct operation result returned as-is.
 */
export function unwrapOperationPayload<T = unknown>(payload: unknown, toError: (payload: unknown) => Error): T {
  if (isRecord(payload) && payload.success === true && Object.hasOwn(payload, 'data')) {
    return payload.data as T;
  }
  if (isRecord(payload) && payload.success === false) throw toError(payload);
  return payload as T;
}

/** The record without `undefined`, `null` and `''` fields, so optional inputs are omitted rather than sent blank. */
export function compactRecord(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );
}
