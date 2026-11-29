import { api } from '@/lib/api/client';
import { prefetch, takePrefetched } from '@/lib/prefetch';

const token = () => window.localStorage.getItem('xadrez.access_token') ?? '';
const getLine = (id: string) => () => api.getOpening(id, token());
const getFamily = (family: string) => () => api.searchOpenings({ family }, token());

export const loadOpening = (id: string) => takePrefetched(`opening:${id}`, getLine(id));
export const loadFamily = (family: string) => takePrefetched(`family:${family}`, getFamily(family));

/** Starts loading a line (and the variations list of its family) before it is opened. */
export function prefetchOpening(id: string, family?: string): void {
  prefetch(`opening:${id}`, getLine(id));
  if (family) prefetch(`family:${family}`, getFamily(family));
}
