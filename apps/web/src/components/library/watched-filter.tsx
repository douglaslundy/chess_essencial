import styles from './library.module.css';

export type WatchedView = 'pending' | 'watched' | 'all';

const OPTIONS: Array<[WatchedView, string]> = [
  ['pending', 'Pendentes'],
  ['watched', 'Assistidas'],
  ['all', 'Todas'],
];

export const inView = (view: WatchedView, watched: boolean) =>
  view === 'all' || (view === 'watched') === watched;

/** Pendentes / Assistidas / Todas, shared by the library, openings and traps lists. */
export function WatchedFilter({
  onChange,
  value,
}: {
  onChange: (view: WatchedView) => void;
  value: WatchedView;
}) {
  return (
    <div aria-label="Mostrar" className={styles.segmented} role="group">
      {OPTIONS.map(([view, label]) => (
        <button
          aria-pressed={value === view}
          className={value === view ? `${styles.button} ${styles.primary}` : styles.button}
          key={view}
          onClick={() => onChange(view)}
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** How many items to load ahead when a list appears. */
export const PREFETCH_FIRST = 4;
