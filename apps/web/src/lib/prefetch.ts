// Lists start loading the first items (and any item the finger or mouse reaches) before the click,
// so the study page opens with its data already on the way. Each prefetched answer is used once.
const MAX_AGE_MS = 60_000;
const pending = new Map<string, { at: number; promise: Promise<unknown> }>();

export function prefetch<T>(key: string, load: () => Promise<T>): void {
  const current = pending.get(key);
  if (current && Date.now() - current.at < MAX_AGE_MS) return;
  const promise = load();
  promise.catch(() => pending.delete(key));
  pending.set(key, { at: Date.now(), promise });
}

/** The prefetched answer when there is a fresh one, else a normal load. */
export function takePrefetched<T>(key: string, load: () => Promise<T>): Promise<T> {
  const current = pending.get(key);
  pending.delete(key);
  if (current && Date.now() - current.at < MAX_AGE_MS) return current.promise as Promise<T>;
  return load();
}
