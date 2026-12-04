import { metSentence } from '../shared/context.ts';
import { shortGloss } from '../shared/gloss.ts';
import { addStamp } from '../shared/history.ts';
import { numberedToMarked } from '../shared/pinyin.ts';
import { dayKeyLocal } from '../shared/time.ts';
import type { Context, Entry, LogEvent, Status, WordRecord } from '../shared/types.ts';

type Local = typeof browser.storage.local & { getKeys?: () => Promise<string[]> };

/** The stored keys that start with `prefix`, without reading everything else (newer browsers). */
export async function storedKeys(prefix: string): Promise<string[]> {
  const local = browser.storage.local as Local;
  try {
    if (local.getKeys) return (await local.getKeys()).filter((k) => k.startsWith(prefix));
  } catch {
    /* fall through to the full read */
  }
  return Object.keys(await local.get(null)).filter((k) => k.startsWith(prefix));
}

/**
 * The stored items whose key starts with `prefix`. The word list is read every time the
 * background starts (in Chrome, after every idle half minute): saved transcripts and logs,
 * which can be megabytes, are left alone.
 */
export async function stored(prefix: string): Promise<Record<string, unknown>> {
  const local = browser.storage.local as Local;
  if (!local.getKeys) {
    const all = await local.get(null);
    return Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith(prefix)));
  }
  const keys = await storedKeys(prefix);
  return keys.length ? local.get(keys) : {};
}

/**
 * The single word list shared by every page. Each word lives under its own
 * storage key ("w:<word>") so writes stay small; content scripts watch
 * storage.onChanged for live status coloring.
 */
export class Store {
  words = new Map<string, WordRecord>();
  private pendingLog: LogEvent[] = [];
  private logTimer: ReturnType<typeof setTimeout> | undefined;
  private recentLooks = new Map<string, number>();

  async load() {
    const all = await stored('w:');
    const migrate: Record<string, WordRecord> = {};
    for (const [k, v] of Object.entries(all)) {
      const rec = v as WordRecord;
      // "Difficult" was renamed "Learning".
      if ((rec.s as string) === 'difficult' || rec.hist.some((h) => (h.s as string) === 'difficult')) {
        if ((rec.s as string) === 'difficult') rec.s = 'learning';
        rec.hist = rec.hist.map((h) => ((h.s as string) === 'difficult' ? { ...h, s: 'learning' } : h));
        migrate[k] = rec;
      }
      this.words.set(k.slice(2), rec);
    }
    if (Object.keys(migrate).length) await browser.storage.local.set(migrate);
  }

  statuses(): Record<string, Status> {
    const out: Record<string, Status> = {};
    for (const [w, r] of this.words) out[w] = r.s;
    return out;
  }

  async setStatus(word: string, status: Status | null, entry?: Entry, ctx?: Context) {
    const now = Date.now();
    const prev = this.words.get(word);
    this.log({ at: now, k: 'status', w: word, s: status, from: prev?.s ?? null });
    if (!status) {
      this.words.delete(word);
      await browser.storage.local.remove('w:' + word);
      return;
    }
    const rec: WordRecord = prev ?? { w: word, s: status, added: now, updated: now, hist: [], looks: 0, ctx: [] };
    if (prev?.s !== status) rec.hist = addStamp(rec.hist, now, status);
    rec.s = status;
    rec.updated = now;
    if (entry) {
      rec.p = numberedToMarked(entry.tw || entry.py);
      rec.g = shortGloss(entry);
    }
    if (ctx) addContext(rec, ctx);
    this.words.set(word, rec);
    await browser.storage.local.set({ ['w:' + word]: rec });
  }

  /** A deliberate lookup (click, or a popup that stayed open). */
  async looked(word: string, src: 'yt' | 'nf' | 'web', url?: string, ctx?: Context) {
    const now = Date.now();
    const last = this.recentLooks.get(word) ?? 0;
    if (now - last < 10 * 60_000) return; // same word within 10 min counts once
    this.recentLooks.set(word, now);
    this.log({ at: now, k: 'look', w: word, src, url });
    const rec = this.words.get(word);
    if (rec) {
      rec.looks++;
      if (ctx) addContext(rec, ctx);
      await browser.storage.local.set({ ['w:' + word]: rec });
    }
  }

  /** Forget a sentence the word was met in (the × in the card). */
  async removeContext(word: string, text: string) {
    const rec = this.words.get(word);
    if (!rec) return;
    rec.ctx = rec.ctx.filter((c) => c.text !== text);
    await browser.storage.local.set({ ['w:' + word]: rec });
  }

  log(ev: LogEvent) {
    this.pendingLog.push(ev);
    clearTimeout(this.logTimer);
    this.logTimer = setTimeout(() => this.flushLog(), 3000);
  }

  async flushLog() {
    if (!this.pendingLog.length) return;
    const byDay = new Map<string, LogEvent[]>();
    for (const ev of this.pendingLog) {
      const k = 'log:' + dayKeyLocal(ev.at);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k)!.push(ev);
    }
    this.pendingLog = [];
    const existing = await browser.storage.local.get([...byDay.keys()]);
    const update: Record<string, LogEvent[]> = {};
    for (const [k, evs] of byDay) update[k] = [...((existing[k] as LogEvent[]) ?? []), ...evs];
    await browser.storage.local.set(update);
  }

  async allLogs(): Promise<LogEvent[]> {
    await this.flushLog();
    const all = await stored('log:');
    return Object.keys(all)
      .sort()
      .flatMap((k) => all[k] as LogEvent[]);
  }

  /**
   * Start over (the Dashboard's Reset): every word and saved sentence goes, in one storage write, so
   * sync sends one deletion per item (a tombstone newer than anything else has) and the list doesn't
   * come back from another browser. Logs (what you watched) stay.
   */
  async reset(): Promise<number> {
    const keys = [...(await storedKeys('w:')), ...(await storedKeys('sav:'))];
    const n = this.words.size;
    this.words.clear();
    if (keys.length) await browser.storage.local.remove(keys);
    return n;
  }

  /** Bulk import (known-words file, backups). Existing records keep their history. */
  async importWords(recs: WordRecord[], mode: 'merge' | 'replace' = 'merge') {
    const update: Record<string, WordRecord> = {};
    for (const r of recs) {
      const prev = this.words.get(r.w);
      if (prev && mode === 'merge') {
        if (prev.s === r.s) continue;
        if (r.updated <= prev.updated) continue;
      }
      this.words.set(r.w, r);
      update['w:' + r.w] = r;
    }
    if (Object.keys(update).length) await browser.storage.local.set(update);
    return Object.keys(update).length;
  }
}

function addContext(rec: WordRecord, ctx: Context) {
  // Just the sentence with the word in it: a text without the word isn't where you met it.
  const text = metSentence(ctx, rec.w, 300);
  if (!text || rec.ctx.some((c) => c.text === text)) return;
  rec.ctx.unshift({ ...ctx, text });
  rec.ctx = rec.ctx.slice(0, 5);
}
