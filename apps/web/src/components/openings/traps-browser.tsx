'use client';

import type { OpeningLine } from '@xadrez/contracts';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import styles from '@/components/library/library.module.css';
import { useWatched } from '@/components/library/watched-games';
import {
  inView,
  PREFETCH_FIRST,
  WatchedFilter,
  type WatchedView,
} from '@/components/library/watched-filter';
import { api } from '@/lib/api/client';

import { prefetchOpening } from './opening-data';

const token = () => window.localStorage.getItem('xadrez.access_token') ?? '';

export function TrapsBrowser() {
  const [side, setSide] = useState<'black' | 'white'>('white');
  const [traps, setTraps] = useState<OpeningLine[] | null>(null);
  const [due, setDue] = useState<OpeningLine[]>([]);
  const [query, setQuery] = useState('');
  const { ready, watched } = useWatched('opening');
  const [view, setView] = useState<WatchedView>('pending');
  const [status, setStatus] = useState('Carregando as armadilhas…');

  useEffect(() => {
    api
      .listDueOpenings(token(), 'trap')
      .then(setDue)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        api
          .searchOpenings({ kind: 'trap', q: query.trim() || undefined }, token())
          .then((items) => {
            setTraps(items);
            setStatus('');
          })
          .catch((error: unknown) =>
            setStatus(error instanceof Error ? error.message : 'Falha ao carregar as armadilhas.'),
          );
      },
      query ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [query]);

  const shown = (ready ? (traps ?? []) : []).filter(
    (trap) => trap.side === side && inView(view, watched.has(trap.id)),
  );
  const firstIds = shown
    .slice(0, PREFETCH_FIRST)
    .map((trap) => trap.id)
    .join();

  // The first cards start loading right away, so opening one does not wait.
  useEffect(() => {
    for (const id of firstIds ? firstIds.split(',') : []) prefetchOpening(id);
  }, [firstIds]);

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <span>Estudo</span>
        <h1>Armadilhas</h1>
        <p>
          Armadilhas clássicas de abertura. Escolha o lado que arma a armadilha: você estuda cada
          lance, treina de memória e joga contra o bot, que cai nela.
        </p>
      </header>

      {due.length > 0 ? (
        <section className={styles.filters} aria-label="Para repetir hoje">
          <strong>Para repetir hoje</strong>
          {due.map((line) => (
            <Link href={`/app/aberturas/${line.id}?modo=treino`} key={line.id}>
              {line.name}
            </Link>
          ))}
        </section>
      ) : null}

      <div className={styles.filters}>
        <div role="group" aria-label="Lado que arma a armadilha">
          <button
            aria-pressed={side === 'white'}
            className={side === 'white' ? `${styles.button} ${styles.primary}` : styles.button}
            onClick={() => setSide('white')}
            type="button"
          >
            Com as brancas
          </button>{' '}
          <button
            aria-pressed={side === 'black'}
            className={side === 'black' ? `${styles.button} ${styles.primary}` : styles.button}
            onClick={() => setSide('black')}
            type="button"
          >
            Com as pretas
          </button>
        </div>
        <WatchedFilter onChange={setView} value={view} />
        <label>
          Buscar uma armadilha pelo nome
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ex.: Légal"
            value={query}
          />
        </label>
      </div>

      <p aria-live="polite" className={styles.status}>
        {status ||
          (!ready
            ? 'Carregando as armadilhas…'
            : shown.length > 0
              ? ''
              : view === 'pending'
                ? 'Você já assistiu todas as armadilhas deste lado.'
                : 'Nenhuma armadilha encontrada neste filtro.')}
      </p>

      <ul className={styles.list}>
        {shown.map((trap) => (
          <li
            className={watched.has(trap.id) ? `${styles.card} ${styles.watched}` : styles.card}
            key={trap.id}
            onPointerEnter={() => prefetchOpening(trap.id)}
            onTouchStart={() => prefetchOpening(trap.id)}
          >
            {trap.trapRank ? <span className={styles.meta}>#{trap.trapRank} </span> : null}
            <Link className={styles.cardLink} href={`/app/aberturas/${trap.id}`}>
              <strong>{trap.name}</strong>
            </Link>
            <span className={styles.meta}> ({Math.ceil(trap.plyCount / 2)} lances)</span>
            {watched.has(trap.id) ? <span className={styles.watchedBadge}>✓ Assistida</span> : null}
            <span className={styles.meta}>{trap.trapIdea}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
