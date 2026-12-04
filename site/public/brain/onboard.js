"use strict";
(() => {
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
  function playSave() {
    try {
      let ac = audio(), t = ac.currentTime + 5e-3;
      noise(ac, t, 0.02, 0.18, "bandpass", 2400, 1), note(ac, 1320, t, 0.1, 0.06, "triangle"), note(ac, 1980, t + 0.045, 0.12, 0.04, "triangle");
    } catch {
    }
  }

  // src/shared/zhuyin.ts
  var INITIALS = {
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
  var COMBINING_TONE = { "\u0304": 1, "\u0301": 2, "\u030C": 3, "\u0300": 4 };
  function markedToNumbered(syl) {
    let tone = 5;
    return `${syl.normalize("NFD").replace(/[̀́̄̌]/g, (c) => (tone = COMBINING_TONE[c], "")).normalize("NFC").toLowerCase()}${tone}`;
  }
  var isSyllable = (s) => zhuyinLetters(s) != null, toneCount = (s) => (s.normalize("NFD").match(/[̀́̄̌]/g) ?? []).length, toneless = (s) => s.normalize("NFD").replace(/[̀́̄̌]/g, "").normalize("NFC").toLowerCase();
  function splitPinyin(text, count) {
    let chunks = text.trim().split(/[\s'’\-·]+/).filter(Boolean), out = [];
    for (let c of chunks) {
      let ways = splits(c, 0);
      if (!ways.length) return null;
      out.push(...ways[0]);
    }
    return count == null || out.length === count || chunks.length !== 1 ? out : splits(chunks[0], 0).find((w) => w.length === count) ?? out;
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

  // site/src/dash2/gate.ts
  var testHost = () => /(^|\.)localhost$|^127\.0\.0\.1$|^\[::1\]$|(^|[.-])staging[.-]/.test(location.hostname);

  // site/src/demo-words.ts
  var WORDS = {
    \u4ECA\u5929: ["j\u012Bnti\u0101n", "today", 5, [["\u4ECA", "j\u012Bn", "now"], ["\u5929", "ti\u0101n", "day; sky"]]],
    \u5929\u6C23: ["ti\u0101nq\xEC", "weather", 4, [["\u5929", "ti\u0101n", "sky; day"], ["\u6C23", "q\xEC", "air"]]],
    \u5F88: ["h\u011Bn", "very", 5],
    \u597D: ["h\u01CEo", "good; well", 5],
    \u6211\u5011: ["w\u01D2men", "we; us", 5, [["\u6211", "w\u01D2", "I; me"], ["\u5011", "men", "(plural)"]]],
    \u4E00\u8D77: ["y\xECq\u01D0", "together", 4, [["\u4E00", "y\u012B", "one"], ["\u8D77", "q\u01D0", "to rise; to start"]]],
    \u53BB: ["q\xF9", "to go", 5],
    \u591C\u5E02: ["y\xE8sh\xEC", "night market", 3, [["\u591C", "y\xE8", "night"], ["\u5E02", "sh\xEC", "market; city"]]],
    \u5403: ["ch\u012B", "to eat", 5],
    \u665A\u9910: ["w\u01CEnc\u0101n", "dinner", 3, [["\u665A", "w\u01CEn", "evening; late"], ["\u9910", "c\u0101n", "meal"]]],
    \u5427: ["ba", "(suggests: let's\u2026)", 5],
    \u81FA\u5317: ["T\xE1ib\u011Bi", "Taipei", 4, [["\u81FA", "t\xE1i", "platform; Taiwan"], ["\u5317", "b\u011Bi", "north"]]],
    \u7684: ["de", "(of; 's)", 5],
    \u6377\u904B: ["ji\xE9y\xF9n", "MRT; metro", 3, [["\u6377", "ji\xE9", "quick"], ["\u904B", "y\xF9n", "to transport"]]],
    \u65B9\u4FBF: ["f\u0101ngbi\xE0n", "convenient", 4, [["\u65B9", "f\u0101ng", "side; way"], ["\u4FBF", "bi\xE0n", "handy"]]],
    \u5F9E: ["c\xF3ng", "from", 5],
    \u8ECA\u7AD9: ["ch\u0113zh\xE0n", "station", 3, [["\u8ECA", "ch\u0113", "vehicle"], ["\u7AD9", "zh\xE0n", "station; to stand"]]],
    \u8D70\u8DEF: ["z\u01D2ul\xF9", "to walk", 4, [["\u8D70", "z\u01D2u", "to walk; to go"], ["\u8DEF", "l\xF9", "road"]]],
    \u4E94: ["w\u01D4", "five", 5],
    \u5206\u9418: ["f\u0113nzh\u014Dng", "minute", 4, [["\u5206", "f\u0113n", "minute; to divide"], ["\u9418", "zh\u014Dng", "clock"]]],
    \u5C31: ["ji\xF9", "just; right away", 5],
    \u5230: ["d\xE0o", "to arrive", 5],
    \u4E86: ["le", "(done; changed)", 5],
    \u4F60\u597D: ["n\u01D0h\u01CEo", "hello", 5, [["\u4F60", "n\u01D0", "you"], ["\u597D", "h\u01CEo", "good"]]],
    \u6B61\u8FCE: ["hu\u0101ny\xEDng", "welcome", 4, [["\u6B61", "hu\u0101n", "joyful"], ["\u8FCE", "y\xEDng", "to greet"]]],
    \u4F86: ["l\xE1i", "to come", 5],
    \u9019\u500B: ["zh\xE8ge", "this", 5, [["\u9019", "zh\xE8", "this"], ["\u500B", "ge", "(measure word)"]]],
    \u597D\u5403: ["h\u01CEoch\u012B", "delicious", 4, [["\u597D", "h\u01CEo", "good"], ["\u5403", "ch\u012B", "to eat"]]],
    \u660E\u5929: ["m\xEDngti\u0101n", "tomorrow", 5, [["\u660E", "m\xEDng", "bright; next"], ["\u5929", "ti\u0101n", "day"]]],
    \u898B: ["ji\xE0n", "to see; to meet", 5],
    \u627E\u4E0D\u5230: ["zh\u01CEob\xFAd\xE0o", "can't find", 4, [["\u627E", "zh\u01CEo", "to look for"], ["\u4E0D", "b\xF9", "not"], ["\u5230", "d\xE0o", "to arrive; to reach"]]],
    \u9019: ["zh\xE8", "this", 5],
    \u9801: ["y\xE8", "page", 3]
  };

  // site/src/pron.ts
  var KEY = "cb-pron", OFF = "cb-readings", root = document.documentElement;
  function sitePron() {
    let ext2 = root.dataset.cbPron;
    if (ext2 === "pinyin" || ext2 === "zhuyin") return ext2;
    try {
      return localStorage.getItem(KEY) === "pinyin" ? "pinyin" : "zhuyin";
    } catch {
      return "zhuyin";
    }
  }
  function readingsOn() {
    let ext2 = root.dataset.cbPinyin;
    if (ext2) return ext2 !== "false";
    try {
      return localStorage.getItem(OFF) !== "off";
    } catch {
      return !0;
    }
  }
  function onPron(redraw) {
    let now = () => `${sitePron()} ${readingsOn()}`, last = now(), check = () => {
      now() !== last && (last = now(), redraw());
    };
    addEventListener("cb-pron", () => {
      last = now(), redraw();
    }), addEventListener("storage", (e) => (e.key === KEY || e.key === OFF) && check()), new MutationObserver(check).observe(root, { attributes: !0, attributeFilter: ["data-cb-pron", "data-cb-pinyin"] });
  }
  function numbered(marked, chars) {
    let s = splitPinyin(marked, chars);
    return s && s.length === chars ? s.map(markedToNumbered).join(" ") : null;
  }

  // site/src/onboard/gate.ts
  function get(store, k) {
    try {
      return (store === "session" ? sessionStorage : localStorage).getItem(k);
    } catch {
      return null;
    }
  }
  function put(store, k, v) {
    try {
      let s = store === "session" ? sessionStorage : localStorage;
      v == null ? s.removeItem(k) : s.setItem(k, v);
    } catch {
    }
  }
  async function wantsOnboard() {
    if (testHost()) {
      let q = new URLSearchParams(location.search).get("onboard");
      q != null && put("session", "cb-onboard", q === "0" ? "0" : "1");
      let tab = get("session", "cb-onboard");
      if (tab) return tab === "1";
    }
    let token = get("local", "cb-token") ?? "";
    try {
      let ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 2500), res = await fetch("/api/brain/flags", { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: ctl.signal });
      return clearTimeout(stop), res.ok ? !!(await res.json()).flags?.includes("brain.onboard") : !1;
    } catch {
      return !1;
    }
  }

  // site/src/onboard/main.ts
  var STATUSES = ["fresh", "learning", "known"], ASK = {
    fresh: ["\u591C\u5E02", "\u665A\u9910", "\u4E00\u8D77", "\u5403", "\u53BB", "\u6211\u5011", "\u5427"],
    learning: ["\u665A\u9910", "\u4E00\u8D77", "\u591C\u5E02", "\u5403", "\u53BB", "\u6211\u5011", "\u5427"],
    known: ["\u6211\u5011", "\u53BB", "\u5403", "\u4E00\u8D77", "\u665A\u9910", "\u591C\u5E02", "\u5427"]
  }, KEY2 = "cb-onboard", VERSION = 2, root2 = document.documentElement, $ = (sel, el = document) => el.querySelector(sel), $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  function h(tag, attrs, ...kids) {
    let el = document.createElement(tag);
    for (let [k, v] of Object.entries(attrs ?? {})) el.setAttribute(k, v);
    for (let k of kids) k && el.append(k);
    return el;
  }
  var editing = location.pathname.startsWith("/edit"), reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function load() {
    try {
      let v = JSON.parse(localStorage.getItem(KEY2) ?? "{}");
      if (v.v === VERSION && Array.isArray(v.done)) return { v: VERSION, done: v.done, slots: v.slots ?? {} };
    } catch {
    }
    return { v: VERSION, done: [], slots: {} };
  }
  var saved = load(), done = new Set(saved.done), keep = () => put("local", KEY2, JSON.stringify({ ...saved, done: [...done] })), ext = !1, canPrefs = !1, sounds = !0, order = () => ext && canPrefs ? ["card", ...STATUSES, "prefs"] : ["card", ...STATUSES], shown = () => editing ? "card" : order().find((s) => !done.has(s)) ?? (ext ? "done" : "get");
  function mark(...steps) {
    let before = shown();
    for (let s of steps) done.add(s);
    keep(), render(shown() !== before);
  }
  var used = () => new Set(Object.values(saved.slots));
  function asked(s) {
    let u = used();
    return ASK[s].find((w) => !u.has(w) && real.get(w)?.s !== s) ?? ASK[s].find((w) => !u.has(w)) ?? ASK[s][0];
  }
  function target() {
    let now = shown();
    return now === "card" ? "\u591C\u5E02" : STATUSES.includes(now) ? asked(now) : null;
  }
  function render(moved = !1) {
    let now = shown(), ord = order();
    for (let li of $$("[data-box]")) {
      let s = li.dataset.box;
      li.hidden = !ord.includes(s), li.classList.toggle("done", done.has(s)), li.classList.toggle("now", s === now);
    }
    $("[data-bar]").setAttribute("aria-label", `${ord.filter((s) => done.has(s)).length} of ${ord.length} done`);
    for (let el of $$("[data-say]")) el.classList.toggle("on", el.dataset.say === now);
    for (let st of STATUSES) for (let el of $$(`[data-say="${st}"] [data-tw]`)) el.textContent = asked(st);
    let t = target();
    for (let el of $$(".ob-line .w")) {
      let on = el.dataset.w === t;
      el.classList.toggle("ob-target", on), on && !ext ? el.tabIndex = 0 : el.removeAttribute("tabindex");
    }
    drawSlots(), paint();
    let stage = $("[data-stage]");
    (editing || now === "prefs" || now === "done" || now === "get") && stage.hidden && (stage.hidden = !1, moved && stage.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "nearest" }));
    for (let el of $$("[data-panel]")) el.classList.toggle("on", editing ? el.dataset.panel === "prefs" : el.dataset.panel === now);
    document.body.dataset.step = now, now === "done" && finish(moved), place();
  }
  function readingsOf(w, p, zy) {
    let n = [...w].length, num = p ? numbered(p, n) : null;
    return zy ? num ? num.split(" ").map(numberedToZhuyin) : [] : p && splitPinyin(p, n) || [];
  }
  function slotWord(w) {
    let zy = sitePron() === "zhuyin", [p, g] = WORDS[w] ?? ["", ""], read = readingsOf(w, p, zy);
    return h(
      "span",
      { class: "ob-sw" },
      h("span", { class: `ob-sw-zh${zy ? " zy" : ""}`, lang: "zh-Hant" }, ...[...w].map((ch, i) => h("ruby", null, ch, h("rt", null, read[i] ?? "")))),
      h("span", { class: "ob-sw-en", lang: "en" }, g)
    );
  }
  function drawSlots() {
    let now = shown();
    for (let li of $$("[data-slot]")) {
      let s = li.dataset.slot, w = saved.slots[s];
      li.classList.toggle("filled", !!w), li.classList.toggle("now", s === now);
      let box = $(".ob-slot-word", li);
      box.dataset.w !== (w ?? "") && (box.dataset.w = w ?? "", box.replaceChildren(w ? slotWord(w) : ""));
    }
  }
  function place() {
    let hint = $("[data-hint]"), el = $$(".ob-line .w.ob-target")[0];
    if (hint.classList.toggle("pointing", !!el), !el) return;
    let t = el.getClientRects()[0], box = hint.getBoundingClientRect();
    if (!t || !box.width) return;
    let x = Math.max(18, Math.min(t.left + t.width / 2 - box.left, box.width - 18));
    hint.style.setProperty("--arrow", `${Math.round(x)}px`);
  }
  function stamped(w, s) {
    for (let st of STATUSES) saved.slots[st] === w && st !== s && delete saved.slots[st];
    s && !saved.slots[s] && (saved.slots[s] = w);
    let fill = ["card"];
    for (let st of STATUSES) saved.slots[st] && fill.push(st);
    for (let st of STATUSES) saved.slots[st] || done.delete(st);
    mark(...fill);
  }
  function demoStatus(el) {
    return STATUSES.find((s) => el.classList.contains(`st-${s}`)) ?? null;
  }
  var SENTENCE = () => [...new Set($$(".ob-line .w").map((el) => el.dataset.w))], real = /* @__PURE__ */ new Map(), PENDING = "cb-onboard-undo", getWord = (w) => ask({ type: "getWord", word: w }).catch(() => {
  }), same = (a, b) => (a ?? null) === (b ?? null) || !!a && !!b && a.s === b.s && a.updated === b.updated;
  async function readReal() {
    for (let w of SENTENCE()) {
      let r = await getWord(w);
      r !== void 0 && real.set(w, r);
    }
  }
  async function putBack(w, was) {
    was ? await ask({ type: "importWords", words: [was], mode: "replace" }) : await ask({ type: "setStatus", word: w, status: null });
  }
  async function undoPending() {
    let p = null;
    try {
      p = JSON.parse(localStorage.getItem(PENDING) ?? "null");
    } catch {
    }
    if (!p?.w) return;
    let now = await getWord(p.w);
    now !== void 0 && Date.now() - p.at < 36e5 && (now?.updated ?? p.at) >= p.at - 5e3 && !same(now, p.was) && await putBack(p.w, p.was).catch(() => {
    }), put("local", PENDING, null);
  }
  var busy = !1;
  async function extensionStamped() {
    if (!busy) {
      busy = !0;
      try {
        for (let i = 0; i < 12; i++) {
          for (let w of SENTENCE()) {
            let now = await getWord(w);
            if (now === void 0 || same(now, real.get(w))) continue;
            let was = real.get(w) ?? null;
            put("local", PENDING, JSON.stringify({ w, was, at: Date.now() })), now && stamped(w, now.s), await putBack(w, was).catch(() => {
            }), put("local", PENDING, null);
            return;
          }
          await new Promise((ok) => setTimeout(ok, 150));
        }
      } finally {
        busy = !1;
      }
    }
  }
  function paint() {
    if (!ext) return;
    let st = new Map(Object.entries(saved.slots).map(([s, w]) => [w, s]));
    for (let el of $$(".ob-line .w")) for (let s of STATUSES) el.classList.toggle(`st-${s}`, st.get(el.dataset.w) === s);
  }
  var closing = 0;
  function closeCard() {
    clearTimeout(closing), closing = window.setTimeout(() => {
      ext ? document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: !0 })) : document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: !0 }));
    }, 450);
  }
  var prefs = { over: "zhuyin", translation: "blur", pageColors: !1 }, SUB = ["\u6211\u5011", "\u4E00\u8D77", "\u53BB", "\u591C\u5E02", "\u5403", "\u665A\u9910", "\u5427", "\u3002"];
  function preview() {
    let zy = prefs.over === "zhuyin", line = $("[data-sub]"), st = new Map(Object.entries(saved.slots).map(([s, w]) => [w, s]));
    line.replaceChildren(
      ...SUB.map((w) => {
        let kept = prefs.pageColors && st.has(w) ? ` st-${st.get(w)}` : "";
        if (prefs.over === "none" || !WORDS[w]) return h("span", { class: `sw${kept}` }, w);
        let read = readingsOf(w, WORDS[w][0], zy);
        return zy ? h("span", { class: `sw${kept}` }, ...[...w].map((c, i) => h("ruby", null, c, h("rt", null, read[i] ?? "")))) : h("span", { class: `sw${kept}` }, h("ruby", null, w, h("rt", null, read.join(""))));
      })
    ), $(".ob-video").dataset.en = prefs.translation, $(".ob-video").classList.toggle("zy", zy);
    for (let g of $$("[data-choice]")) {
      let k = g.dataset.choice, v = k === "over" ? prefs.over : k === "translation" ? prefs.translation : prefs.pageColors ? "on" : "off";
      for (let b of $$("button", g)) b.setAttribute("aria-pressed", String(b.dataset.v === v));
    }
  }
  function choices() {
    for (let g of $$("[data-choice]"))
      g.addEventListener("click", (e) => {
        let v = e.target.closest("[data-v]")?.dataset.v;
        if (!v) return;
        let k = g.dataset.choice, change;
        k === "over" ? (prefs.over = v, change = v === "none" ? { pinyin: !1 } : { pron: v, pinyin: !0 }) : k === "translation" ? (prefs.translation = v, change = { translation: v }) : (prefs.pageColors = v === "on", change = { pageColors: prefs.pageColors }), preview(), canPrefs && ask({ type: "setPrefs", settings: change }).catch(() => {
        });
      });
  }
  var finished = !1;
  function finish(fresh) {
    $("[data-hao]").textContent = sitePron() === "zhuyin" ? "\u310F\u3120\u02C7" : "h\u01CEo", !finished && (finished = !0, document.body.classList.toggle("ob-fresh", fresh), fresh && sounds && playSave());
  }
  function phone() {
    let ua = navigator.userAgent, on = /Mobi|Android|iPhone|iPad/.test(ua) || navigator.maxTouchPoints > 1 && /Macintosh/.test(ua) || matchMedia("(hover: none) and (pointer: coarse)").matches;
    document.body.classList.toggle("ob-on-phone", on);
    let b = $("[data-copy]");
    b.addEventListener("click", async () => {
      let url = `${location.origin}/brain/start`;
      try {
        navigator.share ? await navigator.share({ url }) : await navigator.clipboard.writeText(url), navigator.share || (b.textContent = "Copied");
      } catch {
      }
    });
    for (let a of $$(".ob-get [data-store]"))
      on && (a.setAttribute("aria-disabled", "true"), a.tabIndex = -1, a.addEventListener("click", (e) => e.preventDefault()));
  }
  var nextId = 1, waiting = /* @__PURE__ */ new Map();
  addEventListener("message", (e) => {
    let d = e.data;
    if (e.source !== window || d?.cb !== "res" || d.id == null) return;
    let w = waiting.get(d.id);
    waiting.delete(d.id), d.error ? w?.fail(new Error(d.error)) : w?.ok(d.result);
  });
  function ask(msg) {
    return new Promise((ok, fail) => {
      let id = nextId++;
      waiting.set(id, { ok, fail }), postMessage({ cb: "req", id, msg }, location.origin), setTimeout(() => waiting.has(id) && (waiting.delete(id), fail(new Error("no answer"))), 4e3);
    });
  }
  function extensionHere(ms = 900) {
    return root2.dataset.cbExt ? Promise.resolve(!0) : new Promise((ok) => {
      let on = (e) => e.source === window && e.data?.cb === "ready" && end(!0), t = setTimeout(() => end(!!root2.dataset.cbExt), ms), end = (v) => {
        removeEventListener("message", on), clearTimeout(t), ok(v);
      };
      addEventListener("message", on);
    });
  }
  async function readPrefs() {
    let p = await ask({ type: "prefs" }).catch(() => null);
    sounds = p?.sounds ?? !0, canPrefs = !!p?.can?.includes("pageColors"), p?.now && (prefs.over = p.now.pinyin === !1 ? "none" : p.now.pron === "pinyin" ? "pinyin" : "zhuyin", (p.now.translation === "show" || p.now.translation === "blur" || p.now.translation === "hide") && (prefs.translation = p.now.translation), prefs.pageColors = !!p.now.pageColors, preview());
  }
  function startOver() {
    let b = h("button", { type: "button", class: "picker" }, "Start over");
    b.addEventListener("click", () => {
      put("local", KEY2, null), put("local", "cb-demo-stamps", null), location.reload();
    }), document.body.append(b);
  }
  async function start() {
    if (!editing && !await wantsOnboard()) return location.replace("/brain/guide#welcome");
    for (let el of $$(".ob-line .w")) {
      let s = demoStatus(el);
      s && !saved.slots[s] && !used().has(el.dataset.w) && (saved.slots[s] = el.dataset.w);
    }
    if (document.body.classList.toggle("ob-editing", editing), render(), root2.classList.remove("deciding"), !editing) {
      testHost() && startOver(), phone(), addEventListener("cb-did", (e) => {
        let { did, word: w } = e.detail;
        if ((did === "card" || did === "select") && (clearTimeout(closing), mark("card")), did === "stamp") {
          if (closeCard(), ext) return void extensionStamped();
          w && stamped(w, $$(`.ob-line .w[data-w="${w}"]`).map(demoStatus)[0] ?? null);
        }
      }), new MutationObserver(() => {
        if (!ext)
          for (let st of STATUSES) {
            let w = saved.slots[st], el = w ? $$(`.ob-line .w[data-w="${w}"]`)[0] : null;
            el && demoStatus(el) !== st && stamped(w, demoStatus(el));
          }
      }).observe($(".ob-line"), { subtree: !0, attributes: !0, attributeFilter: ["class"] }), $(".ob-line").addEventListener("keydown", (e) => {
        let el = e.target.closest(".w");
        ext || !el || e.key !== "Enter" && e.key !== " " || (e.preventDefault(), el.dispatchEvent(new MouseEvent("mouseover", { bubbles: !0 })));
      }), $(".ob-line").addEventListener("focusin", (e) => {
        let el = e.target.closest(".w");
        !ext && el && el.dispatchEvent(new MouseEvent("mouseover", { bubbles: !0 }));
      });
      for (let a of $$("[data-next]")) a.addEventListener("click", () => mark(a.dataset.next));
      new ResizeObserver(place).observe($(".ob-sheet")), document.fonts?.ready.then(place), onPron(() => {
        for (let box of $$(".ob-slot-word")) box.dataset.w = "";
        render();
      }), choices(), preview(), ext = await extensionHere(), ext && (document.body.classList.add("ob-ext"), await undoPending(), await readPrefs(), await readReal(), addEventListener("focus", () => {
        readPrefs(), busy || readReal().then(() => render());
      }), addEventListener("pagehide", () => void undoPending()), /Chrome\/|Chromium\//.test(navigator.userAgent) && ($("[data-chrome]").hidden = !1)), render();
    }
  }
  start();
})();
