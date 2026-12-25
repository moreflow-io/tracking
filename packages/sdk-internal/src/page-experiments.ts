import { createRandomId } from './values';

/**
 * The experiments of the current page view (docs/growth-loop.md G6, docs/website-analytics.md §7.3).
 * The served tracker keeps the page's assignments in memory (`getAssignments`), and a hosted form,
 * chatbot or booking page read returns its own `experiment: { key, variant }`. Everything here is kept
 * in memory for the page view: nothing is read from or written to storage, with or without consent,
 * so an SDK may send the assignments without the visitor's consent. Nothing here throws, and on a
 * server (no `window`) nothing is recorded.
 */

/** An experiment variant the visitor saw on the page: `{ experiment, variant }`. */
export type PageExperimentAssignment = { experiment: string; variant: string };

type TrackerHost = { moreflowAnalytics?: { getAssignments?: unknown; track?: unknown; q?: unknown } };

function trackerOf(): TrackerHost['moreflowAnalytics'] | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & TrackerHost).moreflowAnalytics;
}

/**
 * The page's assignments, or [] on the server, without the tracker, and on any error. Never throws.
 */
export function pageExperimentAssignments(): PageExperimentAssignment[] {
  try {
    const tracker = trackerOf();
    const read = tracker?.getAssignments;
    if (typeof read !== 'function') return [];
    const result: unknown = read.call(tracker);
    if (!Array.isArray(result)) return [];
    return result.flatMap((entry: unknown) => {
      const record = typeof entry === 'object' && entry !== null ? (entry as Record<string, unknown>) : null;
      return typeof record?.experiment === 'string' && typeof record.variant === 'string'
        ? [{ experiment: record.experiment, variant: record.variant }]
        : [];
    });
  } catch {
    return [];
  }
}

let pageVisitorKeyValue: string | undefined;

/**
 * The page view's visitor key: a random id kept in memory only, never stored, shared by every
 * Moreflow SDK bundle in this module instance. `undefined` on a server or without Web Crypto.
 */
export function pageVisitorKey(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  if (pageVisitorKeyValue === undefined) {
    try {
      pageVisitorKeyValue = createRandomId();
    } catch {
      return undefined;
    }
  }
  return pageVisitorKeyValue;
}

/** Reads a response's `experiment`; anything that is not `{ key, variant }` strings is no assignment. */
export function experimentFromResponse(body: unknown): PageExperimentAssignment | null {
  if (typeof body !== 'object' || body === null || !('experiment' in body)) return null;
  const experiment: unknown = body.experiment;
  if (typeof experiment !== 'object' || experiment === null) return null;
  const record: { key?: unknown; variant?: unknown } = experiment;
  return typeof record.key === 'string' && typeof record.variant === 'string'
    ? { experiment: record.key, variant: record.variant }
    : null;
}

/** The assignment of each rendered surface (form, chatbot, meeting type), by its id, for the page view. */
export function createExperimentRegistry() {
  const assignments = new Map<string, PageExperimentAssignment>();
  return {
    /** Keeps the surface's assignment; null or undefined (no experiment) forgets it. */
    remember(id: string, experiment: PageExperimentAssignment | null | undefined): void {
      if (experiment) assignments.set(id, { experiment: experiment.experiment, variant: experiment.variant });
      else assignments.delete(id);
    },
    get(id: string): PageExperimentAssignment | undefined {
      return assignments.get(id);
    },
  };
}

const exposed = new Set<string>();

/**
 * Records the exposure through the served tracker once per page view, surface and variant. Before the
 * tracker has loaded, the command goes on the loader's `moreflowAnalytics.q` queue, which the tracker
 * replays. Without a window or a tracker stub, nothing is recorded. Never throws.
 */
export function trackPageExposure(surface: string, experiment: PageExperimentAssignment): void {
  try {
    const tracker = trackerOf();
    if (!tracker) return;
    const identity = `${surface}\u0000${experiment.experiment}\u0000${experiment.variant}`;
    if (exposed.has(identity)) return;
    const properties = { experiment: experiment.experiment, variant: experiment.variant };
    if (typeof tracker.track === 'function') tracker.track.call(tracker, 'exposure', properties);
    else if (Array.isArray(tracker.q)) tracker.q.push(['track', 'exposure', properties]);
    else return;
    exposed.add(identity);
  } catch {
    // An exposure is analytics; a failing tracker must not break the embed.
  }
}

/** The surface's own assignment first, then the page's; one entry per experiment key (the first wins). */
export function mergeExperimentVariants(
  surfaceAssignment: PageExperimentAssignment | undefined,
  pageAssignments: readonly PageExperimentAssignment[]
): PageExperimentAssignment[] {
  const seen = new Set<string>();
  const merged: PageExperimentAssignment[] = [];
  for (const entry of surfaceAssignment ? [surfaceAssignment, ...pageAssignments] : pageAssignments) {
    if (seen.has(entry.experiment)) continue;
    seen.add(entry.experiment);
    merged.push(entry);
  }
  return merged;
}
