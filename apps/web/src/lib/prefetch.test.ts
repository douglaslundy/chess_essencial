import { afterEach, describe, expect, it, vi } from 'vitest';

import { prefetch, takePrefetched } from './prefetch';

afterEach(() => vi.useRealTimers());

describe('prefetch', () => {
  it('loads once ahead and hands the answer to the page a single time', async () => {
    const load = vi.fn(() => Promise.resolve('data'));
    prefetch('a', load);
    prefetch('a', load);
    expect(load).toHaveBeenCalledTimes(1);
    expect(await takePrefetched('a', load)).toBe('data');
    expect(load).toHaveBeenCalledTimes(1);
    await takePrefetched('a', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('loads again when the prefetched answer is old', async () => {
    vi.useFakeTimers();
    const load = vi.fn(() => Promise.resolve('data'));
    prefetch('b', load);
    vi.advanceTimersByTime(61_000);
    await takePrefetched('b', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('forgets a failed prefetch', async () => {
    const failing = vi.fn(() => Promise.reject(new Error('offline')));
    prefetch('c', failing);
    await Promise.resolve();
    const load = vi.fn(() => Promise.resolve('ok'));
    expect(await takePrefetched('c', load)).toBe('ok');
  });
});
