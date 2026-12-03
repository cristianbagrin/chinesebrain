"use strict";
(() => {
  // site/src/cbp/review/store.ts
  var S = {
    cards: /* @__PURE__ */ new Map(),
    notes: /* @__PURE__ */ new Map(),
    types: /* @__PURE__ */ new Map(),
    decks: /* @__PURE__ */ new Map(),
    confs: /* @__PURE__ */ new Map(),
    meta: /* @__PURE__ */ new Map(),
    usn: 0,
    /** Goes up with every row placed here (main.ts keys what it works out from the cards on it). */
    ver: 0,
    outbox: /* @__PURE__ */ new Map(),
    online: navigator.onLine,
    syncing: !1,
    lastSync: 0,
    error: ""
  }, listeners = /* @__PURE__ */ new Set(), onChange = (f) => listeners.add(f), emit = (what) => listeners.forEach((f) => f(what)), dbp = null, db = () => dbp ??= new Promise((ok, no) => {
    let r = indexedDB.open("cbp-anki", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("rows"), r.result.createObjectStore("kv");
    }, r.onsuccess = () => ok(r.result), r.onerror = () => no(r.error);
  });
  async function tx(store, mode, f) {
    let d = await db();
    return new Promise((ok, no) => {
      let t = d.transaction(store, mode);
      f(t.objectStore(store)), t.oncomplete = () => ok(), t.onerror = () => no(t.error);
    });
  }
  async function all(store) {
    let d = await db();
    return new Promise((ok, no) => {
      let out = [], r = d.transaction(store).objectStore(store).openCursor();
      r.onsuccess = () => {
        let c = r.result;
        if (!c) return ok(out);
        out.push([c.key, c.value]), c.continue();
      }, r.onerror = () => no(r.error);
    });
  }
  function place(kind, id, data) {
    let n = Number(id), m = kind === "card" ? S.cards : kind === "note" ? S.notes : kind === "notetype" ? S.types : kind === "deck" ? S.decks : kind === "conf" ? S.confs : S.meta, k = kind === "meta" ? id : n;
    S.ver++, data == null ? m.delete(k) : m.set(k, data);
  }
  var current = (kind, id) => {
    let n = Number(id);
    return kind === "card" ? S.cards.get(n) : kind === "note" ? S.notes.get(n) : kind === "notetype" ? S.types.get(n) : kind === "deck" ? S.decks.get(n) : kind === "conf" ? S.confs.get(n) : S.meta.get(id);
  };
  async function load() {
    for (let [k, v] of await all("rows")) {
      let [kind, id] = String(k).split(":");
      place(kind, id, v);
    }
    for (let [k, v] of await all("kv"))
      k === "usn" && (S.usn = v), k === "outbox" && (S.outbox = new Map(v.map((o) => [`${o.kind}:${o.id}`, o])));
    return S.meta.has("col");
  }
  async function put(kind, id, data, drop) {
    let key = `${kind}:${id}`, mod = Date.now();
    data && (data.mod = mod), place(kind, String(id), data);
    let prev = S.outbox.get(key);
    S.outbox.set(key, { kind, id: String(id), data, mod, drop: dropped(prev?.drop, drop, data) }), await tx("rows", "readwrite", (s) => data == null ? s.delete(key) : s.put(data, key)), await saveOutbox(), emit(kind), soon();
  }
  var dropped = (a = [], b = [], data) => {
    let back = new Set((data?.revs ?? []).map((r) => r[0])), out = [.../* @__PURE__ */ new Set([...a, ...b])].filter((x) => !back.has(x));
    return out.length ? out : void 0;
  };
  async function putMany(items2) {
    let mod = Date.now();
    for (let [kind, id, data, drop] of items2) {
      data && (data.mod = mod), place(kind, String(id), data);
      let prev = S.outbox.get(`${kind}:${id}`);
      S.outbox.set(`${kind}:${id}`, { kind, id: String(id), data, mod, drop: dropped(prev?.drop, drop, data) });
    }
    await tx("rows", "readwrite", (s) => items2.forEach(([kind, id, data]) => data == null ? s.delete(`${kind}:${id}`) : s.put(data, `${kind}:${id}`))), await saveOutbox(), emit("many"), soon();
  }
  var saveOutbox = () => tx("kv", "readwrite", (s) => s.put([...S.outbox.values()], "outbox")), token = () => {
    try {
      return localStorage.getItem("cb-token") ?? "";
    } catch {
      return "";
    }
  };
  async function api(path, body) {
    let r = await fetch("/api/plus/" + path, body === void 0 ? { headers: { Authorization: `Bearer ${token()}` }, cache: "no-store" } : { method: "POST", headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || "It didn\u2019t come through."), { status: r.status, code: j.code });
    return j;
  }
  var timer, soon = () => {
    clearTimeout(timer), timer = setTimeout(sync, 1500);
  };
  async function sync() {
    if (!(S.syncing || !navigator.onLine)) {
      S.syncing = !0, emit("sync");
      try {
        for (; S.outbox.size; ) {
          let batch = [...S.outbox.values()].slice(0, 200), r = await api("anki/push", { ops: batch });
          for (let o of batch) S.outbox.get(`${o.kind}:${o.id}`) === o && S.outbox.delete(`${o.kind}:${o.id}`);
          await saveOutbox(), r.kept?.length && await take(r.kept);
        }
        let since = Math.max(0, S.usn - 6e4), got = 0, had = S.meta.get("col")?.imported;
        for (; ; ) {
          let r = await api(`anki/pull?since=${since}`), fresh = r.rows.find((x) => x[0] === "meta" && x[1] === "col" && x[2]?.imported);
          if (had && fresh && fresh[2].imported !== had)
            return await wipe(), S.syncing = !1, await sync(), void emit("pulled");
          if (got += await take(r.rows), since = r.usn, !r.more) break;
        }
        S.usn = since, await tx("kv", "readwrite", (s) => s.put(S.usn, "usn")), S.lastSync = Date.now(), S.error = "", got && emit("pulled");
      } catch (e) {
        S.error = e.message;
      } finally {
        S.syncing = !1, emit("sync"), S.outbox.size && navigator.onLine && !S.error && soon();
      }
    }
  }
  async function wipe() {
    for (let m of [S.cards, S.notes, S.types, S.decks, S.confs, S.meta]) m.clear();
    S.ver++, S.outbox.clear(), S.usn = 0, await tx("rows", "readwrite", (s) => s.clear()), await tx("kv", "readwrite", (s) => s.clear());
  }
  async function take(rows) {
    let write = [];
    for (let [kind, id, data, mod] of rows) {
      let key = `${kind}:${id}`, mine = current(kind, id), pending = S.outbox.get(key);
      if (pending) {
        if (kind === "card" && data && pending.data) {
          let revs = /* @__PURE__ */ new Map();
          for (let r of [...data.revs ?? [], ...pending.data.revs ?? []]) pending.drop?.includes(r[0]) || revs.set(r[0], r);
          pending.data.revs = [...revs.values()].sort((a, b) => a[0] - b[0]);
        }
        continue;
      }
      mine && mine.mod > mod && JSON.stringify(mine) !== JSON.stringify(data) || (data && (data.mod = mod), place(kind, id, data), write.push([key, data]));
    }
    return write.length && await tx("rows", "readwrite", (s) => write.forEach(([k, v]) => v == null ? s.delete(k) : s.put(v, k))), write.length;
  }
  addEventListener("online", () => (S.online = !0, emit("sync"), sync()));
  addEventListener("offline", () => (S.online = !1, emit("sync")));
  document.addEventListener("visibilitychange", () => !document.hidden && sync());
  setInterval(() => !document.hidden && sync(), 6e4);

  // site/src/cbp/fsrs.ts
  var clampD = (d) => Math.min(10, Math.max(1, d)), clampS = (s) => Math.min(36500, Math.max(1e-3, s)), DEFAULT_W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 1e-3, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542], Fsrs = class {
    w;
    decay;
    factor;
    constructor(w) {
      this.w = w.length >= 21 ? w.slice(0, 21) : [...w.length >= 19 ? w.slice(0, 19) : DEFAULT_W.slice(0, 19), 0, 0.5], this.decay = this.w[20], this.factor = Math.pow(0.9, -1 / this.decay) - 1;
    }
    /** Recall probability after `t` days. */
    r(t, s) {
      return Math.pow(1 + this.factor * Math.max(0, t) / s, -this.decay);
    }
    /** The interval (days, unrounded) at which recall falls to `retention`. */
    interval(s, retention) {
      return s / this.factor * (Math.pow(retention, -1 / this.decay) - 1);
    }
    initS(g) {
      return clampS(this.w[g - 1]);
    }
    initD(g) {
      return this.w[4] - Math.exp(this.w[5] * (g - 1)) + 1;
    }
    nextD(d, g) {
      let delta = -this.w[6] * (g - 3), dd = d + delta * (10 - d) / 9;
      return clampD(this.w[7] * (this.initD(4) - dd) + dd);
    }
    success(s, d, r, g) {
      let hard = g === 2 ? this.w[15] : 1, easy = g === 4 ? this.w[16] : 1;
      return s * (Math.exp(this.w[8]) * (11 - d) * Math.pow(s, -this.w[9]) * (Math.exp((1 - r) * this.w[10]) - 1) * hard * easy + 1);
    }
    failure(s, d, r) {
      let ns = this.w[11] * Math.pow(d, -this.w[12]) * (Math.pow(s + 1, this.w[13]) - 1) * Math.exp((1 - r) * this.w[14]);
      return Math.min(ns, s / Math.exp(this.w[17] * this.w[18]));
    }
    shortTerm(s, g) {
      let inc = Math.exp(this.w[17] * (g - 3 + this.w[18])) * Math.pow(s, -this.w[19]);
      return g >= 3 && (inc = Math.max(inc, 1)), s * inc;
    }
    /** The memory after a review rated `g` (1 Again … 4 Easy) `t` days after the last one; null = the first review. */
    step(m, t, g) {
      if (!m) return { s: this.initS(g), d: clampD(this.initD(g)) };
      let s = t === 0 ? this.shortTerm(m.s, g) : g === 1 ? this.failure(m.s, m.d, this.r(t, m.s)) : this.success(m.s, m.d, this.r(t, m.s), g);
      return { s: clampS(s), d: this.nextD(m.d, g) };
    }
    /** The memory a review history leads to: each review's day number (Anki's day index) and its rating. */
    replay(reviews) {
      let m = null, last = 0;
      for (let r of reviews)
        m = this.step(m, m ? r.day - last : 0, r.g), last = r.day;
      return m;
    }
  }, FUZZ = [
    { start: 2.5, end: 7, factor: 0.15 },
    { start: 7, end: 20, factor: 0.1 },
    { start: 20, end: 1 / 0, factor: 0.05 }
  ];
  function fuzzBounds(ivl, min, max) {
    let delta = 1;
    for (let f of FUZZ) delta += f.factor * Math.max(0, Math.min(ivl, f.end) - f.start);
    let lo = Math.round(ivl - delta), hi = Math.round(ivl + delta);
    return lo = Math.min(max, Math.max(2, Math.max(min, lo))), hi = Math.min(max, Math.max(lo, hi)), ivl > max && (lo = hi = max), [lo, hi];
  }
  function constrain(ivl, min, max, rand) {
    let r = Math.min(max, Math.max(min, Math.max(1, Math.round(ivl))));
    if (rand == null || ivl < 2.5) return r;
    let [lo, hi] = fuzzBounds(ivl, min, max);
    return Math.min(max, Math.max(min, Math.floor(rand * (hi - lo + 1) + lo)));
  }
  function seedRand(cid, reps) {
    let h = cid + reps >>> 0 ^ Math.floor((cid + reps) / 4294967296);
    return h = Math.imul(h ^ h >>> 16, 73244475), h = Math.imul(h ^ h >>> 16, 73244475), h ^= h >>> 16, (h >>> 0) / 2 ** 32;
  }
  var BOUNDS = [
    [1e-3, 100],
    [1e-3, 100],
    [1e-3, 100],
    [1e-3, 100],
    [1, 10],
    [1e-3, 4],
    [1e-3, 4],
    [1e-3, 0.75],
    [0, 4.5],
    [0, 0.8],
    [1e-3, 3.5],
    [1e-3, 5],
    [1e-3, 0.25],
    [1e-3, 0.9],
    [0, 4],
    [0, 1],
    [1, 6],
    [0, 2],
    [0, 2],
    [0, 0.8],
    [0.1, 0.8]
  ];
  function loss(w, hs) {
    let f = new Fsrs(w), sum = 0, n = 0;
    for (let h of hs) {
      let m = null, last = 0;
      for (let r of h) {
        let t = m ? r.day - last : 0;
        if (m && t > 0) {
          let p = Math.min(0.999999, Math.max(1e-6, f.r(t, m.s)));
          sum -= r.g > 1 ? Math.log(p) : Math.log(1 - p), n++;
        }
        m = f.step(m, t, r.g), last = r.day;
      }
    }
    return n ? sum / n : 1 / 0;
  }
  async function optimize(w0, hs, steps = 160, tick) {
    let w = new Fsrs(w0).w.slice(), clip = (x) => x.map((v2, i) => Math.min(BOUNDS[i][1], Math.max(BOUNDS[i][0], v2))), before = loss(w, hs), cur = clip(w), m = Array(21).fill(0), v = Array(21).fill(0), lr = 0.02, b1 = 0.9, b2 = 0.999, since = performance.now(), breathe = async () => {
      !tick || performance.now() - since < 12 || (await tick(), since = performance.now());
    };
    for (let s = 1; s <= steps; s++) {
      let g = [];
      for (let i = 0; i < cur.length; i++) {
        let x = cur[i], h = Math.max(1e-4, Math.abs(x) * 1e-3), up = cur.slice(), dn = cur.slice();
        up[i] = x + h, dn[i] = x - h, g.push((loss(up, hs) - loss(dn, hs)) / (2 * h)), await breathe();
      }
      m = m.map((mi, i) => b1 * mi + (1 - b1) * g[i]), v = v.map((vi, i) => b2 * vi + (1 - b2) * g[i] * g[i]), cur = clip(cur.map((x, i) => x - lr * Math.max(0.05, Math.abs(x)) * (m[i] / (1 - b1 ** s)) / (Math.sqrt(v[i] / (1 - b2 ** s)) + 1e-8)));
    }
    let after = loss(cur, hs);
    return { w: cur.map((x) => Math.round(x * 1e4) / 1e4), before, after };
  }

  // site/src/cbp/sched.ts
  function clock(day0, rollover, now = Date.now(), offsetMin) {
    let base = Date.UTC(+day0.slice(0, 4), +day0.slice(5, 7) - 1, +day0.slice(8, 10)) / 864e5, off = (ms) => (offsetMin ?? -new Date(ms).getTimezoneOffset()) * 6e4, dayOf = (ms) => Math.floor((ms + off(ms) - rollover * 36e5) / 864e5) - base, today2 = dayOf(now), end = (today2 + base + 1) * 864e5 + rollover * 36e5 - off(now);
    return { now, today: today2, dayOf, dayEnd: end };
  }
  var LEARN_AHEAD = 20 * 6e4;
  function memoryOf(c) {
    return c.s != null && c.d != null ? { s: c.s, d: c.d } : c.type === 2 || c.type === 3 ? { s: Math.max(0.1, c.ivl || 1), d: 5 } : null;
  }
  function answer(c0, g, conf2, ck2, ms = 0) {
    let f = new Fsrs(conf2.w), c = { ...c0, revs: c0.revs }, mem = memoryOf(c0), t = c0.lrt ? Math.max(0, ck2.today - ck2.dayOf(c0.lrt * 1e3)) : 0, next = f.step(mem, mem ? t : 0, g), rand = seedRand(c0.id, c0.reps), ivlOf = (s, min = 1) => constrain(f.interval(s, conf2.retention), min, conf2.maxIvl, rand), steps = c0.type === 0 || c0.type === 1 ? conf2.learnSteps : conf2.relearnSteps, lastIvl = c0.queue === 1 ? -Math.round(stepAt(steps, c0) * 60) : c0.ivl, revType = c0.type === 2 ? 1 : c0.type === 3 ? 2 : 0, leech = !1, toStep = (mins, left2) => (c.left = left2, mins >= 1440 ? (c.queue = 3, c.due = ck2.today + Math.round(mins / 1440), Math.round(mins / 1440)) : (c.queue = 1, c.due = Math.round(ck2.now / 1e3 + mins * 60), -Math.round(mins * 60))), graduate = (s, min = 1) => (c.type = 2, c.queue = 2, c.left = 0, c.ivl = ivlOf(s, min), c.due = ck2.today + c.ivl, c.ivl), ivl;
    if (c0.type === 2)
      if (g === 1) {
        c.lapses = c0.lapses + 1, c.ivl = ivlOf(next.s), conf2.relearnSteps.length ? (c.type = 3, ivl = toStep(conf2.relearnSteps[0], conf2.relearnSteps.length)) : ivl = graduate(next.s);
        let th = conf2.leechThreshold;
        th > 0 && c.lapses >= th && (c.lapses - th) % Math.max(1, Math.ceil(th / 2)) === 0 && (leech = !0, conf2.leechAction === 0 && (c.queue = -1));
      } else {
        let hard = ivlOf(f.step(mem, t, 2).s, 1), good = ivlOf(f.step(mem, t, 3).s, hard + 1), easy = ivlOf(f.step(mem, t, 4).s, good + 1);
        c.ivl = g === 2 ? hard : g === 3 ? good : easy, c.due = ck2.today + c.ivl, ivl = c.ivl;
      }
    else {
      let remaining = c0.type === 0 ? steps.length : c0.left % 1e3 || steps.length, idx = Math.max(0, steps.length - remaining);
      if (c0.type === 0 && (c.type = 1), !steps.length || g === 4) ivl = graduate(next.s);
      else if (g === 1) ivl = toStep(steps[0], steps.length);
      else if (g === 2) {
        let d = idx === 0 ? steps.length > 1 ? (steps[0] + steps[1]) / 2 : Math.min(steps[0] * 1.5, steps[0] + 1440) : steps[idx];
        ivl = toStep(d, remaining);
      } else idx + 1 < steps.length ? ivl = toStep(steps[idx + 1], steps.length - idx - 1) : ivl = graduate(next.s);
    }
    c.reps = c0.reps + 1, c.s = next.s, c.d = next.d, c.lrt = Math.floor(ck2.now / 1e3), c.mod = ck2.now;
    let rev = [ck2.now, g, ivl, lastIvl, Math.round(next.d * 1e3), Math.min(ms, 6e4), revType];
    return c.revs = [...c0.revs ?? [], rev], { card: c, rev, leech, label: label(ivl) };
  }
  function stepAt(steps, c) {
    if (!steps.length) return 0;
    let remaining = c.left % 1e3 || steps.length;
    return steps[Math.min(steps.length - 1, Math.max(0, steps.length - remaining))];
  }
  function label(ivl) {
    if (ivl < 0) {
      let m = -ivl / 60;
      return m < 60 ? `${Math.max(1, Math.round(m))}m` : `${Math.round(m / 60)}h`;
    }
    return ivl < 30 ? `${ivl}d` : ivl < 365 ? `${(ivl / 30).toFixed(1).replace(/\.0$/, "")}mo` : `${(ivl / 365).toFixed(1).replace(/\.0$/, "")}y`;
  }
  function queue(cards, conf2, ck2, seen, newToday, revToday) {
    let learn = [], review = [], fresh = [];
    for (let c of cards)
      c.queue === 1 && c.due * 1e3 <= ck2.now + LEARN_AHEAD ? learn.push(c) : (c.queue === 2 || c.queue === 3) && c.due <= ck2.today ? review.push(c) : c.queue === 0 && fresh.push(c);
    learn.sort((a, b) => a.due - b.due), review.sort((a, b) => a.due - b.due || seedRand(a.id, ck2.today) - seedRand(b.id, ck2.today)), fresh.sort((a, b) => a.due - b.due || a.ord - b.ord);
    let sib = (list, bury) => bury ? list.filter((c) => seen.has(c.nid) ? !1 : (seen.add(c.nid), !0)) : list, blocked = new Set(seen);
    learn.forEach((c) => blocked.add(c.nid));
    let r = sib(review.filter((c) => !blocked.has(c.nid) || !conf2.buryRev), conf2.buryRev).slice(0, Math.max(0, conf2.revPerDay - revToday));
    r.forEach((c) => blocked.add(c.nid));
    let n = sib(fresh.filter((c) => !blocked.has(c.nid) || !conf2.buryNew), conf2.buryNew).slice(0, Math.max(0, conf2.newPerDay - newToday));
    return { learn, review: r, fresh: n };
  }
  var grades = (c, n) => c.revs.filter((r) => r[1] >= 1 && r[1] <= 4 && r[6] !== 4 && r[6] !== 5).slice(-n).map((r) => r[1]), missed3 = (c) => {
    let g = grades(c, 3);
    return g.length === 3 && g.every((x) => x === 1);
  }, right3 = (c) => {
    let g = grades(c, 3);
    return g.length === 3 && g.every((x) => x >= 2) && g[2] >= 3;
  };
  function historyOf(c, dayOf) {
    let revs = c.revs, kept2 = revs.filter((r) => r[1] >= 1 && r[1] <= 4 && r[6] !== 4 && r[6] !== 5 && !(r[6] === 3 && r[2] === 0 && r[4] === 0)), reset = -1;
    revs.forEach((r, i) => r[6] === 4 && r[1] === 0 && r[2] === 0 && (reset = i));
    let after = reset >= 0 ? kept2.filter((r) => r[0] > revs[reset][0]) : kept2, start2 = -1;
    for (let i = 0; i < after.length; i++) after[i][6] === 0 && (i === 0 || after[i - 1][6] !== 0) && (start2 = i);
    return start2 < 0 ? null : after.slice(start2).map((r) => ({ day: dayOf(r[0]), g: r[1] }));
  }

  // site/src/cbp/review/render.ts
  var strip = (html) => String(html ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/\[sound:[^\]]*\]/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim(), nonEmpty = (html) => !!strip(html) || /<img\b|\[sound:/i.test(html ?? ""), esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function render(tmpl, x, front, mark) {
    let fields = new Map(x.type.fields.map((f) => [f.name, x.note.flds[f.ord] ?? ""])), t = x.type.templates.find((t2) => t2.ord === x.card.ord), special = { FrontSide: front ?? "", Tags: esc(x.note.tags.join(" ")), Deck: esc(x.deck ?? ""), Subdeck: esc((x.deck ?? "").split("::").pop() ?? ""), Card: esc(t?.name ?? ""), Type: esc(x.type.name) }, value = (name) => name in special ? special[name] : fields.get(name) ?? "", s = tmpl;
    for (let guard = 0; guard < 50; guard++) {
      let before = s;
      if (s = s.replace(/\{\{([#^])\s*([^}]+?)\s*\}\}((?:(?!\{\{[#^])[\s\S])*?)\{\{\/\s*\2\s*\}\}/g, (_, k, name, inner) => k === "#" === nonEmpty(value(name)) ? inner : ""), s === before) break;
    }
    let hints = 0;
    return s = s.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, spec) => {
      let parts = spec.split(":"), name = parts.pop().trim(), filters = parts.map((p) => p.trim()), v = value(name);
      if (mark !== void 0 && !(name in special) && !filters.includes("hint")) return nonEmpty(v) ? mark : "";
      for (let f of filters.reverse())
        if (f === "text") v = esc(strip(v));
        else if (f === "hint") {
          if (!nonEmpty(v)) return "";
          v = `<a class="hint" href="#" data-hint="${hints++}">Show ${esc(name)}</a><div class="hint-body" hidden>${v}</div>`;
        } else (f === "type" || f === "cloze" || f === "tts" || f === "furigana" || f === "kana" || f === "kanji") && (v = f === "type" ? "" : v);
      return v;
    }), sounds(s);
  }
  var sounds = (html) => html.replace(/\[sound:([^\]]+)\]/g, (_, src) => `<button type="button" class="snd-btn" data-sound="${esc(src)}" aria-label="Play"></button>`);
  function frontShows(type, note, ord) {
    let t = type.templates.find((t2) => t2.ord === ord);
    return t ? render(t.qfmt, { note, type, card: { ord } }, void 0, "").includes("") : !1;
  }
  var SHOWS = /* @__PURE__ */ new Map();
  function showable(cards, noteOf, typeOf2) {
    return cards.filter((c) => {
      let n = noteOf(c.nid), t = n && typeOf2(n);
      if (!n || !t) return !1;
      let k = SHOWS.get(c.id);
      if (k && k[0] === n.mod && k[1] === t.mod) return k[2];
      let v = frontShows(t, n, c.ord);
      return SHOWS.set(c.id, [n.mod, t.mod, v]), v;
    });
  }
  var fieldIndex = (type, name) => type.fields.find((f) => f.name.toLowerCase() === name.toLowerCase())?.ord ?? -1;
  function wordOf(type, note) {
    if (!type) return strip(note.flds[0]);
    let i = fieldIndex(type, "Word");
    return strip(note.flds[i >= 0 ? i : type.sortf] ?? "");
  }
  var sortText = (type, note) => strip(note.flds[type?.sortf ?? 0] ?? "");
  function tokens(q) {
    let out = [], re = /(-?)(\w+:)?("([^"]*)"|\S+)/g;
    for (let m of q.matchAll(re)) out.push(m[0]);
    return out;
  }
  var glob = (s) => new RegExp(s.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/_/g, "."), "i");
  function search(q, today2, dayOf) {
    let tests = [];
    for (let raw of tokens(q.trim())) {
      if (/^or$/i.test(raw) || /^and$/i.test(raw)) continue;
      let neg = raw.startsWith("-"), t = neg ? raw.slice(1) : raw, m = /^(\w+):(.*)$/.exec(t), val = (m ? m[2] : t).replace(/^"|"$/g, ""), f;
      if (m) {
        let k = m[1].toLowerCase();
        if (k === "tag") {
          let re = new RegExp("^" + glob(val).source + "(::.*)?$", "i");
          f = val === "none" ? (r) => !r.note.tags.length : (r) => r.note.tags.some((x) => re.test(x));
        } else if (k === "flag") f = (r) => (r.card.flags & 7) === Number(val);
        else if (k === "is") {
          let c = (r) => r.card;
          f = {
            new: (r) => c(r).type === 0,
            learn: (r) => c(r).type === 1 || c(r).type === 3,
            review: (r) => c(r).type === 2 || c(r).type === 3,
            due: (r) => (c(r).queue === 2 || c(r).queue === 3) && c(r).due <= today2 || c(r).queue === 1 && c(r).due * 1e3 <= Date.now(),
            suspended: (r) => c(r).queue === -1,
            buried: (r) => c(r).queue === -2 || c(r).queue === -3,
            leech: (r) => r.note.tags.some((x) => /^leech$/i.test(x)),
            missed: (r) => missed3(c(r))
          }[val.toLowerCase()] ?? (() => !1);
        } else if (k === "card") f = /^\d+$/.test(val) ? (r) => r.card.ord === Number(val) - 1 : (r) => glob(val).test(r.type?.templates.find((t2) => t2.ord === r.card.ord)?.name ?? "");
        else if (k === "deck") f = () => !0;
        else if (k === "note") f = (r) => glob(val).test(r.type?.name ?? "");
        else if (k === "added") f = (r) => dayOf(r.card.id) > today2 - Number(val);
        else if (k === "rated") {
          let [days, ease] = val.split(":").map(Number);
          f = (r) => r.card.revs.some((x) => dayOf(x[0]) > today2 - days && (!ease || x[1] === ease));
        } else if (k === "prop") {
          let p = /^(ivl|due|reps|lapses|d|s)(<=|>=|!=|=|<|>)(-?[\d.]+)$/.exec(val);
          f = p ? (r) => {
            let v = p[1] === "due" ? r.card.due - today2 : p[1] === "d" ? r.card.d ?? 0 : p[1] === "s" ? r.card.s ?? 0 : r.card[p[1]], n = Number(p[3]);
            return { "<": v < n, ">": v > n, "<=": v <= n, ">=": v >= n, "=": v === n, "!=": v !== n }[p[2]];
          } : () => !1;
        } else {
          let re = new RegExp("^" + glob(val).source + "$", "i");
          f = (r) => {
            let i = r.type ? fieldIndex(r.type, m[1]) : -1;
            return i >= 0 && re.test(strip(r.note.flds[i] ?? ""));
          };
        }
      } else {
        let re = glob(val);
        f = (r) => r.note.flds.some((x) => re.test(strip(x)));
      }
      tests.push(neg ? (r) => !f(r) : f);
    }
    return (r) => tests.every((t) => t(r));
  }

  // site/src/cbp/review/filter.ts
  var STATES = ["new", "learning", "young", "mature", "suspended", "buried"], HAN = /\p{Script=Han}/u, toneless = (s) => strip(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/v/g, "u").replace(/[^a-z]/g, ""), graded = (c) => c.revs.filter((r) => r[1] >= 1 && r[1] <= 4 && r[6] !== 4 && r[6] !== 5);
  function stateOf(c) {
    return c.queue === -1 ? "suspended" : c.queue === -2 || c.queue === -3 ? "buried" : c.type === 0 ? "new" : c.type === 1 || c.type === 3 ? "learning" : c.ivl >= 21 ? "mature" : "young";
  }
  function dueOf(c, ck2) {
    return c.queue === 1 ? ck2.dayOf(c.due * 1e3) - ck2.today : c.queue === 2 || c.queue === 3 ? c.due - ck2.today : null;
  }
  function index(cards, noteOf, typeOf2, ck2, w, uses = {}, judge) {
    let f = new Fsrs(w), out = [];
    for (let card of cards) {
      let note = noteOf(card.nid);
      if (!note) continue;
      let type = typeOf2(note), word = wordOf(type, note) || sortText(type, note) || strip(note.flds.find((x) => strip(x)) ?? ""), fld = (name) => {
        let i = type ? fieldIndex(type, name) : -1;
        return i >= 0 ? note.flds[i] ?? "" : "";
      }, g = graded(card), lastMs = card.lrt ? card.lrt * 1e3 : g.length ? g[g.length - 1][0] : 0, state = stateOf(card), studied = card.type !== 0, s = studied ? card.s ?? (card.type === 2 || card.type === 3 ? Math.max(0.1, card.ivl || 1) : null) : null, elapsed = lastMs ? Math.max(0, ck2.today - ck2.dayOf(lastMs)) : null, all2 = note.flds.join(" "), latin = [word, fld("Notes"), fld("Meaning"), fld("English"), fld("Back")].map(strip).join(" ");
      out.push({
        card,
        note,
        type,
        word,
        tmpl: type?.templates.find((t) => t.ord === card.ord)?.name ?? "",
        state,
        due: state === "suspended" || state === "buried" || state === "new" ? null : dueOf(card, ck2),
        ivl: card.type === 2 || card.type === 3 ? card.ivl : null,
        s,
        d: studied && card.d != null ? card.d : null,
        r: s != null && elapsed != null ? f.r(elapsed, s) : null,
        lapses: card.lapses,
        reps: card.reps,
        added: ck2.today - ck2.dayOf(card.id),
        last: g.length ? ck2.today - ck2.dayOf(g[g.length - 1][0]) : null,
        pic: /<img\b/i.test(all2),
        audio: /\[sound:/i.test(all2),
        flag: card.flags & 7,
        leech: note.tags.some((t) => /^leech$/i.test(t)),
        ease: judge?.(card, note)?.ease ?? null,
        n: 1,
        uses: Object.prototype.hasOwnProperty.call(uses, word) ? uses[word] : null,
        zh: [word, fld("Chinese"), fld("Mnemonic"), fld("Notes")].map(strip).join(`
`),
        py: toneless(fld("Pinyin")),
        en: latin.toLowerCase()
      });
    }
    return out;
  }
  var EMPTY = { q: "", state: [], due: "", dueR: [null, null], card: [], flag: [], leech: !1, ease: [], pic: "", audio: "", uses: [], ivl: [null, null], s: [null, null], d: [null, null], r: [null, null], lapses: [null, null], added: null, rev: null }, blank = () => JSON.parse(JSON.stringify(EMPTY)), open = (r) => r[0] == null && r[1] == null, inRange = (v, r) => v != null && (r[0] == null || v >= r[0]) && (r[1] == null || v <= r[1]);
  function active(f) {
    let n = 0;
    f.state.length && n++, f.due && n++, f.card.length && n++, (f.flag.length || f.leech) && n++, f.ease.length && n++, (f.pic || f.audio) && n++, f.uses.length && n++;
    for (let r of [f.ivl, f.s, f.d, f.r, f.lapses]) open(r) || n++;
    return f.added != null && n++, f.rev != null && n++, n;
  }
  function textTest(q, ck2) {
    let toks = q.trim().split(/\s+/).filter(Boolean), anki = toks.filter((t) => /^-|^\w+:/.test(t)), plain2 = toks.filter((t) => !anki.includes(t)), tests = [];
    if (anki.length) {
      let t = search(anki.join(" "), ck2.today, ck2.dayOf);
      tests.push((x) => t(x));
    }
    if (plain2.length) {
      let lat = plain2.filter((t) => !HAN.test(t)), han = plain2.filter((t) => HAN.test(t));
      for (let h of han) tests.push((x) => x.zh.includes(h));
      if (lat.length) {
        let run = toneless(lat.join("")), each = lat.map((t) => [toneless(t), t.toLowerCase()]);
        tests.push((x) => !!run && x.py.includes(run) || each.every(([p, l]) => !!p && x.py.includes(p) || x.en.includes(l)));
      }
    }
    return (x) => tests.every((t) => t(x));
  }
  function apply(items2, f, ck2) {
    let text = f.q.trim() ? textTest(f.q, ck2) : null, st = f.state.length ? new Set(f.state) : null, cards = f.card.length ? new Set(f.card) : null, flags = f.flag.length ? new Set(f.flag) : null, uses = f.uses.length ? new Set(f.uses) : null, ease = f.ease?.length ? new Set(f.ease) : null, due = f.due === "overdue" ? [null, -1] : f.due === "today" ? [0, 0] : f.due === "week" ? [0, 6] : f.due === "range" ? f.dueR : null;
    return items2.filter(
      (x) => (!st || st.has(x.state)) && (!due || inRange(x.due, due)) && (!cards || cards.has(x.tmpl)) && (!flags || flags.has(x.flag)) && (!f.leech || x.leech) && (!ease || x.ease != null && ease.has(x.ease)) && (!f.pic || x.pic === (f.pic === "yes")) && (!f.audio || x.audio === (f.audio === "yes")) && (!uses || x.uses != null && uses.has(x.uses)) && (open(f.ivl) || inRange(x.ivl, f.ivl)) && (open(f.s) || inRange(x.s, f.s)) && (open(f.d) || inRange(x.d, f.d)) && (open(f.r) || inRange(x.r == null ? null : x.r * 100, f.r)) && (open(f.lapses) || inRange(x.lapses, f.lapses)) && (f.added == null || x.added < f.added) && (f.rev == null || (f.rev === "never" ? x.last == null : x.last != null && x.last < f.rev)) && (!text || text(x))
    );
  }
  var ORDER = { new: 0, learning: 1, young: 2, mature: 3, suspended: 4, buried: 5 }, KEY = {
    added: (x) => x.note.id * 10 + x.card.ord,
    word: (x) => x.word,
    card: (x) => x.tmpl,
    state: (x) => ORDER[x.state],
    due: (x) => x.due,
    ivl: (x) => x.ivl,
    r: (x) => x.r,
    lapses: (x) => x.lapses,
    s: (x) => x.s,
    d: (x) => x.d
  };
  function sortBy(items2, by, desc) {
    let k = KEY[by] ?? KEY.added, coll = new Intl.Collator("zh-Hant");
    return items2.map((x) => [k(x), x]).sort(([a, x], [b, y]) => {
      if (a == null || b == null) return a == null && b == null ? y.note.id - x.note.id || x.card.ord - y.card.ord : a == null ? 1 : -1;
      let o = typeof a == "number" ? a - b : coll.compare(a, b);
      return (desc ? -o : o) || y.note.id - x.note.id || x.card.ord - y.card.ord;
    }).map(([, x]) => x);
  }
  function byWord(items2) {
    let by = /* @__PURE__ */ new Map();
    for (let x of items2) {
      let k = x.word ? "w:" + x.word : "n:" + x.note.id, l = by.get(k);
      l ? l.push(x) : by.set(k, [x]);
    }
    let min = (xs) => xs.reduce((a, b) => b == null ? a : a == null ? b : Math.min(a, b), null), out = [];
    for (let l of by.values()) {
      if (l.sort((a, b) => a.note.id - b.note.id || a.card.ord - b.card.ord), l.length === 1) {
        out.push({ ...l[0], cards: l });
        continue;
      }
      let lead = l.filter((x) => x.due != null).sort((a, b) => a.due - b.due)[0] ?? l.find((x) => x.state !== "suspended") ?? l[0], flags = l.map((x) => x.flag);
      out.push({
        ...lead,
        tmpl: `${l.length} cards`,
        n: l.length,
        cards: l,
        due: min(l.map((x) => x.due)),
        ivl: min(l.map((x) => x.ivl)),
        s: min(l.map((x) => x.s)),
        r: min(l.map((x) => x.r)),
        d: l.reduce((a, x) => x.d == null ? a : a == null ? x.d : Math.max(a, x.d), null),
        lapses: Math.max(...l.map((x) => x.lapses)),
        reps: l.reduce((a, x) => a + x.reps, 0),
        added: Math.min(...l.map((x) => x.added)),
        last: min(l.map((x) => x.last)),
        pic: l.some((x) => x.pic),
        audio: l.some((x) => x.audio),
        flag: flags.includes(1) ? 1 : flags.find((f) => f) ?? 0,
        leech: l.some((x) => x.leech),
        ease: l.some((x) => x.ease === "hard") ? "hard" : l.some((x) => x.ease === "easy") ? "easy" : null
      });
    }
    return out;
  }
  function nextRow(ids2, cur, d) {
    if (!ids2.length) return null;
    let i = ids2.indexOf(cur);
    return ids2[i < 0 ? d > 0 ? 0 : ids2.length - 1 : Math.max(0, Math.min(ids2.length - 1, i + d))];
  }
  var wordRows = (nids, cards) => [...new Set(nids)].sort((a, b) => a - b).flatMap((nid) => cards.filter((c) => c.nid === nid).sort((a, b) => a.ord - b.ord)), rowText = (sentence, word) => strip(String(sentence ?? "").replace(/<br\s*\/?>|<\/div>|<\/p>/gi, " ")).replace(/\s+/g, " ").trim() || word;

  // site/src/cbp/review/export.ts
  var US = "", secs = (ms) => Math.floor(ms / 1e3);
  function loadSql() {
    return new Promise((ok, no) => {
      if (typeof initSqlJs == "function") return initSqlJs({ locateFile: (f) => `/plus/vendor/${f}` }).then(ok, no);
      let s = document.createElement("script");
      s.src = "/plus/vendor/sql-wasm.js", s.onload = () => initSqlJs({ locateFile: (f) => `/plus/vendor/${f}` }).then(ok, no), s.onerror = () => no(new Error("Needs signal once to get the packer.")), document.head.append(s);
    });
  }
  var CRC = (() => {
    let t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })(), crc32 = (b) => {
    let c = 4294967295;
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8;
    return (c ^ 4294967295) >>> 0;
  }, Zip = class {
    parts = [];
    dir = [];
    at = 0;
    n = 0;
    add(name, data) {
      let nm = new TextEncoder().encode(name), crc = crc32(data), head = new Uint8Array(30 + nm.length), h = new DataView(head.buffer);
      h.setUint32(0, 67324752, !0), h.setUint16(4, 20, !0), h.setUint16(6, 2048, !0), h.setUint32(14, crc, !0), h.setUint32(18, data.length, !0), h.setUint32(22, data.length, !0), h.setUint16(26, nm.length, !0), head.set(nm, 30);
      let cd = new Uint8Array(46 + nm.length), c = new DataView(cd.buffer);
      c.setUint32(0, 33639248, !0), c.setUint16(4, 20, !0), c.setUint16(6, 20, !0), c.setUint16(8, 2048, !0), c.setUint32(16, crc, !0), c.setUint32(20, data.length, !0), c.setUint32(24, data.length, !0), c.setUint16(28, nm.length, !0), c.setUint32(42, this.at, !0), cd.set(nm, 46), this.parts.push(head, data), this.dir.push(cd), this.at += head.length + data.length, this.n++;
    }
    blob() {
      let size = this.dir.reduce((s, d) => s + d.length, 0), end = new Uint8Array(22), e = new DataView(end.buffer);
      return e.setUint32(0, 101010256, !0), e.setUint16(8, this.n, !0), e.setUint16(10, this.n, !0), e.setUint32(12, size, !0), e.setUint32(16, this.at, !0), new Blob([...this.parts, ...this.dir, end], { type: "application/zip" });
    }
  };
  async function sha1Int(s) {
    let h = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)));
    return (h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0;
  }
  var plain = (f) => strip(f.replace(/<img[^>]*src=["']?([^"' >]+)["']?[^>]*>/gi, " $1 "));
  async function exportAnki(progress) {
    let col2 = S.meta.get("col");
    if (!col2) throw new Error("Nothing to export yet.");
    progress("Packing\u2026");
    let SQL = await loadSql(), names = {};
    try {
      names = Object.fromEntries(Object.entries(await api("anki/media-map")).map(([n, u]) => [u, n]));
    } catch {
      if (!navigator.onLine) throw new Error("Needs signal: the pictures and sounds come from the site.");
    }
    let MEDIA = /\/api\/plus\/media\/[0-9a-f]{32}\.\w+/g, used = /* @__PURE__ */ new Map(), nameOf = (u) => {
      let n = used.get(u);
      return n || (n = names[u] ?? u.split("/").pop(), used.set(u, n)), n;
    }, toAnki = (f) => f.replace(MEDIA, (u) => nameOf(u)), db2 = new SQL.Database();
    db2.run(SCHEMA);
    let now = Date.now(), conf2 = [...S.confs.values()], types = [...S.types.values()], decks = [...S.decks.values()], offset = -(/* @__PURE__ */ new Date()).getTimezoneOffset(), crt = Date.UTC(+col2.day0.slice(0, 4), +col2.day0.slice(5, 7) - 1, +col2.day0.slice(8, 10)) / 1e3 + col2.rollover * 3600 - offset * 60, cfg = {
      activeDecks: [col2.deck],
      curDeck: col2.deck,
      curModel: col2.notetype,
      newSpread: 0,
      collapseTime: 1200,
      timeLim: 0,
      estTimes: !0,
      dueCounts: !0,
      sortType: "noteCrt",
      sortBackwards: !1,
      addToCur: !0,
      nextPos: S.cards.size + 1,
      schedVer: 2,
      sched2021: !0,
      fsrs: !0,
      rollover: col2.rollover,
      creationOffset: -offset,
      localOffset: -offset,
      dayLearnFirst: !1,
      // what's buried today stays buried until tomorrow, as in Anki
      lastUnburied: clock(col2.day0, col2.rollover).today
    }, models = {}, tmplAt = /* @__PURE__ */ new Map();
    for (let t of types)
      models[t.id] = {
        id: t.id,
        name: t.name,
        type: t.kind ?? 0,
        mod: secs(t.mod || now),
        usn: -1,
        sortf: t.sortf ?? 0,
        did: null,
        tmpls: t.templates.slice().sort((a2, b) => a2.ord - b.ord).map((x, i2) => ({ name: x.name, ord: i2, qfmt: x.qfmt, afmt: x.afmt, bqfmt: "", bafmt: "", did: null, bfont: "", bsize: 0, id: null })),
        flds: t.fields.slice().sort((a2, b) => a2.ord - b.ord).map((f, i2) => ({ name: f.name, ord: i2, sticky: !1, rtl: !1, font: "Arial", size: 20, description: "", plainText: !1, collapsed: !1, excludeFromSearch: !1, id: null, tag: null, preventDeletion: !1 })),
        css: t.css,
        latexPre: LATEX_PRE,
        latexPost: "\\end{document}",
        latexsvg: !1,
        req: t.templates.map((x, i2) => [i2, "any", [0]]),
        originalStockKind: 1
      }, t.templates.slice().sort((a2, b) => a2.ord - b.ord).forEach((x, i2) => tmplAt.set(`${t.id}:${x.ord}`, i2));
    let deckJson = {
      1: { id: 1, mod: 0, name: "Default", usn: 0, lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0], collapsed: !0, browserCollapsed: !0, desc: "", dyn: 0, conf: 1, extendNew: 0, extendRev: 0 }
    };
    for (let d2 of decks) deckJson[d2.id] = { id: d2.id, mod: secs(d2.mod || now), name: d2.name, usn: -1, lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0], collapsed: !1, browserCollapsed: !1, desc: "", dyn: 0, conf: d2.conf, extendNew: 0, extendRev: 0 };
    let dconf = {};
    for (let c of conf2)
      dconf[c.id] = {
        id: c.id,
        mod: secs(c.mod || now),
        name: c.name || "Default",
        usn: -1,
        maxTaken: 60,
        autoplay: !0,
        timer: 0,
        replayq: !0,
        dyn: !1,
        new: { bury: c.buryNew, delays: c.learnSteps, initialFactor: 2500, ints: [1, 4, 0], order: 1, perDay: c.newPerDay },
        rev: { bury: c.buryRev, ease4: 1.3, ivlFct: 1, maxIvl: c.maxIvl, perDay: c.revPerDay, hardFactor: 1.2 },
        lapse: { delays: c.relearnSteps, leechAction: c.leechAction, leechFails: c.leechThreshold, minInt: 1, mult: 0 },
        newMix: 0,
        newPerDayMinimum: 0,
        interdayLearningMix: 0,
        reviewOrder: 0,
        newSortOrder: 0,
        newGatherPriority: 0,
        buryInterdayLearning: c.buryRev,
        fsrsWeights: [],
        fsrsParams5: [],
        fsrsParams6: c.w.length >= 21 ? c.w : [],
        desiredRetention: c.retention,
        ignoreRevlogsBeforeDate: "1970-01-01",
        easyDaysPercentages: [1, 1, 1, 1, 1, 1, 1],
        stopTimerOnAnswer: !1,
        secondsToShowQuestion: 0,
        secondsToShowAnswer: 0,
        questionAction: 0,
        answerAction: 0,
        waitForAudio: !0,
        sm2Retention: 0.9,
        weightSearch: ""
      };
    let tags = /* @__PURE__ */ new Set();
    S.notes.forEach((n) => n.tags.forEach((t) => tags.add(t))), db2.run("INSERT INTO col VALUES (1,?,?,?,11,0,0,0,?,?,?,?,?)", [crt, now, now, JSON.stringify(cfg), JSON.stringify(models), JSON.stringify(deckJson), JSON.stringify(dconf), JSON.stringify(Object.fromEntries([...tags].map((t) => [t, 0])))]), progress("Notes\u2026"), db2.run("BEGIN");
    let ins = db2.prepare("INSERT INTO notes VALUES (?,?,?,?,-1,?,?,?,?,0,?)"), alive = /* @__PURE__ */ new Set();
    for (let n of S.notes.values()) {
      let t = S.types.get(n.mid);
      if (!t) continue;
      let flds = n.flds.slice(0, t.fields.length).map(toAnki);
      for (; flds.length < t.fields.length; ) flds.push("");
      let sort = plain(flds[t.sortf ?? 0] ?? "");
      ins.run([n.id, n.guid, n.mid, secs(n.mod || now), n.tags.length ? ` ${n.tags.join(" ")} ` : "", flds.join(US), sort, await sha1Int(plain(flds[0] ?? "")), ""]), alive.add(n.id);
    }
    ins.free();
    let insC = db2.prepare("INSERT INTO cards VALUES (?,?,?,?,?,-1,?,?,?,?,?,?,?,?,?,0,?,?)"), insR = db2.prepare("INSERT INTO revlog VALUES (?,?,-1,?,?,?,?,?,?)"), reviews = 0;
    for (let c of S.cards.values()) {
      let ord = tmplAt.get(`${S.notes.get(c.nid)?.mid}:${c.ord}`);
      if (!alive.has(c.nid) || ord == null) continue;
      let data = c.s != null ? { s: round(c.s), d: round(c.d), dr: conf2.find((x) => x.id === (S.decks.get(c.did)?.conf ?? col2.conf))?.retention ?? 0.9, decay: round(confW(c)), ...c.lrt ? { lrt: c.lrt } : {} } : {};
      insC.run([c.id, c.nid, S.decks.has(c.did) ? c.did : col2.deck, ord, secs(c.mod || now), c.type, c.queue, c.due, c.ivl, c.type === 0 ? 0 : 2500, c.reps, c.lapses, c.left, c.odue ?? 0, c.flags & 7, JSON.stringify(data)]);
      for (let r of c.revs)
        insR.run([r[0], c.id, r[1], r[2], r[3], r[4], r[5], r[6]]), reviews++;
    }
    insC.free(), insR.free(), db2.run("COMMIT");
    let sqlite = db2.export();
    db2.close();
    let zip = new Zip();
    zip.add("collection.anki21", sqlite);
    let list = [...used], media = {}, got = [], i = 0, done = 0;
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (; ; ) {
          let k = i++;
          if (k >= list.length) return;
          try {
            let r = await fetch(list[k][0]);
            r.ok && got.push([k, new Uint8Array(await r.arrayBuffer())]);
          } catch {
          }
          done++, done % 20 === 0 && progress(`Pictures ${Math.round(done / list.length * 100)}%`);
        }
      })
    ), got.sort((a2, b) => a2[0] - b[0]), got.forEach(([k, bytes], n) => {
      media[n] = list[k][1], zip.add(String(n), bytes);
    }), zip.add("media", new TextEncoder().encode(JSON.stringify(media))), zip.add("meta", new Uint8Array([8, 2]));
    let d = /* @__PURE__ */ new Date(), file = `Chinese ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.colpkg`, a = document.createElement("a");
    return a.href = URL.createObjectURL(zip.blob()), a.download = file, document.body.append(a), a.click(), a.remove(), setTimeout(() => URL.revokeObjectURL(a.href), 6e4), { notes: alive.size, reviews, media: got.length, missing: list.length - got.length };
  }
  var round = (x) => Math.round(x * 1e4) / 1e4, confW = (c) => (S.confs.get(S.decks.get(c.did)?.conf ?? S.meta.get("col").conf) ?? [...S.confs.values()][0]).w[20] ?? 0.5, LATEX_PRE = `\\documentclass[12pt]{article}
\\special{papersize=3in,5in}
\\usepackage[utf8]{inputenc}
\\usepackage{amssymb,amsmath}
\\pagestyle{empty}
\\setlength{\\parindent}{0in}
\\begin{document}
`, SCHEMA = `CREATE TABLE col (id integer PRIMARY KEY, crt integer NOT NULL, mod integer NOT NULL, scm integer NOT NULL, ver integer NOT NULL, dty integer NOT NULL, usn integer NOT NULL, ls integer NOT NULL, conf text NOT NULL, models text NOT NULL, decks text NOT NULL, dconf text NOT NULL, tags text NOT NULL);
CREATE TABLE notes (id integer PRIMARY KEY, guid text NOT NULL, mid integer NOT NULL, mod integer NOT NULL, usn integer NOT NULL, tags text NOT NULL, flds text NOT NULL, sfld integer NOT NULL, csum integer NOT NULL, flags integer NOT NULL, data text NOT NULL);
CREATE TABLE cards (id integer PRIMARY KEY, nid integer NOT NULL, did integer NOT NULL, ord integer NOT NULL, mod integer NOT NULL, usn integer NOT NULL, type integer NOT NULL, queue integer NOT NULL, due integer NOT NULL, ivl integer NOT NULL, factor integer NOT NULL, reps integer NOT NULL, lapses integer NOT NULL, left integer NOT NULL, odue integer NOT NULL, odid integer NOT NULL, flags integer NOT NULL, data text NOT NULL);
CREATE TABLE revlog (id integer PRIMARY KEY, cid integer NOT NULL, usn integer NOT NULL, ease integer NOT NULL, ivl integer NOT NULL, lastIvl integer NOT NULL, factor integer NOT NULL, time integer NOT NULL, type integer NOT NULL);
CREATE TABLE graves (usn integer NOT NULL, oid integer NOT NULL, type integer NOT NULL);
CREATE INDEX ix_notes_usn ON notes (usn);
CREATE INDEX ix_cards_usn ON cards (usn);
CREATE INDEX ix_revlog_usn ON revlog (usn);
CREATE INDEX ix_cards_nid ON cards (nid);
CREATE INDEX ix_cards_sched ON cards (did, queue, due);
CREATE INDEX ix_revlog_cid ON revlog (cid);
CREATE INDEX ix_notes_csum ON notes (csum);`;

  // site/src/cbp/review/sync.ts
  var ids = (c) => new Set((c?.revs ?? []).map((r) => r[0]));
  function drops(side, before, after) {
    if (side !== "before") return;
    let had = ids(before), out = [...ids(after)].filter((x) => !had.has(x));
    return out.length ? out : void 0;
  }
  var sameReviews = (a, b) => a.reps === b.reps && a.revs.length === b.revs.length && a.revs.at(-1)?.[0] === b.revs.at(-1)?.[0];

  // site/src/cbp/review/triage.ts
  var answers = (c, since = 0) => c.revs.filter((r) => r[1] >= 1 && r[1] <= 4 && r[6] !== 4 && r[6] !== 5 && r[0] > since), lapsedSince = (c, since) => c.revs.some((r) => r[6] === 1 && r[1] === 1 && r[0] > since);
  function verdict(c, tags, th = 8, seen = 0) {
    let flag = c.flags & 7;
    if (flag === 1) return { ease: "hard", why: "red" };
    let leechy = th > 0 && c.lapses >= th || c.lapses >= 2 && tags.some((t) => /^leech$/i.test(t));
    if (c.queue === -1) return leechy && lapsedSince(c, seen) ? { ease: "hard", why: "leech" } : null;
    if (leechy && lapsedSince(c, seen)) return { ease: "hard", why: "leech" };
    let a = answers(c, seen), g = a.map((r) => r[1]), last = (n) => g.slice(-n);
    return g.length >= 3 && last(3).every((x) => x === 1) ? { ease: "hard", why: "again" } : c.lapses >= 3 && g.length >= 2 && last(4).filter((x) => x === 1).length >= 2 ? { ease: "hard", why: "again" } : flag === 3 ? { ease: "easy", why: "green" } : c.type === 2 && g.length >= 3 && a.slice(-3).every((r) => r[1] === 4 && r[5] < 5e3) ? { ease: "easy", why: "easy3" } : null;
  }
  function triage(cards, tagsOf2, th, seen = {}, skip = /* @__PURE__ */ new Set()) {
    let by = /* @__PURE__ */ new Map();
    for (let c of cards) {
      if (skip.has(c.nid)) continue;
      let tags = tagsOf2(c.nid);
      if (!tags) continue;
      let v = verdict(c, tags, th, seen[c.nid] ?? 0);
      if (!v) continue;
      let at = Math.max(c.revs.length ? c.revs[c.revs.length - 1][0] : 0, (c.mod < 1e12 ? c.mod * 1e3 : c.mod) || 0), f = by.get(c.nid);
      f ? f.ease === "easy" && v.ease === "hard" ? by.set(c.nid, { nid: c.nid, ease: "hard", why: [v.why], cards: [c], at: Math.max(f.at, at) }) : f.ease === v.ease && (f.cards.push(c), f.why.includes(v.why) || f.why.push(v.why), f.at = Math.max(f.at, at)) : by.set(c.nid, { nid: c.nid, ease: v.ease, why: [v.why], cards: [c], at });
    }
    return [...by.values()].sort((a, b) => b.at - a.at);
  }

  // site/src/cbp/review/partners.ts
  var HAN2 = /\p{Script=Han}/u, chars = (w) => new Set([...w].filter((c) => HAN2.test(c)));
  function rank(target, ai, cands2, skip, n = 5) {
    let ok = cands2.filter((c) => !skip.has(c.nid) && c.word && c.word !== target);
    if (ai) {
      let by = /* @__PURE__ */ new Map();
      for (let c of ok) (!by.has(c.word) || c.easy > by.get(c.word).easy) && by.set(c.word, c);
      let out2 = [];
      for (let a of ai) {
        let c = by.get(a.w);
        c && !out2.some((x) => x.word === c.word) && out2.push({ nid: c.nid, word: c.word, why: a.why, by: "ai" });
      }
      return out2.slice(0, n);
    }
    let mine = chars(target), scored = ok.map((c) => ({ c, shared: [...chars(c.word)].filter((x) => mine.has(x)).length })).filter((x) => x.shared && x.c.easy > 0).sort((a, b) => b.c.easy - a.c.easy || b.shared - a.shared || a.c.word.length - b.c.word.length), out = [];
    for (let { c } of scored) out.some((x) => x.word === c.word) || out.push({ nid: c.nid, word: c.word, why: "", by: "code" });
    return out.slice(0, n);
  }
  var STALE = 30 * 864e5, missing = (targets, kept2, now = Date.now()) => [...new Set(targets)].filter((w) => !kept2[w] || now - kept2[w].at > STALE);
  function strength(cards) {
    let lo = (k) => cards.some((c) => c[k] == null) ? null : cards.length ? Math.min(...cards.map((c) => c[k])) : null, ds = cards.map((c) => c.d).filter((x) => x != null);
    return { d: ds.length ? Math.max(...ds) : null, s: lo("s"), r: lo("r"), lapses: Math.max(0, ...cards.map((c) => c.lapses)) };
  }
  function harder(easy, partner) {
    let v = 0, vote = (a, b, more2, near) => {
      if (!(a == null && b == null)) {
        if (a == null) return void (v += more2 ? -1 : 1);
        if (b == null) return void (v += more2 ? 1 : -1);
        Math.abs(a - b) <= near || (v += a > b === more2 ? 1 : -1);
      }
    };
    return vote(easy.d, partner.d, !0, 0.3), vote(easy.s, partner.s, !1, 0.05 * Math.max(easy.s ?? 0, partner.s ?? 0)), vote(easy.r, partner.r, !1, 0.02), easy.lapses !== partner.lapses && (v += easy.lapses > partner.lapses ? 1 : -1), v > 0 ? "easy" : "partner";
  }
  var learnOf = (p) => p.kind ? p.word ?? "" : p.learn || p.words.split("\u3001").at(-1) || "";
  function settles(p, word) {
    if (!word) return !1;
    if (p.kind || p.learn) return word === learnOf(p);
    let parts = p.words.split("\u3001");
    return parts.includes(word) || parts.every((w) => word.includes(w));
  }
  var restOf = (p) => p.nids.slice(0, 1);
  function pairPrompt(a, b, why = "", learn = b) {
    let other = learn === a ? b : a;
    return `=== TWO WORDS, ONE CARD ===
${other} is easy for him now; ${learn} is the harder of the two for him. This card teaches ${learn}, with ${other} beside it, the way they meet in real life${why ? ` (${why})` : ""}. word: ${learn} (exactly this, only this word). meaning: ${learn}'s meaning only (short). ex: exactly two, and EACH one uses BOTH ${learn} and ${other}, naturally, as a Taiwanese person would say it: one sentence, or a short exchange on one line that starts A\uFF1A with nothing before it (A\uFF1A\u2026 B\uFF1A\u2026 | A: \u2026 B: \u2026). Nothing forced: if a sentence needs a stretch to hold both, write a different one. Taiwan usage, Traditional characters, words he knows apart from these two; **bold** ${learn} each time (not ${other}). know: 1 or 2 points on how the two go together (the collocation, the situation, the contrast). One char: line per distinct character of ${learn}, no how: lines, no second: line.`;
  }

  // site/src/cbp/review/main.ts
  var $ = (s, el = document) => el.querySelector(s), esc2 = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), TOUCH = matchMedia("(hover: none)").matches, TAB = document.createElement("button");
  TAB.type = "button";
  TAB.setAttribute("role", "tab");
  TAB.id = "tab-reviews";
  TAB.setAttribute("aria-controls", "view-reviews");
  TAB.setAttribute("aria-selected", "false");
  TAB.tabIndex = -1;
  TAB.innerHTML = 'Reviews<i class="dot gold" id="dot-reviews" hidden></i>';
  document.getElementById("tab-today").after(TAB);
  var VIEW_EL = document.createElement("section");
  VIEW_EL.className = "view";
  VIEW_EL.id = "view-reviews";
  VIEW_EL.setAttribute("role", "tabpanel");
  VIEW_EL.setAttribute("aria-labelledby", "tab-reviews");
  VIEW_EL.hidden = !0;
  document.getElementById("view-today").after(VIEW_EL);
  VIEWS.splice(VIEWS.indexOf("today") + 1, 0, "reviews");
  VIEW_EL.innerHTML = `<div class="rx">
  <header class="rx-top rx-opt">
    <nav class="rx-seg" aria-label="Reviews"><button type="button" data-v="review">Review</button><button type="button" data-v="browse">Browse</button></nav>
  </header>
  <div class="rx-body"></div>
</div>`;
  var app = $(".rx-body", VIEW_EL);
  app.tabIndex = -1;
  var col = () => S.meta.get("col"), ck = () => clock(col().day0, col().rollover), conf = () => S.confs.get(col().conf) ?? [...S.confs.values()][0], typeOf = (n) => S.types.get(n.mid), rowOf = (c) => {
    let note = S.notes.get(c.nid);
    return note ? { card: c, note, type: typeOf(note) } : null;
  }, byNote = { ver: -1, m: /* @__PURE__ */ new Map() }, cardsOf = (nid) => {
    if (byNote.ver !== S.ver) {
      let m = /* @__PURE__ */ new Map();
      for (let c of S.cards.values()) {
        let l = m.get(c.nid);
        l ? l.push(c) : m.set(c.nid, [c]);
      }
      for (let l of m.values()) l.sort((a, b) => a.ord - b.ord);
      byNote = { ver: S.ver, m };
    }
    return (byNote.m.get(nid) ?? []).slice();
  }, live = () => [...S.cards.values()].filter((c) => S.notes.has(c.nid)), studyable = () => showable(live(), (id) => S.notes.get(id), typeOf), wordOfNote = (n) => wordOf(typeOf(n), n) || sortText(typeOf(n), n) || strip(n.flds.find((f) => strip(f)) ?? ""), wordOfCard = (c) => {
    let n = S.notes.get(c.nid);
    return n ? wordOfNote(n) : "";
  }, dueText = (c, k = ck()) => {
    if (c.queue === -1) return "Suspended";
    if (c.type === 0) return "New";
    if (c.queue === 1) return new Date(c.due * 1e3).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    let d = c.due - k.today;
    return d === 0 ? "Today" : d === 1 ? "Tomorrow" : d < 0 ? `${-d} days late` : new Date(Date.now() + d * 864e5).toLocaleDateString([], { month: "short", day: "numeric", ...d > 300 ? { year: "numeric" } : {} });
  }, unsuspended = (c) => c.type === 0 ? 0 : c.type === 2 ? 2 : (c.type === 3, 1);
  function today() {
    let k = ck(), fresh = 0, revs = 0, done = 0, seen = /* @__PURE__ */ new Set();
    for (let c of S.cards.values()) {
      let t = c.revs.filter((r) => k.dayOf(r[0]) === k.today && r[6] <= 3 && r[1] > 0);
      t.length && (done += t.length, seen.add(c.nid), c.revs[0] && k.dayOf(c.revs[0][0]) === k.today && c.revs[0][6] === 0 && fresh++, t.some((r) => r[6] === 1) && revs++);
    }
    return { fresh, revs, seen, done };
  }
  var MORE = { day: -1, fresh: 0, ahead: !1 }, more = () => {
    let d = ck().today;
    return MORE.day !== d && Object.assign(MORE, { day: d, fresh: 0, ahead: !1 }), MORE;
  };
  function todayQueue() {
    let k = ck(), t = today();
    return { k, t, q: queue(studyable(), conf(), k, new Set(t.seen), Math.max(0, t.fresh - more().fresh), t.revs) };
  }
  function ahead() {
    let k = ck(), seen = today().seen;
    return studyable().filter((c) => (c.queue === 2 || c.queue === 3) && c.due > k.today && !seen.has(c.nid)).sort((a, b) => a.due - b.due || a.id - b.id)[0] ?? null;
  }
  var toastEl = null, toastT;
  function toast(msg, undoable = !1) {
    hideToast(!0), toastEl?.remove();
    let el = toastEl = document.createElement("div");
    el.className = "toast", el.setAttribute("role", "status"), el.innerHTML = `<span>${msg}</span>${undoable ? '<button type="button">Undo</button>' : ""}`, undoable && (el.querySelector("button").onclick = () => (dropToast(), undo())), document.body.append(el), clearTimeout(toastT), toastT = setTimeout(dropToast, 5e3);
  }
  function dropToast() {
    let el = toastEl;
    toastEl = null, el && (el.classList.add("out"), setTimeout(() => el.remove(), 220));
  }
  var H = { undo: [], redo: [] }, clone = (x) => x == null ? x : JSON.parse(JSON.stringify(x));
  async function change(name, rows, card) {
    let cur = (k, id) => k === "card" ? S.cards.get(+id) : k === "note" ? S.notes.get(+id) : k === "conf" ? S.confs.get(+id) : k === "notetype" ? S.types.get(+id) : S.meta.get(String(id)), step = { name, card, rows: rows.map(([k, id, after]) => [k, id, clone(cur(k, id) ?? null), clone(after)]) };
    H.undo.push(step), H.undo.length > 200 && H.undo.shift(), H.redo = [], await apply2(step, "after");
  }
  async function apply2(step, side) {
    await putMany(
      step.rows.map(([k, id, before, after]) => {
        let data = clone(side === "after" ? after : before);
        return [k, id, data, k === "card" ? drops(side, before, after) : void 0];
      })
    );
  }
  async function undo() {
    let s = H.undo.pop();
    s && (await apply2(s, "before"), H.redo.push(s), sfx("unstamp"), afterHistory(s, !0));
  }
  async function redo() {
    let s = H.redo.pop();
    s && (await apply2(s, "after"), H.undo.push(s), sfx("tap"), afterHistory(s, !1));
  }
  function afterHistory(s, undone) {
    toast(`${undone ? "Undone" : "Redone"}: ${esc2(s.name)}`), view === "review" ? (undone && s.card && S.cards.has(s.card) ? (RV.cur = S.cards.get(s.card), RV.shown = !1, RV.py = RUBY.shown(), RV.t0 = Date.now(), RV.panel = "") : RV.cur = null, showReview()) : paint();
  }
  function playAll(root) {
    if (!root) return;
    let list = [...root.querySelectorAll("[data-sound]")].map((b) => b.dataset.sound);
    list.length && SOUND.play(list);
  }
  var autoplayed = "", drawnSide = "", cardCss = (t) => t.css.replace(/@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;/gi, ""), XICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>', OVER = `:host{display:block}.card{background:transparent!important;min-height:100%;box-sizing:border-box}hr{border:0;border-top:1px solid #E4E6EC;margin:22px 0}
a.hint,.snd-btn,.hint-body{display:none!important}.audio:not(:has(:not(.snd-btn))){display:none}
img[hidden]{display:none!important}
img{max-width:100%!important;max-height:min(var(--pic-h,400px),38vh,400px)!important;width:auto!important;height:auto!important;object-fit:contain!important}
.cbp-pics{display:flex!important;justify-content:center;align-items:center;gap:10px;margin-inline:auto;max-width:100%}
.cbp-pics>img{flex:0 1 auto;min-width:0;margin:0!important;max-width:calc((100% - (var(--n) - 1) * 10px) / var(--n))!important;max-height:min(var(--pic-h,320px),30vh,320px)!important}`;
  function sideBySide(root) {
    let blank2 = (n) => n.nodeType === 3 && !(n.textContent ?? "").trim(), done = /* @__PURE__ */ new Set();
    for (let img of root.querySelectorAll("img")) {
      if (done.has(img) || img.parentElement?.classList.contains("cbp-pics")) continue;
      let run = [img];
      for (let n = img.nextSibling; n; n = n.nextSibling)
        if (!blank2(n))
          if (n instanceof Element && n.tagName === "IMG") run.push(n);
          else break;
      if (run.forEach((x) => done.add(x)), run.length < 2) continue;
      let box = document.createElement("span");
      box.className = "cbp-pics", box.style.setProperty("--n", String(run.length)), img.before(box);
      for (let x of run) {
        for (; x.previousSibling && x.previousSibling !== box && blank2(x.previousSibling); ) x.previousSibling.remove();
        box.append(x);
      }
    }
  }
  function draw(host, r, side) {
    let t = r.type, tmpl = t.templates.find((x) => x.ord === r.card.ord) ?? t.templates[0], ctx = { note: r.note, type: t, card: r.card, deck: S.decks.get(r.card.did)?.name }, q = render(tmpl.qfmt, ctx), html = side === "q" ? q : render(tmpl.afmt, ctx, q), root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${cardCss(t)}${OVER}${RUBY.CSS}</style><div class="card card${r.card.ord + 1}">${html}</div>`, sideBySide(root), host.closest(".rw-card") && fitCard(host, root);
    let gone = (i) => {
      i.hidden = !0;
      let box = i.parentElement;
      box?.classList.contains("cbp-pics") && box.style.setProperty("--n", String(box.querySelectorAll("img:not([hidden])").length || 1)), refit(host);
    };
    return root.querySelectorAll("img").forEach((i) => i.complete && !i.naturalWidth ? gone(i) : i.addEventListener("error", () => gone(i), { once: !0 })), root;
  }
  var PIC_MIN = 120;
  function fitCard(host, root) {
    let fit = () => {
      if (!host.isConnected) return;
      host.style.removeProperty("--pic-h");
      let card = root.querySelector(".card"), rows = [...root.querySelectorAll(".cbp-pics, img")].filter((e) => e.tagName !== "IMG" || !e.parentElement?.classList.contains("cbp-pics"));
      if (!card || !rows.length) return;
      let foot = parseFloat(getComputedStyle(VIEW_EL).getPropertyValue("--rw-foot")) || 150, room = innerHeight - (host.getBoundingClientRect().top + scrollY) - foot - 8, sum = (l) => l.reduce((a, b) => a + b, 0);
      for (let pass = 0; pass < 2; pass++) {
        let h = card.getBoundingClientRect().height;
        if (h <= room) return;
        let hs = rows.map((r) => r.getBoundingClientRect().height), budget = room - (h - sum(hs)), short = hs.filter((x) => x < budget / rows.length), cap = short.length < rows.length ? (budget - sum(short)) / (rows.length - short.length) : budget / rows.length, now = parseFloat(host.style.getPropertyValue("--pic-h")) || 1 / 0, next = Math.max(PIC_MIN, Math.floor(cap));
        if (next >= now) return;
        host.style.setProperty("--pic-h", `${next}px`);
      }
    };
    requestAnimationFrame(fit), root.querySelectorAll("img").forEach((i) => i.complete || i.addEventListener("load", fit, { once: !0 })), host._fit = fit;
  }
  var refit = (h) => h?._fit?.();
  addEventListener("resize", () => document.querySelectorAll(".rw-card .host").forEach(refit));
  var view = "review";
  function go(v) {
    stopEnd(), view === "browse" && v !== "browse" && closeSide(), view = v, VIEW_EL.querySelectorAll("[data-v]").forEach((b) => b.setAttribute("aria-current", String(b.dataset.v === v))), app.className = "rx-body v-" + v, $(".rx", VIEW_EL).dataset.rx = v, paint(), v === "review" && VIEW === "reviews" && takeKeys();
    try {
      sessionStorage.setItem("cbp-rx", v);
    } catch {
    }
    BUS.emit("place");
  }
  Object.assign(window, { RX_go: (v) => v !== view && go(v) });
  function paint() {
    ready && (view === "review" ? showReview() : view === "browse" ? showBrowse() : showDesigns());
  }
  VIEW_EL.querySelectorAll("[data-v]").forEach(
    (b) => b.onclick = () => {
      let v = b.dataset.v;
      if (sfx("tap"), v === "browse" && view === "browse") return resetBrowse();
      go(v);
    }
  );
  var sitting = !1, RV = { cur: null, shown: !1, py: !1, t0: 0, sinceNew: 0, panel: "", deeperFor: 0, flags: !1 };
  function pick() {
    let { k, q } = todayQueue(), now = q.learn.filter((c) => c.due * 1e3 <= k.now);
    if (now.length) return now[0];
    let { review, fresh } = q;
    return fresh.length && (!review.length || RV.sinceNew >= Math.max(1, Math.floor(review.length / fresh.length))) ? fresh[0] : review.length ? review[0] : q.learn[0] ?? (more().ahead ? ahead() : null);
  }
  var left = () => {
    let { q } = todayQueue();
    return q.fresh.length + q.learn.length + q.review.length;
  }, endT, stopEnd = () => clearTimeout(endT);
  function showReview() {
    if (stopEnd(), RV.panel === "deeper") return showDeeper();
    let back = RV.cur && S.cards.get(RV.cur.id);
    RV.cur && back && back !== RV.cur && back.queue >= 0 && back.reps === RV.cur.reps && back.due === RV.cur.due && (RV.cur = back), (!RV.cur || !S.cards.has(RV.cur.id) || RV.cur !== S.cards.get(RV.cur.id) || RV.cur.queue < 0) && (RV.cur = pick(), RV.shown = !1, RV.py = RUBY.shown(), RV.t0 = Date.now());
    let c = RV.cur, t = today(), n = c ? Math.max(1, left()) : 0, prog = `<div class="rx-prog" aria-hidden="true"><i style="width:${n ? Math.round(t.done / (t.done + n) * 100) : 100}%"></i></div>`;
    if (paintDot(), !c) {
      let nextLearn = live().filter((x) => x.queue === 1).sort((a, b) => a.due - b.due)[0], anyNew = live().some((x) => x.queue === 0), land = acted;
      app.innerHTML = `${prog}<section class="rw rw-end"><div class="rw-seal"><i class="paper-stamp${land ? " fresh" : ""}" aria-hidden="true"></i><p class="rw-done">\u4ECA\u5929\u8907\u7FD2\u5B8C\u4E86</p></div>
      ${nextLearn ? `<p class="rw-later">One more at ${new Date(nextLearn.due * 1e3).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p>` : ""}
      <div class="rw-again">${anyNew ? '<button type="button" class="btn-q" data-more="new">Ten more new</button>' : ""}${ahead() ? '<button type="button" class="btn-q" data-more="ahead">Review ahead</button>' : ""}</div>${triageHtml()}</section>`, bindTriage(app, () => showReview()), askPartners(), app.querySelectorAll("[data-more]").forEach(
        (b) => b.onclick = () => {
          let m = more();
          b.dataset.more === "new" ? m.fresh += 10 : m.ahead = !0, sfx("tap"), showReview();
        }
      ), doneToday(), land && setTimeout(() => sfx("stamp-known"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 230);
      let at = nextLearn && Math.min(nextLearn.due * 1e3, ck().dayEnd);
      at && (endT = setTimeout(() => VIEW === "reviews" && view === "review" && RV.panel !== "deeper" && !RV.cur && showReview(), Math.max(1e3, at - Date.now() + 500)));
      return;
    }
    let r = rowOf(c), flag = c.flags & 7;
    app.innerHTML = `${prog}<section class="rw${flag ? " fl" + flag : ""}">
    <div class="rw-card"><div class="host${RV.py ? " py" : ""}"></div></div>
    <div class="rw-foot">
    <div class="rw-more rx-opt">
      <span class="rw-rare"><button type="button" class="btn-q" data-a="edit">Edit</button><button type="button" class="btn-q rw-flagb" data-a="flag" aria-haspopup="dialog" aria-expanded="${RV.flags}">Flag</button><button type="button" class="btn-q" data-a="suspend">Suspend</button></span>
      <span class="rw-often"><button type="button" class="btn-q rw-snd" data-a="play" aria-label="Play" hidden>${SPEAKER}</button>${TOUCH ? `<button type="button" class="btn-q rw-py" data-a="py" aria-pressed="${RV.py}">Pinyin</button>` : ""}</span>
    </div>
    <div class="rw-bar">${RV.shown ? `<div class="rw-g">${["Again", "Hard", "Good", "Easy"].map((x, i) => `<button type="button" class="rw-a rw-a${i + 1}" data-g="${i + 1}">${x}</button>`).join("")}</div>` : '<button type="button" class="rw-show" data-a="show">Show answer</button>'}</div>
    ${RV.flags ? flagPicker(c) : ""}</div>
  </section>`, watchFoot();
    let host = $(".host", app), root = draw(host, r, RV.shown ? "a" : "q"), loud = !!root.querySelector("[data-sound]");
    $(".rw-snd", app).hidden = !loud, host.classList.toggle("loud", loud), loud && (host.onclick = (e) => !e.composedPath().some((x) => x instanceof HTMLElement && x.matches("a,button,input,[contenteditable]")) && !String(getSelection() ?? "") && playAll(root));
    let side = `${c.id}:${RV.shown ? "a" : "q"}`;
    side !== drawnSide && (drawnSide = side, scrollY && scrollTo({ top: 0 })), side !== autoplayed && (autoplayed = side, SOUND.autoplay() && playAll(root)), RV.py && RUBY.set(root.querySelector(".card"), !0).then(() => refit(host)), sitting || (sitting = !0, BUS.emit("reviews:start")), bindReview();
  }
  var footRO = typeof ResizeObserver == "function" ? new ResizeObserver((es) => es.forEach((e) => e.target.isConnected && VIEW_EL.style.setProperty("--rw-foot", `${Math.ceil(e.target.offsetHeight)}px`))) : null;
  function watchFoot() {
    footRO?.disconnect();
    let f = $(".rw-foot", app);
    f && (VIEW_EL.style.setProperty("--rw-foot", `${Math.ceil(f.offsetHeight)}px`), footRO?.observe(f));
  }
  function takeKeys() {
    let a = document.activeElement;
    a && a !== document.body && a.matches('button, a, [role="tab"], [role="button"]') && !a.matches(":focus-visible") && a.blur(), (!document.activeElement || document.activeElement === document.body) && app.focus({ preventScroll: !0 });
  }
  function bindReview() {
    app.querySelectorAll("[data-a]").forEach((b) => b.onclick = () => act(b.dataset.a)), app.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => grade(Number(b.dataset.g))), app.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => flagIt(Number(b.dataset.f)));
  }
  var acted = !1, doneDay = "";
  function doneToday() {
    if (!acted) return;
    acted = !1;
    let d = String(ck().today);
    try {
      localStorage.getItem("rv-done") === d ? doneDay = d : localStorage.setItem("rv-done", d);
    } catch {
    }
    doneDay !== d && (doneDay = d, BUS.emit("reviews:done"));
  }
  BUS.on("reviews:done", () => {
    let el = VIEW === "reviews" ? app.querySelector(".rw-seal .paper-stamp") : null;
    el && setTimeout(() => {
      if (!el.isConnected) return;
      let b = el.getBoundingClientRect();
      try {
        FUN?.celebrate("test", { x: b.left + b.width / 2, y: b.top + b.height / 2 });
      } catch {
      }
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 230);
  });
  var SPEAKER = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.2 6.2a8.2 8.2 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>', grading = !1;
  async function grade(g) {
    let c = RV.cur;
    if (!c || !RV.shown || grading) return;
    let now = S.cards.get(c.id);
    if (!now || !sameReviews(c, now))
      return RV.cur = null, showReview();
    let r = rowOf(c);
    grading = !0, RV.cur = null;
    let a = answer(c, g, conf(), ck(), Date.now() - RV.t0), rows = [["card", c.id, a.card]];
    a.leech && !r.note.tags.includes("leech") && rows.push(["note", r.note.id, { ...r.note, tags: [...r.note.tags, "leech"] }]);
    try {
      await change(["Again", "Hard", "Good", "Easy"][g - 1], rows, c.id);
    } finally {
      grading = !1;
    }
    acted = !0, BUS.emit("reviews:card", { grade: g, card: c.id, word: wordOfNote(r.note), left: left() }), RV.sinceNew = c.type === 0 ? 0 : RV.sinceNew + 1, RV.cur = null, RV.flags = !1, g === 1 && missed3(a.card) && (RV.panel = "deeper", RV.deeperFor = a.card.id), showReview();
  }
  async function act(a) {
    let c = RV.cur;
    if (a === "show")
      return !c || RV.shown ? void 0 : (RV.shown = !0, showReview());
    if (c) {
      if (a === "py") {
        RV.py = !RV.py, sfx("tap"), $(".rw-py", app)?.setAttribute("aria-pressed", String(RV.py));
        let host = $(".host", app);
        return void RUBY.set(host?.shadowRoot?.querySelector(".card"), RV.py).then(() => refit(host));
      }
      if (a === "play") return playAll($(".host", app)?.shadowRoot);
      if (a === "edit") return editDialog(S.notes.get(c.nid));
      if (a === "flag")
        return RV.flags = !RV.flags, paintFlags();
      a === "suspend" && (await change("Suspend", [["card", c.id, { ...c, queue: -1 }]], c.id), sfx("drop"), acted = !0, RV.cur = null, showReview(), toast(`Suspended <span class="zh">${esc2(wordOfCard(c))}</span>`, !0));
    }
  }
  var FLAG_NAME = { 1: "Red", 3: "Green" };
  function flagPicker(c) {
    let f = c.flags & 7;
    return `<div class="rw-flags" role="dialog" aria-label="Flag">
    <button type="button" class="fl-b fl-r${f === 1 ? " on" : ""}" data-f="1"><i></i>Red<kbd>R</kbd></button>
    <button type="button" class="fl-b fl-g${f === 3 ? " on" : ""}" data-f="3"><i></i>Green<kbd>G</kbd></button>
    ${f ? '<button type="button" class="fl-b fl-0" data-f="0"><i></i>None<kbd>N</kbd></button>' : ""}
  </div>`;
  }
  function paintFlags() {
    let foot = $(".rw-foot", app), c = RV.cur;
    if (!foot || !c) return showReview();
    foot.querySelector(".rw-flags")?.remove(), $(".rw-flagb", app)?.setAttribute("aria-expanded", String(RV.flags)), RV.flags && (foot.insertAdjacentHTML("beforeend", flagPicker(c)), foot.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => flagIt(Number(b.dataset.f))));
  }
  async function flagIt(f, cards) {
    let list = cards ?? (RV.cur ? [RV.cur] : []);
    if (!list.length) return;
    let to = list.every((c) => (c.flags & 7) === f) ? 0 : f;
    await change(to ? `${FLAG_NAME[to]} flag` : "Flag off", list.map((c) => ["card", c.id, { ...c, flags: c.flags & -8 | to }])), sfx(to ? "stamp" : "unstamp"), RV.flags = !1, !cards && RV.cur && (RV.cur = S.cards.get(RV.cur.id)), view === "review" ? showReview() : paintBrowse(), to && !cards && toast(`${to === 1 ? "Too hard" : "Too easy"}: <span class="zh">${esc2(wordOfCard(list[0]))}</span>`, !0);
  }
  var deeperTimer;
  function showDeeper() {
    let c = S.cards.get(RV.deeperFor), r = c && rowOf(c);
    if (!r) return RV.panel = "", showReview();
    let word = wordOfNote(r.note);
    app.innerHTML = `<section class="deeper"><p class="dw zh">${esc2(word)}</p><p class="dsub">Missed three times in a row.</p>
    <div class="dact"><button type="button" class="btn" data-d="go">Five minutes on it</button><button type="button" class="btn-q" data-d="del">Delete it</button><button type="button" class="btn-q" data-d="skip">Not now</button></div>
    <div class="dbody" hidden><div class="dtimer" aria-live="off"></div><div class="dtext"></div>
    <div contenteditable="true" class="dnote" role="textbox" aria-multiline="true" aria-label="Your note, added to Notes" data-ph="Your note, added to Notes"></div>
    <button type="button" class="btn" data-d="done">Back to reviews</button></div></section>`;
    let body = $(".dbody", app);
    app.querySelectorAll("[data-d]").forEach(
      (b) => b.onclick = async () => {
        let d = b.dataset.d;
        if (d === "skip") return endDeeper();
        if (d === "del") {
          acted = !0, await deleteNote(r.note.id), endDeeper();
          return;
        }
        if (d === "done") {
          let mine = $(".dnote", app).innerHTML.trim(), i = fieldIndex(r.type, "Notes");
          if (strip(mine) && i >= 0) {
            let flds = [...r.note.flds];
            flds[i] = flds[i] ? `${flds[i]}<br>${mine}` : mine, await change("Note added", [["note", r.note.id, { ...r.note, flds }]]);
          }
          return await keep(r.note.id, !0), endDeeper();
        }
        $(".dact", app).hidden = !0, body.hidden = !1;
        let end = Date.now() + 5 * 6e4, tick = () => {
          let l = Math.max(0, end - Date.now()), el = $(".dtimer", app);
          el && (el.textContent = `${Math.floor(l / 6e4)}:${String(Math.floor(l % 6e4 / 1e3)).padStart(2, "0")}`), (!l || !el) && clearInterval(deeperTimer);
        };
        tick(), deeperTimer = setInterval(tick, 1e3);
        let text = $(".dtext", app);
        if (text.textContent = navigator.onLine ? "\u2026" : "Needs signal. Use the five minutes with your own notes.", !!navigator.onLine)
          try {
            let i = (n) => fieldIndex(r.type, n), out = await api("anki/deeper", { word, sentence: strip(r.note.flds[i("Chinese")] ?? ""), notes: strip(r.note.flds[i("Notes")] ?? ""), near: nearWords(r.note).slice(0, 30), model: `claude-${LAB.get("deeper-model")}-5-5` });
            text.innerHTML = esc2(out.text).replace(/\n/g, "<br>");
          } catch (e) {
            text.textContent = e.message;
          }
      }
    );
  }
  function endDeeper() {
    clearInterval(deeperTimer), RV.panel = "", showReview();
  }
  var HAN3 = /\p{Script=Han}/u;
  function nearNotes(note) {
    let w = wordOfNote(note), chars2 = new Set([...w].filter((x) => HAN3.test(x))), out = /* @__PURE__ */ new Map();
    for (let n of S.notes.values()) {
      if (n.id === note.id) continue;
      let o = wordOfNote(n);
      o && o !== w && !out.has(o) && [...o].some((x) => chars2.has(x)) && out.set(o, n);
    }
    return [...out.values()];
  }
  var nearWords = (note) => nearNotes(note).map((n) => wordOfNote(n)), mergeNo = () => new Set(S.meta.get("mergeNo")?.pairs ?? []), pairKey = (a, b) => [a, b].sort().join("-"), pairs = () => S.meta.get("combine")?.list ?? [], strengthOf = (nid) => strength(items().filter((i) => i.note.id === nid));
  async function combine(x, y, why = "") {
    let [a, b] = [S.notes.get(x), S.notes.get(y)];
    if (!a || !b) return;
    let words2 = `${wordOfNote(a)}\u3001${wordOfNote(b)}`, learn = harder(strengthOf(x), strengthOf(y)) === "easy" ? wordOfNote(a) : wordOfNote(b);
    await put("meta", "combine", { list: [...pairs().filter((p) => p.words !== words2), { words: words2, nids: [x, y], at: Date.now(), learn, ...why ? { why } : {} }] });
    try {
      openCard(words2, "any");
    } catch {
    }
  }
  var settling = !1, loudTill = 0;
  async function settlePairs() {
    let loud = Date.now() < loudTill, list = pairs();
    if (!(!ready || settling || !list.length)) {
      settling = !0;
      try {
        let wait = [];
        for (let p of list) {
          let made = [...S.notes.values()].find((n) => n.id > p.at - 6e4 && !p.nids.includes(n.id) && settles(p, wordOfNote(n))), doc = typeof CD < "u" && typeof cardId == "function" ? CD.docs[cardId(p.words)] : void 0;
          if (made) {
            let rest = restOf(p), easy = rest.map((id) => S.notes.get(id)).filter(Boolean).map((n) => wordOfNote(n)).join("\u3001"), old = rest.flatMap(cardsOf).filter((c) => c.queue >= 0 || c.flags & 7);
            old.length && (await change(p.kind ? "Rewrite" : "Combine", old.map((c) => ["card", c.id, { ...c, queue: -1, flags: c.flags & -8 }])), (loud || VIEW === "reviews") && later(() => toast(`<span class="zh">${esc2(easy || p.word || "")}</span>: old cards suspended`, !0))), await keep(rest, !1);
          } else !doc?.dropped && Date.now() - p.at < 14 * 864e5 && wait.push(p);
        }
        wait.length !== list.length && await put("meta", "combine", { list: wait });
      } finally {
        settling = !1;
      }
    }
  }
  function later(f, tries = 12) {
    if (tries > 0 && typeof TOAST < "u" && TOAST) return void setTimeout(() => later(f, tries - 1), 500);
    f();
  }
  async function added(key) {
    !key.includes("\u3001") && !key.endsWith(" \u21BB") || (ready || await start(), pairs().some((p) => p.words === key) && (loudTill = Date.now() + 2e4, await sync(), await settlePairs()));
  }
  Object.assign(window, { CBP_learn: (key) => {
    let p = pairs().find((x) => x.words === key);
    return p ? learnOf(p) : "";
  }, CBP_added: (key) => void added(key).catch((e) => console.error(e)) });
  if (typeof cardPrompt == "function") {
    let base = cardPrompt;
    cardPrompt = (kit, word) => {
      let p = pairs().find((x) => x.words === word);
      if (!p) return base(kit, word);
      if (p.kind) return [...base(kit, word), { type: "text", text: remakePrompt(p) }];
      let [a, b] = p.words.split("\u3001");
      return [...base(kit, word), { type: "text", text: pairPrompt(a, b, p.why, learnOf(p)) }];
    };
  }
  var TH = () => conf().leechThreshold ?? 8, seenMap = () => S.meta.get("triage")?.seen ?? {}, onTheWay = () => new Set(pairs().flatMap((p) => p.nids)), tagsOf = (nid) => S.notes.get(nid)?.tags;
  function flaggedList() {
    return triage(live(), tagsOf, TH(), seenMap(), onTheWay());
  }
  async function keep(nids, unflag) {
    let ids2 = Array.isArray(nids) ? nids : [nids], flagged = ids2.flatMap(cardsOf).filter((c) => c.flags & 7);
    flagged.length && unflag && await change("Leave it", flagged.map((c) => ["card", c.id, { ...c, flags: c.flags & -8 }]));
    let seen = { ...seenMap() };
    for (let id of ids2) seen[id] = Date.now();
    await put("meta", "triage", { seen });
  }
  var kept = () => S.meta.get("partners")?.by ?? {};
  function cands(list) {
    let easy = new Set(list.filter((x) => x.ease === "easy").map((x) => x.nid)), out = [];
    for (let n of S.notes.values()) {
      let cs = cardsOf(n.id).filter((c) => c.queue >= 0);
      cs.length && out.push({ nid: n.id, word: wordOfNote(n), easy: easy.has(n.id) ? 3 : cs.some(right3) ? 2 : cs.every((c) => c.type === 2 && c.ivl >= 21) ? 1 : 0 });
    }
    return out;
  }
  function partners(f, list, n = 5) {
    let note = S.notes.get(f.nid);
    if (!note) return [];
    let w = wordOfNote(note), no = mergeNo(), skip = new Set(onTheWay()), cs = cands(list);
    for (let c of cs) (no.has(pairKey(note.id, c.nid)) || c.word === w) && skip.add(c.nid);
    return rank(w, kept()[w]?.list, cs, skip, n);
  }
  var asking = !1, askedAt = 0;
  async function askPartners() {
    if (!ready || asking || !navigator.onLine || Date.now() - askedAt < 10 * 6e4) return;
    let list = flaggedList(), want = missing(list.filter((f) => f.ease === "easy").map((f) => wordOfNote(S.notes.get(f.nid))).filter(Boolean), kept());
    if (want.length) {
      asking = !0, askedAt = Date.now();
      try {
        let pool = [...new Set(cands(list).map((c) => c.word).filter(Boolean))], r = await api("anki/partners", { targets: want, pool }), by = { ...kept() }, at = Date.now();
        for (let [w, l] of Object.entries(r.partners ?? {})) by[w] = { at, list: l };
        await put("meta", "partners", { by }), askedAt = 0, VIEW === "reviews" && !document.querySelector(".cb-pick") && (view === "review" && !RV.cur ? showReview() : view === "browse" && reopen());
      } catch (e) {
        console.error(e);
      } finally {
        asking = !1;
      }
    }
  }
  var CHEV = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function quickActs(f, list) {
    let b = (q, text, main = !1) => `<button type="button" class="btn-q${main ? " tg-go" : ""}" data-q="${q}">${text}</button>`, h;
    if (f.ease === "hard") h = b("rewrite", "Simpler card", !0) + b("deeper", "Go deeper");
    else {
      let p = partners(f, list, 1)[0], more2 = `<button type="button" class="btn-q tg-more-p" data-q="pick" aria-label="Other partners" aria-haspopup="dialog">${CHEV}</button>`;
      h = p ? `<span class="tg-split">${b(`pair:${p.nid}`, `Combine with <span class="zh">${esc2(p.word)}</span>`, !0)}${more2}</span>${b("harder", "Harder card")}${b("retire", "Retire")}` : `${b("pick", "Combine with\u2026", !0)}${b("harder", "Harder card")}${b("retire", "Retire")}`;
    }
    return `<span class="tg-a" data-t="${f.nid}">${h}${b("keep", "Leave it")}</span>`;
  }
  var LIST_N = 4;
  function triageHtml() {
    let list = flaggedList(), part = (e, name) => {
      let l = list.filter((f) => f.ease === e);
      return l.length ? `<div class="tg"><p class="side-h tg-h">${name}<span class="tg-n">${l.length}</span></p>${l.slice(0, LIST_N).map((f) => `<div class="tg-r"><button type="button" class="tg-w zh" data-open="${f.nid}">${esc2(wordOfNote(S.notes.get(f.nid)))}</button>${quickActs(f, list)}</div>`).join("")}${l.length > LIST_N ? `<button type="button" class="btn-q tg-more" data-all="${e}">All ${l.length}</button>` : ""}</div>` : "";
    }, h = part("hard", "Too hard") + part("easy", "Too easy");
    return h ? `<div class="tgs">${h}</div>` : "";
  }
  function bindTriage(root, after) {
    root.querySelectorAll("[data-q]").forEach(
      (b) => b.onclick = async () => {
        let nid = Number(b.closest("[data-t]").dataset.t), f = flaggedList().find((x) => x.nid === nid);
        if (!f) return after();
        if (b.dataset.q === "pick") return pickPartner(b, f, after);
        await quickAct(f, b.dataset.q) !== !1 && after();
      }
    ), root.querySelectorAll("[data-all]").forEach(
      (b) => b.onclick = () => {
        sfx("tap"), BR.f = blank(), BR.f.ease = [b.dataset.all], BR.sel = /* @__PURE__ */ new Set(), saveBR(), go("browse");
      }
    ), root.querySelectorAll("[data-open]").forEach(
      (b) => b.onclick = () => {
        let nid = Number(b.dataset.open), c = cardsOf(nid)[0];
        c && (sfx("tap"), BR.f = blank(), BR.f.q = wordOfNote(S.notes.get(nid)), BR.sel = /* @__PURE__ */ new Set([results().find((x) => x.note.id === nid)?.card.id ?? c.id]), BR.pick = (flaggedList().find((x) => x.nid === nid)?.cards[0] ?? c).id, go("browse"));
      }
    );
  }
  async function quickAct(f, q) {
    let w = wordOfNote(S.notes.get(f.nid));
    if (q === "keep") {
      await keep(f.nid, !0), sfx("unstamp");
      return;
    }
    if (q === "retire") {
      let cs = f.cards.map((c) => S.cards.get(c.id)).filter(Boolean);
      await change(`Retire ${w}`, cs.map((c) => ["card", c.id, { ...c, queue: -1, flags: c.flags & -8 }])), sfx("drop"), acted = !0, toast(`Retired <span class="zh">${esc2(w)}</span>`, !0);
      return;
    }
    if (q === "deeper")
      return RV.panel = "deeper", RV.deeperFor = f.cards[0].id, sfx("tap"), view !== "review" ? go("review") : showReview(), !1;
    if (q === "rewrite" || q === "harder")
      return await remake(f.nid, q === "rewrite" ? "hard" : "easy"), !1;
    if (q.startsWith("pair:")) {
      let id = Number(q.slice(5));
      return await combine(f.nid, id, partners(f, flaggedList(), 50).find((p) => p.nid === id)?.why), !1;
    }
  }
  function pickPartner(btn, f, after) {
    if (PICK?.btn === btn) return void closePick();
    closePick();
    let me = S.notes.get(f.nid);
    if (!me) return;
    let w = wordOfNote(me), best = partners(f, flaggedList(), 6), way = onTheWay(), pop = document.createElement("div");
    pop.className = "cb-pick", pop.setAttribute("role", "dialog"), pop.setAttribute("aria-label", `Combine ${w} with`), pop.innerHTML = `<label class="br-s cb-s">${SEARCH}<input type="search" placeholder="Any word" aria-label="Any word" spellcheck="false" autocomplete="off" enterkeyhint="go" lang="zh-Hant"></label><div class="cb-l"></div>`;
    let l = $(".cb-l", pop), inp = $("input", pop), row = (nid, word, why) => `<button type="button" class="cb-r" data-n="${nid}" data-why="${esc2(why)}"><span class="zh">${esc2(word)}</span>${why ? `<span class="cb-why">${esc2(why)}</span>` : ""}</button>`, paintL = () => {
      let q = inp.value.trim();
      if (!q) return void (l.innerHTML = best.map((p) => row(p.nid, p.word, p.why)).join(""));
      let seen = /* @__PURE__ */ new Set([w]), out = [], own = (x) => x.word.includes(q) ? 0 : 1;
      for (let x of apply(items(), { ...blank(), q }, ck()).sort((a, b) => own(a) - own(b)))
        if (!(!x.word || seen.has(x.word) || way.has(x.note.id)) && (seen.add(x.word), out.push(row(x.note.id, x.word, best.find((p) => p.word === x.word)?.why ?? "")), out.length >= 8))
          break;
      l.innerHTML = out.join("") || '<p class="cb-none">Nothing matches.</p>';
    };
    paintL(), inp.oninput = paintL, inp.onkeydown = (e) => e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && (e.preventDefault(), $(".cb-r", l)?.click()), l.onclick = async (e) => {
      let r = e.target.closest(".cb-r");
      r && (closePick(), sfx("tap"), await combine(f.nid, Number(r.dataset.n), r.dataset.why ?? ""));
    }, document.body.append(pop);
    let at = btn.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = `${Math.max(16, Math.min(innerWidth - pw - 16, at.right - pw))}px`, pop.style.top = `${at.bottom + 6 + ph > innerHeight - 8 && at.top - 6 - ph > 8 ? at.top - 6 - ph : at.bottom + 6}px`, TOUCH || inp.focus();
    let away = (e) => !pop.contains(e.target) && e.target !== btn && !btn.contains(e.target) && closePick();
    setTimeout(() => addEventListener("pointerdown", away, !0)), PICK = { el: pop, away, after, btn };
  }
  var PICK = null;
  function closePick() {
    return PICK ? (removeEventListener("pointerdown", PICK.away, !0), PICK.el.remove(), PICK = null, !0) : !1;
  }
  async function remake(nid, kind) {
    let n = S.notes.get(nid);
    if (!n) return;
    let word = wordOfNote(n), key = `${word} \u21BB`;
    await put("meta", "combine", { list: [...pairs().filter((p) => p.words !== key), { words: key, nids: [nid], at: Date.now(), kind, word }] });
    try {
      openCard(key, "any");
    } catch {
    }
  }
  function remakePrompt(p) {
    let n = S.notes.get(p.nids[0]), t = n && typeOf(n), fld = (name) => n && t ? strip(n.flds[fieldIndex(t, name)] ?? "") : "", lapses = Math.max(0, ...p.nids.flatMap(cardsOf).map((c) => c.lapses)), old = `His card now: sentence: ${fld("Chinese") || "none"}. mnemonic: ${fld("Mnemonic") || "none"}. notes: ${fld("Notes") || "none"}.`;
    return p.kind === "hard" ? `=== WRITTEN AGAIN: TOO HARD ===
His card for ${p.word} keeps slipping (${lapses} lapses). Write it again so it sticks. word: ${p.word} (exactly this). A shorter, plainer sentence made of words he knows; a fresh how: story for each character new to him, unlike the old one; if the card tests two things at once, write it for the harder one and put the other on a second: line. ${old}` : `=== WRITTEN AGAIN: TOO EASY ===
${p.word} is too easy for him now. Write a harder card for it. word: ${p.word} (exactly this). ex: sentences where it does real work the way a Taiwanese adult uses it (at work, arguing a point, telling a story), with a pattern or partner word he hasn't used yet; know: its finer points (register, collocations, the near-synonym people mix it up with). No how: lines for characters he knows. ${old}`;
  }
  var ED_ORDER = ["chinese", "word", "mnemonic", "picture", "notes"], edKey = (name) => name.toLowerCase();
  function edLabel(t, name) {
    return edKey(name) !== "chinese" ? name : /radical/i.test(t.name) ? "Character" : /phrase/i.test(t.name) ? "Phrase" : "Sentence";
  }
  function editor(host, note0, onClose) {
    let t = typeOf(note0), start2 = clone(note0), note = note0, rank2 = (name) => {
      let i = ED_ORDER.indexOf(edKey(name));
      return i < 0 ? ED_ORDER.length : i;
    }, fields = t.fields.slice().sort((a, b) => rank2(a.name) - rank2(b.name) || a.ord - b.ord), ai = t.fields.find((f) => /^audio$/i.test(f.name))?.ord ?? -1, si = t.fields.find((f) => /^chinese$/i.test(f.name))?.ord ?? fields[0]?.ord ?? 0;
    host.innerHTML = `<div class="ed rv-fields">${fields.map((f) => {
      let k = edKey(f.name), id = `ed-l-${note.id}-${f.ord}`;
      if (f.ord === ai) return `<div class="rv-f" hidden data-o="${f.ord}">${note.flds[f.ord] ?? ""}</div>`;
      let opt2 = k === "pinyin" ? " opt" : "", zh = /chinese|word|mnemonic|pinyin/.test(k) ? " zh" : "";
      return `<div class="rv-field rv-${esc2(k)}${opt2}"><span class="rv-l" id="${id}">${esc2(edLabel(t, f.name))}</span><div class="rv-f${zh}" data-o="${f.ord}" contenteditable="true" spellcheck="false" lang="${k === "notes" ? "en" : "zh-Hant"}" role="textbox" aria-multiline="true" aria-labelledby="${id}">${note.flds[f.ord] ?? ""}</div>${f.ord === si && ai >= 0 ? `<button type="button" class="rv-say" data-e="say" aria-label="Read it aloud">${SPEAKER}</button>` : ""}</div>`;
    }).join("")}
    <div class="ed-end"><button type="button" class="ed-del" data-e="del">Delete note</button></div></div>`;
    let saveT, read = () => {
      let flds = [...note.flds];
      return host.querySelectorAll(".rv-f[data-o]").forEach((f) => flds[Number(f.dataset.o)] = clean(f.innerHTML)), { ...note, flds };
    }, save = () => {
      clearTimeout(saveT), saveT = setTimeout(async () => {
        note = read(), JSON.stringify(note.flds) !== JSON.stringify(S.notes.get(note.id)?.flds) && await put("note", note.id, note);
      }, 400);
    }, fa = () => host.querySelector(`.rv-f[data-o="${ai}"]`), fs = () => host.querySelector(`.rv-f[data-o="${si}"]`), said = (f) => strip((f?.innerHTML ?? "").replace(/<br\s*\/?>|<\/div>/gi, `
`)).replace(/[ \t]+/g, " ").trim(), audioFor = said(fs()), paintSnd = () => host.querySelector(".rv-say")?.classList.toggle("on", /\[sound:[^\]]+\]/.test(fa()?.textContent ?? "") && said(fs()) === audioFor);
    EDITOR.attach(host, {
      field: ".rv-f",
      changed: () => (save(), paintSnd()),
      // only picture files are taken; any other file pastes as the browser would (its name as text)
      files: (files, f) => files.some((x) => /^image\//.test(x.type)) && (upload(files, f, save), !0),
      pasted: (f) => void keepPics(f, save)
    });
    let h = host;
    h._edAc?.abort(), h._edAc = new AbortController(), host.addEventListener("input", () => (save(), paintSnd()), { signal: h._edAc.signal }), host.querySelector('[data-e="del"]').onclick = async () => {
      clearTimeout(saveT), await deleteNote(note.id), onClose?.();
    };
    let voicing = !1, me = {
      host,
      /** V (not typing) or the button: the sentence read aloud, made now if it has none or the sentence changed (Shift+V makes it again) */
      voice: async (again) => {
        let a = fa(), s = fs(), b = host.querySelector(".rv-say");
        if (voicing || !a || !s) return;
        let text = said(s), have = /\[sound:([^\]]+)\]/.exec(a.textContent ?? "");
        if (have && !again && text === audioFor) return void SOUND.play(have[1]);
        if (!text) return toast("The sentence is empty.");
        if (!navigator.onLine) return toast("The voice needs signal.");
        voicing = !0, b?.classList.add("busy");
        try {
          let { url } = await api("voice", { text });
          a.textContent = `[sound:${url}]`, audioFor = text, save(), sfx("save"), SOUND.play(url);
        } catch (e) {
          toast(esc2(e.message || "The voice didn\u2019t come through."));
        } finally {
          voicing = !1, b?.classList.remove("busy"), paintSnd();
        }
      }
    };
    return host.querySelector('[data-e="say"]')?.addEventListener("click", () => void me.voice(!1)), paintSnd(), ED = me, async () => {
      if (ED?.host === host && (ED = null), clearTimeout(saveT), !S.notes.has(note.id)) return;
      let now = read();
      JSON.stringify(now.flds) !== JSON.stringify(start2.flds) && (await put("note", now.id, now), H.undo.push({ name: "Edit", rows: [["note", now.id, start2, clone(S.notes.get(now.id))]] }), H.redo = []);
    };
  }
  var ED = null, clean = (h) => h.replace(/^(<br>)+$/, "").replace(/\s+data-[\w-]+="[^"]*"/g, "").replace(/ class="rv-sel"/g, ""), notesOfWord = (n) => {
    let w = wordOfNote(n);
    return w ? [...S.notes.values()].filter((x) => wordOfNote(x) === w).sort((a, b) => a.id - b.id) : [n];
  }, ARROW = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${d < 0 ? "m14.5 6-6 6 6 6" : "m9.5 6 6 6-6 6"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function editDialog(note) {
    let d = document.createElement("dialog");
    d.className = "rx-dlg", d.tabIndex = -1;
    let sibs = notesOfWord(note), at = Math.max(0, sibs.findIndex((x) => x.id === note.id));
    d.innerHTML = `<div class="dlg-top">${sibs.length > 1 ? `<span class="dlg-nav"><button type="button" class="ib" data-d="-1" aria-label="Previous card">${ARROW(-1)}</button><button type="button" class="ib" data-d="1" aria-label="Next card">${ARROW(1)}</button></span>` : ""}<button type="button" class="dlg-x" aria-label="Close">${XICON}</button></div><div class="dlg-ed"></div>`, document.body.append(d);
    let done = editor($(".dlg-ed", d), note, () => d.close()), nav = () => d.querySelectorAll("[data-d]").forEach((b) => b.disabled = at + Number(b.dataset.d) < 0 || at + Number(b.dataset.d) >= sibs.length), step = async (k) => {
      let to = at + k, n = sibs[to] && S.notes.get(sibs[to].id);
      n && (await done(), at = to, done = editor($(".dlg-ed", d), n, () => d.close()), nav(), d.scrollTop = 0, sfx("tap"));
    };
    nav(), d.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => void step(Number(b.dataset.d))), d.addEventListener("keydown", (e) => {
      if (sibs.length < 2 || e.isComposing || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      let k = KEYS.is(e, "ed.prev") ? -1 : KEYS.is(e, "ed.next") ? 1 : 0;
      k && (e.preventDefault(), step(k));
    }), $(".dlg-x", d).onclick = () => d.close(), d.addEventListener("click", (e) => e.target === d && d.close()), d.addEventListener("close", async () => {
      if (await done(), d.remove(), RV.cur && (RV.cur = S.cards.get(RV.cur.id) ?? null), view === "review") showReview();
      else if (view === "browse" && $(".br", app)) {
        let last = sibs[at] && cardsOf(sibs[at].id)[0];
        last && sibs.length > 1 && (BR.pick = last.id), reopen();
      }
    }), d.showModal(), d.focus();
  }
  async function upload(files, f, save) {
    let imgs = files.filter((x) => /^image\//.test(x.type));
    if (imgs.length) {
      if (!navigator.onLine) return toast("Pictures need signal.");
      for (let file of imgs)
        try {
          let r = await fetch("/api/plus/upload", { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("cb-token") ?? ""}`, "Content-Type": file.type }, body: file }), j = await r.json();
          if (!r.ok) throw new Error(j.error);
          f.focus(), document.execCommand("insertHTML", !1, `<img src="${esc2(j.url)}">`), save();
        } catch (err) {
          toast(esc2(err.message || "The picture didn\u2019t come through."));
        }
    }
  }
  async function keepPics(f, save) {
    for (let im of f.querySelectorAll("img")) {
      let src = im.getAttribute("src") ?? "";
      if (!/^\/api\/plus\/media\//.test(src)) {
        try {
          let url;
          if (/^(data:|blob:)/.test(src)) {
            let b = await (await fetch(src)).blob(), r = await fetch("/api/plus/upload", { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("cb-token") ?? ""}`, "Content-Type": b.type }, body: b }), j = await r.json();
            if (!r.ok) throw new Error(j.error);
            url = j.url;
          } else url = (await api("grab", { url: src })).url;
          im.setAttribute("src", url);
        } catch {
          im.remove(), toast("A picture couldn\u2019t be kept: it was taken out.");
        }
        save();
      }
    }
  }
  async function deleteNote(nid, quiet = !1) {
    let n = S.notes.get(nid);
    if (!n) return;
    let w = wordOfNote(n);
    await change(`Delete ${w}`, [["note", nid, null], ...cardsOf(nid).map((c) => ["card", c.id, null])]), sfx("drop"), quiet || toast(`Deleted <span class="zh">${esc2(w)}</span>`, !0);
  }
  var BR_V = 2, BR = { f: blank(), sort: "added", desc: !0, tray: "", sel: /* @__PURE__ */ new Set(), last: 0, limit: 300, close: null, face: "a", note: !1, pick: 0 }, perCard = () => BR.f.card.length > 0;
  try {
    let j = JSON.parse(localStorage.getItem("cbp-browse") || "null");
    j?.v === BR_V && Object.assign(BR, { f: { ...blank(), ...j.f, q: "" }, sort: j.sort ?? "added", desc: j.desc ?? !0 });
  } catch {
  }
  function saveBR() {
    try {
      localStorage.setItem("cbp-browse", JSON.stringify({ v: BR_V, f: { ...BR.f, q: "" }, sort: BR.sort, desc: BR.desc }));
    } catch {
    }
  }
  var IX = null, IXday = -1, usesMap = () => {
    try {
      return typeof STATE < "u" && STATE?.uses || {};
    } catch {
      return {};
    }
  };
  function items() {
    let k = ck();
    if (!IX || IXday !== k.today) {
      let seen = seenMap(), way = onTheWay(), th = TH();
      IX = index(S.cards.values(), (id) => S.notes.get(id), typeOf, k, conf().w, usesMap(), (c, n) => way.has(n.id) ? null : verdict(c, n.tags, th, seen[n.id] ?? 0)), IXday = k.today;
    }
    return IX;
  }
  onChange((what) => what !== "sync" && (IX = null));
  BUS.on("data", () => {
    IX = null, VIEW === "reviews" && view === "browse" && paintBrowse();
  });
  var STATE_NAME = { new: "New", learning: "Learning", young: "Young", mature: "Mature", suspended: "Suspended", buried: "Buried" }, EASE_NAME = { hard: "Too hard", easy: "Too easy" }, DUE_NAME = { overdue: "Overdue", today: "Today", week: "7 days" }, DOTS = (n) => `<span class="dots" aria-label="${n} of 3">${"\u25CF".repeat(n)}${"\u25CB".repeat(3 - n)}</span>`, fmtN = (n) => n.toLocaleString("en-US"), fmtRange = (r, unit = "") => r[0] != null && r[1] != null ? r[0] === r[1] ? `${r[0]}${unit}` : `${r[0]}\u2013${r[1]}${unit}` : r[0] != null ? `${r[0]}${unit}+` : `\u2264 ${r[1]}${unit}`, isOpen = (r) => r[0] == null && r[1] == null, MEM = [
    ["ivl", "Interval", "d"],
    ["s", "Stability", "d"],
    ["d", "Difficulty", ""],
    ["r", "Recall", "%"],
    ["lapses", "Lapses", ""]
  ], DAYS = [
    [1, "Today"],
    [7, "7 days"],
    [30, "30 days"]
  ], tmplNames = () => [...new Set(items().map((x) => x.tmpl).filter(Boolean))], FACETS = [
    { id: "state", name: "State", on: () => !!BR.f.state.length, text: () => BR.f.state.map((s) => STATE_NAME[s]).join(", "), clear: () => BR.f.state = [] },
    { id: "due", name: "Due", on: () => !!BR.f.due && (BR.f.due !== "range" || !isOpen(BR.f.dueR)), text: () => BR.f.due === "range" ? `Due in ${fmtRange(BR.f.dueR, "d")}` : DUE_NAME[BR.f.due], clear: () => (BR.f.due = "", BR.f.dueR = [null, null]) },
    { id: "card", name: "Card", on: () => !!BR.f.card.length, text: () => BR.f.card.join(", "), clear: () => BR.f.card = [] },
    { id: "ease", name: "Ease", on: () => !!BR.f.ease.length, text: () => BR.f.ease.map((e) => EASE_NAME[e]).join(", "), clear: () => BR.f.ease = [] },
    { id: "media", name: "Media", on: () => !!(BR.f.pic || BR.f.audio), text: () => [BR.f.pic && (BR.f.pic === "yes" ? "Picture" : "No picture"), BR.f.audio && (BR.f.audio === "yes" ? "Audio" : "No audio")].filter(Boolean).join(", "), clear: () => (BR.f.pic = "", BR.f.audio = "") },
    { id: "uses", name: "Uses", on: () => !!BR.f.uses.length, text: () => BR.f.uses.map((n) => `${n}/3`).join(", "), clear: () => BR.f.uses = [], show: () => !!Object.keys(usesMap()).length },
    {
      id: "mem",
      name: "Memory",
      on: () => MEM.some(([k]) => !isOpen(BR.f[k])),
      text: () => MEM.filter(([k]) => !isOpen(BR.f[k])).map(([k, n, u]) => `${n} ${fmtRange(BR.f[k], u)}`).join(", "),
      clear: () => MEM.forEach(([k]) => BR.f[k] = [null, null])
    },
    {
      id: "dates",
      name: "Dates",
      on: () => BR.f.added != null || BR.f.rev != null,
      text: () => [BR.f.added != null && (BR.f.added === 1 ? "Added today" : `Added ${BR.f.added} days`), BR.f.rev != null && (BR.f.rev === "never" ? "Never reviewed" : BR.f.rev === 1 ? "Reviewed today" : `Reviewed ${BR.f.rev} days`)].filter(Boolean).join(", "),
      clear: () => (BR.f.added = null, BR.f.rev = null)
    }
  ], SEARCH = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function showBrowse() {
    app.innerHTML = `<section class="br">
    <div class="br-top"><label class="br-s">${SEARCH}<input class="br-q" type="search" placeholder="Word, sentence or pinyin" aria-label="Search" value="${esc2(BR.f.q)}" spellcheck="false" autocomplete="off" enterkeyhint="search" lang="zh-Hant"></label><p class="br-n" aria-live="polite" data-js-text></p></div>
    <div class="br-chips" role="toolbar" aria-label="Filters"></div>
    <div class="br-tray" hidden></div>
    <div class="br-bulk" hidden></div>
    <div class="br-main"><div class="br-tbl" role="grid" aria-label="Cards"></div><aside class="br-side" hidden></aside></div></section>`;
    let q = $(".br-q", app), raf = 0;
    q.oninput = () => {
      BR.f.q = q.value, BR.limit = 300, cancelAnimationFrame(raf), raf = requestAnimationFrame(() => paintBrowse());
    }, paintBrowse();
  }
  function results() {
    let rows = apply(items(), BR.f, ck());
    return sortBy(perCard() ? rows : byWord(rows), BR.sort, BR.desc);
  }
  var words = (l) => new Set(l.map((x) => x.word ? "w:" + x.word : "n:" + x.note.id)).size;
  async function resetBrowse() {
    Object.assign(BR, { f: blank(), sort: "added", desc: !0, tray: "", sel: /* @__PURE__ */ new Set(), last: 0, limit: 300, pick: 0, face: "a" }), saveBR(), await closeSide(), view === "browse" && (showBrowse(), scrollTo({ top: 0 }), takeKeys());
  }
  addEventListener(
    "keydown",
    (e) => {
      e.repeat || e.isComposing || !ready || VIEW !== "reviews" || view !== "browse" || !KEYS.is(e, "page.browse") || e.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])') || document.querySelector("dialog[open]") || (sfx("tap"), resetBrowse());
    },
    !0
  );
  var COLS = [
    ["word", "Word"],
    ["card", "Card"],
    ["state", "State"],
    ["due", "Due"],
    ["ivl", "Interval"],
    ["r", "Recall"],
    ["lapses", "Lapses"]
  ], pct = (r) => r == null ? "" : `${Math.round(r * 100)}%`;
  function paintBrowse() {
    if (view !== "browse" || !$(".br", app)) return;
    let k = ck(), all2 = items(), rows = results(), shown = rows.slice(0, BR.limit), total = perCard() ? all2.length : words(all2), unit = perCard() ? "cards" : "words";
    $(".br-n", app).innerHTML = rows.length === total ? `${fmtN(total)} ${unit}` : `<b>${fmtN(rows.length)}</b> of ${fmtN(total)}`, paintChips(), paintTrayCounts();
    let tbl = $(".br-tbl", app);
    tbl.innerHTML = `<div class="tr th" role="row">${COLS.map(([key, name]) => `<button type="button" role="columnheader" class="td c-${key}${BR.sort === key ? BR.desc ? " desc" : " asc" : ""}" data-sort="${key}" aria-sort="${BR.sort === key ? BR.desc ? "descending" : "ascending" : "none"}">${name}</button>`).join("")}</div>
    ${shown.map(
      (x) => `<div class="tr${BR.sel.has(x.card.id) ? " sel" : ""} st-${x.state}" data-c="${x.card.id}" role="row" aria-selected="${BR.sel.has(x.card.id)}"><span class="td c-word zh">${x.flag ? `<i class="fd fd${x.flag}"></i>` : ""}${esc2(x.word)}<span class="c-kind">${esc2(x.tmpl)}</span></span><span class="td c-card">${esc2(x.tmpl)}</span><span class="td c-state"><i class="sdot"></i>${STATE_NAME[x.state]}</span><span class="td c-due">${x.due == null ? "" : dueText(x.card, k)}</span><span class="td c-ivl">${x.ivl ? label(x.ivl) : ""}</span><span class="td c-r">${pct(x.r)}</span><span class="td c-lapses">${x.lapses || ""}</span></div>`
    ).join("")}
    ${rows.length > shown.length ? `<button type="button" class="btn-q br-more">Show all ${fmtN(rows.length)}</button>` : ""}${rows.length ? "" : `<div class="br-none"><p>Nothing matches.</p>${active(BR.f) || BR.f.q ? '<button type="button" class="btn-q" data-clear="1">Clear filters</button>' : ""}</div>`}`, tbl.querySelectorAll("[data-sort]").forEach(
      (b) => b.onclick = () => {
        let s = b.dataset.sort;
        BR.desc = BR.sort === s ? !BR.desc : !["word", "card", "due", "state"].includes(s), BR.sort = s, saveBR(), paintBrowse();
      }
    ), $("[data-clear]", tbl)?.addEventListener("click", clearFilters), $(".br-more", tbl)?.addEventListener("click", () => (BR.limit = 1e9, paintBrowse())), tbl.querySelectorAll(".tr[data-c]").forEach(
      (tr) => tr.onclick = (e) => {
        let id = Number(tr.dataset.c);
        if (e.shiftKey && BR.last) {
          let ids2 = shown.map((r) => r.card.id), a = ids2.indexOf(BR.last), b = ids2.indexOf(id);
          ids2.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => BR.sel.add(x));
        } else e.metaKey || e.ctrlKey ? BR.sel.has(id) ? BR.sel.delete(id) : BR.sel.add(id) : BR.sel.size === 1 && BR.sel.has(id) ? BR.sel = /* @__PURE__ */ new Set() : BR.sel = /* @__PURE__ */ new Set([id]);
        BR.last = id, BR.pick = 0, paintSel();
      }
    ), paintSel();
  }
  function clearFilters() {
    let q = BR.f.q;
    BR.f = blank(), BR.f.q = q && !active(BR.f) ? q : "", BR.tray = "", BR.limit = 300;
    let inp = $(".br-q", app);
    inp && (inp.value = BR.f.q), saveBR(), sfx("unstamp"), paintTray(), paintBrowse();
  }
  function paintChips() {
    let el = $(".br-chips", app);
    if (!el) return;
    let on = active(BR.f);
    el.innerHTML = FACETS.filter((f) => !f.show || f.show() || f.on()).map((f) => {
      let a = f.on();
      return `<span class="fc${a ? " on" : ""}${BR.tray === f.id ? " open" : ""}"><button type="button" class="fc-b" data-fc="${f.id}" aria-expanded="${BR.tray === f.id}">${a ? esc2(f.text()) : f.name}</button>${a ? `<button type="button" class="fc-x" data-fx="${f.id}" aria-label="Clear ${f.name}">\xD7</button>` : ""}</span>`;
    }).join("") + (on ? '<button type="button" class="fc-clear" data-clear="1">Clear</button>' : ""), el.querySelectorAll("[data-fc]").forEach(
      (b) => b.onclick = () => {
        BR.tray = BR.tray === b.dataset.fc ? "" : b.dataset.fc, sfx("tap"), paintChips(), paintTray();
      }
    ), el.querySelectorAll("[data-fx]").forEach(
      (b) => b.onclick = () => {
        FACETS.find((f) => f.id === b.dataset.fx).clear(), BR.tray === b.dataset.fx && (BR.tray = ""), changed(!0);
      }
    ), $("[data-clear]", el)?.addEventListener("click", clearFilters);
  }
  function changed(tray = !1) {
    BR.limit = 300, saveBR(), sfx("tap"), tray && paintTray(), paintBrowse();
  }
  var opt = (k, v, text, on) => `<button type="button" class="tc${on ? " on" : ""}" data-k="${k}" data-v="${v}" aria-pressed="${on}">${text}<span class="tn" data-js-text></span></button>`, rangeRow = (k, name, r, unit) => `<div class="trr"><span class="trl">${name}</span><input class="tri" data-r="${k}" data-i="0" inputmode="decimal" placeholder="from" aria-label="${name} from" value="${r[0] ?? ""}"><span class="trd">\u2013</span><input class="tri" data-r="${k}" data-i="1" inputmode="decimal" placeholder="to" aria-label="${name} to" value="${r[1] ?? ""}"><span class="tru">${unit === "d" ? "days" : unit}</span></div>`;
  function paintTray() {
    let el = $(".br-tray", app);
    if (!el) return;
    if (el.hidden = !BR.tray, !BR.tray) return void (el.innerHTML = "");
    let f = BR.f, h = "";
    BR.tray === "state" ? h = `<div class="trw">${STATES.map((s) => opt("state", s, `<i class="sdot sd-${s}"></i>${STATE_NAME[s]}`, f.state.includes(s))).join("")}</div>` : BR.tray === "due" ? h = `<div class="trw">${["overdue", "today", "week"].map((d) => opt("due", d, DUE_NAME[d], f.due === d)).join("")}</div>${rangeRow("dueR", "In", f.due === "range" ? f.dueR : [null, null], "d")}` : BR.tray === "card" ? h = `<div class="trw">${tmplNames().map((t) => opt("card", esc2(t), esc2(t), f.card.includes(t))).join("")}</div>` : BR.tray === "ease" ? h = `<div class="trw">${["hard", "easy"].map((e) => opt("ease", e, EASE_NAME[e], f.ease.includes(e))).join("")}</div>` : BR.tray === "media" ? h = `<div class="trw"><span class="trl">Picture</span>${opt("pic", "yes", "With", f.pic === "yes")}${opt("pic", "no", "Without", f.pic === "no")}</div><div class="trw"><span class="trl">Audio</span>${opt("audio", "yes", "With", f.audio === "yes")}${opt("audio", "no", "Without", f.audio === "no")}</div>` : BR.tray === "uses" ? h = `<div class="trw">${[0, 1, 2].map((n) => opt("uses", n, DOTS(n), f.uses.includes(n))).join("")}</div>` : BR.tray === "mem" ? h = MEM.map(([k, n, u]) => rangeRow(k, n, f[k], u)).join("") : BR.tray === "dates" && (h = `<div class="trw"><span class="trl">Added</span>${DAYS.map(([d, t]) => opt("added", d, t, f.added === d)).join("")}</div><div class="trw"><span class="trl">Reviewed</span>${DAYS.map(([d, t]) => opt("rev", d, t, f.rev === d)).join("")}${opt("rev", "never", "Never", f.rev === "never")}</div>`), el.innerHTML = h, el.querySelectorAll("[data-k]").forEach(
      (b) => b.onclick = () => {
        pick1(b.dataset.k, b.dataset.v), changed(!0);
      }
    ), el.querySelectorAll("[data-r]").forEach((inp) => {
      inp.oninput = () => {
        let k = inp.dataset.r, i = Number(inp.dataset.i), v = inp.value.trim() === "" || isNaN(Number(inp.value)) ? null : Number(inp.value), r = [...BR.f[k]];
        r[i] = v, BR.f[k] = r, k === "dueR" && (BR.f.due = isOpen(r) ? "" : "range"), BR.limit = 300, saveBR(), paintBrowse(), k === "dueR" && el.querySelectorAll('[data-k="due"]').forEach((b) => (b.classList.toggle("on", !1), b.setAttribute("aria-pressed", "false")));
      };
    }), paintTrayCounts();
  }
  function pick1(k, v) {
    let f = BR.f, flip = (list, x) => list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
    if (k === "state") f.state = flip(f.state, v);
    else if (k === "card") f.card = flip(f.card, tmplNames().find((t) => esc2(t) === v) ?? v);
    else if (k === "ease") f.ease = flip(f.ease, v);
    else if (k === "uses") f.uses = flip(f.uses, Number(v));
    else if (k === "due") f.due = f.due === v ? "" : v, f.dueR = [null, null];
    else if (k === "pic" || k === "audio") f[k] = f[k] === v ? "" : v;
    else if (k === "added") f.added = f.added === Number(v) ? null : Number(v);
    else if (k === "rev") {
      let x = v === "never" ? "never" : Number(v);
      f.rev = f.rev === x ? null : x;
    }
  }
  function paintTrayCounts() {
    let el = $(".br-tray", app);
    if (!el || el.hidden) return;
    let k = ck(), all2 = items();
    el.querySelectorAll("[data-k]").forEach((b) => {
      let kind = b.dataset.k, v = b.dataset.v, f = { ...BR.f };
      kind === "state" ? f.state = [v] : kind === "card" ? f.card = [tmplNames().find((t) => esc2(t) === v) ?? v] : kind === "ease" ? f.ease = [v] : kind === "uses" ? f.uses = [Number(v)] : kind === "due" ? (f.due = v, f.dueR = [null, null]) : kind === "pic" || kind === "audio" ? f[kind] = v : kind === "added" ? f.added = Number(v) : kind === "rev" && (f.rev = v === "never" ? "never" : Number(v));
      let hit = apply(all2, f, k), n = perCard() ? hit.length : words(hit);
      b.querySelector(".tn").textContent = fmtN(n), b.classList.toggle("none", !n);
    });
  }
  async function paintSel() {
    let rows = [...BR.sel].map((id) => S.cards.get(id)).filter((c) => !!c && S.notes.has(c.nid)), sel = perCard() ? rows : rows.flatMap((c) => cardsOf(c.nid));
    app.querySelectorAll(".tr[data-c]").forEach((tr) => {
      let on = BR.sel.has(Number(tr.dataset.c));
      tr.classList.toggle("sel", on), tr.setAttribute("aria-selected", String(on));
    });
    let bulk = $(".br-bulk", app);
    if (bulk.hidden = rows.length < 2, rows.length >= 2) {
      let anySusp = sel.some((c) => c.queue === -1);
      bulk.innerHTML = `<span class="bk-n">${rows.length} ${perCard() ? "cards" : "words"}</span><button type="button" class="btn-q" data-b="${anySusp ? "unsusp" : "susp"}">${anySusp ? "Unsuspend" : "Suspend"}</button><button type="button" class="btn-q" data-b="red"><i class="fd fd1"></i>Red</button><button type="button" class="btn-q" data-b="green"><i class="fd fd3"></i>Green</button><button type="button" class="btn-q bk-del" data-b="del">Delete</button><button type="button" class="dlg-x" data-b="none" aria-label="Clear selection">${XICON}</button>`, bulk.querySelectorAll("[data-b]").forEach((b) => b.onclick = () => bulkAct(b.dataset.b, sel));
    }
    let side = $(".br-side", app), row = rows.length === 1 ? rows[0] : null, rowWord = row ? wordOfCard(row) : "", sibNids = !row || perCard() ? [] : rowWord ? [...S.notes.values()].filter((n) => wordOfNote(n) === rowWord).map((n) => n.id).sort((a, b) => a - b) : [row.nid], sib = wordRows(sibNids, live()).filter((c) => typeOf(S.notes.get(c.nid))), focus = row && BR.pick && sib.some((c) => c.id === BR.pick) ? S.cards.get(BR.pick) : row;
    if (!focus) {
      side.hidden || await closeSide();
      return;
    }
    if (side.dataset.c === String(focus.id) && !side.hidden) return;
    await BR.close?.(), BR.close = null, side.dataset.c = String(focus.id), side.hidden = !1, app.querySelector(".br-main").classList.add("open");
    let x = items().find((i) => i.card.id === focus.id) ?? index([focus], (id) => S.notes.get(id), typeOf, ck(), conf().w, usesMap())[0], note = x.note, f = x.flag, day = (n) => n == null ? "" : n === 0 ? "Today" : n === 1 ? "Yesterday" : fmtDay(Date.now() - n * 864e5), facts = [
      ["Due", x.due == null ? "" : dueText(x.card)],
      ["Interval", x.ivl ? label(x.ivl) : ""],
      ["Recall", pct(x.r)],
      ["Stability", x.s == null ? "" : label(Math.max(1, Math.round(x.s)))],
      ["Difficulty", x.d == null ? "" : `${Math.round(x.d * 10) / 10} / 10`],
      ["Lapses", x.reps ? String(x.lapses) : ""],
      ["Reviews", x.reps ? String(x.reps) : ""],
      ["Last", day(x.last)],
      ["Added", day(x.added)],
      ["Uses", x.uses == null ? "" : DOTS(x.uses)]
    ].filter(([, v]) => v);
    side.innerHTML = `<div class="sd-top"><span class="sd-w zh">${esc2(x.word)}</span><button type="button" class="dlg-x" aria-label="Close">${XICON}</button></div>
    <p class="sd-sub"><span class="sd-st st-${x.state}"><i class="sdot"></i>${STATE_NAME[x.state]}</span>${sib.length > 1 ? "" : `<span>${esc2(x.tmpl)}</span>`}</p>
    ${sib.length > 1 ? `<div class="sd-cards" role="radiogroup" aria-label="Cards">${sib.map((c) => cardRow(c, c.id === focus.id, sibNids.length > 1)).join("")}</div>` : ""}
    <div class="sd-face"><div class="sd-seg" role="radiogroup" aria-label="Side"><button type="button" role="radio" data-face="q" aria-checked="${BR.face === "q"}">Front</button><button type="button" role="radio" data-face="a" aria-checked="${BR.face === "a"}">Back</button></div><div class="host sd-host"></div></div>
    <dl class="sd-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <div class="sd-act"><button type="button" class="btn-q" data-s="susp">${focus.queue === -1 ? "Unsuspend" : "Suspend"}</button><button type="button" class="btn-q${f === 1 ? " on" : ""}" data-s="red"><i class="fd fd1"></i>Red</button><button type="button" class="btn-q${f === 3 ? " on" : ""}" data-s="green"><i class="fd fd3"></i>Green</button></div>
    ${quickHelp(note.id)}
    <button type="button" class="sd-note" aria-expanded="${BR.note}"><span>Note</span><i aria-hidden="true"></i></button>
    <div class="sd-ed"${BR.note ? "" : " hidden"}></div>`;
    let face = () => {
      let host = $(".sd-host", side), root = draw(host, { card: x.card, note: S.notes.get(note.id) ?? note, type: typeOf(note) }, BR.face), loud = !!root.querySelector("[data-sound]");
      host.classList.toggle("loud", loud), host.onclick = loud ? () => playAll(root) : null;
    };
    face(), side.querySelectorAll("[data-pc]").forEach(
      (b) => b.onclick = () => {
        BR.pick = Number(b.dataset.pc), sfx("tap"), delete side.dataset.c, paintSel();
      }
    ), bindTriage(side, reopen), side.querySelectorAll("[data-face]").forEach(
      (b) => b.onclick = () => {
        BR.face = b.dataset.face, side.querySelectorAll("[data-face]").forEach((y) => y.setAttribute("aria-checked", String(y === b))), face();
      }
    );
    let ed = $(".sd-ed", side), openNote = () => {
      BR.close || (BR.close = editor(ed, S.notes.get(note.id) ?? note, () => closeSide()));
    };
    BR.note && openNote(), $(".sd-note", side).onclick = async (e) => {
      if (BR.note = !BR.note, e.currentTarget.setAttribute("aria-expanded", String(BR.note)), ed.hidden = !BR.note, sfx("tap"), BR.note) openNote();
      else {
        let close = BR.close;
        BR.close = null, await close?.(), ed.innerHTML = "", face();
      }
    }, $(".dlg-x", side).onclick = () => closeSide(), side.querySelectorAll("[data-s]").forEach(
      (b) => b.onclick = async () => {
        let s = b.dataset.s, c = S.cards.get(focus.id);
        if (s === "susp" && await change(c.queue === -1 ? "Unsuspend" : "Suspend", [["card", c.id, { ...c, queue: c.queue === -1 ? unsuspended(c) : -1 }]]), s === "red" || s === "green") return flagIt(s === "red" ? 1 : 3, [c]).then(reopen);
        reopen();
      }
    );
  }
  function moveRow(d) {
    let ids2 = results().slice(0, BR.limit).map((x) => x.card.id);
    if (!ids2.length) return;
    let cur = BR.sel.size === 1 ? [...BR.sel][0] : BR.last, next = nextRow(ids2, cur, d);
    next == null || next === cur && BR.sel.size === 1 || (BR.sel = /* @__PURE__ */ new Set([next]), BR.last = next, BR.pick = 0, app.querySelector(`.tr[data-c="${next}"]`) ? paintSel() : paintBrowse(), app.querySelector(`.tr[data-c="${next}"]`)?.scrollIntoView({ block: "nearest" }));
  }
  async function editOpen() {
    let side = $(".br-side", app), c = side && !side.hidden ? S.cards.get(Number(side.dataset.c)) : null, n = c && S.notes.get(c.nid);
    if (!n) return;
    let close = BR.close;
    BR.close = null, await close?.();
    let ed = $(".sd-ed", side);
    ed && (ed.innerHTML = ""), sfx("tap"), editDialog(S.notes.get(n.id) ?? n);
  }
  function cardRow(c, on, notes) {
    let n = S.notes.get(c.nid), t = typeOf(n), say = rowText(n.flds[fieldIndex(t, "Chinese")] ?? "", wordOfNote(n)), st = items().find((i) => i.card.id === c.id)?.state, kind = esc2(t.templates.find((x) => x.ord === c.ord)?.name ?? "");
    return `<button type="button" role="radio" class="sd-row${st ? " st-" + st : ""}" data-pc="${c.id}" aria-checked="${on}">${notes ? `<span class="sd-rs zh">${esc2(say)}</span><span class="sd-rt">${kind}</span>` : `<span class="sd-rs">${kind}</span>`}</button>`;
  }
  var reopen = () => {
    let side = $(".br-side", app);
    side && delete side.dataset.c, paintBrowse();
  };
  function quickHelp(nid) {
    let list = flaggedList(), f = list.find((x) => x.nid === nid);
    return f?.ease === "easy" && askPartners(), f ? `<div class="sd-help"><span class="sd-hl">${EASE_NAME[f.ease]}</span>${quickActs(f, list)}</div>` : "";
  }
  async function closeSide() {
    let side = app.querySelector(".br-side"), close = BR.close;
    BR.close = null, await close?.(), side && (side.hidden = !0, side.innerHTML = "", delete side.dataset.c, app.querySelector(".br-main")?.classList.remove("open"), BR.sel.size === 1 && (BR.sel = /* @__PURE__ */ new Set(), app.querySelectorAll(".tr.sel").forEach((tr) => (tr.classList.remove("sel"), tr.setAttribute("aria-selected", "false")))));
  }
  async function bulkAct(a, sel) {
    let nids = [...new Set(sel.map((c) => c.nid))];
    if (a === "none" && (BR.sel = /* @__PURE__ */ new Set()), (a === "susp" || a === "unsusp") && (await change(a === "susp" ? `Suspend ${sel.length}` : `Unsuspend ${sel.length}`, sel.map((c) => ["card", c.id, { ...c, queue: a === "susp" ? -1 : c.queue === -1 ? unsuspended(c) : c.queue }])), toast(`${a === "susp" ? "Suspended" : "Unsuspended"} ${sel.length} cards`, !0)), a === "red" || a === "green") return flagIt(a === "red" ? 1 : 3, sel);
    a === "del" && (await change(
      `Delete ${nids.length} notes`,
      nids.flatMap((id) => [["note", id, null], ...cardsOf(id).map((c) => ["card", c.id, null])])
    ), BR.sel = /* @__PURE__ */ new Set(), sfx("drop"), toast(`Deleted ${nids.length} notes`, !0)), paintBrowse();
  }
  function perDay(ret) {
    let c = conf(), f = new Fsrs(c.w), n = 0;
    for (let x of live()) x.queue >= 0 && x.type !== 0 && x.s && (n += 1 / Math.max(1, Math.min(c.maxIvl, f.interval(x.s, ret))));
    return Math.round(n);
  }
  var saveConf = async (name, patch) => {
    let cur = conf();
    try {
      await change(name, [["conf", cur.id, { ...cur, ...patch }]]);
    } catch (e) {
      toast(esc2(e.message || "That didn\u2019t save."));
    }
  }, fmtDay = (ms) => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric" });
  LAB.row("rv-new", "Reviews", {
    html: () => ready ? `<div class="st-row"><label class="st-l" for="rs-new">New cards a day</label><span class="st-step"><button type="button" data-n="-1" aria-label="Fewer">\u2212</button><input id="rs-new" inputmode="numeric" value="${conf().newPerDay}"><button type="button" data-n="1" aria-label="More">+</button></span></div>` : "",
    bind(el) {
      let nw = el.querySelector("#rs-new");
      if (!nw) return;
      let setNew = (v) => {
        nw.value = String(Math.max(0, Math.min(200, v))), saveConf("New cards a day", { newPerDay: Number(nw.value) });
      };
      nw.onchange = () => setNew(parseInt(nw.value) || 0), el.querySelectorAll("[data-n]").forEach((b) => b.onclick = () => (sfx("tap"), setNew((parseInt(nw.value) || 0) + Number(b.dataset.n))));
    }
  });
  LAB.row("rv-ret", "Reviews", {
    // the chance a card is still known when it comes back, and what that costs a day
    html: () => ready ? `<div class="st-row"><label class="st-l" for="rs-ret">How much to remember</label><span class="st-range"><input type="range" id="rs-ret" min="80" max="97" step="1" value="${Math.round(conf().retention * 100)}"><span class="st-v" data-js-text></span></span></div><p class="st-row st-sub"><span class="st-v rs-load" data-js-text></span></p>` : "",
    bind(el) {
      let ret = el.querySelector("#rs-ret");
      if (!ret) return;
      let show = () => {
        el.querySelector(".st-range .st-v").textContent = `${ret.value}%`, el.querySelector(".rs-load").textContent = `about ${perDay(Number(ret.value) / 100)} reviews a day`;
      };
      show(), ret.oninput = show, ret.onchange = () => saveConf("Retention", { retention: Number(ret.value) / 100 });
    }
  });
  LAB.row("rv-fit", "Reviews", {
    // fitted to his own reviews once a month, like Anki's Optimize; kept only when it predicts his memory better
    html: () => {
      if (!ready) return "";
      let tuned = conf().tuned;
      return `<div class="st-row"><span class="st-l">Memory model</span><button type="button" class="st-btn rs-tune">${tuning ? "Fitting\u2026" : tuned ? `Fitted ${fmtDay(tuned.at)}` : "Fit now"}</button></div>`;
    },
    bind(el) {
      let b = el.querySelector(".rs-tune");
      b && (b.disabled = tuning, b.onclick = async () => {
        b.disabled = !0, b.textContent = "Fitting\u2026", await tune(!0), SETTINGS.redraw();
      });
    }
  });
  LAB.row("rv-designs", "Reviews", {
    html: () => ready ? '<button type="button" class="st-row st-go rs-designs"><span class="st-l">Card designs</span><span class="st-k"></span></button>' : "",
    bind(el) {
      let b = el.querySelector(".rs-designs");
      b && (b.onclick = () => {
        sfx("tap"), SETTINGS.page(
          "Card designs",
          (host) => (TY_HOST = host, showDesigns()),
          () => TY_HOST = null
        );
      });
    }
  });
  LAB.row("rv-dl", "Reviews", {
    // everything, reviews and pictures included, as one file Anki opens (it replaces Anki's collection)
    html: () => ready ? '<div class="st-row"><span class="st-l">Back to Anki</span><button type="button" class="st-btn rs-dl">Download</button></div><p class="st-msg" role="status" data-js-text></p>' : "",
    bind(el) {
      let b = el.querySelector(".rs-dl");
      b && (b.onclick = async () => {
        let msg = el.querySelector(".st-msg");
        b.disabled = !0, b.textContent = "Packing\u2026";
        try {
          await exportAnki((p) => b.textContent = p), msg.textContent = "";
        } catch (err) {
          msg.textContent = err.message || "The file didn\u2019t come together.";
        }
        b.textContent = "Download", b.disabled = !1;
      });
    }
  });
  var tuning = !1;
  async function tune(now = !1) {
    let c = conf();
    if (!(tuning || !now && c.tuned && Date.now() - c.tuned.at < 30 * 864e5)) {
      tuning = !0;
      try {
        let k = ck(), cards = live().filter((x) => x.revs.length), both = cards.map((x) => ({ id: x.id, h: historyOf(x, k.dayOf) })).filter((x) => !!x.h && x.h.length > 1), reviews = both.reduce((n, { h }) => n + h.filter((r2, i) => i > 0 && r2.day - h[i - 1].day >= 1).length, 0);
        if (reviews < 1e3) return;
        let held = (id) => (Math.imul(id % 2147483647 | 0, -1640531535) >>> 0) % 5 === 0, fit = both.filter((x) => !held(x.id)).map((x) => x.h), test = both.filter((x) => held(x.id)).map((x) => x.h);
        if (!test.length || !fit.length) return;
        let breathe = () => new Promise((ok) => "requestIdleCallback" in window ? requestIdleCallback(() => ok(), { timeout: 200 }) : setTimeout(ok, 16)), fitted = await optimize(c.w, fit, 160, breathe), r = { w: fitted.w, before: loss(c.w, test), after: loss(fitted.w, test) }, better = r.after < r.before * 0.998, w = better ? r.w : c.w, tuned = { at: Date.now(), before: r.before, after: better ? r.after : r.before, better: better ? Math.round((1 - r.after / r.before) * 1e3) / 10 : 0, reviews }, rows = [["conf", c.id, { ...conf(), w, tuned }]];
        if (better) {
          let f = new Fsrs(w);
          for (let x of cards) {
            let h = historyOf(x, k.dayOf), m = h && f.replay(h);
            m && S.cards.get(x.id) === x && rows.push(["card", x.id, { ...x, s: Math.round(m.s * 1e4) / 1e4, d: Math.round(m.d * 1e4) / 1e4 }]);
          }
        }
        await putMany(rows);
      } finally {
        tuning = !1;
      }
    }
  }
  var TY = { id: 0, tab: "fields", tmpl: 0, side: "qfmt" }, USED = ["Chinese", "Chinese phrases", "Chinese radicals"], TY_HOST = null, RX_APP = app;
  function showDesigns() {
    let app2 = TY_HOST?.isConnected ? TY_HOST : RX_APP, types = [...S.types.values()].filter((t2) => USED.includes(t2.name) || [...S.notes.values()].some((n) => n.mid === t2.id));
    S.types.has(TY.id) || (TY.id = col().notetype);
    let t = S.types.get(TY.id);
    app2.innerHTML = `<section class="ty"><div class="ty-top">${app2 === RX_APP ? '<button type="button" class="btn-q ty-back" aria-label="Back to settings">\u2039 Settings</button>' : ""}
    <div class="br-f" role="radiogroup" aria-label="Note type">${types.map((x) => `<button type="button" role="radio" data-ty="${x.id}" aria-checked="${x.id === t.id}">${esc2(x.name.replace(/^Chinese /, "").replace(/^Chinese$/, "Words"))}</button>`).join("")}</div>
    <div class="br-f" role="radiogroup" aria-label="Part">${["fields", "cards", "css"].map((k) => `<button type="button" role="radio" data-tab="${k}" aria-checked="${TY.tab === k}">${k === "fields" ? "Fields" : k === "cards" ? "Front and back" : "Styling"}</button>`).join("")}</div></div><div class="ty-body"></div></section>`;
    let tb = app2.querySelector(".ty-back");
    tb && (tb.onclick = () => (go("review"), SETTINGS.open())), app2.querySelectorAll("[data-ty]").forEach((b) => b.onclick = () => (TY.id = Number(b.dataset.ty), TY.tmpl = 0, showDesigns())), app2.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => (TY.tab = b.dataset.tab, showDesigns()));
    let body = $(".ty-body", app2), sample = [...S.notes.values()].find((x) => x.mid === t.id) ?? { id: 0, guid: "", mid: t.id, mod: 0, tags: [], flds: t.fields.map((f) => f.name) };
    if (TY.tab === "fields") {
      let fs = t.fields.slice().sort((a, b) => a.ord - b.ord);
      body.innerHTML = `<ol class="flist">${fs.map((f, i) => `<li><input value="${esc2(f.name)}" data-ren="${f.ord}" aria-label="Field name"><button type="button" class="btn-q" data-up="${i}" ${i ? "" : "disabled"} aria-label="Move up">\u2191</button><button type="button" class="btn-q" data-dn="${i}" ${i < fs.length - 1 ? "" : "disabled"} aria-label="Move down">\u2193</button><button type="button" class="btn-q bk-del" data-rm="${f.ord}" aria-label="Delete field">\xD7</button></li>`).join("")}</ol>
      <button type="button" class="btn-q" data-add="1">Add field</button>`, body.querySelectorAll("[data-ren]").forEach((inp) => inp.onchange = () => renameField(t, Number(inp.dataset.ren), inp.value.trim())), body.querySelectorAll("[data-up],[data-dn]").forEach((b) => b.onclick = () => moveField(t, Number(b.dataset.up ?? b.dataset.dn), b.dataset.up ? -1 : 1)), body.querySelectorAll("[data-rm]").forEach((b) => b.onclick = () => removeField(t, Number(b.dataset.rm))), $("[data-add]", body).onclick = () => addField(t);
      return;
    }
    let tm = t.templates.find((x) => x.ord === TY.tmpl) ?? t.templates[0], css = TY.tab === "css";
    body.innerHTML = `${css ? "" : `<div class="ty-sub"><div class="br-f" role="radiogroup" aria-label="Card">${t.templates.map((x) => `<button type="button" role="radio" data-tm="${x.ord}" aria-checked="${x.ord === tm.ord}">${esc2(x.name)}</button>`).join("")}</div>
      <div class="br-f" role="radiogroup" aria-label="Side"><button type="button" role="radio" data-side="qfmt" aria-checked="${TY.side === "qfmt"}">Front</button><button type="button" role="radio" data-side="afmt" aria-checked="${TY.side === "afmt"}">Back</button></div></div>`}
    <div class="tm"><textarea class="code" spellcheck="false" aria-label="${css ? "Styling" : "Template"}">${esc2(css ? t.css : tm[TY.side])}</textarea><div class="tm-pv"><div class="pvh"></div></div></div>`, body.querySelectorAll("[data-tm]").forEach((b) => b.onclick = () => (TY.tmpl = Number(b.dataset.tm), showDesigns())), body.querySelectorAll("[data-side]").forEach((b) => b.onclick = () => (TY.side = b.dataset.side, showDesigns()));
    let pv = () => draw($(".pvh", body), { note: sample, type: S.types.get(t.id), card: { ord: tm.ord } }, css || TY.side === "afmt" ? "a" : "q");
    pv();
    let start2 = clone(t), st, area = $(".code", body);
    area.oninput = () => {
      clearTimeout(st), st = setTimeout(async () => {
        let cur = S.types.get(t.id);
        await put("notetype", t.id, css ? { ...cur, css: area.value } : { ...cur, templates: cur.templates.map((x) => x.ord === tm.ord ? { ...x, [TY.side]: area.value } : x) }), pv();
      }, 350);
    }, area.onblur = () => {
      let now = S.types.get(t.id);
      JSON.stringify(now) !== JSON.stringify({ ...start2, mod: now.mod }) && (H.undo.push({ name: css ? "Styling" : "Template", rows: [["notetype", t.id, start2, clone(now)]] }), H.redo = []);
    };
  }
  var refName = (s, from, to) => s.replace(/\{\{([#^/]?)((?:[a-z]+:)*)\s*([^}]+?)\s*\}\}/g, (all2, k, filt, name) => name === from ? `{{${k}${filt}${to}}}` : all2);
  async function renameField(t, ord, name) {
    let old = t.fields.find((f) => f.ord === ord).name;
    if (!(!name || name === old)) {
      if (t.fields.some((f) => f.name === name)) return toast("Another field has that name."), showDesigns();
      await change("Rename field", [["notetype", t.id, { ...t, fields: t.fields.map((f) => f.ord === ord ? { ...f, name } : f), templates: t.templates.map((x) => ({ ...x, qfmt: refName(x.qfmt, old, name), afmt: refName(x.afmt, old, name) })) }]]), showDesigns();
    }
  }
  async function reorder(t, order, name) {
    let fields = order.map((o, i) => ({ ...t.fields.find((f) => f.ord === o), ord: i })), notes = [...S.notes.values()].filter((n) => n.mid === t.id);
    await change(name, [["notetype", t.id, { ...t, fields, sortf: Math.max(0, order.indexOf(t.sortf)) }], ...notes.map((n) => ["note", n.id, { ...n, flds: order.map((o) => n.flds[o] ?? "") }])]), showDesigns();
  }
  function moveField(t, i, dir) {
    let order = t.fields.slice().sort((a, b) => a.ord - b.ord).map((f) => f.ord);
    [order[i], order[i + dir]] = [order[i + dir], order[i]], reorder(t, order, "Move field");
  }
  function removeField(t, ord) {
    t.fields.length < 2 || (reorder(t, t.fields.slice().sort((a, b) => a.ord - b.ord).map((x) => x.ord).filter((o) => o !== ord), "Delete field"), toast("Field deleted", !0));
  }
  async function addField(t) {
    let name = "Field";
    for (let i = 2; t.fields.some((f) => f.name === name); i++) name = `Field ${i}`;
    let notes = [...S.notes.values()].filter((n) => n.mid === t.id);
    await change("Add field", [["notetype", t.id, { ...t, fields: [...t.fields, { name, ord: t.fields.length }] }], ...notes.map((n) => ["note", n.id, { ...n, flds: [...n.flds, ""] }])]), showDesigns();
  }
  addEventListener(
    "keydown",
    (e) => {
      if (TY_HOST?.isConnected && !e.isComposing && (KEYS.is(e, "undo") || KEYS.is(e, "redo")) && !e.target.closest?.('input, textarea, select, [contenteditable="true"]'))
        return e.preventDefault(), e.stopImmediatePropagation(), void (KEYS.is(e, "redo") ? redo() : undo()).then(() => TY_HOST?.isConnected && showDesigns());
      if (VIEW !== "reviews" || e.isComposing) return;
      let t = e.target, typing = !!t.closest?.('input, textarea, select, [contenteditable="true"]'), eat = () => (e.preventDefault(), e.stopImmediatePropagation());
      if (!typing && (KEYS.is(e, "undo") || KEYS.is(e, "redo")))
        return eat(), document.querySelector("dialog[open]") ? void 0 : KEYS.is(e, "redo") ? redo() : undo();
      if (e.key === "Escape")
        return closePick() ? e.stopImmediatePropagation() : RV.flags ? (e.stopImmediatePropagation(), RV.flags = !1, paintFlags()) : view === "browse" && BR.tray && !document.querySelector("dialog[open]") ? (e.stopImmediatePropagation(), BR.tray = "", paintChips(), paintTray()) : view === "browse" && BR.sel.size && !document.querySelector("dialog[open]") ? (e.stopImmediatePropagation(), BR.sel = /* @__PURE__ */ new Set(), closeSide(), paintSel()) : void 0;
      if (!typing && ED?.host.isConnected && (KEYS.is(e, "rv.voice") || KEYS.is(e, "rv.revoice"))) return eat(), e.repeat ? void 0 : ED.voice(KEYS.is(e, "rv.revoice"));
      if (view === "browse" && !document.querySelector("dialog[open]")) {
        let inQ = !!t.closest?.(".br-q");
        if ((!typing || inQ) && (KEYS.is(e, "br.down") || KEYS.is(e, "br.up")))
          return eat(), inQ && t.blur(), moveRow(KEYS.is(e, "br.down") ? 1 : -1);
        if (!typing && !e.repeat && KEYS.is(e, "br.edit")) return eat(), void editOpen();
      }
      if (typing || document.querySelector("dialog[open]") || view !== "review") return;
      if (RV.flags) {
        let f = KEYS.is(e, "rv.red") ? 1 : KEYS.is(e, "rv.green") ? 3 : KEYS.is(e, "rv.noflag") ? 0 : -1;
        if (f >= 0) return eat(), e.repeat ? void 0 : flagIt(f);
        if (KEYS.is(e, "rv.flag")) return e.preventDefault(), e.repeat ? void 0 : act("flag");
      }
      let on = t.closest?.("button");
      if ((e.key === " " || e.key === "Enter") && on && on.matches(":focus-visible") && !on.matches(".rw-show,.rw-a")) return;
      if (e.repeat && ["rv.show", "rv.again", "rv.hard", "rv.good", "rv.easy", "rv.suspend", "rv.flag", "rv.pinyin", "rv.play", "rv.edit"].some((id) => KEYS.is(e, id))) return eat();
      if (KEYS.is(e, "rv.show"))
        return e.preventDefault(), RV.shown ? grade(3) : act("show");
      let g = ["rv.again", "rv.hard", "rv.good", "rv.easy"].findIndex((id) => KEYS.is(e, id));
      if (g >= 0 && RV.shown) return e.preventDefault(), grade(g + 1);
      let a = [["rv.suspend", "suspend"], ["rv.flag", "flag"], ["rv.pinyin", "py"], ["rv.play", "play"], ["rv.edit", "edit"]].find(([id]) => KEYS.is(e, id));
      a && (eat(), act(a[1]));
    },
    !0
  );
  function paintDot() {
    if (!ready) return;
    let dot = document.getElementById("dot-reviews");
    dot && (dot.hidden = VIEW === "reviews" || !left());
  }
  onChange((what) => {
    if (what === "pulled" && settlePairs(), what !== "pulled" || VIEW !== "reviews") return paintDot();
    let a = document.activeElement, typing = !!a?.closest?.('input, textarea, select, [contenteditable="true"]'), answered = !!RV.cur && !!S.cards.get(RV.cur.id) && !sameReviews(RV.cur, S.cards.get(RV.cur.id));
    if (view === "review" && !typing && !document.querySelector("dialog[open]") && (answered || !RV.shown && !VIEW_EL.contains(a))) {
      let inTab = VIEW_EL.contains(a);
      showReview(), inTab && !VIEW_EL.contains(document.activeElement) && app.focus({ preventScroll: !0 });
    }
    view === "browse" && !$(".br-side", app)?.contains(document.activeElement) && paintBrowse();
  });
  var ready = !1, started = null;
  function start() {
    return started ??= (async () => {
      let have = !1;
      try {
        have = await load();
      } catch {
      }
      if (have)
        sync();
      else if (app.innerHTML = '<p class="rx-wait">Bringing your cards over\u2026</p>', await sync(), !S.meta.has("col")) {
        app.innerHTML = `<p class="rx-wait">${S.error ? esc2(S.error) : navigator.onLine ? "Nothing here yet." : "Needs signal the first time."}</p>`, started = null;
        return;
      }
      ready = !0;
      let v = "review";
      try {
        v = sessionStorage.getItem("cbp-rx") || "review";
      } catch {
      }
      VIEW === "reviews" && go(["review", "browse", "designs"].includes(v) ? v : "review"), SETTINGS.redraw(), paintDot(), settlePairs(), setTimeout(prefetch, 4e3), setTimeout(() => void askPartners(), 8e3), setTimeout(() => tune().catch(() => {
      }), 2e4);
    })();
  }
  BUS.on("view", (v, prev) => {
    document.getElementById("tab-" + v)?.scrollIntoView({ block: "nearest", inline: "nearest" }), v === "reviews" ? (ready ? (go(view), sync()) : start().then(() => VIEW === "reviews" && ready && go(view)), settlePairs()) : prev === "reviews" && (stopEnd(), SOUND.stop(), sitting = !1, dropToast(), closeSide(), document.querySelector("dialog.rx-dlg[open]")?.close()), paintDot();
  });
  BUS.on("lab", (id) => {
    if (id !== "pinyin" || view !== "review" || !RV.cur) return;
    RV.py = RUBY.shown();
    let host = $(".host", app);
    RUBY.set(host?.shadowRoot?.querySelector(".card"), RV.py).then(() => refit(host));
  });
  start();
  setInterval(paintDot, 5 * 6e4);
  "serviceWorker" in navigator && (navigator.serviceWorker.register("/plus/sw.js", { scope: "/plus" }).catch(() => {
  }), navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => new URL(r.scope).pathname === "/plus/" && r.unregister())).catch(() => {
  }));
  async function prefetch() {
    if (!navigator.onLine) return;
    let k = ck(), urls = /* @__PURE__ */ new Set();
    for (let c of live())
      if (c.queue === 2 || c.queue === 3 ? c.due <= k.today + 3 : c.queue === 0 || c.queue === 1)
        for (let f of S.notes.get(c.nid)?.flds ?? []) for (let m of f.matchAll(/\/api\/plus\/media\/[0-9a-f]{32}\.\w+/g)) urls.add(m[0]);
    let q = [...urls];
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let u; u = q.shift(); ) await fetch(u).catch(() => {
        });
      })
    );
  }
  window.RVH = {
    ready: () => ready,
    left: () => ready ? left() : null,
    cards: () => S.cards.values(),
    dayOf: (ms) => ck().dayOf(ms),
    today: () => ck().today,
    date: (n) => {
      let d0 = col().day0;
      return new Date(Date.UTC(+d0.slice(0, 4), +d0.slice(5, 7) - 1, +d0.slice(8, 10)) + n * 864e5).toISOString().slice(0, 10);
    }
  };
  start()?.then(() => BUS.emit("reviews:changed"));
  onChange(() => ready && BUS.emit("reviews:changed"));
})();
