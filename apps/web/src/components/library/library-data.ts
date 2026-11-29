import { api } from '@/lib/api/client';
import { prefetch, takePrefetched } from '@/lib/prefetch';

const getGame = (id: string) => () => {
  const token = window.localStorage.getItem('xadrez.access_token') ?? '';
  return Promise.all([api.getLibraryGame(id, token), api.getLibraryReview(id, token)]);
};

export const loadLibraryGame = (id: string) => takePrefetched(`library:${id}`, getGame(id));
export const prefetchLibraryGame = (id: string) => prefetch(`library:${id}`, getGame(id));
