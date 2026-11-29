// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { markWatched, readWatched } from './watched-games';

const listed = vi.fn();
const marked = vi.fn();
const bulk = vi.fn();
vi.mock('@/lib/api/client', () => ({
  getStoredUserId: () => null,
  api: {
    listStudyItemsDone: (...args: unknown[]) => listed(...args),
    markStudyItemDone: (...args: unknown[]) => marked(...args),
    markStudyItemsDone: (...args: unknown[]) => bulk(...args),
  },
}));

afterEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});

describe('watched items, saved in the account', () => {
  it('reads the marks from the API', async () => {
    listed.mockResolvedValue(['a', 'b']);
    expect([...(await readWatched('opening'))].sort()).toEqual(['a', 'b']);
    expect(listed).toHaveBeenCalledWith('opening', '');
    expect(bulk).not.toHaveBeenCalled();
  });

  it('sends the marks an older version kept in the browser, then forgets them', async () => {
    window.localStorage.setItem('xadrez.library_watched.anon', JSON.stringify(['old']));
    listed.mockResolvedValue([]);
    bulk.mockResolvedValue(undefined);
    expect([...(await readWatched('game'))]).toEqual(['old']);
    expect(bulk).toHaveBeenCalledWith('game', ['old'], '');
    expect(bulk).toHaveBeenCalledWith('opening', ['old'], '');
    expect(window.localStorage.getItem('xadrez.library_watched.anon')).toBeNull();
  });

  it('keeps the local marks when the upload fails', async () => {
    window.localStorage.setItem('xadrez.library_watched.anon', '["old"]');
    bulk.mockRejectedValue(new Error('offline'));
    listed.mockRejectedValue(new Error('offline'));
    expect([...(await readWatched('game'))]).toEqual(['old']);
    expect(window.localStorage.getItem('xadrez.library_watched.anon')).toBe('["old"]');
  });

  it('marks one item', () => {
    marked.mockResolvedValue(undefined);
    markWatched('game', 'x');
    expect(marked).toHaveBeenCalledWith('game', 'x', '');
  });
});
