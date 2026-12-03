export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Parse a subtitle body (YouTube's json3 or srv3/XML, TTML/DFXP/IMSC, WebVTT) into cues in seconds. */
export function parseTimedText(body: string): Cue[] {
  const t = body.trimStart().replace(/\r\n?/g, '\n');
  // Rate-limit and error responses come back as HTML pages; they are not captions.
  if (/^<(!doctype|html)/i.test(t)) return [];
  if (t.startsWith('{')) return parseJson3(t);
  if (t.startsWith('WEBVTT')) return parseVtt(t);
  if (t.startsWith('<') && /<tt[\s>]/.test(t)) return parseTtml(t);
  if (t.startsWith('<')) return parseXml(t);
  return [];
}

function parseJson3(body: string): Cue[] {
  const data = JSON.parse(body) as {
    events?: { tStartMs?: number; dDurationMs?: number; segs?: { utf8?: string }[]; aAppend?: number }[];
  };
  const cues: Cue[] = [];
  for (const ev of data.events ?? []) {
    if (!ev.segs || ev.aAppend) continue;
    const text = ev.segs
      .map((s) => s.utf8 ?? '')
      .join('')
      .replace(/\s*\n\s*/g, ' ')
      .trim();
    if (!text) continue;
    const start = (ev.tStartMs ?? 0) / 1000;
    cues.push({ start, end: start + (ev.dDurationMs ?? 2000) / 1000, text });
  }
  return tidy(cues);
}

function decodeEntities(s: string): string {
  return new DOMParser().parseFromString(s, 'text/html').documentElement.textContent ?? s;
}

function parseXml(body: string): Cue[] {
  const doc = new DOMParser().parseFromString(body, 'text/xml');
  const cues: Cue[] = [];
  // srv3: <p t="ms" d="ms">; legacy: <text start="s" dur="s">
  for (const p of doc.querySelectorAll('p')) {
    const text = (p.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const start = Number(p.getAttribute('t')) / 1000;
    cues.push({ start, end: start + Number(p.getAttribute('d') ?? 2000) / 1000, text });
  }
  for (const p of doc.querySelectorAll('text')) {
    const text = decodeEntities(p.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const start = Number(p.getAttribute('start'));
    cues.push({ start, end: start + Number(p.getAttribute('dur') ?? 2), text });
  }
  return tidy(cues);
}

/** One attribute's value from a tag's attribute text (`name` may carry a prefix, like ttp:tickRate). */
function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return m ? (m[1] ?? m[2]) : undefined;
}

/**
 * A TTML time expression in seconds (NaN when it isn't one): clock time (00:01:02.5, or
 * 00:01:02:12 with frames) or an offset (12.5s, 900ms, 60060000t in ticks, 30f in frames).
 */
export function ttmlTime(v: string | undefined, tickRate: number, frameRate: number): number {
  if (!v) return NaN;
  const s = v.trim();
  const off = /^(\d+(?:\.\d+)?)(h|m|s|ms|f|t)$/.exec(s);
  if (off) {
    const n = Number(off[1]);
    const unit = { h: 3600, m: 60, s: 1, ms: 0.001, f: 1 / frameRate, t: 1 / tickRate }[off[2] as 'h'];
    return n * unit;
  }
  const clock = /^(\d+):(\d{2}):(\d{2}(?:\.\d+)?)(?::(\d+(?:\.\d+)?))?$/.exec(s);
  if (clock) return Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3]) + (clock[4] ? Number(clock[4]) / frameRate : 0);
  return NaN;
}

/**
 * TTML / DFXP / IMSC (Netflix's text subtitles): <p begin end|dur> paragraphs, <br/> between
 * lines, times in ticks (ttp:tickRate) or clock time. Ruby text (tts:ruby="text") is left out:
 * the reading goes over the characters our own way. No DOMParser, so it runs in the tests too.
 */
function parseTtml(body: string): Cue[] {
  const tt = /<tt\b([^>]*)>/.exec(body)?.[1] ?? '';
  const fps = Number(attr(tt, 'ttp:frameRate'));
  const [num, den] = (attr(tt, 'ttp:frameRateMultiplier') ?? '').trim().split(/\s+/).map(Number);
  const frameRate = (fps || 30) * (num > 0 && den > 0 ? num / den : 1);
  // TTML's default tick rate: frame rate × sub-frame rate when a frame rate is given, else 1.
  const tickRate = Number(attr(tt, 'ttp:tickRate')) || (fps ? frameRate * (Number(attr(tt, 'ttp:subFrameRate')) || 1) : 1);
  const cues: Cue[] = [];
  for (const m of body.matchAll(/<p\b([^>]*?)(?:\/>|>([\s\S]*?)<\/p>)/g)) {
    const a = m[1];
    const start = ttmlTime(attr(a, 'begin'), tickRate, frameRate);
    let end = ttmlTime(attr(a, 'end'), tickRate, frameRate);
    if (!Number.isFinite(end)) end = start + (ttmlTime(attr(a, 'dur'), tickRate, frameRate) || 2);
    const text = (m[2] ?? '')
      .replace(/<span\b[^>]*\bruby\s*=\s*["']text["'][^>]*>[\s\S]*?<\/span>/g, '')
      .replace(/<br\s*\/?>/gi, ' ');
    if (Number.isFinite(start)) cues.push({ start, end, text });
  }
  return tidy(cues);
}

function parseVtt(body: string): Cue[] {
  const cues: Cue[] = [];
  const ts = (s: string) => {
    const parts = s.trim().split(':').map(Number);
    return parts.reduce((acc, n) => acc * 60 + n, 0);
  };
  for (const block of body.split(/\n\n+/)) {
    const m = /([\d:.]+)\s+-->\s+([\d:.]+)[^\n]*\n([\s\S]+)/.exec(block);
    if (!m) continue;
    const text = m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (text) cues.push({ start: ts(m[1]), end: ts(m[2]), text });
  }
  return tidy(cues);
}

/** Sort, drop exact repeats (auto-captions roll), and clip overlaps. */
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lrm: '', rlm: '' };

/**
 * Caption text as shown: no markup (uploaders put <font>, <i>, <b> in captions),
 * entities decoded, invisible characters removed, whitespace collapsed.
 */
export function cleanText(s: string): string {
  return s
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/[\u200b-\u200f\u2028\u2029\ufeff\u00ad]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lines that are only a sound label: [音樂], (Music), or a bracketed sound description in the
 * hearing-impaired subtitles Netflix often has for Chinese: （雨聲）, ［敲門聲］, （嘆氣）.
 */
const SOUND_ONLY =
  /^[\[(（【♪♫\s]*(音樂|音乐|掌聲|笑聲|music|applause|laughter|♪|♫)[\])）】♪♫\s]*$|^\s*[\[(（【［]\s*[㐀-䶿一-鿿]{1,6}\s*[\])）】］]\s*$/i;

function tidy(cues: Cue[]): Cue[] {
  cues = cues
    .map((c) => ({ ...c, text: cleanText(c.text) }))
    .filter((c) => c.text && !SOUND_ONLY.test(c.text) && Number.isFinite(c.start) && Number.isFinite(c.end) && c.end >= c.start);
  cues.sort((a, b) => a.start - b.start);
  const out: Cue[] = [];
  for (const c of cues) {
    const prev = out[out.length - 1];
    if (prev && prev.text === c.text && c.start - prev.end < 0.5) {
      prev.end = Math.max(prev.end, c.end);
      continue;
    }
    if (prev && prev.end > c.start) prev.end = Math.max(prev.start + 0.3, c.start);
    out.push({ ...c });
  }
  return out;
}

/** For each source cue, the translation text that overlaps it most. */
export function alignTranslation(src: Cue[], tr: Cue[]): string[] {
  let j = 0;
  return src.map((c) => {
    while (j < tr.length && tr[j].end <= c.start) j++;
    const parts: string[] = [];
    let best = '';
    let bestOverlap = 0;
    for (let k = j; k < tr.length && tr[k].start < c.end; k++) {
      const t = tr[k];
      const overlap = Math.min(c.end, t.end) - Math.max(c.start, t.start);
      const mid = (t.start + t.end) / 2;
      if (mid >= c.start && mid < c.end) parts.push(t.text);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        best = t.text;
      }
    }
    return parts.length ? parts.join(' ') : best;
  });
}

/** Index of the cue showing at time t, or -1. Cues are sorted by start. */
export function cueAt(cues: Cue[], t: number): number {
  let lo = 0;
  let hi = cues.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (ans >= 0 && t < cues[ans].end) return ans;
  return -1;
}

/** Last cue that started at or before t (for "previous/next line" navigation). */
export function cueBefore(cues: Cue[], t: number): number {
  let lo = 0;
  let hi = cues.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

const HAN = /[㐀-䶿一-鿿豈-﫿]/;
const latinWords = (s: string) => (s.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) ?? []).length;

/**
 * Split an uploader's English note off a Chinese caption, e.g.
 * "一個(胡椒餅) (Note: locals usually omit the food name.)" -> text "一個(胡椒餅)", note
 * "Note: locals usually omit the food name." Only English that is clearly an
 * aside moves: a bracketed run of 4+ English words, or a trailing "Note: …".
 * English words that are part of the sentence ("我去 Costco 買") stay where they are.
 */
export function splitNote(line: string): { text: string; note: string } {
  const notes: string[] = [];
  let text = line.replace(/[(（[［【]([^()（）[\]［］【】]*)[)）\]］】]/g, (all, inner: string) => {
    if (HAN.test(inner) || latinWords(inner) < 4) return all;
    notes.push(inner.trim());
    return ' ';
  });
  text = text.replace(/(?<![A-Za-z])(?:note|n\.b\.|p\.?s\.?)\s*[:：][^㐀-䶿一-鿿豈-﫿]*$/i, (note) => {
    if (latinWords(note) < 3) return note;
    notes.push(note.trim());
    return '';
  });
  if (!notes.length) return { text: line, note: '' };
  return { text: text.replace(/\s+/g, ' ').trim(), note: notes.join(' ') };
}

/** The same note removed from the English line (YouTube's translation repeats it). */
export function stripNote(tr: string, note: string): string {
  const words = note.match(/[A-Za-z0-9]+/g);
  if (!tr || !words || words.length < 3) return tr;
  const re = new RegExp(`[(（[]?\\s*${words.join("[^A-Za-z0-9]+")}[^A-Za-z0-9()（）[\\]]*[)）\\]]?`, 'i');
  return tr.replace(re, ' ').replace(/\s+/g, ' ').trim();
}
