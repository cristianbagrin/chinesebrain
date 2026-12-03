"use strict";
(() => {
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
  var KEY = "cb-pron", root = document.documentElement;
  function sitePron() {
    let ext = root.dataset.cbPron;
    if (ext === "pinyin" || ext === "zhuyin") return ext;
    try {
      return localStorage.getItem(KEY) === "pinyin" ? "pinyin" : "zhuyin";
    } catch {
      return "zhuyin";
    }
  }
  function setSitePron(p) {
    try {
      localStorage.setItem(KEY, p);
    } catch {
    }
    dispatchEvent(new Event("cb-pron"));
  }
  function onPron(redraw) {
    let last = sitePron(), check = () => {
      sitePron() !== last && (last = sitePron(), redraw());
    };
    addEventListener("cb-pron", () => {
      last = sitePron(), redraw();
    }), addEventListener("storage", (e) => e.key === KEY && check()), new MutationObserver(check).observe(root, { attributes: !0, attributeFilter: ["data-cb-pron"] });
  }
  function numbered(marked, chars) {
    let s = splitPinyin(marked, chars);
    return s && s.length === chars ? s.map(markedToNumbered).join(" ") : null;
  }

  // site/src/onboard/gate.ts
  var LOOKS = [
    { l: "a", name: "One step at a time" },
    { l: "b", name: "Checklist" },
    { l: "c", name: "Hints in place" }
  ], isLook = (v) => v === "a" || v === "b" || v === "c";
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
  async function onboardLook() {
    if (testHost()) {
      let q = new URLSearchParams(location.search).get("onboard");
      q === "0" ? put("session", "cb-onboard", "0") : isLook(q) && put("session", "cb-onboard", q);
      let tab = get("session", "cb-onboard");
      if (tab) return isLook(tab) ? tab : null;
    }
    let token = get("local", "cb-token") ?? "";
    try {
      let ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 2500), res = await fetch("/api/brain/flags", { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: ctl.signal });
      if (clearTimeout(stop), !res.ok || !(await res.json()).flags?.includes("brain.onboard")) return null;
    } catch {
      return null;
    }
    let tried = testHost() ? get("local", "cb-onboard-look") : null;
    return isLook(tried) ? tried : "a";
  }

  // site/src/onboard/main.ts
  var STEPS = ["card", "stamp", "dash", "go"], steps = () => root2.dataset.cbExt || editing ? STEPS : ["card", "stamp"], KEY2 = "cb-onboard", root2 = document.documentElement, $ = (sel, el = document) => el.querySelector(sel), $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  function h(tag, attrs, ...kids) {
    let el = document.createElement(tag);
    for (let [k, v] of Object.entries(attrs ?? {})) el.setAttribute(k, v);
    for (let k of kids) k && el.append(k);
    return el;
  }
  var editing = location.pathname.startsWith("/edit"), look = "a", done = new Set(load()), word = null;
  function load() {
    try {
      let v = JSON.parse(localStorage.getItem(KEY2) ?? "[]");
      return Array.isArray(v) ? v.filter((s) => STEPS.includes(s)) : [];
    } catch {
      return [];
    }
  }
  function mark(...steps2) {
    let changed = !1;
    for (let s of steps2) done.has(s) || (done.add(s), changed = !0);
    changed && (put("local", KEY2, JSON.stringify([...done])), render());
  }
  function now() {
    return done.has("card") ? done.has("stamp") ? STEPS.filter((s) => (s === "dash" || s === "go") && !done.has(s)) : ["stamp"] : ["card"];
  }
  function render() {
    document.body.dataset.look = look;
    let on = now(), reached = done.has("stamp");
    for (let li of $$("[data-step]")) {
      let s = li.dataset.step;
      li.classList.toggle("done", done.has(s)), li.classList.toggle("now", on.includes(s) || reached && (s === "dash" || s === "go")), li.classList.toggle("later", !done.has(s) && !on.includes(s) && !(reached && (s === "dash" || s === "go")));
    }
    let of = steps().length, n = steps().filter((s) => done.has(s)).length;
    $("[data-count]").textContent = look === "b" ? `${n} of ${of}` : "", document.body.classList.toggle("ob-reached", reached), document.body.classList.toggle("ob-all", n === of), hint();
  }
  function hint() {
    let box = $("[data-hint]"), step = look === "c" && !editing ? now()[0] : void 0;
    if (step !== "card" && step !== "stamp") return void (box.hidden = !0);
    let li = $(`[data-step="${step}"] .ob-step`);
    box.replaceChildren(...[...li.children].map((c) => c.cloneNode(!0))), box.dataset.for = step, box.hidden = !1, place();
  }
  function place() {
    let box = $("[data-hint]");
    if (box.hidden) return;
    let anchor = box.dataset.for === "card" ? $("[data-target]") : $(".ob-line"), r = anchor.getClientRects()[0] ?? anchor.getBoundingClientRect(), w = box.offsetWidth, mid = box.dataset.for === "card" ? r.left + r.width / 2 : r.left + Math.min(r.width, 360) / 2, left = Math.max(12, Math.min(mid + scrollX - w / 2, scrollX + root2.clientWidth - w - 12));
    box.style.left = `${left}px`, box.style.top = `${r.top + scrollY - box.offsetHeight - 14}px`, box.style.setProperty("--arrow", `${Math.round(mid + scrollX - left)}px`);
  }
  async function latest() {
    if (root2.dataset.cbExt) {
      let last = (await ask({ type: "allData" }).catch(() => null))?.words.sort((a, b) => b.updated - a.updated)[0];
      last && (word = { w: last.w, p: last.p ?? "", g: last.g ?? "" });
    }
    drawWord();
  }
  function drawWord() {
    let slot = $("[data-word]");
    if (!word) return void slot.replaceChildren();
    let chars = [...word.w], zy = sitePron() === "zhuyin", num = word.p ? numbered(word.p, chars.length) : null, syl = num ? num.split(" ").map((n) => zy ? numberedToZhuyin(n) : "") : null, py = zy ? null : word.p ? splitPinyin(word.p, chars.length) : null, read = (i) => (zy ? syl?.[i] : py?.[i]) ?? "", box = h(
      "div",
      { class: "hw", lang: "zh-Hant" },
      h("div", { class: `hw-chars${zy ? " zy" : ""}${chars.every((_, i) => !read(i)) ? " bare" : ""}` }, ...chars.map((ch, i) => h("span", { class: "ch", "data-py": read(i) }, h("b", null, ch))))
    );
    box.style.setProperty("--box", chars.length > 3 ? "48px" : "64px"), slot.replaceChildren(box, word.g ? h("p", { class: "ob-gl", lang: "en" }, word.g) : "");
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
  async function readings(ext) {
    let seg = $("[data-pron]"), viaExt = !1;
    if (ext) {
      if (!(await ask({ type: "prefs" }).catch(() => null))?.can?.includes("pron")) return;
      viaExt = !0;
    }
    let show = () => {
      for (let b of $$("button", seg)) b.setAttribute("aria-pressed", String(b.dataset.p === sitePron()));
      drawWord();
    };
    seg.addEventListener("click", (e) => {
      let p = e.target.closest("[data-p]")?.dataset.p;
      p !== "zhuyin" && p !== "pinyin" || p === sitePron() || (viaExt ? ask({ type: "setPron", pron: p }) : setSitePron(p));
    }), onPron(show), show(), seg.hidden = !1;
  }
  function picker() {
    let box = h("div", { class: "picker", role: "group", "aria-label": "Look" });
    for (let { l, name } of LOOKS) {
      let b = h("button", { type: "button", "data-l": l, "aria-pressed": String(l === look) }, h("b", null, l.toUpperCase()), h("span", { class: "pk-name" }, name));
      box.append(b);
    }
    let again = h("button", { type: "button", "data-again": "" }, "Start over");
    box.append(again), box.addEventListener("click", (e) => {
      let t = e.target;
      if (t.closest("[data-again]")) {
        put("local", KEY2, null), location.reload();
        return;
      }
      let b = t.closest("[data-l]");
      if (b) {
        look = b.dataset.l, put("session", "cb-onboard", look), put("local", "cb-onboard-look", look);
        for (let x of $$("[data-l]", box)) x.setAttribute("aria-pressed", String(x === b));
        render();
      }
    }), document.body.append(box);
  }
  async function start() {
    if (editing)
      return look = "b", root2.classList.remove("deciding"), render();
    let l = await onboardLook();
    if (!l) return location.replace("/brain/guide#welcome");
    look = l, render(), root2.classList.remove("deciding"), testHost() && picker(), addEventListener("cb-did", (e) => {
      let { did, word: w } = e.detail;
      (did === "card" || did === "select") && mark("card"), did === "stamp" && (w && WORDS[w] && (word = { w, p: WORDS[w][0], g: WORDS[w][1] }), mark("card", "stamp"), latest());
    });
    for (let a of $$("[data-done]")) a.addEventListener("click", () => mark(a.dataset.done));
    addEventListener("resize", place);
    let ext = await extensionHere();
    ext && /Chrome\/|Chromium\//.test(navigator.userAgent) && ($("[data-chrome]").hidden = !1), readings(ext), render(), done.has("stamp") && latest(), place();
  }
  start();
})();
