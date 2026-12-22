import type { Temporal as TemporalNamespace } from 'temporal-polyfill';

export type TemporalApi = typeof TemporalNamespace;

let temporalPromise: Promise<TemporalApi> | null = null;

/**
 * Ensures `globalThis.Temporal` is available, dynamically loading `temporal-polyfill`
 * on browsers that do not yet implement the native Temporal API.
 */
export async function ensureTemporal(): Promise<TemporalApi> {
  const globalWithTemporal = globalThis as typeof globalThis & {
    Temporal?: TemporalApi;
  };

  if (typeof globalWithTemporal.Temporal !== 'undefined') {
    return globalWithTemporal.Temporal;
  }

  if (!temporalPromise) {
    temporalPromise = import('temporal-polyfill').then((mod) => {
      globalWithTemporal.Temporal = mod.Temporal;
      return mod.Temporal;
    });
  }

  return temporalPromise;
}

/**
 * Returns the initialized Temporal API synchronously after `ensureTemporal()` has resolved.
 */
export function getTemporal(): TemporalApi {
  const globalWithTemporal = globalThis as typeof globalThis & {
    Temporal?: TemporalApi;
  };
  if (typeof globalWithTemporal.Temporal === 'undefined') {
    throw new Error('[CHRONOS] Temporal API requested before ensureTemporal() completed.');
  }
  return globalWithTemporal.Temporal;
}
