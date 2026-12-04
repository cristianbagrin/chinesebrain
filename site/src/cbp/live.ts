// Chinese Brain ↔ Plus, live (his call, 2026-12-03: "a one-to-one sync from both sides… almost instant"). Plain code,
// no AI: the same three steps the nightly ran once a day, now run seconds after either side changes a word.
//   - he marks a word in the extension → its sync reaches his account (worker.js POST sync) → `poke`
//   - Plus changes known-words or the queue (a test, an essay, set_known, add_words: plus.ts `change`) → `poke`
// Cards carded on the board are filed the same way (`fileSoon`): the word turns L, leaves the queue, and Next up refills
// within a minute (the board re-reads its data each minute) instead of at night.
// `poke` waits a few seconds so a burst of changes runs once, and a lock keeps two runs from overlapping. The nightly
// still runs the same steps at 5:30 am (and every K and L on Mondays): a safety net if a run here was cut short.
import * as E from './engine.ts';
import { loadFiles, getDoc, listDocs, change, today as taipeiToday } from './plus.ts';
import { readMarks, writeBack, freshBack, saveFiles, putDoc, cursorMayAdvance, meta, setMeta, type Brain, type Env } from './nightly.ts';

/** How long a burst of changes is waited out, and how long a run may hold the lock before another may take it. */
export const QUIET_MS = 4_000, LOCK_MS = 60_000;

/** Is this change one that can matter to Plus? A word whose status changed just now (its last `hist` entry is as new
 *  as the record), a word deleted, a sentence saved. A lookup only moves `updated`, and is skipped. */
export function matters(c: { k?: unknown; v?: unknown; t?: unknown }) {
  const k = String(c?.k ?? '');
  if (k.startsWith('sav:')) return true;
  if (!k.startsWith('w:')) return false;
  const v = c.v as { updated?: number; hist?: { t: number }[] } | null | undefined;
  if (!v) return true;
  const last = v.hist?.length ? v.hist[v.hist.length - 1].t : 0;
  return !!last && last >= (Number(v.updated) || 0) - 5_000;
}

/** Take the lock: true when no other run holds it (or its holder is older than LOCK_MS). Compare-and-set in D1. */
async function lock(env: Env, now: number) {
  await env.CBP.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('brain_lock', '0')").run();
  const r = await env.CBP.prepare("UPDATE meta SET v = ? WHERE k = 'brain_lock' AND CAST(v AS INTEGER) < ?").bind(String(now), now - LOCK_MS).run();
  return ((r as { meta?: { changes?: number } }).meta?.changes ?? 0) > 0;
}
const unlock = (env: Env) => env.CBP.prepare("UPDATE meta SET v = '0' WHERE k = 'brain_lock'").run();

/** One run: his marks in, Plus's K/L out, the 新 queue out, the board's numbers again. Returns what it did. */
export async function liveSync(env: Env, brain: Brain, o: { why?: string; dry?: boolean } = {}) {
  const day = taipeiToday(), said: string[] = [];
  if (!(await lock(env, Date.now()))) return ['busy: another run has it'];
  try {
    const before = await loadFiles(env as never), files: E.Files = new Map(before);
    const boardData = ((await getDoc(env as never, 'board', 'data')) ?? {}) as Record<string, unknown>;
    const marks = await readMarks(env, brain, files, day, said);
    if (o.dry) return said;
    const refused: string[] = [];
    const changed = await saveFiles(env, before, files, said, refused);
    const merged = !!marks && cursorMayAdvance(refused);
    if (merged) await env.CBP.batch([setMeta(env, 'brain_seq', String(marks!.seq)), setMeta(env, 'brain_at', String(marks!.now))]);
    const now = Date.now();
    if (!refused.includes(E.KW)) await writeBack(env, brain, files, day, now, said).catch((e) => said.push(`! not written back: ${(e as Error).message}`));
    let dropped = 0;
    if (merged && !refused.includes(E.LN)) {
      const drop = await freshBack(env, brain, files, now, said).catch((e) => (said.push(`! 新 not sent: ${(e as Error).message}`), [] as string[]));
      if (drop.length) {
        const was = new Map(files), q = E.loadQueue(files);
        for (const w of drop) q.remove(w);
        q.save(files, day);
        dropped = await saveFiles(env, was, files, said);
      }
    }
    // the board's lists and numbers, when a mark came in or a word left the queue
    if (changed || dropped) {
      files.set(E.BOARD_DATA, JSON.stringify(boardData));
      await putDoc(env, 'board', 'data', E.boardPayload(files, day) as never, 'update');
    }
    return said;
  } finally {
    await setMeta(env, 'brain_live', JSON.stringify({ at: Date.now(), why: o.why ?? '', said: said.slice(0, 40) })).run().catch(() => {});
    await unlock(env).catch(() => {});
  }
}

/** A change happened: run once things go quiet. Each poke stamps its time; after QUIET_MS only the latest poke runs.
 *  `wait` is the caller's ctx.waitUntil (the response doesn't wait for the sync). */
export function poke(env: Env, brain: () => Promise<Brain | null>, why: string, wait: (p: Promise<unknown>) => void) {
  const at = Date.now();
  wait((async () => {
    await setMeta(env, 'brain_poke', String(at)).run();
    await new Promise((r) => setTimeout(r, QUIET_MS));
    if (Number(await meta(env, 'brain_poke')) !== at) return; // a later poke runs instead
    const b = await brain();
    if (!b) return;
    const said = await liveSync(env, b, { why });
    // the lock was busy: try once more after the running one is likely done
    if (said[0]?.startsWith('busy')) {
      await new Promise((r) => setTimeout(r, QUIET_MS * 3));
      if (Number(await meta(env, 'brain_poke')) === at) await liveSync(env, b, { why: why + ' (again)' });
    }
  })().catch((e) => console.error('live sync', e)));
}

/** The cards he carded on the board, filed now (engine fileCards: the word goes L, the queue moves on; the ledger keeps
 *  each card filed once, so the nightly finds nothing left to do), and the board's Next up and numbers again. */
export async function fileCardsNow(env: Env) {
  const day = taipeiToday(), said: string[] = [];
  const docs = async (col: string) => Object.fromEntries((await listDocs(env as never, col)).map((d) => [d.id, d.data]));
  const [cards, notes] = await Promise.all([docs('cards'), docs('notes')]);
  // change(): saved with history, and a word that turned L goes to Chinese Brain too (plus.ts wordsChanged)
  await change(env as never, (f) => (said.push(...E.fileCards(f, cards as never, notes as never, day)), ''));
  if (said.some((x) => x.startsWith('filed '))) {
    const files = await loadFiles(env as never);
    files.set(E.BOARD_DATA, JSON.stringify((await getDoc(env as never, 'board', 'data')) ?? {}));
    await putDoc(env, 'board', 'data', E.boardPayload(files, day) as never, 'update');
  }
  return said;
}
/** A card was carded (or un-carded): file it once things go quiet, as `poke` does for words. */
export function fileSoon(env: Env, wait: (p: Promise<unknown>) => void) {
  const at = Date.now();
  wait((async () => {
    await setMeta(env, 'cards_poke', String(at)).run();
    await new Promise((r) => setTimeout(r, QUIET_MS));
    if (Number(await meta(env, 'cards_poke')) !== at) return;
    await fileCardsNow(env);
  })().catch((e) => console.error('file cards', e)));
}
