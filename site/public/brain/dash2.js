"use strict";
(() => {
  // src/shared/context.ts
  var HAN = /[㐀-䶿一-鿿豈-﫿]/g, fold = (s) => s.replaceAll("\u81FA", "\u53F0");
  function findWord(text, word2, alt) {
    let t = fold(text);
    for (let w of [word2, alt]) {
      let i = w ? t.indexOf(fold(w)) : -1;
      if (w && i >= 0) return { i, len: w.length };
    }
  }
  function hasWord(text, word2, alt) {
    return !!findWord(text, word2, alt);
  }
  var CUES = /\[[^\]\n]{1,10}\]|［[^］\n]{1,10}］|【\d+】|\*[^*\n]{1,10}\*|[♪♫]/g;
  function cleanSentence(text, word2, alt) {
    let uncue = (s) => s.replace(CUES, (cue) => hasWord(cue, word2, alt) ? cue : " "), withWord = uncue(text).split(/\s*(?:[|｜]|\s[-–—]\s|(?<=[^\s\x00-\x7f])[-–—_](?=[^\s\x00-\x7f]))\s*/).map((p) => p.replace(/[ \t]+/g, " ").trim()).filter((p) => p && !/^(pdf|docx?|pptx?|xlsx?|html?|…|\.\.\.)$/i.test(p)).filter((p) => hasWord(p, word2, alt));
    return withWord.length ? withWord.sort((a, b) => b.length - a.length)[0] : uncue(text).replace(/[ \t]+/g, " ").trim();
  }
  function usefulSentence(text, word2) {
    let han = text.match(HAN)?.length ?? 0, latinWords = text.match(/[A-Za-z][A-Za-z'’-]*/g)?.length ?? 0;
    return han >= [...word2].length + 2 && han * 2 >= latinWords * 3;
  }
  function quoted(s) {
    let inside = new Array(s.length).fill(!1), open = [];
    for (let i = 0; i < s.length; i++) {
      let c = s[i];
      if (c === "\u300C" || c === "\u300E") open.push({ i, close: c === "\u300C" ? "\u300D" : "\u300F" });
      else if (c === "\u300D" || c === "\u300F") {
        let k = open.map((o) => o.close).lastIndexOf(c);
        if (k < 0) continue;
        let from = open[k].i;
        open.length = k;
        for (let j = from + 1; j < i; j++) inside[j] = !0;
      }
    }
    return inside;
  }
  function isStop(s, i, inside) {
    let c = s[i];
    return c === `
` || c === "\r" ? !0 : inside[i] ? !1 : "\u3002\uFF01\uFF1F".includes(c) ? !0 : ".!?".includes(c) && !/[0-9A-Za-z]/.test(s[i + 1] ?? "");
  }
  var CLOSER = /[」』"”’'）)】》〉\]]/;
  function sentenceBounds(s, pos) {
    let q = quoted(s), a = Math.min(Math.max(pos, 0), s.length);
    for (; a > 0 && !isStop(s, a - 1, q); ) a--;
    for (; a < pos && (CLOSER.test(s[a]) || /\s/.test(s[a])); ) a++;
    let b = Math.max(a, pos);
    for (; b < s.length && !isStop(s, b, q); ) b++;
    for (; b < s.length && isStop(s, b, q) && !/[\n\r]/.test(s[b]); ) b++;
    for (; b < s.length && CLOSER.test(s[b]); ) b++;
    return [a, b];
  }
  var segmenter = typeof Intl < "u" && "Segmenter" in Intl ? new Intl.Segmenter("zh-TW", { granularity: "word" }) : void 0;
  function trimAround(s, i, len, max) {
    if (s.length <= max) return s.trim();
    let cuts = segmenter ? [...segmenter.segment(s)].map((x) => x.index).concat(s.length) : [...s].map((_, k) => k).concat(s.length), a0 = Math.max(0, i - Math.floor((max - len) / 2)), b0 = Math.min(s.length, a0 + max);
    a0 = Math.max(0, b0 - max);
    let near = 12, clause = /[，、；：,;:\s（(「『]/, a = cuts.find((k) => k >= a0 && k <= i) ?? i;
    for (let k = a0; k <= Math.min(i, a0 + near); k++) if (k > 0 && clause.test(s[k - 1])) {
      a = k;
      break;
    }
    let b = [...cuts].reverse().find((k) => k <= b0 && k >= i + len) ?? i + len;
    for (let k = b0; k >= Math.max(i + len, b0 - near); k--) if (k < s.length && clause.test(s[k])) {
      b = k;
      break;
    }
    let mid = s.slice(a, b).trim().replace(/^[，、；：,;:]+|[，、；：,;:]+$/g, "");
    return `${a > 0 ? "\u2026" : ""}${mid}${b < s.length ? "\u2026" : ""}`;
  }
  function metSentence(c, word2, max = 80) {
    let [zh2, ...en] = c.text.split(" \u2014 "), hit = findWord(zh2, word2, c.q);
    if (!hit) return "";
    let [a, b] = sentenceBounds(zh2, hit.i), one = cleanSentence(zh2.slice(a, b), word2, c.q), at = findWord(one, word2, c.q);
    if (!at || !usefulSentence(one, word2)) return "";
    let out = trimAround(one, at.i, at.len, max), english = en.join(" \u2014 ").replace(CUES, " ").replace(/\s+/g, " ").trim();
    return english && out === cleanSentence(zh2, word2, c.q) ? `${out} \u2014 ${english}` : out;
  }
  function shownSentence(ctx2, word2, saved = [], max = 80) {
    let newest = [...saved].sort((a, b) => b.at - a.at);
    for (let c of ctx2) {
      let inCard = metSentence(c, word2, 120).split(" \u2014 ")[0], mine = inCard ? newest.find((s) => s.from === inCard || s.zh === inCard) : void 0;
      if (mine) return { c, text: mine.en ? `${mine.zh} \u2014 ${mine.en}` : mine.zh, edited: !0 };
    }
    for (let c of ctx2) {
      let text = metSentence(c, word2, max);
      if (text) return { c, text };
    }
  }

  // src/shared/time.ts
  function dayKeyLocal(t) {
    let d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function clock(secs) {
    let s = Math.max(0, Math.floor(secs)), h2 = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = String(s % 60).padStart(2, "0");
    return h2 ? `${h2}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }
  function today() {
    let d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  // src/shared/types.ts
  var STATUS_CODE = { fresh: "F", learning: "L", known: "K" };

  // src/shared/export.ts
  var clean = (s) => (s ?? "").replace(/[\t\r\n]+/g, " ").trim(), stamp = (t) => {
    let d = new Date(t);
    return `${dayKeyLocal(t)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }, code = (s) => s ? STATUS_CODE[s] : "-";
  function shortSource(url, t) {
    try {
      let u = new URL(url);
      if (u.hostname.endsWith("youtube.com") && u.searchParams.get("v"))
        return `youtu.be/${u.searchParams.get("v")}${t != null ? `?t=${Math.floor(t)}` : ""}`;
      let nf = /^\/watch\/(\d+)/.exec(u.pathname);
      return u.hostname.endsWith("netflix.com") && nf ? `netflix.com/watch/${nf[1]}${t != null ? `?t=${Math.floor(t)}` : ""}` : u.hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  }
  var SITES = [
    ["notion.so", "Notion"],
    ["notion.com", "Notion"],
    ["notion.site", "Notion"],
    ["youtube.com", "YouTube"],
    ["youtu.be", "YouTube"],
    ["gemini.google.com", "Gemini"],
    ["docs.google.com", "Google Docs"],
    ["fonts.google.com", "Google Fonts"],
    ["translate.google.com", "Google Translate"],
    ["chatgpt.com", "ChatGPT"],
    ["claude.ai", "Claude"],
    ["tally.so", "Tally"],
    ["wikipedia.org", "Wikipedia"],
    ["ptt.cc", "PTT"],
    ["dcard.tw", "Dcard"],
    ["facebook.com", "Facebook"],
    ["instagram.com", "Instagram"],
    ["threads.net", "Threads"],
    ["threads.com", "Threads"],
    ["reddit.com", "Reddit"],
    ["x.com", "X"],
    ["twitter.com", "X"],
    ["netflix.com", "Netflix"],
    ["line.me", "LINE"]
  ];
  function sourceName(url) {
    try {
      let host = new URL(url).hostname.replace(/^(www|m|app)\./, "");
      return SITES.find(([d]) => host === d || host.endsWith("." + d))?.[1] ?? host;
    } catch {
      return "";
    }
  }
  function duration(secs) {
    let m = Math.round(secs / 60);
    return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
  }
  function buildClaudeExport(words, logs, since = 0, saved = {}) {
    let now = Date.now(), { rows, savedNow, watches } = exportRows(words, logs, since, saved), lines = [
      `# Chinese Brain export \xB7 ${stamp(now)} \xB7 ${since ? `since ${stamp(since)}` : "everything so far"}`,
      "# Codes as in known-words.txt: K known, L learning, F fresh (met, not studied yet), - not in the list.",
      '# date = the day I set this status \xB7 sentence = where I met the word \xB7 saved = sentences I saved for a card, several joined with " \u2016 "',
      "# was = status before this period (- = new). Only status changes I made are listed.",
      `# ${rows.length} words \xB7 ${[...savedNow.values()].flat().length} saved sentences \xB7 ${watches.length} videos with subtitles (${duration(watches.reduce((n, e) => n + e.secs, 0))})`,
      ["word", "now", "was", "date", "pinyin", "meaning", "sentence", "source", "saved"].join("	")
    ];
    for (let r of rows) {
      let met = shownSentence(r.rec?.ctx ?? [], r.w, saved[r.w]);
      lines.push(
        [
          r.w,
          code(r.now),
          code(r.was),
          dayKeyLocal(r.date),
          r.rec?.p?.toLowerCase(),
          r.rec?.g,
          met?.text,
          met ? shortSource(met.c.url, met.c.t) : "",
          (savedNow.get(r.w) ?? []).map((x) => x.en ? `${x.zh} \u2014 ${x.en}` : x.zh).join(" \u2016 ")
        ].map((x) => clean(x)).join("	")
      );
    }
    return lines.join(`
`) + `
`;
  }
  function exportCount(words, logs, since = 0, saved = {}) {
    return exportRows(words, logs, since, saved).rows.length;
  }
  function exportRows(words, logs, since, saved) {
    let now = Date.now(), evs = logs.filter((e) => e.at > since), watches = evs.filter((e) => e.k === "watch"), byWord = new Map(words.map((w) => [w.w, w])), before = /* @__PURE__ */ new Map();
    for (let e of evs) e.k === "status" && !before.has(e.w) && before.set(e.w, e.from ?? null);
    let rows = [];
    if (since)
      for (let [w, was] of before) {
        let rec = byWord.get(w), cur = rec?.s ?? null;
        was !== cur && rows.push({ w, now: cur, was, date: rec?.updated ?? now, rec });
      }
    else
      for (let w of words) rows.push({ w: w.w, now: w.s, was: null, date: w.updated, rec: w });
    let savedNow = /* @__PURE__ */ new Map(), listed = new Set(rows.map((r) => r.w));
    for (let [w, list] of Object.entries(saved)) {
      let fresh = list.filter((x) => x.at > since);
      if (fresh.length && (savedNow.set(w, fresh), !listed.has(w))) {
        let rec = byWord.get(w);
        rows.push({ w, now: rec?.s ?? null, was: rec?.s ?? null, date: rec?.updated ?? Math.max(...fresh.map((x) => x.at)), rec });
      }
    }
    let order = { K: 0, L: 1, F: 2, "-": 3 };
    return rows.sort((a, b) => order[code(a.now)] - order[code(b.now)] || a.date - b.date), { rows, savedNow, watches };
  }
  var IMPORT_EXAMPLE = [
    "# Chinese Brain word list: one word per line, then a comma and K (known), L (learning) or F (fresh). No letter means known.",
    "\u81FA\u5317,K",
    "\u6377\u904B,L",
    "\u591C\u5E02,F",
    ""
  ].join(`
`), IMPORT_PROMPT = [
    "Turn my Chinese word list (below or attached) into this exact format, so I can import it into Chinese Brain:",
    "",
    "- One word per line, in Traditional characters as used in Taiwan (convert Simplified ones).",
    "- After each word, a comma and one letter for how well I know it: K known, L learning, F fresh (new to me).",
    "- If my list shows how well I know each word (Anki intervals or due dates, a column, a mark), use that. Otherwise use K.",
    "- Only the words: no pinyin, meanings, numbering or headings. Leave out duplicates and anything that isn't a Chinese word.",
    "",
    "Reply with the list only, in one code block, like this:",
    "",
    "\u81FA\u5317,K",
    "\u6377\u904B,L",
    "\u591C\u5E02,F",
    "",
    "My list:",
    ""
  ].join(`
`);
  function parseWordList(text) {
    let out = [];
    for (let raw of text.split(/\r?\n/)) {
      let line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      let spaced = /^(\S+)\s+([KLF])$/i.exec(line), cols = spaced ? [spaced[1], spaced[2]] : line.split(/\t|,|;/).map((c) => c.trim()), m = /[㐀-鿿豈-﫿]+/.exec(cols[0]) ?? /[㐀-鿿豈-﫿]+/.exec(line);
      if (!m) continue;
      let codeCol = cols.find((c, i) => i > 0 && /^[KLF]$/i.test(c))?.toUpperCase(), s = codeCol === "L" ? "learning" : codeCol === "F" ? "fresh" : "known", dateCol = cols.find((c) => /^\d{4}-\d{2}-\d{2}$/.test(c)), t = dateCol ? (/* @__PURE__ */ new Date(`${dateCol}T12:00:00`)).getTime() : 0;
      out.push({ w: m[0], s, t });
    }
    return out;
  }

  // src/shared/sounds.ts
  var ctx;
  function audio() {
    return ctx ?? (ctx = new AudioContext()), ctx.state === "suspended" && ctx.resume(), ctx;
  }
  var sfx;
  function stampOut(ac) {
    if (!sfx) {
      let comp = ac.createDynamicsCompressor();
      comp.threshold.value = -12, comp.knee.value = 8, comp.ratio.value = 4, comp.attack.value = 2e-3, comp.release.value = 0.15;
      let out = ac.createGain();
      out.gain.value = 0.8, out.connect(comp).connect(ac.destination);
      let noise2 = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = noise2.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      sfx = { out, noise: noise2 };
    }
    return sfx;
  }
  function envelope(g, at, peak, attack, len) {
    g.gain.setValueAtTime(1e-4, at), g.gain.exponentialRampToValueAtTime(peak, at + attack), g.gain.exponentialRampToValueAtTime(1e-4, at + len);
  }
  function note(ac, freq, at, len, gain, type = "sine", to, drop = len / 2) {
    let o = ac.createOscillator(), g = ac.createGain();
    o.type = type, o.frequency.setValueAtTime(freq, at), to && o.frequency.exponentialRampToValueAtTime(to, at + drop), envelope(g, at, gain, 3e-3, len), o.connect(g).connect(stampOut(ac).out), o.start(at), o.stop(at + len + 0.03);
  }
  function noise(ac, at, len, gain, type, freq, q = 0.8) {
    let s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = stampOut(ac).noise, f.type = type, f.frequency.value = freq, f.Q.value = q, envelope(g, at, gain, 1e-3, len), s.connect(f).connect(g).connect(stampOut(ac).out), s.start(at, Math.random() * 0.5), s.stop(at + len + 0.03);
  }
  function thump(ac, at, freq, gain, len) {
    note(ac, freq, at, len, gain, "sine", freq * 0.42, len * 0.55), note(ac, freq * 2, at, len * 0.55, gain * 0.35, "sine", freq * 0.84, len * 0.4);
  }
  var STAMP = { fresh: [190, 1320], learning: [160, 880], known: [135, 660] };
  function playStamp(status) {
    try {
      let ac = audio(), t = ac.currentTime + 5e-3;
      if (!status) {
        noise(ac, t, 0.03, 0.2, "bandpass", 1800, 0.9), thump(ac, t, 120, 0.25, 0.09);
        return;
      }
      let [thud, tick] = STAMP[status];
      noise(ac, t, 0.035, 0.5, "bandpass", 1100, 0.9), noise(ac, t, 0.07, 0.35, "lowpass", 420), thump(ac, t, thud, 0.75, 0.15), note(ac, tick, t + 0.03, 0.12, 0.07, "triangle"), status === "known" && note(ac, tick * 1.5, t + 0.03, 0.16, 0.05, "triangle");
    } catch {
    }
  }

  // src/shared/history.ts
  function addStamp(hist, t, s) {
    let out = [...hist], last = out[out.length - 1];
    return last && t - last.t < 6e5 && t >= last.t && out.pop(), out[out.length - 1]?.s !== s && out.push({ t, s }), out;
  }
  function settledHistory(hist) {
    let runs = [], sorted2 = [...hist].sort((a, b) => a.t - b.t);
    return sorted2.forEach((x, i) => {
      let next2 = sorted2[i + 1];
      (!next2 || next2.t - x.t >= 6e5) && runs.push(x);
    }), runs.filter((x, i) => i === 0 || runs[i - 1].s !== x.s);
  }

  // src/shared/keys.ts
  var NAMES = {
    alt: ["Alt", "\u2325 Option"],
    mod: ["Ctrl", "\u2318 Command"],
    shift: ["Shift", "\u21E7 Shift"],
    enter: ["Enter", "Return"],
    ctrl: ["Ctrl", "\u2303 Control"]
  };
  function isMac(nav = globalThis.navigator) {
    let p = nav?.userAgentData?.platform || nav?.platform || "";
    return /^mac|iphone|ipad|ipod/i.test(p);
  }
  function keyText(k, mac = isMac()) {
    return NAMES[k][mac ? 1 : 0];
  }
  var KEY_IDS = new Set(Object.keys(NAMES));

  // src/pages/common.ts
  function download(name, content, type = "text/plain;charset=utf-8") {
    let url = URL.createObjectURL(new Blob([content], { type })), a = document.createElement("a");
    a.href = url, a.download = name, document.body.append(a), a.click(), a.remove(), setTimeout(() => URL.revokeObjectURL(url), 1e4);
  }
  function h(tag, attrs, ...kids) {
    let el2 = document.createElement(tag);
    if (attrs) for (let [k, v] of Object.entries(attrs)) el2.setAttribute(k, v);
    for (let k of kids) k && el2.append(k);
    return el2;
  }
  function ago(t) {
    let s = (Date.now() - t) / 1e3;
    if (s < 90) return "just now";
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400 * 2) return `${Math.round(s / 3600)} h ago`;
    if (s < 86400 * 30) return `${Math.round(s / 86400)} days ago`;
    let d = new Date(t);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...d.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? {} : { year: "numeric" } });
  }
  var ALT = keyText("alt");

  // src/shared/zhuyin.ts
  var PRONS = ["zhuyin", "pinyin"], PRON_LABEL = { zhuyin: "Zhuyin", pinyin: "Pinyin" }, INITIALS = {
    b: "\u3105",
    p: "\u3106",
    m: "\u3107",
    f: "\u3108",
    d: "\u3109",
    t: "\u310A",
    n: "\u310B",
    l: "\u310C",
    g: "\u310D",
    k: "\u310E",
    h: "\u310F",
    j: "\u3110",
    q: "\u3111",
    x: "\u3112",
    zh: "\u3113",
    ch: "\u3114",
    sh: "\u3115",
    r: "\u3116",
    z: "\u3117",
    c: "\u3118",
    s: "\u3119"
  }, FINALS = {
    a: "\u311A",
    o: "\u311B",
    e: "\u311C",
    \u00EA: "\u311D",
    ai: "\u311E",
    ei: "\u311F",
    ao: "\u3120",
    ou: "\u3121",
    an: "\u3122",
    en: "\u3123",
    ang: "\u3124",
    eng: "\u3125",
    ong: "\u3128\u3125",
    er: "\u3126",
    i: "\u3127",
    ia: "\u3127\u311A",
    io: "\u3127\u311B",
    ie: "\u3127\u311D",
    iai: "\u3127\u311E",
    iao: "\u3127\u3120",
    iou: "\u3127\u3121",
    ian: "\u3127\u3122",
    in: "\u3127\u3123",
    iang: "\u3127\u3124",
    ing: "\u3127\u3125",
    iong: "\u3129\u3125",
    u: "\u3128",
    ua: "\u3128\u311A",
    uo: "\u3128\u311B",
    uai: "\u3128\u311E",
    uei: "\u3128\u311F",
    uan: "\u3128\u3122",
    uen: "\u3128\u3123",
    uang: "\u3128\u3124",
    ueng: "\u3128\u3125",
    \u00FC: "\u3129",
    \u00FCe: "\u3129\u311D",
    \u00FCan: "\u3129\u3122",
    \u00FCn: "\u3129\u3123"
  }, WHOLE = { er: "\u3126", m: "\u3107", n: "\u3123", ng: "\u312B", hm: "\u310F\u3107", hng: "\u310F\u312B", \u00EA: "\u311D", eh: "\u311D" }, BUZZ = /* @__PURE__ */ new Set(["zh", "ch", "sh", "r", "z", "c", "s"]), PALATAL = /* @__PURE__ */ new Set(["j", "q", "x"]), TONE_MARK = ["", "", "\u02CA", "\u02C7", "\u02CB", "\u02D9"];
  function zhuyinLetters(raw) {
    let s = raw.toLowerCase().replace(/u:|v/g, "\xFC");
    if (WHOLE[s]) return WHOLE[s];
    let yw = s[0] === "y" || s[0] === "w";
    s[0] === "y" ? s = s.startsWith("yu") ? `\xFC${s.slice(2)}` : s.startsWith("yi") ? s.slice(1) : `i${s.slice(1)}` : s[0] === "w" && (s = s.startsWith("wu") ? s.slice(1) : `u${s.slice(1)}`);
    let m = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])?([a-zü]*)$/.exec(s);
    if (!m) return null;
    let ini = m[1] ?? "", fin = m[2];
    if (!fin) return null;
    if (BUZZ.has(ini) && fin === "i") return INITIALS[ini];
    PALATAL.has(ini) && fin[0] === "u" && (fin = `\xFC${fin.slice(1)}`), ini && (fin = fin === "iu" ? "iou" : fin === "ui" ? "uei" : fin === "un" ? "uen" : fin === "ue" ? "\xFCe" : fin);
    let z = FINALS[fin];
    return z ? ini ? allowed(ini, fin) ? INITIALS[ini] + z : null : /^[iuü]/.test(fin) === yw && fin !== "ong" ? z : null : null;
  }
  function allowed(ini, fin) {
    let iFinal = fin[0] === "i", uFinal = fin[0] === "u", \u00FCFinal = fin[0] === "\xFC";
    return fin === "er" || fin === "\xEA" || fin === "iai" || fin === "io" ? !1 : PALATAL.has(ini) ? iFinal || \u00FCFinal : \u00FCFinal ? (ini === "n" || ini === "l") && (fin === "\xFC" || fin === "\xFCe") : fin === "ia" ? /^[bpdl]$/.test(ini) : iFinal ? /^[bpmdtnl]$/.test(ini) && fin !== "iong" : fin === "o" ? /^[bpmfl]$/.test(ini) : fin === "ueng" ? !1 : uFinal && /^[bpmf]$/.test(ini) ? fin === "u" : !0;
  }
  function parseNumbered(syl) {
    let m = /^([a-zA-Z:üÜêÊ]+)([1-5])$/.exec(syl.trim());
    if (!m) return null;
    let base = m[1].toLowerCase(), tone = Number(m[2]);
    if (base === "r") return { letters: "", tone, er: !0 };
    let z = zhuyinLetters(base);
    if (z) return { letters: z, tone, er: !1 };
    if (base.length > 2 && base.endsWith("r")) {
      let b = zhuyinLetters(base.slice(0, -1));
      if (b) return { letters: b, tone, er: !0 };
    }
    return null;
  }
  function syllableToZhuyin(syl) {
    let p = parseNumbered(syl);
    if (!p) return syl;
    if (!p.letters) return "\u3126";
    let body = p.tone === 5 ? `\u02D9${p.letters}` : p.letters + TONE_MARK[p.tone];
    return p.er ? `${body}\u3126` : body;
  }
  function numberedToZhuyin(py) {
    let out = [];
    for (let s of py.split(/\s+/).filter(Boolean))
      /^r[1-5]$/i.test(s) && out.length ? out[out.length - 1] += "\u3126" : out.push(syllableToZhuyin(s));
    return out.join(" ");
  }
  function zhuyinParts(syl) {
    let p = parseNumbered(syl);
    return p ? p.letters ? { letters: p.tone === 5 ? `\u02D9${p.letters}` : p.letters, tone: p.tone === 5 ? "" : TONE_MARK[p.tone], er: p.er ? "\u3126" : "" } : { letters: "\u3126", tone: "", er: "" } : null;
  }
  var COMBINING_TONE = { "\u0304": 1, "\u0301": 2, "\u030C": 3, "\u0300": 4 };
  function markedToNumbered(syl) {
    let tone = 5;
    return `${syl.normalize("NFD").replace(/[̀́̄̌]/g, (c) => (tone = COMBINING_TONE[c], "")).normalize("NFC").toLowerCase()}${tone}`;
  }
  var isSyllable = (s) => zhuyinLetters(s) != null, toneCount = (s) => (s.normalize("NFD").match(/[̀́̄̌]/g) ?? []).length, toneless = (s) => s.normalize("NFD").replace(/[̀́̄̌]/g, "").normalize("NFC").toLowerCase();
  function splitPinyin(text, count) {
    let chunks2 = text.trim().split(/[\s'’\-·]+/).filter(Boolean), out = [];
    for (let c of chunks2) {
      let ways = splits(c, 0);
      if (!ways.length) return null;
      out.push(...ways[0]);
    }
    return count == null || out.length === count || chunks2.length !== 1 ? out : splits(chunks2[0], 0).find((w) => w.length === count) ?? out;
  }
  function splits(s, depth) {
    if (!s) return [[]];
    if (depth > 12) return [];
    let out = [];
    for (let n = Math.min(6, s.length); n > 0; n--) {
      let head = s.slice(0, n);
      if (toneCount(head) > 1 || !isSyllable(toneless(head))) continue;
      let rest = s.slice(n);
      if (!((rest || depth) && /^(m|n|ng|hm|hng)$/.test(toneless(head))) && !/^[aeoāáǎàēéěèōóǒò]/i.test(rest.normalize("NFC"))) {
        for (let tail of splits(rest, depth + 1)) out.push([head, ...tail]);
        if (out.length > 8) break;
      }
    }
    return out;
  }
  function markedToZhuyin(text, count) {
    let sylls = splitPinyin(text, count);
    return sylls ? numberedToZhuyin(sylls.map(markedToNumbered).join(" ")) : text;
  }
  function pronMarked(marked2, mode, count) {
    return mode === "zhuyin" ? markedToZhuyin(marked2, count) : marked2;
  }

  // site/src/pron.ts
  var KEY = "cb-pron", OFF = "cb-readings", root = document.documentElement, fromExtension = () => !!root.dataset.cbPron;
  function sitePron() {
    let ext = root.dataset.cbPron;
    if (ext === "pinyin" || ext === "zhuyin") return ext;
    try {
      return localStorage.getItem(KEY) === "pinyin" ? "pinyin" : "zhuyin";
    } catch {
      return "zhuyin";
    }
  }
  function readingsOn() {
    let ext = root.dataset.cbPinyin;
    if (ext) return ext !== "false";
    try {
      return localStorage.getItem(OFF) !== "off";
    } catch {
      return !0;
    }
  }
  function setSiteReadings(v) {
    try {
      localStorage.setItem(OFF, v === "off" ? "off" : "on"), v !== "off" && localStorage.setItem(KEY, v);
    } catch {
    }
    dispatchEvent(new Event("cb-pron"));
  }
  function onPron(redraw) {
    let now = () => `${sitePron()} ${readingsOn()}`, last = now(), check = () => {
      now() !== last && (last = now(), redraw());
    };
    addEventListener("cb-pron", () => {
      last = now(), redraw();
    }), addEventListener("storage", (e) => (e.key === KEY || e.key === OFF) && check()), new MutationObserver(check).observe(root, { attributes: !0, attributeFilter: ["data-cb-pron", "data-cb-pinyin"] });
  }
  function numbered(marked2, chars) {
    let s = splitPinyin(marked2, chars);
    return s && s.length === chars ? s.map(markedToNumbered).join(" ") : null;
  }
  function readingOf(marked2, chars) {
    return pronMarked(marked2, sitePron(), chars);
  }

  // site/src/dash2/fixture.ts
  var SEED = [
    ["\u591C\u5E02", "y\xE8sh\xEC", "night market"],
    ["\u6377\u904B", "ji\xE9y\xF9n", "MRT; metro"],
    ["\u65B9\u4FBF", "f\u0101ngbi\xE0n", "convenient"],
    ["\u665A\u9910", "w\u01CEnc\u0101n", "dinner"],
    ["\u8ECA\u7AD9", "ch\u0113zh\xE0n", "station"],
    ["\u8D70\u8DEF", "z\u01D2ul\xF9", "to walk"],
    ["\u98B1\u98A8", "t\xE1if\u0113ng", "typhoon"],
    ["\u4FBF\u7576", "bi\xE0nd\u0101ng", "lunch box"],
    ["\u6A5F\u8ECA", "j\u012Bch\u0113", "scooter; (slang) annoying"],
    ["\u73CD\u73E0\u5976\u8336", "zh\u0113nzh\u016B n\u01CEich\xE1", "bubble tea"],
    ["\u81FA\u5317", "t\xE1ib\u011Bi", "Taipei"],
    ["\u7D93\u9A57", "j\u012Bngy\xE0n", "experience"],
    ["\u8001\u95C6", "l\u01CEob\u01CEn", "boss; shop owner"],
    ["\u597D\u5403", "h\u01CEoch\u012B", "tasty"],
    ["\u52A0\u6CB9", "ji\u0101y\xF3u", "come on! you can do it"],
    ["\u9EBB\u7169", "m\xE1f\xE1n", "trouble; to bother"],
    ["\u9910\u5EF3", "c\u0101nt\u012Bng", "restaurant"],
    ["\u624B\u6A5F", "sh\u01D2uj\u012B", "cell phone"],
    ["\u5F71\u7247", "y\u01D0ngpi\xE0n", "video"],
    ["\u5B57\u5E55", "z\xECm\xF9", "subtitles"],
    ["\u767C\u97F3", "f\u0101y\u012Bn", "pronunciation"],
    ["\u7DF4\u7FD2", "li\xE0nx\xED", "to practice"],
    ["\u5176\u5BE6", "q\xEDsh\xED", "actually"],
    ["\u6240\u4EE5", "su\u01D2y\u01D0", "so; therefore"],
    ["\u90A3", "n\xE0", "that"],
    ["\u5403", "ch\u012B", "to eat"],
    ["\u61F6", "l\u01CEn", "lazy"],
    ["\u71B1\u9B27", "r\xE8n\xE0o", "lively; bustling"],
    ["\u9644\u8FD1", "f\xF9j\xECn", "nearby"],
    ["\u6392\u968A", "p\xE1idu\xEC", "to line up"],
    ["\u63A8\u85A6", "tu\u012Bji\xE0n", "to recommend"],
    ["\u7D00\u9304\u7247", "j\xECl\xF9pi\xE0n", "documentary"],
    ["\u4E00\u77F3\u4E8C\u9CE5", "y\xECsh\xED \xE8rni\u01CEo", "kill two birds with one stone"],
    ["\u99AC\u99AC\u864E\u864E", "m\u01CEm\u01CE h\u016Bh\u016B", "so-so; careless"],
    ["\u624B\u6416\u98F2", "sh\u01D2uy\xE1oy\u01D0n", "hand-shaken drinks"],
    ["\u60A0\u904A\u5361", "y\u014Duy\xF3uk\u01CE", "EasyCard (transit card)"],
    ["\u4FBF\u5229\u5546\u5E97", "bi\xE0nl\xEC sh\u0101ngdi\xE0n", "convenience store"],
    ["\u9A0E", "q\xED", "to ride"],
    ["\u804A\u5929", "li\xE1oti\u0101n", "to chat"],
    ["\u7FD2\u6163", "x\xEDgu\xE0n", "habit; to be used to"]
  ], SENTENCES = [
    "\u6211\u5011\u4ECA\u5929\u665A\u4E0A\u53BB\u591C\u5E02\u5403\u6771\u897F\uFF0C\u597D\u4E0D\u597D\uFF1F",
    "\u642D\u6377\u904B\u5230\u8ECA\u7AD9\u53EA\u8981\u5341\u5206\u9418\uFF0C\u5F88\u65B9\u4FBF\u3002",
    "\u98B1\u98A8\u4F86\u4E86\uFF0C\u6240\u4EE5\u5B78\u6821\u4ECA\u5929\u653E\u5047\u3002",
    "\u9019\u5BB6\u4FBF\u7576\u5E97\u7684\u8001\u95C6\u4EBA\u5F88\u597D\uFF0C\u6BCF\u6B21\u90FD\u591A\u7D66\u6211\u4E00\u9EDE\u83DC\u3002",
    "\u5176\u5BE6\u6211\u89BA\u5F97\u81EA\u5DF1\u7684\u767C\u97F3\u9084\u9700\u8981\u591A\u7DF4\u7FD2\u3002"
  ];
  function rng(seed) {
    let s = seed >>> 0;
    return () => (s = s * 1664525 + 1013904223 >>> 0) / 2 ** 32;
  }
  var DAY = 864e5;
  function word(r, w, p, g, now, spread = 120) {
    let statuses = ["fresh", "learning", "known"], added = now - Math.floor(r() * spread * DAY) - Math.floor(r() * DAY), hist = [{ t: added, s: statuses[Math.floor(r() * 3)] }];
    r() < 0.4 && hist.push({ t: Math.min(now - 6e4, added + Math.floor(r() * 20 * DAY)), s: statuses[Math.floor(r() * 3)] });
    let last = hist[hist.length - 1], sentence = SENTENCES.find((s) => s.includes(w)), ctx2 = sentence ? [{ text: sentence, url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", title: "Taipei street food tour", t: Math.floor(r() * 900), at: added, src: "yt" }] : r() < 0.3 ? [{ text: `\u6211\u6628\u5929\u5728\u65B0\u805E\u4E0A\u770B\u5230\u300C${w}\u300D\u9019\u500B\u8A5E\u3002`, url: "https://www.cna.com.tw/news/aipl/202612030001.aspx", at: added, src: "web" }] : [];
    return { w, s: last.s, p, g, added, updated: last.t, hist, looks: Math.floor(r() * r() * 30), ctx: ctx2 };
  }
  function chrisSize(r, now) {
    let midnight = new Date(now).setHours(0, 0, 0, 0), at = (ago2, hours) => Math.min(now - 6e4, midnight - ago2 * DAY + hours * 36e5), active2 = (ago2) => ago2 <= 9 || ago2 >= 200 && ago2 < 212 || ago2 !== 10 && ago2 !== 199 && ago2 !== 212 && ago2 % 11 !== 5 && r() < 0.62, days = [];
    for (let ago2 = 0; ago2 < 430; ago2++) active2(ago2) && days.push(ago2);
    let chars = [...new Set(SEED.map((x) => x[0]).join("") + "\u7684\u4E00\u662F\u4E0D\u4E86\u5728\u4EBA\u6709\u6211\u4ED6\u9019\u4E2D\u5927\u4F86\u4E0A\u500B\u5011\u5230\u8AAA\u6642\u8981\u5C31\u51FA\u6703\u4E5F\u4F60\u5C0D\u751F\u80FD\u800C\u5B50\u90A3\u5F97\u65BC\u8457\u4E0B\u81EA\u4E4B\u5E74\u904E\u767C\u5F8C\u4F5C\u88E1\u7528\u9053\u884C\u6240\u7136\u5BB6\u7A2E\u4E8B\u6210\u65B9\u591A\u7D93\u9EBC\u53BB\u6CD5\u5B78\u5982\u90FD\u540C\u73FE\u7576\u6C92\u52D5\u9762\u8D77\u770B\u5B9A\u5929\u5206\u9084\u9032\u597D\u5C0F\u90E8\u5176\u4E9B\u4E3B\u6A23\u7406\u5FC3\u5979\u672C\u524D\u958B\u4F46\u56E0\u53EA\u5F9E\u60F3\u5BE6\u65E5\u8ECD\u8005\u610F\u7121\u529B\u5B83\u8207\u9577\u628A\u6A5F\u5341\u6C11\u7B2C\u516C\u6B64\u5DF2\u5DE5\u4F7F\u60C5\u660E\u6027\u77E5\u5168\u4E09\u53C8\u95DC\u9EDE\u6B63\u696D\u5916\u5C07\u5169\u9AD8\u9593\u7531\u554F\u5F88\u6700\u91CD\u4E26\u7269\u624B\u61C9\u6230\u5411\u982D\u6587\u9AD4\u653F\u7F8E\u76F8\u898B\u88AB\u5229\u4EC0\u4E8C\u7B49\u7522\u6216\u65B0\u5DF1\u5236\u8EAB\u679C\u52A0\u897F\u65AF\u6708\u8A71\u5408\u56DE\u7279\u4EE3\u5167\u4FE1\u8868\u5316\u8001\u7D66\u4E16\u4F4D\u6B21\u5EA6\u9580\u4EFB\u5E38\u5148\u6D77\u901A\u6559\u5152\u539F\u6771\u8072\u63D0\u7ACB\u53CA\u6BD4\u54E1\u89E3\u6C34\u540D\u771F\u8AD6\u8655\u8D70\u7FA9\u5404\u5165\u5E7E\u53E3\u8A8D\u689D\u5E73\u7CFB\u6C23\u984C\u6D3B\u723E\u66F4\u5225\u6253\u5973\u8B8A\u56DB\u795E\u7E3D\u4F55\u96FB\u6578\u5B89\u5C11\u5831\u624D\u7D50\u53CD\u53D7\u76EE\u592A\u91CF\u518D\u611F\u5EFA\u52D9\u505A\u63A5\u5FC5\u5834\u4EF6\u8A08\u7BA1\u671F\u5E02\u76F4\u5FB7\u8CC7\u547D\u5C71\u91D1\u6307\u514B\u8A31\u7D71\u5340\u4FDD\u81F3\u968A\u5F62\u793E\u4FBF\u7A7A\u6C7A\u6CBB\u5C55\u99AC\u79D1\u53F8\u4E94\u57FA\u773C\u66F8\u975E\u5247\u807D\u767D\u537B\u754C\u9054\u5149\u653E\u5F37\u5373\u50CF\u96E3\u4E14\u6B0A\u601D\u738B\u8C61\u5B8C\u8A2D\u5F0F\u8272\u8DEF\u8A18\u5357\u54C1\u4F4F\u544A\u985E\u6C42\u64DA\u7A0B\u5317\u908A\u6B7B\u5F35\u8A72\u4EA4\u898F\u842C\u53D6\u62C9\u683C\u671B\u89BA\u8853\u9818\u5171\u78BA\u50B3\u5E2B\u89C0\u6E05\u4ECA\u5207\u9662\u8B93\u8B58\u5019\u5E36\u5C0E\u722D\u904B\u7B11\u98DB\u98A8\u6B65\u6539\u6536\u6839\u5E72\u9020\u8A00\u806F\u6301\u7D44\u6BCF\u6FDF\u8ECA\u89AA\u6975\u6797\u670D\u5FEB\u8FA6\u8B70\u5F80\u5143\u82F1\u58EB\u8B49\u8FD1\u5931\u8F49\u592B\u4EE4\u6E96\u5E03\u59CB\u600E\u5462\u5B58\u672A\u9060\u53EB\u53F0\u55AE\u5F71\u5177\u7F85\u5B57\u611B\u64CA\u6D41\u5099\u5175\u9023\u8ABF\u6DF1\u5546\u7B97\u8CEA\u5718\u96C6\u767E\u9700\u50F9\u82B1\u9EE8\u83EF\u57CE\u77F3\u7D1A\u6574\u5E9C\u96E2\u6CC1\u4E9E\u8ACB\u6280\u969B\u7D04\u793A\u5FA9\u75C5\u606F\u7A76\u7DDA\u4F3C\u5B98\u706B\u65B7\u7CBE\u6EFF\u652F\u8996\u6D88\u8D8A\u5668\u5BB9\u7167\u9808\u4E5D\u589E\u7814\u5BEB\u7A31\u4F01\u516B\u529F\u55CE\u5305\u7247\u53F2\u59D4\u4E4E\u67E5\u8F15\u6613\u65E9\u66FE\u9664\u8FB2\u627E\u88DD\u5EE3\u986F\u5427\u963F\u674E\u6A19\u8AC7\u5403\u5716\u5FF5\u516D\u5F15\u6B77\u9996\u91AB\u5C40\u7A81\u5C08\u8CBB\u865F\u76E1\u53E6\u5468\u8F03\u6CE8\u8A9E\u50C5\u8003\u843D\u9752\u96A8\u9078\u5217\u6B66\u7D05\u97FF\u96D6\u63A8\u52E2\u53C3\u5E0C\u53E4\u773E\u69CB\u623F\u534A\u7BC0\u571F\u6295\u67D0\u6848\u9ED1\u7DAD\u9769\u5283\u6575\u81F4\u9673\u5F8B\u8DB3\u614B\u8B77\u4E03\u8208\u6D3E\u5B69\u9A57\u8CAC\u71DF\u661F\u5920\u7AE0\u97F3\u8DDF\u5FD7\u5E95\u7AD9\u56B4\u5DF4\u4F8B\u9632\u65CF\u4F9B\u6548\u7E8C\u65BD\u7559\u8B1B\u578B\u6599\u7D42\u7B54\u7DCA\u9EC3\u7D55\u5947\u5BDF\u6BCD\u4EAC\u6BB5\u4F9D\u6279\u7FA4\u9805\u6545\u6309\u6CB3\u7C73\u570D\u6C5F\u7E54\u5BB3\u6597\u96D9\u5883\u5BA2\u7D00\u63A1\u8209\u6BBA\u653B\u7236\u8607\u5BC6\u4F4E\u671D\u53CB\u8A34\u6B62\u7D30\u9858\u5343\u503C\u4ECD\u7537\u9322\u7834\u7DB2\u71B1\u52A9\u5012\u80B2\u5C6C\u5750\u5E1D\u9650\u8239\u81C9\u8077\u901F\u523B\u6A02\u5426\u525B\u5A01\u6BDB\u72C0\u7387\u751A\u7368\u7403\u822C\u666E\u6015\u5F48\u6821\u82E6\u5275\u5047\u4E45\u932F\u627F\u5370\u665A\u862D\u8A66\u80A1\u62FF\u8166\u9810\u8AB0\u76CA\u967D\u82E5\u54EA\u5FAE\u5C3C\u7E7C\u9001\u6025\u8840\u9A5A\u50B7\u7D20\u85E5\u9069\u6CE2\u591C\u7701\u521D\u559C\u885B\u6E90\u98DF\u96AA\u5F85\u8FF0\u9678\u7FD2\u7F6E\u5C45\u52DE\u8CA1\u74B0\u6392\u798F\u7D0D\u6B61\u96F7\u8B66\u7372\u6A21\u5145\u8CA0\u96F2\u505C\u6728\u6E38\u9F8D\u6A39\u7591\u5C64\u51B7\u6D32\u885D\u5C04\u7565\u7BC4\u7ADF\u53E5\u5BA4\u7570\u6FC0\u6F22\u6751\u54C8\u7B56\u6F14\u7C21\u5361\u7F6A\u5224\u64D4\u5DDE\u975C\u9000\u65E2\u8863\u60A8\u5B97\u7A4D\u9918\u75DB\u6AA2\u5DEE\u5BCC\u9748\u5354\u89D2\u4F54\u914D\u5F81\u4FEE\u76AE\u63EE\u52DD\u964D\u968E\u5BE9\u6C89\u5805\u5584\u5ABD\u5289\u8B80\u554A\u8D85\u514D\u58D3\u9280\u8CB7\u7687\u990A\u4F0A\u61F7\u57F7\u526F\u4E82\u6297\u72AF\u8FFD\u5E6B\u5BA3\u4F5B\u6B72\u822A\u512A\u602A\u9999\u8457\u7530\u9435\u63A7\u7A05\u5DE6\u53F3\u4EFD\u7A7F\u85DD\u80CC\u9663\u8349\u8173\u6982\u60E1\u584A\u9813\u6562\u5B88\u9152\u5CF6\u6258\u592E\u6236\u70C8\u6D0B\u54E5\u7D22\u80E1\u6B3E\u9760\u8A55\u7248\u5BF6\u5EA7\u91CB\u666F\u9867\u5F1F\u767B\u8CA8\u4E92\u4ED8\u4F2F\u6162\u6B50\u63DB\u805E\u5371\u5FD9\u6838\u6697\u59D0\u4ECB\u58DE\u8A0E\u9E97\u826F\u5E8F\u5347\u76E3\u81E8\u4EAE\u9732\u6C38\u547C\u5473\u91CE\u67B6\u57DF\u6C99\u6389\u62EC\u8266\u9B5A\u96DC\u8AA4\u6E6F")], words = [], seen = /* @__PURE__ */ new Set(), statuses = ["fresh", "learning", "known"], left = { known: 1797, learning: 402, fresh: 297 };
    for (; words.length < 2496; ) {
      let n = 1 + Math.floor(r() * r() * 3.2) + (r() < 0.08 ? 1 : 0), w = Array.from({ length: n }, () => chars[Math.floor(r() * chars.length)]).join("");
      if (seen.has(w)) continue;
      seen.add(w);
      let base = SEED[Math.floor(r() * SEED.length)], ago2 = days[Math.min(days.length - 1, Math.floor(r() ** 1.6 * days.length))], t = at(ago2, 8 + r() * 14), lean = ago2 < 30 ? [0.45, 0.35, 0.2] : ago2 < 120 ? [0.1, 0.25, 0.65] : [0.02, 0.08, 0.9], s = statuses[r() < lean[0] ? 0 : r() < lean[1] / (1 - lean[0]) ? 1 : 2];
      left[s] || (s = Object.keys(left).find((k) => left[k])), left = { ...left, [s]: left[s] - 1 };
      let g = r() < 0.06 ? `${base[2]}; also used for ${SEED[Math.floor(r() * SEED.length)][2]} in everyday talk, and in a few set phrases you meet in the news` : base[2];
      words.push({ w, s, p: r() < 0.97 ? base[1] : void 0, g: r() < 0.98 ? g : void 0, added: t - Math.floor(r() * 30) * DAY, updated: t, hist: [{ t, s }], looks: Math.floor(r() * r() * 30), ctx: [] });
    }
    let stamped = new Set(words.map((w) => Math.round((midnight - new Date(w.updated).setHours(0, 0, 0, 0)) / DAY))), i = 0;
    for (let ago2 of days)
      if (!stamped.has(ago2)) {
        let w = words[i++], t = at(ago2, 0.5);
        w.hist = [{ t, s: w.s }, ...w.hist];
      }
    return { words, logs: [], saved: {} };
  }
  function fixture(name, now = Date.now()) {
    let r = rng(7), saved = {};
    if (name === "none") return { words: [], logs: [], saved };
    if (name === "one")
      return { words: [{ ...word(r, "\u591C\u5E02", "y\xE8sh\xEC", "night market", now, 1), s: "fresh", updated: now - 36e5, hist: [{ t: now - 36e5, s: "fresh" }] }], logs: [], saved };
    if (name === "typical") return { words: SEED.map(([w, p, g]) => word(r, w, p, g, now)), logs: [], saved };
    if (name === "worst") {
      let words = SEED.slice(0, 14).map(([w, p, g]) => word(r, w, p, g, now, 3));
      return words.push(
        word(r, "\u4E2D\u83EF\u6C11\u570B\u570B\u5BB6\u767C\u5C55\u59D4\u54E1\u6703", "zh\u014Dnghu\xE1 m\xEDngu\xF3 gu\xF3ji\u0101 f\u0101zh\u01CEn w\u011Biyu\xE1nhu\xEC", "National Development Council of the Republic of China (Taiwan), the cabinet-level agency for planning, which some people also call by its old English name", now, 2),
        word(r, "\u4E82\u4E03\u516B\u7CDF", "lu\xE0nq\u012Bb\u0101z\u0101o", "in a mess; in complete disorder; topsy-turvy; at sixes and sevens; chaotic; all over the place; higgledy-piggledy; helter-skelter", now, 2),
        word(r, "\u{20087}", void 0, void 0, now, 2),
        word(r, "\u90A3\u500B", "n\xE8ige", void 0, now, 2),
        word(r, "\u9EA5\u7576\u52DE", void 0, "McDonald\u2019s", now, 2),
        word(r, "\u9B31", "y\xF9", "melancholy; luxuriant; dense; (surname)", now, 2),
        word(r, "\u8D85\u7D1A\u7121\u6575\u9739\u9742\u597D\u5403\u7684\u6EF7\u8089\u98EF", "ch\u0101oj\xED w\xFAd\xED p\u012Bl\xEC h\u01CEoch\u012B de l\u01D4r\xF2uf\xE0n", "super amazingly delicious braised pork rice \u{1F35A}\u{1F525}", now, 2),
        word(r, "\u4EBA", "r\xE9n", "Supercalifragilisticexpialidocious-person-word-without-any-spaces-at-all-to-break", now, 2)
      ), words[0].ctx = [
        { text: `${"\u9019\u662F\u4E00\u500B\u975E\u5E38\u975E\u5E38\u9577\u7684\u53E5\u5B50\uFF0C".repeat(6)}\u6211\u5011\u53BB\u591C\u5E02\u5427\u3002`, url: "https://www.youtube.com/watch?v=aaaaaaaaaaa", title: "A very long video title that goes on and on and on about Taiwanese night markets in every city", t: 4e3, at: now, src: "yt" },
        ...words[0].ctx
      ], saved.\u591C\u5E02 = [{ zh: "\u591C\u5E02\u5F88\u71B1\u9B27\u3002", en: "The night market is lively.", at: now - DAY }], { words, logs: [], saved };
    }
    if (name === "chris") return chrisSize(r, now);
    if (name === "big") {
      let words = [], chars = [...new Set(SEED.map((x) => x[0]).join(""))], seen = /* @__PURE__ */ new Set();
      for (let i = 0; words.length < 5e3 && i < 6e4; i++) {
        let n = 1 + Math.floor(r() * r() * 4), w = Array.from({ length: n }, () => chars[Math.floor(r() * chars.length)]).join("");
        if (seen.has(w)) continue;
        seen.add(w);
        let base = SEED[Math.floor(r() * SEED.length)];
        words.push(word(r, w, r() < 0.9 ? base[1] : void 0, r() < 0.93 ? `${base[2]} (${words.length + 1})` : void 0, now, 720));
      }
      return { words, logs: [], saved };
    }
    return null;
  }

  // site/src/dash2/gate.ts
  var testHost = () => /(^|\.)localhost$|^127\.0\.0\.1$|^\[::1\]$|(^|[.-])staging[.-]/.test(location.hostname);

  // site/src/keys.ts
  var keyName = (k) => keyText(k);

  // site/src/dash2/model.ts
  var STATUSES = [
    { s: "fresh", zh: "\u65B0", en: "Fresh", code: "F" },
    { s: "learning", zh: "\u5B78", en: "Learning", code: "L" },
    { s: "known", zh: "\u719F", en: "Known", code: "K" }
  ], DAY2 = 864e5, plain = (s) => s.normalize("NFD").replace(/[̀-ͯ\s']/g, "").toLowerCase();
  function matches(w, query2, zhuyin) {
    let q = query2.trim().toLowerCase();
    if (!q || w.w.includes(q) || /[臺台]/.test(q) && w.w.includes(q.replace(/[臺台]/g, (c) => c === "\u81FA" ? "\u53F0" : "\u81FA"))) return !0;
    let pq = plain(q);
    if (pq && plain(w.p ?? "").includes(pq) || (w.g ?? "").toLowerCase().includes(q)) return !0;
    let zq = q.replace(/[\sˊˇˋ˙]/g, "");
    return !!zhuyin && /[ㄅ-ㄩ]/.test(zq) && zhuyin(w).includes(zq);
  }
  function sorted(list, sort2, kept2 = /* @__PURE__ */ new Map()) {
    if (sort2 === "stroke") return [...list].sort((a, b) => [...a.w].length - [...b.w].length || a.w.localeCompare(b.w, "zh-Hant-TW"));
    let key = (w) => sort2 === "updated" ? kept2.get(w.w) ?? w.updated : w[sort2] ?? 0;
    return [...list].sort((a, b) => key(b) - key(a) || a.w.localeCompare(b.w));
  }
  function counts(words) {
    let out = { fresh: 0, learning: 0, known: 0, all: words.length };
    for (let w of words) w.s in out && out[w.s]++;
    return out;
  }
  function dayOf(t, tz = new Date(t).getTimezoneOffset()) {
    return Math.floor((t - tz * 6e4) / DAY2);
  }
  function heat(words, days, now = Date.now()) {
    let today2 = dayOf(now), out = Array.from({ length: days }, () => 0);
    for (let w of words)
      for (let x of w.hist ?? []) {
        let i = days - 1 - (today2 - dayOf(x.t));
        i >= 0 && i < days && out[i]++;
      }
    return out;
  }
  function streak(words, now = Date.now()) {
    let days = /* @__PURE__ */ new Set();
    for (let w of words) for (let x of w.hist ?? []) days.add(dayOf(x.t));
    let d = dayOf(now);
    days.has(d) || d--;
    let n = 0;
    for (; days.has(d); )
      n++, d--;
    return n;
  }
  function bestStreak(words) {
    let days = [...new Set(words.flatMap((w) => (w.hist ?? []).map((x) => dayOf(x.t))))].sort((a, b) => a - b), best = 0, run = 0;
    for (let i = 0; i < days.length; i++)
      run = i && days[i] === days[i - 1] + 1 ? run + 1 : 1, best = Math.max(best, run);
    return best;
  }
  var MILESTONES = [10, 50, 100, 250, 500, 1e3, 1500, 2e3, 3e3, 4e3, 5e3, 6e3, 7e3, 8e3, 9e3, 1e4, 15e3, 2e4];
  function milestone(n) {
    return { got: [...MILESTONES].reverse().find((m) => n >= m) ?? 0, next: MILESTONES.find((m) => m > n) ?? null };
  }
  function levels(values) {
    let busy = values.filter((v) => v > 0).sort((a2, b2) => a2 - b2);
    if (!busy.length) return values.map(() => 0);
    let q = (p) => busy[Math.floor(p * (busy.length - 1))], [a, b, c] = [q(0.25), q(0.5), q(0.75)];
    return values.map((v) => v <= 0 ? 0 : v <= a ? 1 : v <= b ? 2 : v <= c ? 3 : 4);
  }
  function boxSize(n, roomy = 56) {
    let f = n <= 2 ? 1 : n === 3 ? 0.86 : n === 4 ? 0.72 : n <= 6 ? 0.56 : 0.46;
    return Math.min(roomy, Math.max(28, Math.round(roomy * f)));
  }
  function groupByWhen(list, now = Date.now(), key = (w) => w.updated) {
    let today2 = dayOf(now), thisYear = new Date(now).getFullYear(), out = [];
    for (let w of list) {
      let t = key(w), ago2 = today2 - dayOf(t), d = new Date(t), year = d.getFullYear() === thisYear ? {} : { year: "numeric" }, [label, k] = ago2 <= 0 ? ["Today", "today"] : ago2 === 1 ? ["Yesterday", "yesterday"] : ago2 < 7 ? ["This week", "week"] : [d.toLocaleDateString("en-US", { month: "long", ...year }), `m${d.getFullYear()}-${d.getMonth()}`], last = out[out.length - 1];
      last?.key === k ? last.words.push(w) : out.push({ label, key: k, words: [w] });
    }
    return out;
  }
  var stampedOn = (w, day2) => (w.hist ?? []).some((x) => dayOf(x.t) === day2);
  function headline(c) {
    let what = c.known ? "known" : "words", n = what === "known" ? c.known : c.all;
    return { n, what, ...milestone(n) };
  }
  function chunks(items, n) {
    let out = [];
    for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
    return out;
  }
  function resetChanges(keys, t) {
    return keys.filter((k) => /^(w|sav):/.test(k)).map((k) => ({ k, v: null, t }));
  }
  function storedRecord(w) {
    let { syl: _syl, ...rest } = w;
    return { ...rest, ctx: rest.ctx ?? [], hist: rest.hist ?? [] };
  }
  var plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

  // site/src/dash2/sources.ts
  var nextId = 1, waiting = /* @__PURE__ */ new Map();
  window.addEventListener("message", (e) => {
    let d = e.data;
    if (e.source !== window || d?.cb !== "res" || d.id == null) return;
    let w = waiting.get(d.id);
    waiting.delete(d.id), d.error ? w?.fail(new Error(d.error)) : w?.ok(d.result);
  });
  function ask(msg) {
    return new Promise((ok, fail) => {
      let id = nextId++;
      waiting.set(id, { ok, fail }), window.postMessage({ cb: "req", id, msg }, location.origin);
    });
  }
  function extensionHere(ms = 900) {
    let there = () => !!document.documentElement.dataset.cbExt;
    return there() ? Promise.resolve(!0) : new Promise((ok) => {
      let done = (v) => {
        window.removeEventListener("message", on), clearTimeout(t), ok(v);
      }, on = (e) => e.source === window && e.data?.cb === "ready" && done(!0), t = setTimeout(() => done(there()), ms);
      window.addEventListener("message", on);
    });
  }
  var OLD = "Not something the page can ask for.";
  async function extensionSource() {
    let prefs = await ask({ type: "prefs" }), root2 = document.documentElement.dataset;
    !root2.cbPinyin && typeof prefs.now?.pinyin == "boolean" && (root2.cbPinyin = String(prefs.now.pinyin));
    let acct = await ask({ type: "account" }).catch(() => ({ signedIn: !1, email: "" })), load2 = () => ask({ type: "allData" }).then((d) => ({ words: d.words, logs: d.logs ?? [], saved: d.saved ?? {} })), setStatus2 = (w, status) => ask({ type: "setStatus", word: w.w, status }).then(() => {
    }), importWords = (words) => ask({ type: "importWords", words: words.map(storedRecord), mode: "merge" });
    return {
      kind: "extension",
      email: acct.signedIn ? acct.email : "",
      sounds: prefs.sounds,
      prefs: prefs.now ? { ...prefs.now } : void 0,
      async setPrefs(change) {
        await ask({ type: "setPrefs", settings: change }), Object.assign(this.prefs ?? {}, change), typeof change.sounds == "boolean" && (this.sounds = change.sounds);
      },
      openSettings: prefs.options ? () => ask({ type: "openOptions" }).then(() => {
      }) : void 0,
      load: load2,
      setStatus: setStatus2,
      stored: (word2) => ask({ type: "getWord", word: word2 }),
      restore: (rec) => importWords([rec]).then(() => {
      }),
      mark: (at) => ask({ type: "mark", at }),
      importList: (items) => ask({ type: "importList", items }),
      async reset(step) {
        try {
          let n = await ask({ type: "resetWords" });
          return step(n, n), n;
        } catch (e) {
          if (e.message !== OLD) throw e;
        }
        let { words } = await load2(), done = 0;
        for (let w of words)
          await setStatus2(w, null), step(++done, words.length);
        return await ask({ type: "mark", at: Date.now() }), words.length;
      },
      async restoreAll(words, saved) {
        try {
          await ask({ type: "restoreList", words: words.map(storedRecord), saved });
        } catch (e) {
          if (e.message !== OLD) throw e;
          await ask({ type: "importWords", words: words.map(storedRecord), mode: "replace" });
        }
      }
    };
  }
  async function accountSource() {
    let me = await api("me"), words = /* @__PURE__ */ new Map(), saved = /* @__PURE__ */ new Map(), seq = 0, take = (changes) => {
      for (let c of changes) {
        let i = c.k.indexOf(":"), map = c.k.startsWith("w:") ? words : c.k.startsWith("sav:") ? saved : null;
        map && (c.v == null ? map.delete(c.k.slice(i + 1)) : map.set(c.k.slice(i + 1), c.v));
      }
    }, push = async (changes) => {
      for (let more = !0; more; changes = []) {
        let res = await api("sync", { since: seq, changes });
        take(res.changes), seq = res.seq, more = res.more;
      }
    }, put = (rec, word2) => (rec ? words.set(word2, rec) : words.delete(word2), push([{ k: `w:${word2}`, v: rec, t: Date.now() }]));
    return {
      kind: "account",
      email: me.email ?? "",
      sounds: !0,
      load: async () => (await push([]), { words: [...words.values()].map((w) => ({ ...w, ctx: w.ctx ?? [], hist: w.hist ?? [] })), logs: [], saved: Object.fromEntries(saved) }),
      setStatus: (w, status) => {
        let old = words.get(w.w), now = Date.now();
        return put(status && old ? { ...old, s: status, updated: now, hist: addStamp(old.hist ?? [], now, status) } : null, w.w);
      },
      stored: async (word2) => words.get(word2) ?? null,
      restore: (rec) => put({ ...storedRecord(rec), updated: Date.now() }, rec.w),
      mark: async (at) => (at != null && localStorage.setItem("cb-exported", String(at)), Number(localStorage.getItem("cb-exported")) || 0),
      async reset(step) {
        await push([]);
        let keys = [...[...words.keys()].map((w) => `w:${w}`), ...[...saved.keys()].map((w) => `sav:${w}`)], n = words.size, t = Date.now(), done = 0;
        for (let part of chunks(resetChanges(keys, t), 500))
          await push(part), done += part.filter((c) => c.k.startsWith("w:")).length, step(done, n);
        return words.clear(), saved.clear(), localStorage.setItem("cb-exported", String(t)), n;
      },
      async restoreAll(list, sav) {
        let t = Date.now();
        for (let w of list) words.set(w.w, storedRecord(w));
        for (let [w, v] of Object.entries(sav)) saved.set(w, v);
        let changes = [...list.map((w) => ({ k: `w:${w.w}`, v: storedRecord(w), t })), ...Object.entries(sav).map(([w, v]) => ({ k: `sav:${w}`, v, t }))];
        for (let part of chunks(changes, 300)) await push(part);
      }
    };
  }
  function fixtureSource(data2, kind = {}) {
    var _a, _b;
    let words = data2.words.map((w) => ({ ...w })), saved = { ...data2.saved }, mark = 0, pause = () => new Promise((r) => setTimeout(r, 120)), ext = kind.importable !== !1;
    return ext && ((_a = document.documentElement.dataset).cbPron || (_a.cbPron = "zhuyin"), (_b = document.documentElement.dataset).cbPinyin || (_b.cbPinyin = "true")), {
      kind: "fixture",
      email: kind.email ?? "",
      sounds: !1,
      openSettings: ext ? async () => {
      } : void 0,
      prefs: ext ? { pron: document.documentElement.dataset.cbPron, pinyin: !0, translation: "blur", pageColors: !1, sounds: !1 } : void 0,
      setPrefs: ext ? async function(change) {
        await pause(), Object.assign(this.prefs, change), change.pron && (document.documentElement.dataset.cbPron = change.pron), typeof change.sounds == "boolean" && (this.sounds = change.sounds);
      } : void 0,
      load: async () => ({ words: words.map((w) => ({ ...w })), logs: data2.logs, saved }),
      async setStatus(w, status) {
        await pause();
        let now = Date.now();
        words = status ? words.map((x) => x.w === w.w ? { ...x, s: status, updated: now, hist: addStamp(x.hist, now, status) } : x) : words.filter((x) => x.w !== w.w);
      },
      stored: async (word2) => words.find((x) => x.w === word2) ?? null,
      async restore(rec) {
        words = [...words.filter((x) => x.w !== rec.w), storedRecord(rec)];
      },
      mark: async (at) => at != null ? mark = at : mark,
      importList: kind.importable === !1 ? void 0 : async (items) => {
        let now = Date.now();
        for (let it of items) {
          let prev = words.find((x) => x.w === it.w), rec = { ...prev ?? { w: it.w, added: now, hist: [], looks: 0, ctx: [] }, s: it.s, updated: now };
          rec.hist = [...prev?.hist ?? [], { t: now, s: it.s }], words = [...words.filter((x) => x.w !== it.w), rec];
        }
        return items.length;
      },
      async reset(step) {
        let n = words.length;
        for (let i = 0; i <= 4; i++)
          await pause(), step(Math.round(n * i / 4), n);
        return words = [], saved = {}, mark = Date.now(), n;
      },
      async restoreAll(list, sav) {
        words = list.map(storedRecord), saved = sav;
      }
    };
  }

  // site/src/dash2/main.ts
  var BASE = "/brain/dashboard", TABS = [
    { t: "words", path: BASE, name: "Words", title: "Your words" },
    { t: "io", path: `${BASE}/import`, name: "Import & export", title: "Import & export" }
  ], TSV = "text/tab-separated-values;charset=utf-8", TEST = testHost(), FIRST = 120, BATCH = 400, src, data = { words: [], logs: [], saved: {} }, tab = "words", filter = "all", query = "", sort = "updated", day = null, visible = [], active = "", kept = /* @__PURE__ */ new Map(), removing = /* @__PURE__ */ new Map(), beforeReset = null, reached = 0, reachedKnown = 0, el = (sel, root2 = document) => root2.querySelector(sel), zh = (text, cls = "") => h("span", { lang: "zh-Hant", class: cls }, text), STAMP2 = Object.fromEntries(STATUSES.map((x) => [x.s, x])), num = (x) => x.toLocaleString("en-US");
  function pref(k, v) {
    try {
      return v !== void 0 && localStorage.setItem(k, v), localStorage.getItem(k);
    } catch {
      return v ?? null;
    }
  }
  var zhuyinCache = /* @__PURE__ */ new Map();
  function zhuyinOf(w) {
    let key = `${w.w}|${w.p ?? ""}`, z = zhuyinCache.get(key);
    return z == null && zhuyinCache.set(key, z = markedToZhuyin(w.p ?? "", [...w.w].length).replace(/[\sˊˇˋ˙]/g, "")), z;
  }
  function syllables(w) {
    if (!readingsOn()) return null;
    let chars = [...w.w], split = (w.p ?? "").split(/\s+/).filter(Boolean), syl = w.syl?.length === chars.length ? w.syl : split.length === chars.length ? split : void 0;
    if (sitePron() === "zhuyin") {
      let parts = (syl ? syl.map(markedToNumbered) : numbered(w.p ?? "", chars.length)?.split(" "))?.map(zhuyinParts);
      return parts?.every(Boolean) ? parts.map((p) => p.letters + p.tone + p.er) : null;
    }
    return syl ?? null;
  }
  function headword(w, roomy = 56) {
    let chars = [...w.w], syl = chars.length <= 4 ? syllables(w) : null, box = h(
      "div",
      { class: `hw${chars.length > 6 ? " long" : ""}`, lang: "zh-Hant" },
      syl || !reading(w) ? null : h("div", { class: "hw-py", lang: "en" }, reading(w)),
      h("div", { class: `hw-chars${syl ? "" : " bare"}${sitePron() === "zhuyin" ? " zy" : ""}` }, ...chars.map((ch, i) => h("span", { class: "ch", "data-py": syl?.[i] ?? "" }, h("b", null, ch))))
    );
    return box.style.setProperty("--box", `${boxSize(chars.length, roomy)}px`), box;
  }
  function reading(w) {
    return readingsOn() && w.p ? sitePron() === "zhuyin" ? readingOf(w.p, [...w.w].length) : w.p : "";
  }
  function marked(text, word2, alt) {
    let esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[臺台]/g, "[\u81FA\u53F0]"), re = new RegExp([word2, alt].filter(Boolean).map((x) => esc(x)).join("|"), "g"), out = [], at = 0;
    for (let m of text.matchAll(re))
      out.push(text.slice(at, m.index), h("mark", null, m[0])), at = m.index + m[0].length;
    return out.push(text.slice(at)), out.filter((x) => x !== "");
  }
  function stamps(w) {
    return h(
      "div",
      { class: "stamps big", role: "group", "aria-label": "Status" },
      ...STATUSES.map(({ s, zh: c, en }) => h("button", { type: "button", class: `stamp ${s}`, "data-stamp": s, "aria-pressed": String(w.s === s), "aria-label": en }, zh(c), h("span", { class: "stamp-en" }, en)))
    );
  }
  function readingsPicker() {
    let now = readingsOn() ? sitePron() : "off", opts = [...PRONS.map((p) => [p, PRON_LABEL[p]]), ["off", "Off"]];
    return h(
      "div",
      { class: "me-readings" },
      h("p", { class: "me-label", id: "d2-readings" }, "Readings"),
      h("div", { class: "me-pron", role: "group", "aria-labelledby": "d2-readings" }, ...opts.map(([v, label]) => h("button", { type: "button", "data-readings": v, "aria-pressed": String(now === v) }, label)))
    );
  }
  function gearIcon() {
    let NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24"), svg.setAttribute("aria-hidden", "true");
    let path = document.createElementNS(NS, "path");
    return path.setAttribute(
      "d",
      "M10.3 2.6h3.4l.5 2.5c.7.3 1.4.7 2 1.1l2.4-.8 1.7 2.9-1.9 1.7a7.6 7.6 0 0 1 0 2.3l1.9 1.7-1.7 2.9-2.4-.8c-.6.5-1.3.9-2 1.1l-.5 2.5h-3.4l-.5-2.5a7.6 7.6 0 0 1-2-1.1l-2.4.8-1.7-2.9 1.9-1.7a7.6 7.6 0 0 1 0-2.3L3.7 8.3l1.7-2.9 2.4.8c.6-.5 1.3-.9 2-1.1l.5-2.5ZM12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"
    ), svg.append(path), svg;
  }
  function appHeader() {
    let tabs = h("nav", { class: "d2-tabs", "aria-label": "Dashboard" }, ...TABS.map(({ t, path, name }) => h("a", { href: path, "data-tab": t }, name))), email = src.email, gear = src.openSettings ? h("button", { type: "button", class: "d2-gear", "aria-label": "Settings", "data-settings": "" }, gearIcon()) : null, me;
    if (email) {
      let out = token() ? h("button", { type: "button", class: "me-out" }, "Sign out") : null;
      out?.addEventListener("click", async () => {
        out.disabled = !0, await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` }, body: "{}" }).catch(() => {
        });
        for (let k of ["cb-token", "cb-email"]) localStorage.removeItem(k);
        sessionStorage.removeItem("cb-dash2"), location.href = "/brain";
      }), me = h(
        "details",
        { class: "d2-me" },
        h("summary", { "aria-label": `Signed in as ${email}` }, h("span", { class: "me-face", "aria-hidden": "true" }, email[0].toUpperCase())),
        h("div", { class: "me-menu" }, h("p", { class: "me-who" }, email), fromExtension() ? null : readingsPicker(), h("a", { href: "/account" }, "Account"), h("a", { href: "/brain/guide" }, "How it works"), out)
      ), document.addEventListener("click", (e) => {
        me.contains(e.target) || me.removeAttribute("open");
      });
    } else me = h("a", { class: "btn2 d2-signin", href: `/account?next=${BASE}` }, "Sign in");
    let home = h("a", { class: "d2-home", href: token() ? BASE : "/brain", ...token() ? { "data-tab": "words" } : {} }, h("img", { src: "/icon.png", alt: "" }), h("span", null, "Chinese Brain"));
    return h("header", { class: "d2-head" }, h("div", { class: "d2-head-in" }, home, tabs, h("div", { class: "d2-end" }, gear, me)));
  }
  function tabOf(path) {
    let p = path.replace(/\/$/, "");
    return p === `${BASE}/settings` ? "io" : TABS.find((x) => x.path === p)?.t ?? "words";
  }
  function go(t, push = !1) {
    let was = tab;
    tab = t;
    let info = TABS.find((x) => x.t === t);
    push && location.pathname !== info.path && history.pushState(null, "", info.path + location.search + (t === "words" && filter !== "all" ? `#${filter}` : "")), document.title = `${info.title} \xB7 Chinese Brain`;
    for (let a of document.querySelectorAll(".d2-tabs [data-tab]"))
      a.dataset.tab === t ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    for (let x of TABS) el(`#d2-${x.t}`).hidden = x.t !== t;
    t !== "words" && closeSheet(!0), t === "words" && was !== "words" && render(!1), t !== "words" && renderShelf(), push && scrollTo({ top: 0 });
  }
  function weeksShown() {
    return matchMedia("(max-width: 640px)").matches ? 17 : 26;
  }
  var dayDate = (d) => new Date(d * 864e5 + new Date(d * 864e5).getTimezoneOffset() * 6e4 + 12 * 36e5);
  function dayName(d, long = !1) {
    let t = dayDate(d), today2 = dayOf(Date.now());
    return d === today2 ? "Today" : d === today2 - 1 ? "Yesterday" : t.toLocaleDateString("en-US", { weekday: long ? "long" : "short", month: "short", day: "numeric", ...t.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? {} : { year: "numeric" } });
  }
  function onDay(d) {
    let name = dayName(d);
    return name === "Today" || name === "Yesterday" ? name.toLowerCase() : `on ${name}`;
  }
  function heatmap(words, weeks) {
    let dow = ((/* @__PURE__ */ new Date()).getDay() + 6) % 7, days = (weeks - 1) * 7 + dow + 1, values = heat(words, days), lv = levels(values), today2 = dayOf(Date.now()), grid = h("div", { class: "heat", role: "group", "aria-label": `Stamps per day, the last ${weeks} weeks` });
    grid.style.setProperty("--weeks", String(weeks));
    let focusDay = day ?? today2;
    for (let i = 0; i < weeks * 7; i++) {
      if (i >= days) {
        grid.append(h("i", { "data-l": "x" }));
        continue;
      }
      let d = today2 - (days - 1 - i), n = values[i];
      grid.append(
        h("button", {
          type: "button",
          "data-l": String(lv[i]),
          "data-day": String(d),
          "data-n": String(n),
          class: d === today2 ? "today" : "",
          tabindex: d === focusDay ? "0" : "-1",
          "aria-pressed": String(day === d),
          "aria-label": `${dayName(d, !0)}: ${plural(n, "stamp")}`
        })
      );
    }
    return grid;
  }
  function dayLine(d) {
    if (d == null) {
      let week = heat(data.words, ((/* @__PURE__ */ new Date()).getDay() + 6) % 7 + 1).reduce((a, b) => a + b, 0);
      return [h("b", null, num(week)), week === 1 ? " stamp this week" : " stamps this week"];
    }
    let n = heat(data.words, dayOf(Date.now()) - d + 1)[0];
    return [h("span", { class: "day-name" }, dayName(d)), " \xB7 ", h("b", null, num(n)), n === 1 ? " stamp" : " stamps"];
  }
  function showDay(d) {
    el("#d2-dayline")?.replaceChildren(...dayLine(d));
  }
  function renderCover() {
    let c = counts(data.words), cover = el("#d2-cover");
    if (!data.words.length) return cover.replaceChildren();
    let run = streak(data.words), best = bestStreak(data.words), todayN = heat(data.words, 1)[0], top = headline(c), passed = top.what === "known" ? reachedKnown : reached, unit = top.what === "known" ? top.n === 1 ? " word known" : " words known" : top.n === 1 ? " word" : " words", goal = top.next ? h(
      "div",
      { class: "mile" },
      h("div", { class: "mile-bar", role: "progressbar", "aria-valuemin": String(top.got), "aria-valuemax": String(top.next), "aria-valuenow": String(top.n), "aria-label": `Next: ${num(top.next)}` }, h("i", { style: `width:${Math.max(3, Math.round((top.n - top.got) / (top.next - top.got) * 100))}%` })),
      h("p", null, h("b", null, num(top.next - top.n)), ` more to ${num(top.next)}`)
    ) : null, hit = passed ? h("p", { class: "mile-hit", id: "d2-mile" }, h("span", { class: "mile-seal", "aria-hidden": "true" }, num(passed)), h("span", null, h("b", null, "New milestone"), top.next ? ` \xB7 next: ${num(top.next)}` : "")) : null, seal = h("span", { class: `run-seal${todayN ? " inked" : ""}`, id: "d2-run" }, h("b", null, String(run))), yours = `Your best: ${num(best)}`, runLine = run ? h("div", { class: "run" }, seal, h("div", null, h("p", { class: "run-big" }, run === 1 ? "day in a row" : "days in a row"), h("p", { class: "run-sub" }, todayN ? best > run ? yours : best > 1 ? "Your best yet" : "Stamp tomorrow to keep it going" : "Stamp a word today to keep it"))) : h("div", { class: "run" }, seal, h("div", null, h("p", { class: "run-big" }, "Start a run"), h("p", { class: "run-sub" }, best > 1 ? `Stamp a word today. ${yours}` : "Stamp a word today")));
    cover.replaceChildren(
      h("div", { class: "tally" }, h("p", { class: "tally-big" }, h("b", null, num(top.n)), unit), hit ?? goal),
      h("div", { class: "pulse" }, heatmap(data.words, weeksShown()), h("div", { class: "pulse-foot" }, runLine, h("p", { class: "week", id: "d2-dayline" }, ...dayLine(day))))
    );
  }
  function renderBar() {
    let c = counts(data.words);
    el("#d2-filter").replaceChildren(
      ...[{ s: "all", zh: "", en: "All" }, ...STATUSES].map(
        ({ s, zh: ch, en }) => h("button", { type: "button", class: `seg ${s}`, "data-f": s, "aria-pressed": String(filter === s), "aria-label": `${en}: ${num(c[s])}` }, ch ? zh(ch, "seal") : null, h("span", { class: "seg-en" }, en), h("span", { class: "seg-n" }, num(c[s])))
      )
    ), el("#d2-day").replaceChildren(...day == null ? [] : [h("button", { type: "button", class: "daychip", "data-clear-day": "", "aria-label": `Words stamped ${onDay(day)}. Show every day` }, h("span", null, dayName(day)), h("span", { class: "x", "aria-hidden": "true" }, "\xD7"))]);
  }
  function computeVisible() {
    let list = data.words.filter((w) => (filter === "all" || w.s === filter || kept.has(w.w)) && (day == null || stampedOn(w, day)) && matches(w, query, zhuyinOf));
    return sorted(list, sort, kept);
  }
  var building = 0, pending = [];
  function buildAll() {
    for (let { into, w } of pending) into.append(row(w));
    pending = [], roving();
  }
  function buildSoon(run) {
    setTimeout(() => {
      if (!(run !== building || !pending.length)) {
        for (let { into, w } of pending.splice(0, BATCH)) into.append(row(w));
        roving(), buildSoon(run);
      }
    }, 16);
  }
  var whenKey = (w) => kept.get(w.w) ?? (sort === "added" ? w.added : w.updated);
  function render(keepFocus = !0) {
    let had = keepFocus && document.activeElement?.closest?.("#d2-list") ? active : "", run = ++building;
    pending = [], renderCover(), renderBar(), visible = computeVisible();
    let list = el("#d2-list");
    el("#d2-bar").hidden = !data.words.length;
    let rail = el("#d2-rail");
    if (rail.replaceChildren(), !data.words.length) list.replaceChildren(emptyNotebook());
    else if (!visible.length) list.replaceChildren(emptyFilter());
    else {
      let grouped = sort === "updated" || sort === "added", groups = grouped ? groupByWhen(visible, Date.now(), whenKey) : [{ label: "", key: "all", words: visible }], built = 0;
      list.replaceChildren(
        ...groups.map((g) => {
          let into = h("div", { class: "rows", role: "list" });
          for (let w of g.words)
            built++ < FIRST ? into.append(row(w)) : pending.push({ into, w });
          let head = g.label ? h("h3", { class: "ghead", id: `d2-g-${g.key}` }, h("span", { class: "eyebrow" }, g.label), h("span", { class: "gcount" }, num(g.words.length)), h("button", { type: "button", class: "ghead-jump", "data-jumps": "" }, "Jump", chevron())) : null;
          return h("section", { class: "group", "data-key": g.key, ...g.label ? { "aria-labelledby": `d2-g-${g.key}` } : {} }, head, into);
        })
      ), pending.length && buildSoon(run), grouped && groups.length > 2 && visible.length > 40 && rail.replaceChildren(h("p", { class: "eyebrow" }, "Jump to"), ...groups.map((g) => h("a", { href: `#d2-g-${g.key}`, "data-jump": g.key }, h("span", null, g.label), h("span", { class: "gcount" }, num(g.words.length))))), watchGroups();
    }
    visible.some((w) => w.w === active) || (active = visible[0]?.w ?? ""), roving(), had && itemEl(active)?.focus({ preventScroll: !0 });
  }
  var groupWatch;
  function watchGroups() {
    groupWatch?.disconnect();
    let rail = el("#d2-rail");
    if (!rail.childElementCount) return;
    let seen = /* @__PURE__ */ new Map();
    groupWatch = new IntersectionObserver(
      (es) => {
        for (let e of es) seen.set(e.target.dataset.key, e.isIntersecting);
        let first = [...document.querySelectorAll("#d2-list .group")].find((g) => seen.get(g.dataset.key));
        for (let a of rail.querySelectorAll("[data-jump]")) a.toggleAttribute("aria-current", a.dataset.jump === first?.dataset.key);
      },
      { rootMargin: "-120px 0px -40% 0px" }
    );
    for (let g of document.querySelectorAll("#d2-list .group")) groupWatch.observe(g);
  }
  function chevron() {
    let NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 12 12"), svg.setAttribute("aria-hidden", "true");
    let p = document.createElementNS(NS, "path");
    return p.setAttribute("d", "M3 4.5l3 3 3-3"), svg.append(p), svg;
  }
  function openJumps() {
    let d = el("#d2-jump"), now = el("#d2-rail").querySelector("[aria-current]")?.dataset.jump, items = [...el("#d2-rail").querySelectorAll("[data-jump]")].map(
      (a) => h("button", { type: "button", "data-jump": a.dataset.jump, ...a.dataset.jump === now ? { "aria-current": "true" } : {} }, ...[...a.children].map((c) => c.cloneNode(!0)))
    );
    d.replaceChildren(h("div", { class: "dlg" }, h("h2", null, "Jump to"), h("div", { class: "jumps" }, ...items))), d.showModal(), d.querySelector("[aria-current]")?.focus();
  }
  function jump(key) {
    buildAll();
    let g = document.querySelector(`#d2-list .group[data-key="${CSS.escape(key)}"]`);
    if (!g) return;
    g.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    let first = g.querySelector("[data-w]");
    first && (active = first.dataset.w, roving(), first.focus({ preventScroll: !0 }));
  }
  function redrawWord(w) {
    renderCover(), renderBar();
    let it = itemEl(w.w);
    if (!it) return render();
    let focused = it.contains(document.activeElement), fresh = row(w);
    fresh.tabIndex = it.tabIndex, it.replaceWith(fresh), focused && fresh.focus({ preventScroll: !0 });
  }
  function setDay(d) {
    day = d, kept.clear(), render(!1);
    let list = el("#d2-list");
    d != null && list.getBoundingClientRect().top > innerHeight - 120 && scrollTo({ top: scrollY + list.getBoundingClientRect().top - el("#d2-bar").offsetHeight - 12, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function itemEl(word2) {
    return word2 ? document.querySelector(`#d2-list [data-w="${CSS.escape(word2)}"]`) : null;
  }
  function roving() {
    for (let it of document.querySelectorAll("#d2-list [data-w]")) it.tabIndex = it.dataset.w === active ? 0 : -1;
  }
  function sourceLink(c) {
    let line = c.src !== "web" && c.t != null, at = c.src === "nf" ? `t=${Math.floor(c.t ?? 0)}` : `t=${c.t}s`;
    return h("a", { class: "src", href: line ? `${c.url}${c.url.includes("?") ? "&" : "?"}${at}` : c.url, target: "_blank", rel: "noopener" }, line ? `\u25B6 ${clock(c.t)}` : sourceName(c.url), c.title ? h("span", { class: "src-title" }, c.title) : null);
  }
  function row(w) {
    return h(
      "article",
      { class: `row ${w.s}`, "data-w": w.w, role: "listitem", "aria-label": `${w.w}, ${STAMP2[w.s].en}` },
      h("span", { class: `row-zh${[...w.w].length > 6 ? " long" : ""}`, lang: "zh-Hant" }, w.w),
      h("span", { class: "row-txt" }, h("span", { class: "row-py" }, reading(w)), w.g ? h("span", { class: "row-gl" }, w.g) : h("span", { class: "row-gl none" }, "No meaning saved")),
      h("button", { type: "button", class: `pill ${w.s}`, "data-cycle": "", tabindex: "-1", "aria-label": `${STAMP2[w.s].en}: change` }, zh(STAMP2[w.s].zh, "pill-zh"), h("span", { class: "pill-en" }, STAMP2[w.s].en))
    );
  }
  var ENCOURAGE = {
    fresh: "No fresh words. Stamp \u65B0 on a word you meet and it lands here.",
    learning: "Nothing in learning. Stamp \u5B78 on a word you want to study.",
    known: "No known words yet. Stamp \u719F, or import a list.",
    all: "No words yet."
  };
  function emptyFilter() {
    if (day != null && !query) {
      let b = h("button", { type: "button", class: "btn2", "data-clear-day": "" }, "Show every day");
      return h("div", { class: "empty" }, h("p", null, `No ${filter === "all" ? "" : `${STAMP2[filter].en.toLowerCase()} `}words stamped ${onDay(day)}.`), b);
    }
    if (!query) return h("div", { class: "empty" }, h("p", null, ENCOURAGE[filter]));
    let elsewhere = data.words.filter((w) => matches(w, query, zhuyinOf)).length, p = h("div", { class: "empty" }, h("p", null, `Nothing ${filter === "all" ? "" : `${STAMP2[filter].en.toLowerCase()} `}matches \u201C${query}\u201D.`));
    if (elsewhere && filter !== "all") {
      let b = h("button", { type: "button", class: "btn2" }, elsewhere === 1 ? "Show the 1 in All" : `Show all ${elsewhere}`);
      b.addEventListener("click", () => setFilter("all")), p.append(b);
    }
    return p;
  }
  function emptyNotebook() {
    let blank = h("div", { class: "blank", "aria-hidden": "true" }, ...Array.from({ length: 8 }, () => h("i", null))), imp = h("a", { class: "btn2 primary", href: `${BASE}/import`, "data-tab": "io" }, "Import a list"), guide = h("a", { class: "btn2", href: "/brain/guide" }, "How it works"), how = matchMedia("(pointer: coarse)").matches ? h("p", null, "On a computer, hover any Chinese word and stamp \u65B0, \u5B78 or \u719F on its card. It lands here.") : h("p", null, "Hover any Chinese word, or select a phrase and tap ", h("kbd", null, keyName("alt")), ". Stamp \u65B0, \u5B78 or \u719F on its card and it lands here.");
    return h("div", { class: "empty first" }, blank, h("h2", null, "An empty notebook"), how, h("div", { class: "acts" }, imp, guide));
  }
  function failed(e) {
    toast(e instanceof Error ? e.message : "That didn\u2019t save. Try again."), load();
  }
  async function setStatus(w, s) {
    if (w.s === s) return;
    let runBefore = streak(data.words), firstToday = !heat(data.words, 1)[0], before = headline(counts(data.words));
    kept.has(w.w) || kept.set(w.w, w.updated), src.sounds && playStamp(s), w.s = s, w.updated = Date.now(), w.hist = addStamp(w.hist ?? [], w.updated, s), active = w.w, redrawWord(w), sheetWord === w.w && renderSheet(w);
    for (let b of document.querySelectorAll(`[data-w="${CSS.escape(w.w)}"] .pill, .sheet .stamp.${s}`)) b.classList.add("press");
    el("#d2-cover .heat .today")?.classList.add("press"), firstToday && el("#d2-run")?.classList.add("press");
    let after = headline(counts(data.words));
    after.what === "known" && after.got > (before.what === "known" ? before.got : 0) && (reachedKnown = after.got, pref("cb-dash-mile-known", String(after.got)), renderCover(), el("#d2-mile .mile-seal")?.classList.add("press"));
    let runNow = streak(data.words);
    firstToday && runNow > 1 && runNow > runBefore && toast(runNow >= bestStreak(data.words) && runNow > 2 ? `${runNow} days in a row. Your best yet.` : `${runNow} days in a row.`), await src.setStatus(w, s).catch(failed);
  }
  async function remove(w) {
    src.sounds && playStamp(null);
    let at = visible.findIndex((x) => x.w === w.w);
    data.words = data.words.filter((x) => x.w !== w.w), active = visible[at + 1]?.w ?? visible[at - 1]?.w ?? "", render(), closeSheet(), itemEl(active)?.focus();
    let done = (async () => {
      let stored = await src.stored(w.w);
      return await src.setStatus(w, null), stored;
    })();
    removing.set(w.w, done), toast(h("span", null, "Removed ", zh(w.w)), "Undo", () => restore(w)), await done.catch(failed);
  }
  async function restore(w) {
    data.words = [...data.words, w], active = w.w, render(), itemEl(w.w)?.focus();
    let stored = await removing.get(w.w)?.catch(() => null) ?? storedRecord(w);
    removing.delete(w.w), await src.restore(stored).catch(failed);
  }
  function setFilter(f) {
    filter = f, kept.clear(), history.replaceState(null, "", `${location.pathname}${location.search}${f === "all" ? "" : `#${f}`}`), render(!1);
  }
  var sheetWord = "", calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function openSheet(w) {
    sheetWord = w.w, renderSheet(w);
    let d = el("#d2-sheet");
    d.classList.remove("closing"), d.open || d.showModal(), el(".sheet-close", d).focus();
  }
  function closeSheet(now = !1) {
    let d = el("#d2-sheet");
    if (!(!d?.open || d.classList.contains("closing"))) {
      if (now || calm()) return d.close();
      d.classList.add("closing"), setTimeout(() => {
        d.classList.contains("closing") && (d.classList.remove("closing"), d.close());
      }, 160);
    }
  }
  function renderSheet(w) {
    let d = el("#d2-sheet"), saved = data.saved[w.w] ?? [], when = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: new Date(t).getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? void 0 : "numeric" });
    d.replaceChildren(
      h(
        "div",
        { class: "sheet-in" },
        h("div", { class: "sheet-top" }, h("button", { type: "button", class: "sheet-close", "aria-label": "Close" }, "\xD7")),
        h("div", { class: "sheet-hw" }, headword(w, 72)),
        h("p", { class: `sheet-gl${w.g ? "" : " none"}`, id: "d2-sheet-gl" }, w.g || "No meaning saved"),
        stamps(w),
        w.ctx?.length ? h("section", null, h("h3", { class: "eyebrow" }, "Met in"), h("ul", { class: "mets" }, ...w.ctx.map((c) => h("li", null, h("p", { lang: "zh-Hant" }, ...marked(c.text, w.w, c.q)), sourceLink(c))))) : null,
        saved.length ? h("section", null, h("h3", { class: "eyebrow" }, "Saved for a card"), h("ul", { class: "mets" }, ...saved.map((s) => h("li", null, h("p", { lang: "zh-Hant" }, s.zh), s.en ? h("p", { class: "en" }, s.en) : null)))) : null,
        w.hist?.length ? h("section", null, h("h3", { class: "eyebrow" }, "History"), h("ol", { class: "hist" }, ...settledHistory(w.hist).reverse().map((x) => h("li", { class: x.s }, zh(STAMP2[x.s]?.zh ?? "?", "seal"), h("span", null, `${STAMP2[x.s]?.en ?? x.s} \xB7 ${when(x.t)}`))))) : null,
        h("p", { class: "facts" }, w.looks ? `Looked up ${plural(w.looks, "time")} \xB7 ` : "", `Added ${when(w.added)}`),
        h("button", { type: "button", class: "btn2 danger", "data-remove": "" }, "Remove from list")
      )
    ), d.setAttribute("aria-label", w.w), d.setAttribute("aria-describedby", "d2-sheet-gl");
  }
  var toastTimer;
  function toast(msg, action, fn, ms = 6e3) {
    let t = el("#d2-toast"), b = action ? h("button", { type: "button" }, action) : null;
    b?.addEventListener("click", () => {
      t.classList.remove("on"), fn?.();
    }), t.replaceChildren(h("span", null, msg), ...b ? [b] : []), t.classList.add("on"), clearTimeout(toastTimer), toastTimer = setTimeout(() => t.classList.remove("on"), ms);
  }
  var phone = () => matchMedia("(pointer: coarse)").matches;
  async function renderShelf() {
    let whole = src.kind === "account";
    el("#d2-exportNew").textContent = whole ? "Download" : "Download new", el("#d2-exportAll").hidden = whole;
    let info = el("#d2-exportInfo"), empty = !data.words.length;
    if (empty) info.textContent = "Nothing to export yet.";
    else if (whole) info.textContent = "Your whole list as one small file (TSV), for a spreadsheet, Anki or an AI tutor.";
    else {
      let since = await src.mark(), k = exportCount(data.words, data.logs, since, data.saved), waiting2 = k ? `${plural(k, "word")} to send` : "Nothing new to send";
      info.textContent = since ? `Last export ${ago(since)}. ${waiting2}.` : `${waiting2}.`;
    }
    for (let b of el("#d2-export").querySelectorAll("button")) b.disabled = empty;
    let can = !!src.importList;
    el("#d2-import").classList.toggle("off", !can), el("#d2-importText").disabled = !can, el("#d2-importGo").disabled = !can, el("#d2-copyPrompt").disabled = !can, el("#d2-importFile").closest("label").toggleAttribute("data-off", !can), el("#d2-importNeeds").hidden = can, el("#d2-importNeeds").textContent = phone() ? "Import from a computer." : "Importing needs Chinese Brain in this browser.", el("#d2-resetInfo").textContent = empty ? beforeReset ? "Your list was reset." : "Your list is empty." : `Delete all ${plural(data.words.length, "word")} and their saved sentences.`, el("#d2-reset").hidden = empty, el("#d2-undoReset").hidden = !beforeReset;
  }
  async function exportNew(deliver) {
    let at = Date.now();
    data = await src.load();
    let since = src.kind === "account" ? 0 : await src.mark();
    await deliver(buildClaudeExport(data.words, data.logs, since, data.saved)), await src.mark(at), renderShelf();
  }
  async function backup() {
    data = await src.load();
    let name = `chinese-brain-all-${today()}.tsv`;
    return download(name, buildClaudeExport(data.words, data.logs, 0, data.saved), TSV), name;
  }
  function openReset() {
    let d = el("#d2-reset-dlg"), count = data.words.length, where = src.kind === "account" ? h("span", null, "from your account (", h("b", null, src.email), "), on every device it syncs with") : src.email ? h("span", null, "from this browser and your account (", h("b", null, src.email), "), on every device it syncs with") : h("span", null, "from this browser"), step1 = () => {
      let keep = h("button", { type: "button", class: "btn2" }, "Download a copy"), note2 = h("p", { class: "kept", role: "status" });
      keep.addEventListener("click", async () => {
        let name = await backup();
        note2.textContent = `Saved ${name}. Import it any time to get the list back.`, keep.textContent = "Downloaded";
      });
      let goOn = h("button", { type: "button", class: "btn2 primary" }, "Continue");
      goOn.addEventListener("click", step2), d.replaceChildren(
        h(
          "form",
          { method: "dialog", class: "dlg" },
          h("h2", null, "Reset your word list?"),
          h("p", null, `All ${plural(count, "word")} and their saved sentences will be deleted `, where, "."),
          h("div", { class: "keep" }, h("p", null, h("b", null, "Keep a copy first?"), " It\u2019s one file you can import again."), keep, note2),
          h("div", { class: "acts" }, h("button", { class: "btn2", value: "cancel" }, "Cancel"), goOn)
        )
      ), goOn.focus();
    }, step2 = () => {
      let del = h("button", { type: "button", class: "btn2 danger solid" }, `Delete ${plural(count, "word")}`);
      del.addEventListener("click", () => void run());
      let no = h("button", { class: "btn2", value: "cancel" }, "Keep my list");
      d.replaceChildren(h("form", { method: "dialog", class: "dlg" }, h("h2", null, `Delete ${plural(count, "word")}?`), h("p", null, "Once you leave this page, there\u2019s no getting them back without a copy."), h("div", { class: "acts" }, no, del))), no.focus();
    }, run = async () => {
      let bar = h("i", null), msg = h("p", { role: "status" }, "Deleting\u2026");
      d.replaceChildren(h("div", { class: "dlg" }, h("h2", null, "Resetting"), h("div", { class: "progress" }, bar), msg)), d.addEventListener("cancel", (e) => e.preventDefault(), { once: !0 });
      let before = { words: data.words.map(storedRecord), saved: { ...data.saved } };
      try {
        await src.reset((done, of) => {
          bar.style.width = `${of ? Math.round(done / of * 100) : 100}%`, msg.textContent = `Deleting\u2026 ${num(done)} of ${num(of)}`;
        });
      } catch (e) {
        return d.close(), failed(e);
      }
      beforeReset = before, d.close(), kept.clear(), await load(), toast("Word list reset.", "Undo", undoReset, 12e3);
    };
    step1(), d.showModal();
  }
  async function undoReset() {
    let was = beforeReset;
    if (was) {
      beforeReset = null, toast("Putting your list back\u2026", void 0, void 0, 2e4);
      try {
        await src.restoreAll(was.words, was.saved), await load(), toast(`${plural(was.words.length, "word")} back.`);
      } catch (e) {
        beforeReset = was, failed(e);
      }
    }
  }
  async function load() {
    data = await src.load(), render(), renderShelf();
  }
  function checkMilestone() {
    let passed = (key, n) => {
      let { got } = milestone(n), seen = pref(key);
      return (seen == null || got > Number(seen)) && pref(key, String(got)), seen != null && got > Number(seen) ? got : 0;
    };
    reached = passed("cb-dash-mile", data.words.length), reachedKnown = passed("cb-dash-mile-known", counts(data.words).known);
  }
  function frame() {
    let sortSel = h(
      "select",
      { id: "d2-sort", "aria-label": "Sort" },
      ...[
        ["updated", "Last changed"],
        ["added", "Last added"],
        ["looks", "Most looked up"],
        ["stroke", "Shortest"]
      ].map(([v, l]) => h("option", { value: v }, l))
    ), file = h("input", { type: "file", id: "d2-importFile", accept: ".txt,.tsv,.csv" });
    return h(
      "div",
      { class: "d2", id: "d2" },
      h(
        "div",
        { id: "d2-words", class: "pane" },
        h("h1", { class: "sr" }, "Your words"),
        h("section", { class: "cover", id: "d2-cover" }),
        h(
          "div",
          { class: "bar", id: "d2-bar" },
          h("div", { class: "segs", id: "d2-filter", role: "group", "aria-label": "Show" }),
          h("div", { id: "d2-day", class: "dayslot" }),
          h("div", { class: "find" }, h("input", { type: "search", id: "d2-q", placeholder: "Search", "aria-label": "Search words, readings or meanings", autocomplete: "off", spellcheck: "false" })),
          sortSel
        ),
        h("div", { class: "listwrap" }, h("div", { id: "d2-list", class: "listing", "aria-live": "off" }), h("nav", { id: "d2-rail", class: "rail", "aria-label": "Jump to" }))
      ),
      h(
        "div",
        { id: "d2-io", class: "pane shelf", hidden: "" },
        h("h1", { class: "pane-h" }, "Import & export"),
        h(
          "section",
          { class: "shelf-tile", id: "d2-import" },
          h("h2", null, "Import"),
          h("p", null, "If you have an existing word list, ask your AI to convert it into the following format. Your list can be anything: a spreadsheet, photo, Anki deck, etc. Paste it here when you\u2019re done."),
          h("p", { class: "needs", id: "d2-importNeeds" }),
          h("div", { class: "format" }, h("pre", { lang: "zh-Hant" }, `\u81FA\u5317,K
\u6377\u904B,L
\u591C\u5E02,F`), h("p", { class: "format-key" }, h("b", null, "K"), " known \xB7 ", h("b", null, "L"), " learning \xB7 ", h("b", null, "F"), " fresh"), h("button", { type: "button", class: "btn2", id: "d2-copyPrompt" }, "Copy for your AI")),
          h("textarea", { id: "d2-importText", rows: "4", placeholder: "Paste it here", "aria-label": "Your word list", lang: "zh-Hant" }),
          h("div", { class: "acts" }, h("button", { type: "button", class: "btn2 primary", id: "d2-importGo" }, "Import"), h("label", { class: "btn2 file" }, "Choose file", file), h("span", { class: "ok", id: "d2-importOk", role: "status" }))
        ),
        h(
          "section",
          { class: "shelf-tile", id: "d2-export" },
          h("h2", null, "Export"),
          h("p", { id: "d2-exportInfo" }),
          h("div", { class: "acts" }, h("button", { type: "button", class: "btn2 primary", id: "d2-exportNew" }, "Download new"), h("button", { type: "button", class: "btn2", id: "d2-copyNew" }, "Copy"), h("button", { type: "button", class: "btn2 quiet", id: "d2-exportAll" }, "Everything"))
        ),
        h(
          "section",
          { class: "shelf-tile reset" },
          h("h2", null, "Start over"),
          h("p", { id: "d2-resetInfo" }),
          h("div", { class: "acts" }, h("button", { type: "button", class: "btn2 danger", id: "d2-reset" }, "Reset word list"), h("button", { type: "button", class: "btn2", id: "d2-undoReset", hidden: "" }, "Undo reset"))
        )
      )
    );
  }
  function picker() {
    let q = new URLSearchParams(location.search), fx = h(
      "select",
      { "aria-label": "Data" },
      ...["", "none", "one", "typical", "chris", "worst", "big", "signedout"].map((f) => {
        let o = h("option", { value: f }, f || "real data");
        return o.selected = (q.get("fixture") ?? "") === f, o;
      })
    );
    return fx.addEventListener("change", () => {
      let v = fx.value;
      v ? q.set("fixture", v) : q.delete("fixture"), location.search = q.toString();
    }), h("div", { class: "picker" }, h("span", null, "Staging"), fx);
  }
  function wordOf(target) {
    let it = target?.closest?.("[data-w]");
    return it ? data.words.find((w) => w.w === it.dataset.w) : void 0;
  }
  function moveBy(key) {
    key === "End" && buildAll();
    let items = [...document.querySelectorAll("#d2-list [data-w]")], i = Math.max(0, items.findIndex((x) => x.dataset.w === active)), j = key === "Home" ? 0 : key === "End" ? items.length - 1 : key === "ArrowUp" || key === "k" ? i - 1 : i + 1;
    j >= items.length - 1 && pending.length && (buildAll(), items = [...document.querySelectorAll("#d2-list [data-w]")]), j = Math.min(items.length - 1, Math.max(0, j)), active = items[j]?.dataset.w ?? active, roving(), itemEl(active)?.focus(), itemEl(active)?.scrollIntoView({ block: "nearest" });
  }
  var next = (s) => s === "fresh" ? "learning" : s === "learning" ? "known" : "fresh";
  function wire() {
    document.addEventListener("click", (e) => {
      let a = e.target.closest("a[data-tab]");
      !a || e.metaKey || e.ctrlKey || e.shiftKey || e.button || (e.preventDefault(), a.closest("details")?.removeAttribute("open"), go(a.dataset.tab, !0));
    }), addEventListener("popstate", () => {
      let f = location.hash.slice(1);
      ["fresh", "learning", "known"].includes(f) && filter !== f && setFilter(f), go(tabOf(location.pathname));
    });
    let d2 = el("#d2");
    d2.addEventListener("click", (e) => {
      let t = e.target, f = t.closest("[data-f]");
      if (f) return setFilter(f.dataset.f);
      let cell = t.closest(".heat [data-day]");
      if (cell) {
        let d = Number(cell.dataset.day);
        setDay(day === d ? null : d), el(`.heat [data-day="${d}"]`)?.focus({ preventScroll: !0 });
        return;
      }
      if (t.closest("[data-clear-day]"))
        return setDay(null), el('.heat [tabindex="0"]')?.focus({ preventScroll: !0 });
      if (t.closest("[data-jumps]")) return openJumps();
      let j = t.closest("[data-jump]");
      if (j)
        return e.preventDefault(), jump(j.dataset.jump);
      let w = wordOf(t);
      if (w) {
        if (active = w.w, roving(), t.closest("[data-cycle]")) return void setStatus(w, next(w.s));
        t.closest("a, button") || openSheet(w);
      }
    });
    let cover = el("#d2-cover"), dayAt = (t) => t?.closest?.(".heat [data-day]");
    cover.addEventListener("pointerover", (e) => {
      let c = dayAt(e.target);
      c && showDay(Number(c.dataset.day));
    }), cover.addEventListener("pointerout", (e) => {
      dayAt(e.target) && !dayAt(e.relatedTarget) && showDay(day);
    }), cover.addEventListener("focusin", (e) => {
      let c = dayAt(e.target);
      c && showDay(Number(c.dataset.day));
    }), cover.addEventListener("focusout", (e) => {
      dayAt(e.relatedTarget) || showDay(day);
    }), cover.addEventListener("keydown", (e) => {
      let c = dayAt(e.target), step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
      if (!c || !step) return;
      e.preventDefault();
      let to = el(`.heat [data-day="${Number(c.dataset.day) + step}"]`);
      to && (c.tabIndex = -1, to.tabIndex = 0, to.focus());
    }), document.addEventListener("click", (e) => {
      let t = e.target;
      if (t.closest("[data-settings]")) return void src.openSettings?.().catch(() => toast("Open Settings from Chinese Brain\u2019s menu in the toolbar."));
      let r = t.closest("[data-readings]");
      if (r) {
        setSiteReadings(r.dataset.readings);
        for (let b of document.querySelectorAll("[data-readings]")) b.setAttribute("aria-pressed", String(b === r));
      }
    });
    let q = el("#d2-q");
    q.addEventListener("input", () => {
      query = q.value, render(!1);
    }), el("#d2-sort").addEventListener("change", (e) => {
      sort = e.target.value, render(!1);
    }), document.addEventListener("keydown", (e) => {
      if (tab !== "words" || e.metaKey || e.ctrlKey || e.altKey) return;
      let t = e.target, typing = t.closest("input, textarea, select, [contenteditable]");
      if (document.querySelector("dialog[open]:not(#d2-sheet)")) return;
      let sheet2 = el("#d2-sheet").open;
      if (e.key === "/" && !typing) {
        e.preventDefault(), closeSheet(), q.focus(), q.select();
        return;
      }
      if (typing) {
        t === q && (e.key === "ArrowDown" || e.key === "Enter") && visible.length ? (e.preventDefault(), active = visible[0].w, roving(), itemEl(active)?.focus()) : t === q && e.key === "Escape" && q.value && (q.value = "", query = "", render(!1));
        return;
      }
      if (e.key === "Escape" && !sheet2 && day != null) {
        setDay(null);
        return;
      }
      if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !sheet2 && !e.defaultPrevented && !e.shiftKey) {
        let order = ["all", ...STATUSES.map((x) => x.s)], to = order[(order.indexOf(filter) + (e.key === "ArrowRight" ? 1 : order.length - 1)) % order.length];
        e.preventDefault();
        let inBar = !!t.closest("#d2-filter"), inList = !!t.closest("#d2-list");
        setFilter(to), inBar ? document.querySelector(`#d2-filter [data-f="${to}"]`)?.focus() : inList && visible.length && (visible.some((x) => x.w === active) || (active = visible[0].w), roving(), itemEl(active)?.focus({ preventScroll: !0 }));
        return;
      }
      let w = sheet2 ? data.words.find((x) => x.w === sheetWord) : t.closest("#d2-list [data-w]") ? wordOf(t) : void 0;
      if (!w) return;
      let k = ["1", "2", "3"].indexOf(e.key);
      if (k >= 0)
        return e.preventDefault(), void setStatus(w, STATUSES[k].s);
      if (e.key === "Delete" || e.key === "Backspace")
        return e.preventDefault(), void remove(w);
      if (!sheet2) {
        if ((e.key === "Enter" || e.key === " ") && !t.closest("button, a"))
          return e.preventDefault(), openSheet(w);
        /^(ArrowUp|ArrowDown|Home|End|j|k)$/.test(e.key) && (e.preventDefault(), moveBy(e.key));
      }
    });
    let sheet = el("#d2-sheet");
    sheet.addEventListener("click", (e) => {
      let t = e.target;
      if (t === sheet || t.closest(".sheet-close")) return closeSheet();
      let w = data.words.find((x) => x.w === sheetWord);
      if (!w) return;
      let st = t.closest("[data-stamp]");
      if (st) return void setStatus(w, st.dataset.stamp);
      if (t.closest("[data-remove]")) return void remove(w);
    });
    let jumps = el("#d2-jump");
    jumps.addEventListener("click", (e) => {
      let t = e.target, b = t.closest("[data-jump]");
      (t === jumps || b) && jumps.close(), b && jump(b.dataset.jump);
    });
    let bar = el("#d2-bar");
    new ResizeObserver(() => d2.style.setProperty("--bar-h", `${bar.offsetHeight}px`)).observe(bar), sheet.addEventListener("cancel", (e) => {
      e.preventDefault(), closeSheet();
    }), sheet.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      let all = [...sheet.querySelectorAll("button, a[href]")].filter((x) => !x.disabled && x.offsetParent), [first, last] = [all[0], all[all.length - 1]];
      e.shiftKey && document.activeElement === first ? (e.preventDefault(), last?.focus()) : !e.shiftKey && document.activeElement === last && (e.preventDefault(), first?.focus());
    }), sheet.addEventListener("close", () => {
      sheetWord = "", itemEl(active)?.focus({ preventScroll: !0 });
    }), onPron(() => {
      render(), renderShelf();
      let w = data.words.find((x) => x.w === sheetWord);
      w && renderSheet(w);
    });
    let weeks = weeksShown();
    addEventListener("resize", () => {
      tab === "words" && weeks !== weeksShown() && renderCover(), weeks = weeksShown();
    }), el("#d2-exportNew").addEventListener("click", () => exportNew((text) => download(`chinese-brain-${today()}.tsv`, text, TSV))), el("#d2-copyNew").addEventListener(
      "click",
      () => exportNew(async (text) => {
        await navigator.clipboard.writeText(text), toast("Copied.");
      })
    ), el("#d2-exportAll").addEventListener("click", () => void backup()), el("#d2-copyPrompt").addEventListener("click", async () => {
      await navigator.clipboard.writeText(IMPORT_PROMPT), toast("Copied. Paste it into your AI with your list.");
    }), el("#d2-importFile").addEventListener("change", async (e) => {
      let f = e.target.files?.[0];
      f && (el("#d2-importText").value = await f.text());
    }), el("#d2-importGo").addEventListener("click", async () => {
      let box = el("#d2-importText"), ok = el("#d2-importOk"), items = parseWordList(box.value);
      if (!items.length) return void (ok.textContent = box.value.trim() ? "No Chinese words in it." : "Paste your list first.");
      ok.textContent = "Importing\u2026";
      try {
        let k = await src.importList(items);
        await src.mark() || await src.mark(Date.now()), ok.textContent = `${plural(k, "word")} added or updated.`, box.value = "", await load();
      } catch (e) {
        ok.textContent = e instanceof Error ? e.message : "That didn\u2019t import. Try again.";
      }
    }), el("#d2-reset").addEventListener("click", openReset), el("#d2-undoReset").addEventListener("click", () => void undoReset()), document.addEventListener("visibilitychange", () => {
      document.visibilityState === "visible" && !kept.size && !removing.size && !document.querySelector("dialog[open]") && load().catch(() => {
      });
    });
  }
  async function pickSource() {
    let q = new URLSearchParams(location.search), fx = TEST ? q.get("fixture") : null;
    if (fx === "signedout") return "signedout";
    if (fx) {
      let d = fixture(fx);
      if (d) return fixtureSource(d, q.get("as") === "account" ? { email: "someone.with.a.really.long.address@example.com", importable: !1 } : {});
    }
    return await extensionHere() ? extensionSource() : token() ? accountSource() : "signedout";
  }
  async function start() {
    let main = document.querySelector("main");
    main.className = "d2-main", document.body.classList.add("d2-page"), (location.hash === "#export" || location.hash === "#import" || location.pathname.replace(/\/$/, "") === `${BASE}/settings`) && history.replaceState(null, "", `${BASE}/import${location.search}`);
    let picked;
    try {
      picked = await pickSource();
    } catch (e) {
      if (e.code === "signed_out")
        return localStorage.removeItem("cb-token"), location.replace(`/account?next=${BASE}`);
      el("#loading").hidden = !0, el("#troubleMsg").textContent = e instanceof Error ? e.message : "Something went wrong. Try again in a moment.", el("#trouble").hidden = !1;
      return;
    }
    if (el("#loading").hidden = !0, TEST && document.body.append(picker()), picked === "signedout") {
      el("#welcome").hidden = !1;
      return;
    }
    src = picked, document.querySelector("body > header")?.replaceWith(appHeader()), document.body.classList.add("d2-app");
    let f = location.hash.slice(1);
    ["fresh", "learning", "known"].includes(f) && (filter = f), main.append(frame(), h("dialog", { id: "d2-sheet", class: "sheet" }), h("dialog", { id: "d2-reset-dlg", class: "modal" }), h("dialog", { id: "d2-jump", class: "modal", "aria-label": "Jump to" }), h("div", { id: "d2-toast", class: "toast", role: "status", "aria-live": "polite" })), wire(), data = await src.load(), checkMilestone(), render(!1), go(tabOf(location.pathname)), renderShelf();
  }
  start();
})();
