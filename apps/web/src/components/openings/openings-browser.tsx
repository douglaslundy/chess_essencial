'use client';

import type { OpeningFamily, OpeningLine } from '@xadrez/contracts';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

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

export function OpeningsBrowser() {
  const [side, setSide] = useState<'black' | 'white'>('white');
  const [families, setFamilies] = useState<OpeningFamily[]>([]);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<OpeningLine[]>([]);
  const [due, setDue] = useState<OpeningLine[]>([]);
  const { ready, watched } = useWatched('opening');
  const [view, setView] = useState<WatchedView>('pending');
  const [status, setStatus] = useState('Carregando as aberturas…');

  useEffect(() => {
    api
      .listDueOpenings(token())
      .then(setDue)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    api
      .listOpeningFamilies(side, token())
      .then((items) => {
        setFamilies(items);
        setStatus('');
      })
      .catch((error: unknown) =>
        setStatus(error instanceof Error ? error.message : 'Falha ao carregar as aberturas.'),
      );
  }, [side]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      queueMicrotask(() => setFound([]));
      return;
    }
    const timer = setTimeout(() => {
      api
        .searchOpenings({ q: text }, token())
        .then(setFound)
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  // A family is watched once every variation was; pending families open on the first one left.
  const shownFamilies = useMemo(
    () =>
      (ready ? families : [])
        .map((family) => {
          const seen = family.lineIds.filter((id) => watched.has(id)).length;
          const next = family.lineIds.find((id) => !watched.has(id));
          const openId = view === 'pending' && next ? next : family.startId;
          return { ...family, done: seen === family.lineIds.length, openId, seen };
        })
        .filter((family) => inView(view, family.done)),
    [families, ready, view, watched],
  );
  const shownFound = useMemo(
    () => (ready ? found.filter((line) => inView(view, watched.has(line.id))) : []),
    [found, ready, view, watched],
  );
  const searching = query.trim().length >= 2;

  // The first cards start loading right away, so opening one does not wait.
  useEffect(() => {
    if (searching) {
      for (const line of shownFound.slice(0, PREFETCH_FIRST)) prefetchOpening(line.id, line.family);
    } else {
      for (const family of shownFamilies.slice(0, PREFETCH_FIRST)) {
        prefetchOpening(family.openId, family.family);
      }
    }
  }, [searching, shownFamilies, shownFound]);

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <span>Estudo</span>
        <h1>Aberturas</h1>
        <p>
          Escolha uma abertura e entre nela: você estuda cada lance, treina de memória e joga contra
          o bot. As mais jogadas aparecem primeiro.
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
        <div role="group" aria-label="Lado">
          <button
            aria-pressed={side === 'white'}
            className={side === 'white' ? `${styles.button} ${styles.primary}` : styles.button}
            onClick={() => setSide('white')}
            type="button"
          >
            Brancas
          </button>{' '}
          <button
            aria-pressed={side === 'black'}
            className={side === 'black' ? `${styles.button} ${styles.primary}` : styles.button}
            onClick={() => setSide('black')}
            type="button"
          >
            Pretas
          </button>
        </div>
        <WatchedFilter onChange={setView} value={view} />
        <label>
          Buscar uma variação pelo nome
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ex.: Najdorf"
            value={query}
          />
        </label>
      </div>

      <p aria-live="polite" className={styles.status}>
        {status}
      </p>

      {searching ? (
        <ul className={styles.list}>
          {ready && shownFound.length === 0 ? (
            <li className={styles.status}>Nenhuma variação encontrada neste filtro.</li>
          ) : null}
          {shownFound.map((line) => (
            <li
              className={watched.has(line.id) ? `${styles.card} ${styles.watched}` : styles.card}
              key={line.id}
              onPointerEnter={() => prefetchOpening(line.id, line.family)}
              onTouchStart={() => prefetchOpening(line.id, line.family)}
            >
              <Link className={styles.cardLink} href={`/app/aberturas/${line.id}`}>
                <strong>{line.name}</strong>
              </Link>
              {watched.has(line.id) ? (
                <span className={styles.watchedBadge}>✓ Assistida</span>
              ) : null}
              <span className={styles.meta}>
                {line.eco} · {line.pgn}
                {line.games ? ` · ${line.games.toLocaleString('pt-BR')} partidas` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className={styles.list}>
          {ready && !status && shownFamilies.length === 0 ? (
            <li className={styles.status}>
              {view === 'pending'
                ? 'Você já assistiu todas as aberturas deste lado.'
                : 'Nenhuma abertura neste filtro.'}
            </li>
          ) : null}
          {shownFamilies.map((family, position) => (
            <li
              className={family.done ? `${styles.card} ${styles.watched}` : styles.card}
              key={family.family}
              onPointerEnter={() => prefetchOpening(family.openId, family.family)}
              onTouchStart={() => prefetchOpening(family.openId, family.family)}
            >
              <Link className={styles.cardLink} href={`/app/aberturas/${family.openId}`}>
                <strong>
                  {position + 1}. {family.family}
                </strong>
              </Link>
              <span className={styles.meta}>
                {family.games.toLocaleString('pt-BR')} partidas · {family.lines} variações ·{' '}
                {family.seen}/{family.lines} assistidas
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
