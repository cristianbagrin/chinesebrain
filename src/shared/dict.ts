import type { Entry, LookupMatch, Token } from './types.ts';

export const CJK = /[㐀-䶿一-鿿豈-﫿]/;
const MAX_WORD = 8;

/**
 * In-memory CC-CEDICT with Taiwan readings, built from static/data/dict.tsv.gz, plus
 * names and foods (static/data/names.tsv.gz) and phrases you stamped yourself.
 */
export class Dictionary {
  entries: Entry[] = [];
  private index = new Map<string, number[]>();

  static fromTsv(text: string): Dictionary {
    const d = new Dictionary();
    let start = 0;
    while (start < text.length) {
      let end = text.indexOf('\n', start);
      if (end < 0) end = text.length;
      if (text.charCodeAt(start) !== 35 /* # */ && end > start) {
        const f = text.slice(start, end).split('\t');
        const e: Entry = {
          trad: f[0],
          simp: f[1],
          py: f[2],
          tw: f[3],
          defs: f[4].split('/'),
          zipf: Number(f[5]) || 0,
          tocfl: Number(f[6]) || 0,
        };
        const i = d.entries.push(e) - 1;
        d.add(e.trad, i);
        if (e.simp !== e.trad) d.add(e.simp, i);
      }
      start = end + 1;
    }
    d.computeRanks();
    d.addTaiAliases();
    return d;
  }

  /** People write 台 for 臺 (台東, 台中): every 臺 word can be found that way too. */
  private addTaiAliases() {
    this.entries.forEach((e, i) => {
      if (!e.trad.includes('臺')) return;
      const alias = e.trad.replaceAll('臺', '台');
      // A word already written with 台 (CC-CEDICT has some) keeps its own entries.
      if (alias !== e.simp && !this.index.has(alias)) this.add(alias, i);
    });
  }

  /**
   * A word that is not in the dictionary (a name you stamped from a selection). The
   * reading comes from the words inside it when `py` is empty. False when it was already known.
   */
  addWord(e: Entry): boolean {
    if (this.index.has(e.trad)) return false;
    const i = this.entries.push(e) - 1;
    this.add(e.trad, i);
    if (e.simp && e.simp !== e.trad) this.add(e.simp, i);
    return true;
  }

  /** Reading of a word from its parts (names come without one): 野柳 -> ye3 liu3. */
  private fillReading(e: Entry) {
    e.py = '-'; // guards against coming back here while splitting
    const sylls = this.split(e.trad).map((part) => {
      const x = [...part].length === 1 ? this.charEntry(part) : this.get(part)[0];
      return x ? x.tw || x.py : '';
    });
    e.py = sylls.map((x) => x || '?').join(' ');
  }

  /** Frequency rank per headword (1 = most common), from the Zipf scores. */
  private computeRanks() {
    const best = new Map<string, number>();
    for (const e of this.entries) if (e.zipf > (best.get(e.trad) ?? 0)) best.set(e.trad, e.zipf);
    const order = [...best].sort((a, b) => b[1] - a[1]);
    const rank = new Map<string, number>();
    order.forEach(([w], i) => rank.set(w, i + 1));
    for (const e of this.entries) e.rank = rank.get(e.trad) ?? 0;
  }

  /** The best entry for a single character read as `syllable` (numbered, e.g. "dian4"). */
  charEntry(ch: string, syllable?: string): Entry | undefined {
    // Only entries whose traditional form is this character (台 is also the simplified form of 檯/颱).
    const all = this.get(ch);
    let list = all.filter((e) => e.trad === ch).length ? all.filter((e) => e.trad === ch) : all;
    // 台 is listed as "variant of 臺": use the main form's senses.
    const v = /variant of ([^|\[\s]+)\|/.exec(list.map((e) => e.defs.join('/')).join('/'));
    if (v && list.every((e) => /^\(classical\)|variant of/.test(e.defs[0] ?? '') || e.defs.length <= 2)) {
      const main = this.get(v[1]).filter((e) => e.trad === v[1]);
      if (main.length) list = main;
    }
    if (!syllable) return list[0];
    const read = (e: Entry) => (e.tw || e.py).toLowerCase();
    const want = syllable.toLowerCase();
    const bare = (x: string) => x.replace(/[1-5]$/, '');
    return list.find((e) => read(e) === want) ?? list.find((e) => bare(read(e)) === bare(want)) ?? list[0];
  }

  private add(key: string, i: number) {
    const list = this.index.get(key);
    if (list) list.push(i);
    else this.index.set(key, [i]);
  }

  has(word: string): boolean {
    return this.index.has(word);
  }

  /** All entries for a headword (either script), best first. */
  get(word: string): Entry[] {
    const ids = this.index.get(word);
    if (!ids) return [];
    for (const i of ids) if (!this.entries[i].py) this.fillReading(this.entries[i]);
    return rankEntries(
      ids.map((i) => this.entries[i]),
      word,
    );
  }

  /** Longest-prefix matches for text starting at the cursor, longest first. */
  lookup(text: string, max = 4): LookupMatch[] {
    if (!text || !CJK.test(text[0])) return [];
    const out: LookupMatch[] = [];
    for (let len = Math.min(MAX_WORD, text.length); len >= 1 && out.length < max; len--) {
      const s = text.slice(0, len);
      const entries = this.get(s);
      if (entries.length) out.push({ text: s, word: entries[0].trad, entries });
    }
    return out;
  }

  /** log10 probability-ish score for a dictionary word. */
  private score(word: string): number {
    const entries = this.get(word);
    if (!entries.length) return word.length === 1 ? -14 : -Infinity;
    const zipf = Math.max(...entries.map((e) => e.zipf));
    if (zipf > 0) return zipf / 10 - 9;
    return word.length === 1 ? -9 : -8.6;
  }

  /**
   * Split a line into words: dynamic programming over dictionary words,
   * maximizing the summed log-frequency (a unigram model, like jieba).
   */
  segment(line: string): Token[] {
    const tokens: Token[] = [];
    // Split into CJK runs and everything else.
    const re = /[㐀-䶿一-鿿豈-﫿]+|[^㐀-䶿一-鿿豈-﫿]+/g;
    for (const m of line.matchAll(re)) {
      const run = m[0];
      if (!CJK.test(run[0])) {
        tokens.push({ text: run });
        continue;
      }
      const n = run.length;
      const best = new Array<number>(n + 1).fill(-Infinity);
      const back = new Array<number>(n + 1).fill(0);
      best[0] = 0;
      for (let i = 0; i < n; i++) {
        if (best[i] === -Infinity) continue;
        for (let len = 1; len <= MAX_WORD && i + len <= n; len++) {
          const s = run.slice(i, i + len);
          const sc = len === 1 || this.index.has(s) ? this.score(s) : -Infinity;
          if (sc === -Infinity) continue;
          const v = best[i] + sc;
          if (v > best[i + len]) {
            best[i + len] = v;
            back[i + len] = i;
          }
        }
      }
      const parts: string[] = [];
      for (let j = n; j > 0; j = back[j]) parts.push(run.slice(back[j], j));
      parts.reverse();
      for (const p of parts) tokens.push(this.token(p));
    }
    return tokens;
  }

  /**
   * The best way to split a word into smaller dictionary words (never the word
   * itself): 臺北市 -> 臺北 + 市, 維基百科 -> 維基 + 百科, 電腦 -> 電 + 腦.
   */
  split(word: string): string[] {
    const chars = [...word];
    const n = chars.length;
    if (n < 2) return [];
    const best = new Array<number>(n + 1).fill(-Infinity);
    const back = new Array<number>(n + 1).fill(0);
    best[0] = 0;
    for (let i = 0; i < n; i++) {
      if (best[i] === -Infinity) continue;
      for (let len = 1; len < n && i + len <= n; len++) {
        const s = chars.slice(i, i + len).join('');
        const sc = len === 1 || this.index.has(s) ? this.score(s) : -Infinity;
        if (sc === -Infinity) continue;
        if (best[i] + sc > best[i + len]) {
          best[i + len] = best[i] + sc;
          back[i + len] = i;
        }
      }
    }
    const parts: string[] = [];
    for (let j = n; j > 0; j = back[j]) parts.push(chars.slice(back[j], j).join(''));
    return parts.reverse();
  }

  private token(text: string): Token {
    const entries = this.get(text);
    if (!entries.length) return { text, trad: text };
    const e = entries[0];
    return { text, word: e.trad, py: e.tw || e.py, trad: e.trad };
  }
}

const LOW_VALUE = /^(old )?variant of|^see |^surname |^used in |^\(old\)|^archaic /i;
const POINTER = /^(old )?variant of|^see /i;

/**
 * Order entries: matching script first, common senses before proper nouns and variants. A
 * headword's own entries keep the dictionary's order: scripts/build_data.py puts the everyday
 * reading first (那 nà, not the archaic nuó).
 */
export function rankEntries(entries: Entry[], query: string): Entry[] {
  const rank = (e: Entry) => {
    let r = 0;
    if (e.trad !== query) r += 1; // query is simplified: still fine, small penalty
    if (/^[A-Z]/.test(e.py)) r += 4; // proper noun
    if (LOW_VALUE.test(e.defs[0] ?? '')) r += 8;
    if (e.defs.every((d) => POINTER.test(d))) r += 8;
    return r;
  };
  // A simplified query can match several traditional words (干: 乾 幹 干): each is ranked by its
  // first entry, the more common first; inside a word the order stays (its own words, added later, last).
  const word = new Map<string, { r: number; z: number }>();
  for (const e of entries) {
    const w = word.get(e.trad);
    if (!w) word.set(e.trad, { r: rank(e), z: e.zipf });
    else w.z = Math.max(w.z, e.zipf);
  }
  return entries
    .map((e, i) => ({ e, i, w: word.get(e.trad)!, p: e.defs.every((d) => POINTER.test(d)) ? 1 : 0 }))
    .sort((a, b) => a.w.r - b.w.r || b.w.z - a.w.z || (a.e.trad < b.e.trad ? -1 : a.e.trad > b.e.trad ? 1 : 0) || a.p - b.p || a.i - b.i)
    .map((x) => x.e);
}
