import type { Status } from './types.ts';

export type Stamp = { t: number; s: Status };

/** Changes this close together count as one (flipping a word back and forth leaves only where it landed). */
export const SETTLE_MS = 10 * 60_000;

/**
 * A status change added to a word's history. A change within SETTLE_MS of the last one replaces it, and a
 * change that lands back on the status before that one removes both (Known → Fresh → Known in a minute is
 * still just Known). Returns a new array.
 */
export function addStamp(hist: readonly Stamp[], t: number, s: Status): Stamp[] {
  const out = [...hist];
  const last = out[out.length - 1];
  if (last && t - last.t < SETTLE_MS && t >= last.t) out.pop();
  if (out[out.length - 1]?.s !== s) out.push({ t, s });
  return out;
}

/**
 * A history as shown: runs of changes within SETTLE_MS of each other become the last one, and an entry
 * equal to the one before it goes. For histories written before addStamp (or by an older extension).
 */
export function settledHistory(hist: readonly Stamp[]): Stamp[] {
  const runs: Stamp[] = [];
  const sorted = [...hist].sort((a, b) => a.t - b.t);
  sorted.forEach((x, i) => {
    const next = sorted[i + 1];
    if (!next || next.t - x.t >= SETTLE_MS) runs.push(x);
  });
  return runs.filter((x, i) => i === 0 || runs[i - 1].s !== x.s);
}
