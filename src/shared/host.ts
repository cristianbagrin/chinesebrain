// A website's name as people read it: 中文.台灣, not xn--fiq228c.xn--kpry57d, and long names cut in the middle
// so the part that says whose website it is (example.com, school.edu.tw) always shows.

const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;

function adapt(delta: number, points: number, first: boolean): number {
  let d = first ? Math.floor(delta / 700) : delta >> 1;
  d += Math.floor(d / points);
  let k = 0;
  while (d > ((BASE - T_MIN) * T_MAX) >> 1) {
    d = Math.floor(d / (BASE - T_MIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - T_MIN + 1) * d) / (d + 38));
}

/** One Punycode label (the part after "xn--") back to Unicode (RFC 3492). Throws on a malformed label. */
function decodeLabel(input: string): string {
  const out: number[] = [];
  const dash = input.lastIndexOf('-');
  for (let j = 0; j < Math.max(dash, 0); j++) out.push(input.charCodeAt(j));
  let i = 0;
  let n = 128;
  let bias = 72;
  for (let at = dash > 0 ? dash + 1 : 0; at < input.length; ) {
    const old = i;
    for (let w = 1, k = BASE; ; k += BASE) {
      if (at >= input.length) throw new Error('bad punycode');
      const c = input.charCodeAt(at++);
      const digit = c >= 48 && c <= 57 ? c - 22 : c >= 65 && c <= 90 ? c - 65 : c >= 97 && c <= 122 ? c - 97 : BASE;
      if (digit >= BASE) throw new Error('bad punycode');
      i += digit * w;
      const t = k <= bias ? T_MIN : k >= bias + T_MAX ? T_MAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
    }
    const len = out.length + 1;
    bias = adapt(i - old, len, old === 0);
    n += Math.floor(i / len);
    i %= len;
    out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}

/** A hostname as people read it: Punycode labels decoded, "www." left off. */
export function readableHost(host: string): string {
  return host
    .replace(/^www\./, '')
    .split('.')
    .map((label) => {
      if (!/^xn--/i.test(label)) return label;
      try {
        return decodeLabel(label.slice(4).toLowerCase());
      } catch {
        return label;
      }
    })
    .join('.');
}

/**
 * A readable hostname split where it may be cut: [the rest, the website's own name]. The own name is the last two
 * labels, or three under a country's second level (school.edu.tw, bbc.co.uk).
 */
export function splitHost(host: string): [head: string, tail: string] {
  const labels = readableHost(host).split('.');
  const second = labels.length > 2 && /^[a-z]{2}$/.test(labels.at(-1)!) && /^(co|com|net|org|edu|gov|ac|or|ne|go|idv|gob|mil)$/.test(labels.at(-2)!);
  const keep = labels.length <= 2 ? labels.length : second ? 3 : 2;
  const tail = labels.slice(-keep).join('.');
  const head = labels.slice(0, -keep).join('.');
  return [head ? `${head}.` : '', tail];
}
