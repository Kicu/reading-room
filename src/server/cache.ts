import type { SheetResult } from "../sheet";

export type LoadError = { ok: false; message: string };
export type ArticlesResponse = SheetResult | LoadError;

const MAX_AGE_MS = 5 * 60 * 1000;

// Failed loads are not cached, so the next request tries again.
export function createSheetCache(load: () => Promise<SheetResult>, now: () => number = Date.now) {
  let cached: { result: SheetResult; loadedAt: number } | undefined;
  let pending: Promise<ArticlesResponse> | undefined;

  return function get(refresh = false): Promise<ArticlesResponse> {
    if (!refresh && cached && now() - cached.loadedAt < MAX_AGE_MS) return Promise.resolve(cached.result);
    pending ??= load()
      .then(
        (result): ArticlesResponse => {
          cached = { result, loadedAt: now() };
          return result;
        },
        (error): ArticlesResponse => ({ ok: false, message: error instanceof Error ? error.message : String(error) }),
      )
      .finally(() => (pending = undefined));
    return pending;
  };
}
