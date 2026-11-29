import { useEffect, useState } from 'react';

import { api, getStoredUserId } from '@/lib/api/client';

/** Library games use 'game'; openings and traps are both opening lines, so they use 'opening'. */
export type WatchedKind = 'game' | 'opening';

const token = () => window.localStorage.getItem('xadrez.access_token') ?? '';

// Older versions kept the marks only in this browser, games and openings in one list.
const legacyKey = () => `xadrez.library_watched.${getStoredUserId() ?? 'anon'}`;

function readLegacy(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(legacyKey()) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Sends the browser-only marks to the account once, then forgets them locally. */
async function uploadLegacy(): Promise<void> {
  const ids = readLegacy();
  if (ids.length === 0) return;
  // The ids are UUIDs of different tables, so a mark under the wrong kind never matches anything.
  await Promise.all([
    api.markStudyItemsDone('game', ids, token()),
    api.markStudyItemsDone('opening', ids, token()),
  ]);
  window.localStorage.removeItem(legacyKey());
}

/** What the player already watched, kept in the account so every device shows the same marks. */
export async function readWatched(kind: WatchedKind): Promise<Set<string>> {
  const legacy = readLegacy();
  await uploadLegacy().catch(() => undefined);
  const ids = await api.listStudyItemsDone(kind, token()).catch(() => [] as string[]);
  return new Set([...ids, ...legacy]);
}

export function markWatched(kind: WatchedKind, id: string): void {
  void api.markStudyItemDone(kind, id, token()).catch(() => undefined);
}

/** `ready` turns true once the marks arrived, so lists can filter without flashing. */
export function useWatched(kind: WatchedKind): { ready: boolean; watched: Set<string> } {
  const [state, setState] = useState({ ready: false, watched: new Set<string>() });
  useEffect(() => {
    let live = true;
    void readWatched(kind).then((watched) => {
      if (live) setState({ ready: true, watched });
    });
    return () => {
      live = false;
    };
  }, [kind]);
  return state;
}
