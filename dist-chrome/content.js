"use strict";
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf, __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res) => function() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from == "object" || typeof from == "function")
      for (let key of __getOwnPropNames(from))
        !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    return to;
  };
  var __toESM = (mod, isNodeMode, target2) => (target2 = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target2, "default", { value: mod, enumerable: !0 }) : target2,
    mod
  ));

  // node_modules/webextension-polyfill/dist/browser-polyfill.min.js
  var require_browser_polyfill_min = __commonJS({
    "node_modules/webextension-polyfill/dist/browser-polyfill.min.js"(exports, module) {
      init_browser_shim();
      (function(a, b) {
        if (typeof define == "function" && define.amd) define("webextension-polyfill", ["module"], b);
        else if (typeof exports < "u") b(module);
        else {
          var c = { exports: {} };
          b(c), a.browser = c.exports;
        }
      })(typeof globalThis > "u" ? typeof self > "u" ? exports : self : globalThis, function(a) {
        "use strict";
        if (!(globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.id)) throw new Error("This script should only be loaded in a browser extension.");
        globalThis.browser && globalThis.browser.runtime && globalThis.browser.runtime.id ? a.exports = globalThis.browser : a.exports = ((a2) => {
          let b = { alarms: { clear: { minArgs: 0, maxArgs: 1 }, clearAll: { minArgs: 0, maxArgs: 0 }, get: { minArgs: 0, maxArgs: 1 }, getAll: { minArgs: 0, maxArgs: 0 } }, bookmarks: { create: { minArgs: 1, maxArgs: 1 }, get: { minArgs: 1, maxArgs: 1 }, getChildren: { minArgs: 1, maxArgs: 1 }, getRecent: { minArgs: 1, maxArgs: 1 }, getSubTree: { minArgs: 1, maxArgs: 1 }, getTree: { minArgs: 0, maxArgs: 0 }, move: { minArgs: 2, maxArgs: 2 }, remove: { minArgs: 1, maxArgs: 1 }, removeTree: { minArgs: 1, maxArgs: 1 }, search: { minArgs: 1, maxArgs: 1 }, update: { minArgs: 2, maxArgs: 2 } }, browserAction: { disable: { minArgs: 0, maxArgs: 1, fallbackToNoCallback: !0 }, enable: { minArgs: 0, maxArgs: 1, fallbackToNoCallback: !0 }, getBadgeBackgroundColor: { minArgs: 1, maxArgs: 1 }, getBadgeText: { minArgs: 1, maxArgs: 1 }, getPopup: { minArgs: 1, maxArgs: 1 }, getTitle: { minArgs: 1, maxArgs: 1 }, openPopup: { minArgs: 0, maxArgs: 0 }, setBadgeBackgroundColor: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 }, setBadgeText: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 }, setIcon: { minArgs: 1, maxArgs: 1 }, setPopup: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 }, setTitle: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 } }, browsingData: { remove: { minArgs: 2, maxArgs: 2 }, removeCache: { minArgs: 1, maxArgs: 1 }, removeCookies: { minArgs: 1, maxArgs: 1 }, removeDownloads: { minArgs: 1, maxArgs: 1 }, removeFormData: { minArgs: 1, maxArgs: 1 }, removeHistory: { minArgs: 1, maxArgs: 1 }, removeLocalStorage: { minArgs: 1, maxArgs: 1 }, removePasswords: { minArgs: 1, maxArgs: 1 }, removePluginData: { minArgs: 1, maxArgs: 1 }, settings: { minArgs: 0, maxArgs: 0 } }, commands: { getAll: { minArgs: 0, maxArgs: 0 } }, contextMenus: { remove: { minArgs: 1, maxArgs: 1 }, removeAll: { minArgs: 0, maxArgs: 0 }, update: { minArgs: 2, maxArgs: 2 } }, cookies: { get: { minArgs: 1, maxArgs: 1 }, getAll: { minArgs: 1, maxArgs: 1 }, getAllCookieStores: { minArgs: 0, maxArgs: 0 }, remove: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } }, devtools: { inspectedWindow: { eval: { minArgs: 1, maxArgs: 2, singleCallbackArg: !1 } }, panels: { create: { minArgs: 3, maxArgs: 3, singleCallbackArg: !0 }, elements: { createSidebarPane: { minArgs: 1, maxArgs: 1 } } } }, downloads: { cancel: { minArgs: 1, maxArgs: 1 }, download: { minArgs: 1, maxArgs: 1 }, erase: { minArgs: 1, maxArgs: 1 }, getFileIcon: { minArgs: 1, maxArgs: 2 }, open: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 }, pause: { minArgs: 1, maxArgs: 1 }, removeFile: { minArgs: 1, maxArgs: 1 }, resume: { minArgs: 1, maxArgs: 1 }, search: { minArgs: 1, maxArgs: 1 }, show: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 } }, extension: { isAllowedFileSchemeAccess: { minArgs: 0, maxArgs: 0 }, isAllowedIncognitoAccess: { minArgs: 0, maxArgs: 0 } }, history: { addUrl: { minArgs: 1, maxArgs: 1 }, deleteAll: { minArgs: 0, maxArgs: 0 }, deleteRange: { minArgs: 1, maxArgs: 1 }, deleteUrl: { minArgs: 1, maxArgs: 1 }, getVisits: { minArgs: 1, maxArgs: 1 }, search: { minArgs: 1, maxArgs: 1 } }, i18n: { detectLanguage: { minArgs: 1, maxArgs: 1 }, getAcceptLanguages: { minArgs: 0, maxArgs: 0 } }, identity: { launchWebAuthFlow: { minArgs: 1, maxArgs: 1 } }, idle: { queryState: { minArgs: 1, maxArgs: 1 } }, management: { get: { minArgs: 1, maxArgs: 1 }, getAll: { minArgs: 0, maxArgs: 0 }, getSelf: { minArgs: 0, maxArgs: 0 }, setEnabled: { minArgs: 2, maxArgs: 2 }, uninstallSelf: { minArgs: 0, maxArgs: 1 } }, notifications: { clear: { minArgs: 1, maxArgs: 1 }, create: { minArgs: 1, maxArgs: 2 }, getAll: { minArgs: 0, maxArgs: 0 }, getPermissionLevel: { minArgs: 0, maxArgs: 0 }, update: { minArgs: 2, maxArgs: 2 } }, pageAction: { getPopup: { minArgs: 1, maxArgs: 1 }, getTitle: { minArgs: 1, maxArgs: 1 }, hide: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 }, setIcon: { minArgs: 1, maxArgs: 1 }, setPopup: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 }, setTitle: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 }, show: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: !0 } }, permissions: { contains: { minArgs: 1, maxArgs: 1 }, getAll: { minArgs: 0, maxArgs: 0 }, remove: { minArgs: 1, maxArgs: 1 }, request: { minArgs: 1, maxArgs: 1 } }, runtime: { getBackgroundPage: { minArgs: 0, maxArgs: 0 }, getPlatformInfo: { minArgs: 0, maxArgs: 0 }, openOptionsPage: { minArgs: 0, maxArgs: 0 }, requestUpdateCheck: { minArgs: 0, maxArgs: 0 }, sendMessage: { minArgs: 1, maxArgs: 3 }, sendNativeMessage: { minArgs: 2, maxArgs: 2 }, setUninstallURL: { minArgs: 1, maxArgs: 1 } }, sessions: { getDevices: { minArgs: 0, maxArgs: 1 }, getRecentlyClosed: { minArgs: 0, maxArgs: 1 }, restore: { minArgs: 0, maxArgs: 1 } }, storage: { local: { clear: { minArgs: 0, maxArgs: 0 }, get: { minArgs: 0, maxArgs: 1 }, getBytesInUse: { minArgs: 0, maxArgs: 1 }, remove: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } }, managed: { get: { minArgs: 0, maxArgs: 1 }, getBytesInUse: { minArgs: 0, maxArgs: 1 } }, sync: { clear: { minArgs: 0, maxArgs: 0 }, get: { minArgs: 0, maxArgs: 1 }, getBytesInUse: { minArgs: 0, maxArgs: 1 }, remove: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } } }, tabs: { captureVisibleTab: { minArgs: 0, maxArgs: 2 }, create: { minArgs: 1, maxArgs: 1 }, detectLanguage: { minArgs: 0, maxArgs: 1 }, discard: { minArgs: 0, maxArgs: 1 }, duplicate: { minArgs: 1, maxArgs: 1 }, executeScript: { minArgs: 1, maxArgs: 2 }, get: { minArgs: 1, maxArgs: 1 }, getCurrent: { minArgs: 0, maxArgs: 0 }, getZoom: { minArgs: 0, maxArgs: 1 }, getZoomSettings: { minArgs: 0, maxArgs: 1 }, goBack: { minArgs: 0, maxArgs: 1 }, goForward: { minArgs: 0, maxArgs: 1 }, highlight: { minArgs: 1, maxArgs: 1 }, insertCSS: { minArgs: 1, maxArgs: 2 }, move: { minArgs: 2, maxArgs: 2 }, query: { minArgs: 1, maxArgs: 1 }, reload: { minArgs: 0, maxArgs: 2 }, remove: { minArgs: 1, maxArgs: 1 }, removeCSS: { minArgs: 1, maxArgs: 2 }, sendMessage: { minArgs: 2, maxArgs: 3 }, setZoom: { minArgs: 1, maxArgs: 2 }, setZoomSettings: { minArgs: 1, maxArgs: 2 }, update: { minArgs: 1, maxArgs: 2 } }, topSites: { get: { minArgs: 0, maxArgs: 0 } }, webNavigation: { getAllFrames: { minArgs: 1, maxArgs: 1 }, getFrame: { minArgs: 1, maxArgs: 1 } }, webRequest: { handlerBehaviorChanged: { minArgs: 0, maxArgs: 0 } }, windows: { create: { minArgs: 0, maxArgs: 1 }, get: { minArgs: 1, maxArgs: 2 }, getAll: { minArgs: 0, maxArgs: 1 }, getCurrent: { minArgs: 0, maxArgs: 1 }, getLastFocused: { minArgs: 0, maxArgs: 1 }, remove: { minArgs: 1, maxArgs: 1 }, update: { minArgs: 2, maxArgs: 2 } } };
          if (Object.keys(b).length === 0) throw new Error("api-metadata.json has not been included in browser-polyfill");
          class c extends WeakMap {
            constructor(a3, b2 = void 0) {
              super(b2), this.createItem = a3;
            }
            get(a3) {
              return this.has(a3) || this.set(a3, this.createItem(a3)), super.get(a3);
            }
          }
          let d = (a3) => a3 && typeof a3 == "object" && typeof a3.then == "function", e = (b2, c2) => (...d2) => {
            a2.runtime.lastError ? b2.reject(new Error(a2.runtime.lastError.message)) : c2.singleCallbackArg || 1 >= d2.length && c2.singleCallbackArg !== !1 ? b2.resolve(d2[0]) : b2.resolve(d2);
          }, f = (a3) => a3 == 1 ? "argument" : "arguments", g = (a3, b2) => function(c2, ...d2) {
            if (d2.length < b2.minArgs) throw new Error(`Expected at least ${b2.minArgs} ${f(b2.minArgs)} for ${a3}(), got ${d2.length}`);
            if (d2.length > b2.maxArgs) throw new Error(`Expected at most ${b2.maxArgs} ${f(b2.maxArgs)} for ${a3}(), got ${d2.length}`);
            return new Promise((f2, g2) => {
              if (b2.fallbackToNoCallback) try {
                c2[a3](...d2, e({ resolve: f2, reject: g2 }, b2));
              } catch (e2) {
                console.warn(`${a3} API method doesn't seem to support the callback parameter, falling back to call it without a callback: `, e2), c2[a3](...d2), b2.fallbackToNoCallback = !1, b2.noCallback = !0, f2();
              }
              else b2.noCallback ? (c2[a3](...d2), f2()) : c2[a3](...d2, e({ resolve: f2, reject: g2 }, b2));
            });
          }, h2 = (a3, b2, c2) => new Proxy(b2, { apply(b3, d2, e2) {
            return c2.call(d2, a3, ...e2);
          } }), i = Function.call.bind(Object.prototype.hasOwnProperty), j = (a3, b2 = {}, c2 = {}) => {
            let d2 = /* @__PURE__ */ Object.create(null), e2 = Object.create(a3);
            return new Proxy(e2, { has(b3, c3) {
              return c3 in a3 || c3 in d2;
            }, get(e3, f2) {
              if (f2 in d2) return d2[f2];
              if (!(f2 in a3)) return;
              let k2 = a3[f2];
              if (typeof k2 == "function")
                if (typeof b2[f2] == "function") k2 = h2(a3, a3[f2], b2[f2]);
                else if (i(c2, f2)) {
                  let b3 = g(f2, c2[f2]);
                  k2 = h2(a3, a3[f2], b3);
                } else k2 = k2.bind(a3);
              else if (typeof k2 == "object" && k2 !== null && (i(b2, f2) || i(c2, f2))) k2 = j(k2, b2[f2], c2[f2]);
              else if (i(c2, "*")) k2 = j(k2, b2[f2], c2["*"]);
              else return Object.defineProperty(d2, f2, { configurable: !0, enumerable: !0, get() {
                return a3[f2];
              }, set(b3) {
                a3[f2] = b3;
              } }), k2;
              return d2[f2] = k2, k2;
            }, set(b3, c3, e3) {
              return c3 in d2 ? d2[c3] = e3 : a3[c3] = e3, !0;
            }, defineProperty(a4, b3, c3) {
              return Reflect.defineProperty(d2, b3, c3);
            }, deleteProperty(a4, b3) {
              return Reflect.deleteProperty(d2, b3);
            } });
          }, k = (a3) => ({ addListener(b2, c2, ...d2) {
            b2.addListener(a3.get(c2), ...d2);
          }, hasListener(b2, c2) {
            return b2.hasListener(a3.get(c2));
          }, removeListener(b2, c2) {
            b2.removeListener(a3.get(c2));
          } }), l = new c((a3) => typeof a3 == "function" ? function(b2) {
            let c2 = j(b2, {}, { getContent: { minArgs: 0, maxArgs: 0 } });
            a3(c2);
          } : a3), m = new c((a3) => typeof a3 == "function" ? function(b2, c2, e2) {
            let f2, g2, h3 = !1, i2 = new Promise((a4) => {
              f2 = function(b3) {
                h3 = !0, a4(b3);
              };
            });
            try {
              g2 = a3(b2, c2, f2);
            } catch (a4) {
              g2 = Promise.reject(a4);
            }
            let j2 = g2 !== !0 && d(g2);
            if (g2 !== !0 && !j2 && !h3) return !1;
            let k2 = (a4) => {
              a4.then((a5) => {
                e2(a5);
              }, (a5) => {
                let b3;
                b3 = a5 && (a5 instanceof Error || typeof a5.message == "string") ? a5.message : "An unexpected error occurred", e2({ __mozWebExtensionPolyfillReject__: !0, message: b3 });
              }).catch((a5) => {
                console.error("Failed to send onMessage rejected reply", a5);
              });
            };
            return k2(j2 ? g2 : i2), !0;
          } : a3), n = ({ reject: b2, resolve: c2 }, d2) => {
            a2.runtime.lastError ? a2.runtime.lastError.message === "The message port closed before a response was received." ? c2() : b2(new Error(a2.runtime.lastError.message)) : d2 && d2.__mozWebExtensionPolyfillReject__ ? b2(new Error(d2.message)) : c2(d2);
          }, o = (a3, b2, c2, ...d2) => {
            if (d2.length < b2.minArgs) throw new Error(`Expected at least ${b2.minArgs} ${f(b2.minArgs)} for ${a3}(), got ${d2.length}`);
            if (d2.length > b2.maxArgs) throw new Error(`Expected at most ${b2.maxArgs} ${f(b2.maxArgs)} for ${a3}(), got ${d2.length}`);
            return new Promise((a4, b3) => {
              let e2 = n.bind(null, { resolve: a4, reject: b3 });
              d2.push(e2), c2.sendMessage(...d2);
            });
          }, p = { devtools: { network: { onRequestFinished: k(l) } }, runtime: { onMessage: k(m), onMessageExternal: k(m), sendMessage: o.bind(null, "sendMessage", { minArgs: 1, maxArgs: 3 }) }, tabs: { sendMessage: o.bind(null, "sendMessage", { minArgs: 2, maxArgs: 3 }) } }, q = { clear: { minArgs: 1, maxArgs: 1 }, get: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } };
          return b.privacy = { network: { "*": q }, services: { "*": q }, websites: { "*": q } }, j(a2, p, b);
        })(chrome);
      });
    }
  });

  // src/platform/browser-shim.ts
  var import_browser_polyfill_min, init_browser_shim = __esm({
    "src/platform/browser-shim.ts"() {
      "use strict";
      import_browser_polyfill_min = __toESM(require_browser_polyfill_min(), 1);
    }
  });

  // src/content/index.ts
  init_browser_shim();

  // src/youtube/index.ts
  init_browser_shim();

  // src/shared/types.ts
  init_browser_shim();
  var DEFAULT_SETTINGS = {
    hoverMode: "hover",
    altSites: [],
    hoverSites: [],
    disabledSites: [],
    ytEnabled: !0,
    pinyin: !0,
    pron: "zhuyin",
    translation: "blur",
    pauseOnHover: !0,
    clickStamp: "fresh",
    subFontSize: 30,
    subStyle: "light",
    shadowFactor: 1.5,
    cardSize: "normal",
    cardColors: !0,
    sounds: !0,
    pageColors: !0,
    siteColors: {},
    speechRate: 0.9,
    voice: "google",
    azureKey: "",
    azureRegion: "eastasia",
    azureVoice: "zh-TW-HsiaoChenNeural",
    geminiKey: "",
    geminiModel: "gemini-3.8-flash",
    keys: {}
  };
  function normalizeSettings(raw) {
    let r = { ...raw ?? {} };
    return r.pinyin === void 0 && (r.subPinyin !== void 0 || r.cardPinyin !== void 0) && (r.pinyin = r.subPinyin === !0 || r.cardPinyin !== "hover"), r.voice === void 0 && typeof r.azureKey == "string" && r.azureKey && (r.voice = "azure"), r.hoverMode === "shift" && (r.hoverMode = "alt"), r.clickStamp === void 0 && r.autoFreshOnClick === !1 && (r.clickStamp = "off"), delete r.autoFreshOnClick, ["fresh", "learning", "known", "off"].includes(r.clickStamp) || delete r.clickStamp, delete r.subPinyin, delete r.cardPinyin, delete r.markUntracked, r.pron !== "pinyin" && r.pron !== "zhuyin" && delete r.pron, { ...DEFAULT_SETTINGS, ...r };
  }
  function cardMode(s, host2) {
    return s.hoverMode === "off" || s.disabledSites.includes(host2) ? "off" : s.hoverMode === "hover" ? s.altSites.includes(host2) ? "alt" : "hover" : s.hoverSites.includes(host2) ? "hover" : "alt";
  }
  function colorsOn(s, host2) {
    return s.siteColors[host2] ?? s.pageColors;
  }
  var TRANS_LANG = "en";

  // src/content/state.ts
  init_browser_shim();
  var State = class {
    settings = { ...DEFAULT_SETTINGS };
    statuses = /* @__PURE__ */ new Map();
    /** The website this frame is part of (a frame follows its page's switches, as the toolbar menu shows them). */
    host = location.hostname;
    statusesLoaded;
    settingsLoaded;
    listeners = /* @__PURE__ */ new Set();
    constructor() {
      let settings = import_browser_polyfill_min.default.storage.local.get("settings").then(({ settings: settings2 }) => {
        this.settings = normalizeSettings(settings2);
      }), host2 = window === window.top ? void 0 : import_browser_polyfill_min.default.runtime.sendMessage({ type: "siteHost" }).then((h2) => {
        h2 && (this.host = h2);
      }).catch(() => {
      });
      this.settingsLoaded = Promise.all([settings, host2]).then(() => {
      }), import_browser_polyfill_min.default.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        let dirty = !1;
        for (let [k, ch] of Object.entries(changes))
          if (k === "settings")
            this.settings = normalizeSettings(ch.newValue), dirty = !0;
          else if (k.startsWith("w:") && this.statusesLoaded) {
            let rec = ch.newValue;
            rec ? this.statuses.set(k.slice(2), rec.s) : this.statuses.delete(k.slice(2)), dirty = !0;
          }
        dirty && this.listeners.forEach((l) => l());
      });
    }
    ready() {
      return this.settingsLoaded;
    }
    loadStatuses() {
      return this.statusesLoaded ??= import_browser_polyfill_min.default.runtime.sendMessage({ type: "statuses" }).then((s) => {
        this.statuses = new Map(Object.entries(s)), this.listeners.forEach((l) => l());
      }), this.statusesLoaded;
    }
    status(word) {
      return word ? this.statuses.get(word) : void 0;
    }
    onChange(l) {
      return this.listeners.add(l), () => this.listeners.delete(l);
    }
    /** Color the words on this page? */
    colorsEnabled() {
      return this.siteEnabled() && colorsOn(this.settings, this.host);
    }
    /** How the card opens here: on hover, while holding Option (Alt), or not at all. */
    cardMode() {
      return cardMode(this.settings, this.host);
    }
    siteEnabled() {
      return this.settings.hoverMode !== "off" && !this.settings.disabledSites.includes(this.host);
    }
  }, state = new State();

  // src/youtube/captions.ts
  init_browser_shim();

  // src/subs/cues.ts
  init_browser_shim();
  function parseTimedText(body) {
    let t = body.trimStart().replace(/\r\n?/g, `
`);
    return /^<(!doctype|html)/i.test(t) ? [] : t.startsWith("{") ? parseJson3(t) : t.startsWith("WEBVTT") ? parseVtt(t) : t.startsWith("<") && /<tt[\s>]/.test(t) ? parseTtml(t) : t.startsWith("<") ? parseXml(t) : [];
  }
  function parseJson3(body) {
    let data = JSON.parse(body), cues = [];
    for (let ev of data.events ?? []) {
      if (!ev.segs || ev.aAppend) continue;
      let text = ev.segs.map((s) => s.utf8 ?? "").join("").replace(/\s*\n\s*/g, " ").trim();
      if (!text) continue;
      let start = (ev.tStartMs ?? 0) / 1e3;
      cues.push({ start, end: start + (ev.dDurationMs ?? 2e3) / 1e3, text });
    }
    return tidy(cues);
  }
  function decodeEntities(s) {
    return new DOMParser().parseFromString(s, "text/html").documentElement.textContent ?? s;
  }
  function parseXml(body) {
    let doc = new DOMParser().parseFromString(body, "text/xml"), cues = [];
    for (let p of doc.querySelectorAll("p")) {
      let text = (p.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!text) continue;
      let start = Number(p.getAttribute("t")) / 1e3;
      cues.push({ start, end: start + Number(p.getAttribute("d") ?? 2e3) / 1e3, text });
    }
    for (let p of doc.querySelectorAll("text")) {
      let text = decodeEntities(p.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!text) continue;
      let start = Number(p.getAttribute("start"));
      cues.push({ start, end: start + Number(p.getAttribute("dur") ?? 2), text });
    }
    return tidy(cues);
  }
  function attr(tag, name) {
    let m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag);
    return m ? m[1] ?? m[2] : void 0;
  }
  function ttmlTime(v, tickRate, frameRate) {
    if (!v) return NaN;
    let s = v.trim(), off = /^(\d+(?:\.\d+)?)(h|m|s|ms|f|t)$/.exec(s);
    if (off) {
      let n = Number(off[1]), unit = { h: 3600, m: 60, s: 1, ms: 1e-3, f: 1 / frameRate, t: 1 / tickRate }[off[2]];
      return n * unit;
    }
    let clock2 = /^(\d+):(\d{2}):(\d{2}(?:\.\d+)?)(?::(\d+(?:\.\d+)?))?$/.exec(s);
    return clock2 ? Number(clock2[1]) * 3600 + Number(clock2[2]) * 60 + Number(clock2[3]) + (clock2[4] ? Number(clock2[4]) / frameRate : 0) : NaN;
  }
  function parseTtml(body) {
    let tt = /<tt\b([^>]*)>/.exec(body)?.[1] ?? "", fps = Number(attr(tt, "ttp:frameRate")), [num, den] = (attr(tt, "ttp:frameRateMultiplier") ?? "").trim().split(/\s+/).map(Number), frameRate = (fps || 30) * (num > 0 && den > 0 ? num / den : 1), tickRate = Number(attr(tt, "ttp:tickRate")) || (fps ? frameRate * (Number(attr(tt, "ttp:subFrameRate")) || 1) : 1), cues = [];
    for (let m of body.matchAll(/<p\b([^>]*?)(?:\/>|>([\s\S]*?)<\/p>)/g)) {
      let a = m[1], start = ttmlTime(attr(a, "begin"), tickRate, frameRate), end = ttmlTime(attr(a, "end"), tickRate, frameRate);
      Number.isFinite(end) || (end = start + (ttmlTime(attr(a, "dur"), tickRate, frameRate) || 2));
      let text = (m[2] ?? "").replace(/<span\b[^>]*\bruby\s*=\s*["']text["'][^>]*>[\s\S]*?<\/span>/g, "").replace(/<br\s*\/?>/gi, " ");
      Number.isFinite(start) && cues.push({ start, end, text });
    }
    return tidy(cues);
  }
  function parseVtt(body) {
    let cues = [], ts = (s) => s.trim().split(":").map(Number).reduce((acc, n) => acc * 60 + n, 0);
    for (let block of body.split(/\n\n+/)) {
      let m = /([\d:.]+)\s+-->\s+([\d:.]+)[^\n]*\n([\s\S]+)/.exec(block);
      if (!m) continue;
      let text = m[3].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      text && cues.push({ start: ts(m[1]), end: ts(m[2]), text });
    }
    return tidy(cues);
  }
  var ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", lrm: "", rlm: "" };
  function cleanText(s) {
    return s.replace(/<\/?[a-zA-Z][^>]*>/g, "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === "#") {
        let n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 1114112 ? String.fromCodePoint(n) : "";
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    }).replace(/[\u200b-\u200f\u2028\u2029\ufeff\u00ad]/g, "").replace(/\s+/g, " ").trim();
  }
  var SOUND_ONLY = /^[\[(（【♪♫\s]*(音樂|音乐|掌聲|笑聲|music|applause|laughter|♪|♫)[\])）】♪♫\s]*$|^\s*[\[(（【［]\s*[㐀-䶿一-鿿]{1,6}\s*[\])）】］]\s*$/i;
  function tidy(cues) {
    cues = cues.map((c) => ({ ...c, text: cleanText(c.text) })).filter((c) => c.text && !SOUND_ONLY.test(c.text) && Number.isFinite(c.start) && Number.isFinite(c.end) && c.end >= c.start), cues.sort((a, b) => a.start - b.start);
    let out = [];
    for (let c of cues) {
      let prev = out[out.length - 1];
      if (prev && prev.text === c.text && c.start - prev.end < 0.5) {
        prev.end = Math.max(prev.end, c.end);
        continue;
      }
      prev && prev.end > c.start && (prev.end = Math.max(prev.start + 0.3, c.start)), out.push({ ...c });
    }
    return out;
  }
  function alignTranslation(src, tr) {
    let j = 0;
    return src.map((c) => {
      for (; j < tr.length && tr[j].end <= c.start; ) j++;
      let parts = [], best = "", bestOverlap = 0;
      for (let k = j; k < tr.length && tr[k].start < c.end; k++) {
        let t = tr[k], overlap = Math.min(c.end, t.end) - Math.max(c.start, t.start), mid = (t.start + t.end) / 2;
        mid >= c.start && mid < c.end && parts.push(t.text), overlap > bestOverlap && (bestOverlap = overlap, best = t.text);
      }
      return parts.length ? parts.join(" ") : best;
    });
  }
  function cueAt(cues, t) {
    let lo = 0, hi = cues.length - 1, ans = -1;
    for (; lo <= hi; ) {
      let mid = lo + hi >> 1;
      cues[mid].start <= t ? (ans = mid, lo = mid + 1) : hi = mid - 1;
    }
    return ans >= 0 && t < cues[ans].end ? ans : -1;
  }
  function cueBefore(cues, t) {
    let lo = 0, hi = cues.length - 1, ans = -1;
    for (; lo <= hi; ) {
      let mid = lo + hi >> 1;
      cues[mid].start <= t ? (ans = mid, lo = mid + 1) : hi = mid - 1;
    }
    return ans;
  }
  var HAN = /[㐀-䶿一-鿿豈-﫿]/, latinWords = (s) => (s.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) ?? []).length;
  function splitNote(line) {
    let notes = [], text = line.replace(/[(（[［【]([^()（）[\]［］【】]*)[)）\]］】]/g, (all, inner) => HAN.test(inner) || latinWords(inner) < 4 ? all : (notes.push(inner.trim()), " "));
    return text = text.replace(/(?<![A-Za-z])(?:note|n\.b\.|p\.?s\.?)\s*[:：][^㐀-䶿一-鿿豈-﫿]*$/i, (note2) => latinWords(note2) < 3 ? note2 : (notes.push(note2.trim()), "")), notes.length ? { text: text.replace(/\s+/g, " ").trim(), note: notes.join(" ") } : { text: line, note: "" };
  }
  function stripNote(tr, note2) {
    let words = note2.match(/[A-Za-z0-9]+/g);
    if (!tr || !words || words.length < 3) return tr;
    let re = new RegExp(`[(\uFF08[]?\\s*${words.join("[^A-Za-z0-9]+")}[^A-Za-z0-9()\uFF08\uFF09[\\]]*[)\uFF09\\]]?`, "i");
    return tr.replace(re, " ").replace(/\s+/g, " ").trim();
  }

  // src/youtube/captions.ts
  var ZH_ORDER = ["zh-TW", "zh-Hant", "zh-HK", "zh", "zh-Hans", "zh-CN", "zh-SG"];
  function pickChinese(tracks) {
    let zh = tracks.filter((t) => /^zh\b/i.test(t.languageCode)), score = (t) => {
      let i = ZH_ORDER.findIndex((c) => c.toLowerCase() === t.languageCode.toLowerCase());
      return (t.kind === "asr" ? 100 : 0) + (i < 0 ? 50 : i);
    };
    return zh.sort((a, b) => score(a) - score(b))[0];
  }
  function pickTranslation(tracks, lang) {
    return tracks.find((t) => t.languageCode.split("-")[0] === lang && t.kind !== "asr");
  }
  function urlInfo(url) {
    let u = new URL(url);
    return {
      lang: u.searchParams.get("lang") ?? "",
      tlang: u.searchParams.get("tlang") ?? "",
      kind: u.searchParams.get("kind") ?? "",
      v: u.searchParams.get("v") ?? ""
    };
  }

  // src/subs/base.ts
  init_browser_shim();

  // src/shared/dict.ts
  init_browser_shim();
  var CJK = /[㐀-䶿一-鿿豈-﫿]/;

  // src/shared/pinyin.ts
  init_browser_shim();
  var MARKS = {
    a: ["\u0101", "\xE1", "\u01CE", "\xE0", "a"],
    e: ["\u0113", "\xE9", "\u011B", "\xE8", "e"],
    i: ["\u012B", "\xED", "\u01D0", "\xEC", "i"],
    o: ["\u014D", "\xF3", "\u01D2", "\xF2", "o"],
    u: ["\u016B", "\xFA", "\u01D4", "\xF9", "u"],
    \u00FC: ["\u01D6", "\u01D8", "\u01DA", "\u01DC", "\xFC"]
  };
  function syllableToMarked(syl) {
    let m = /^([a-zA-Z:üÜ]+)([1-5])$/.exec(syl);
    if (!m) return syl.toLowerCase();
    let [, raw, toneStr] = m, tone = Number(toneStr) - 1, base = raw.toLowerCase().replace(/u:/g, "\xFC").replace(/v/g, "\xFC"), idx = base.search(/[ae]/);
    if (idx < 0 && (idx = base.indexOf("ou")), idx < 0) {
      for (let i = base.length - 1; i >= 0; i--)
        if ("aeiou\xFC".includes(base[i])) {
          idx = i;
          break;
        }
    }
    if (idx < 0) return base;
    let marked = MARKS[base[idx]][tone];
    return base.slice(0, idx) + marked + base.slice(idx + 1);
  }
  function numberedToMarked(py, joined = !0) {
    let sylls = py.split(/\s+/).filter(Boolean).map(syllableToMarked);
    return joined ? sylls.reduce((acc, s, i) => i > 0 && /^[aeoāáǎàēéěèōóǒò]/i.test(s) ? acc + "'" + s : acc + s, "") : sylls.join(" ");
  }

  // src/shared/zhuyin.ts
  init_browser_shim();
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
  function zhuyinParts(syl) {
    let p = parseNumbered(syl);
    return p ? p.letters ? { letters: p.tone === 5 ? `\u02D9${p.letters}` : p.letters, tone: p.tone === 5 ? "" : TONE_MARK[p.tone], er: p.er ? "\u3126" : "" } : { letters: "\u3126", tone: "", er: "" } : null;
  }
  function pron(numbered, mode, joined = !0) {
    return mode === "zhuyin" ? numberedToZhuyin(numbered) : numberedToMarked(numbered, joined);
  }
  function zhuyinWord(word, numbered, doc = document) {
    let chars = [...word], sylls = numbered.split(/\s+/).filter(Boolean);
    if (chars.length !== sylls.length) return null;
    let parts = sylls.map(zhuyinParts);
    if (parts.some((p) => !p)) return null;
    let box2 = doc.createElement("span");
    return box2.className = "zyw over", chars.forEach((ch, i) => box2.append(zhuyinChar(ch, parts[i], doc))), box2;
  }
  function zhuyinChar(ch, p, doc = document) {
    let c = doc.createElement("span");
    return c.className = "zy", c.dataset.over = p.letters + p.tone + p.er, c.textContent = ch, c;
  }

  // src/content/lookup.ts
  init_browser_shim();
  var cache = /* @__PURE__ */ new Map();
  async function lookupText(text) {
    let key = text.slice(0, 8), hit = cache.get(key);
    if (hit) return hit;
    let res = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "lookup", text: key });
    return cache.size > 300 && cache.clear(), cache.set(key, res), res;
  }

  // src/content/keys.ts
  init_browser_shim();

  // src/shared/keys.ts
  init_browser_shim();
  var KEY_ACTIONS = {
    fresh: { label: "\u65B0 Fresh", group: "card", key: "1" },
    learning: { label: "\u5B78 Learning", group: "card", key: "2" },
    known: { label: "\u719F Known", group: "card", key: "3" },
    remove: { label: "Remove from your list", group: "card", key: "0" },
    say: { label: "Say it", group: "card", key: "v" },
    images: { label: "Images", group: "card", key: "i" },
    prev: { label: "Previous line", group: "yt", key: "a" },
    replay: { label: "Replay line", group: "yt", key: "s" },
    next: { label: "Next line", group: "yt", key: "d" },
    loop: { label: "Loop line", group: "yt", key: "r" },
    shadow: { label: "Shadowing", group: "yt", key: "q" },
    pinyin: { label: "Pronunciation", group: "yt", key: "p" },
    english: { label: "English line", group: "yt", key: "x" },
    transcript: { label: "Transcript", group: "yt", key: "e" }
  };
  function keyOf(s, action) {
    return s.keys?.[action] ?? KEY_ACTIONS[action].key;
  }
  function keyLabel(key) {
    return key === " " ? "Space" : key.length === 1 ? key.toUpperCase() : key.replace(/^Arrow/, "");
  }
  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }
  function actionFor(s, e, group) {
    let k = keyName(e);
    for (let a of Object.keys(KEY_ACTIONS))
      if (KEY_ACTIONS[a].group === group && keyOf(s, a) === k) return a;
  }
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

  // src/content/keys.ts
  function isTyping(e) {
    if (e.isComposing) return !0;
    let t = target(e);
    return !!t && (t.isContentEditable || !!t.hasAttribute?.("data-typing") || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName ?? ""));
  }
  function target(e) {
    return e.composedPath?.()[0] ?? e.target;
  }
  function inOwnBox(e) {
    return !!target(e)?.hasAttribute?.("data-typing");
  }
  var typedAt = 0;
  function cardTakes(e, shownAgo, onCard = !1) {
    if (!isTyping(e)) return !0;
    if (e.isComposing || inOwnBox(e)) return !1;
    let action = e.key === "Escape" ? "esc" : actionFor(state.settings, e, "card");
    return onCard && action || action && /^(\d|Escape)$/.test(e.key) && shownAgo < Date.now() - typedAt ? !0 : (/^(Shift|Control|Alt|Meta|CapsLock)$/.test(e.key) || (typedAt = Date.now()), !1);
  }
  function guardKeys(w2, keys) {
    w2.addEventListener(
      "keydown",
      (e) => {
        let own = inOwnBox(e);
        keys.fn?.(e), own && e.stopImmediatePropagation();
      },
      !0
    );
    for (let t of ["keyup", "keypress"])
      w2.addEventListener(t, (e) => inOwnBox(e) && e.stopImmediatePropagation(), !0);
  }
  function onKeydown(fn) {
    let w2 = window;
    w2.__cbKeys || (w2.__cbKeys = {}, guardKeys(window, w2.__cbKeys)), w2.__cbKeys.fn = fn;
  }

  // src/subs/controls.ts
  init_browser_shim();

  // src/subs/controls.css
  var controls_default = `:host {
  all: initial;
  --bg: rgba(255, 255, 255, 0.97);
  --line: #e9e1d7;
  --text: #1e1a18;
  --text2: #5e5650;
  --text3: #958c85;
  --fresh: #ef2f42;
  --learning: #ffc81f;
  --known: #1fae4f;
  --sans: -apple-system, 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei', system-ui, sans-serif;
}
:host([hidden]) { display: none; }

/* The switch sits in YouTube's control bar. */
.switch {
  all: unset;
  cursor: pointer;
  height: 100%;
  min-height: 36px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  vertical-align: top;
  opacity: 0.9;
}
.switch:hover { opacity: 1; }
.switch .zh { font: 600 15px/1 var(--sans); color: #fff; }
.switch .track {
  position: relative;
  width: 28px;
  height: 14px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.3);
  transition: background 0.15s;
}
.switch .knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.15s;
}
.switch.on .track { background: var(--known); }
.switch.on .knob { transform: translateX(14px); }

/* Netflix: no room in its control bar, so the switch floats at the top right of the player
   while Netflix's controls show, and the panel opens below it. */
:host(.nf.sw) { position: absolute; top: 3%; right: 7%; z-index: 10002; }
:host(.nf) .panel, :host(.nf) .toast, :host(.nf) .pill { z-index: 10002; }
:host(.nf) .switch {
  height: 40px;
  padding: 0 12px;
  border-radius: 20px;
  background: rgba(24, 20, 18, 0.55);
  gap: 8px;
}
:host(.nf) .switch .zh { font-size: 18px; }
:host(.nf) .panel { top: calc(3% + 48px); bottom: auto; right: 7%; }

/* The panel and toast live inside the player. */
.panel {
  position: absolute;
  right: 12px;
  bottom: 60px;
  z-index: 71;
  width: 322px;
  box-sizing: border-box;
  padding: 12px 14px 12px;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 10px;
  font: 13px/1.45 var(--sans);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25);
}
.panel[hidden], .toast[hidden] { display: none; }
.big { font-size: 13px; color: var(--text2); }
.big b { font-size: 26px; font-weight: 600; color: var(--known); margin-right: 5px; }
.gear { all: unset; position: absolute; top: 8px; right: 10px; cursor: pointer; font-size: 15px; line-height: 1; padding: 4px; border-radius: 6px; color: var(--text3); }
.gear:hover { color: var(--text); background: var(--line); }
.bar { display: flex; height: 6px; margin: 8px 0 2px; border-radius: 3px; overflow: hidden; background: var(--line); }
.seg { display: block; flex-basis: 0; }
.seg.known { background: var(--known); }
.seg.learning { background: var(--learning); }
.seg.fresh { background: var(--fresh); }
.seg.new { background: #d6cec5; }
.chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; }
.chips + .chips { margin-top: 6px; }
.chip:hover { border-color: var(--text3); color: var(--text); }
.chip.on:hover { color: #fff; }
.chip {
  all: unset;
  cursor: pointer;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--line);
  color: var(--text2);
  font-size: 12.5px;
}
.chip.on { color: #fff; border-color: var(--text); background: var(--text); }
.chip.on kbd { color: #d6cec5; }
.chip kbd { font: 600 10px var(--sans); color: var(--text3); margin-left: 5px; }

.toast {
  position: absolute;
  left: 50%;
  top: 14%;
  transform: translateX(-50%);
  z-index: 71;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--bg);
  color: var(--text);
  font: 500 14px/1.3 var(--sans);
  pointer-events: none;
}

.note { margin-top: 6px; font-size: 12px; color: var(--text3); }
.note.err { color: var(--fresh); }
.gem { margin-top: 8px; }

/* Gemini progress: a bar in the panel and a pill on the video. */
.gbar { height: 4px; margin: 6px 0 4px; border-radius: 2px; background: var(--line); overflow: hidden; }
.gbar i { display: block; height: 100%; background: var(--known); transition: width 0.4s ease; }
.pill {
  position: absolute;
  left: 12px;
  top: 12px;
  z-index: 71;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(24, 20, 18, 0.75);
  color: #fff;
  font: 500 12px/1.3 var(--sans);
  pointer-events: none;
}
.pill[hidden] { display: none; }
`;

  // src/subs/controls.ts
  var MODES = ["show", "blur", "hide"], TOAST = {
    prev: () => "\u25C0 previous line",
    replay: () => "\u21BA replay line",
    next: () => "next line \u25B6",
    loop: (s) => s.looping ? "\u21BB looping this line" : "loop off",
    shadow: (s) => s.shadowing ? "shadowing on" : "shadowing off",
    pinyin: () => `${state.settings.pron === "zhuyin" ? "zhuyin" : "pinyin"} ${state.settings.pinyin ? "on" : "off"}`,
    transcript: (s) => s.transcript.open ? "transcript open" : "transcript closed",
    english: () => `English ${state.settings.translation === "show" ? "shown" : state.settings.translation === "blur" ? "blurred" : "hidden"}`
  };
  function el(tag, cls, ...kids) {
    let e = document.createElement(tag);
    cls && (e.className = cls);
    for (let k of kids) k && e.append(k);
    return e;
  }
  var Controls = class {
    subs;
    switchHost;
    switchRoot;
    panelHost;
    panelRoot;
    panel;
    toast;
    pill;
    hideTimer;
    toastTimer;
    lastKey = "";
    constructor(subs) {
      this.subs = subs;
      let mode = "closed";
      this.switchHost = document.createElement("span"), this.switchHost.dataset.cbOwn = "", this.switchRoot = this.switchHost.attachShadow({ mode });
      let s1 = document.createElement("style");
      s1.textContent = controls_default;
      let btn = el("button", "switch", el("span", "zh", "\u4E2D"), el("span", "track", el("span", "knob")));
      btn.setAttribute("aria-label", "Chinese Brain subtitles"), this.switchRoot.append(s1, btn), btn.addEventListener("click", (e) => {
        e.stopPropagation(), import_browser_polyfill_min.default.runtime.sendMessage({ type: "saveSettings", settings: { ytEnabled: !state.settings.ytEnabled } });
      }), this.panelHost = document.createElement("div"), this.panelHost.dataset.cbOwn = "", this.panelRoot = this.panelHost.attachShadow({ mode });
      let s2 = document.createElement("style");
      s2.textContent = controls_default, this.panel = el("div", "panel"), this.panel.hidden = !0, this.toast = el("div", "toast"), this.toast.hidden = !0, this.pill = el("div", "pill"), this.pill.hidden = !0, this.panelRoot.append(s2, this.panel, this.toast, this.pill);
      for (let t of ["click", "mousedown", "mouseup", "dblclick", "pointerdown", "pointerup"])
        this.switchHost.addEventListener(t, (e) => e.stopPropagation()), this.panelHost.addEventListener(t, (e) => e.stopPropagation());
      let enter = () => {
        clearTimeout(this.hideTimer), this.panel.hidden = !1, this.render();
      }, leave = () => {
        clearTimeout(this.hideTimer), this.hideTimer = setTimeout(() => {
          this.panel.hidden = !0, this.lastKey = "", this.render();
        }, 280);
      };
      this.switchHost.addEventListener("mouseenter", enter), this.switchHost.addEventListener("mouseleave", leave), this.panel.addEventListener("mouseenter", enter), this.panel.addEventListener("mouseleave", leave);
    }
    /** (Re)insert into the player; players rebuild their control bars on their own schedule. */
    mount() {
      this.switchHost.classList.add(this.subs.site, "sw"), this.panelHost.classList.add(this.subs.site), this.subs.placeControls(this.switchHost, this.panelHost), this.render();
    }
    /** The panel is open (the site keeps its controls, and our switch, showing meanwhile). */
    get panelOpen() {
      return !this.panel.hidden;
    }
    render() {
      let s = state.settings;
      if (this.switchHost.hidden = !this.subs.videoActive || !this.subs.switchVisible(), this.switchRoot.querySelector(".switch")?.classList.toggle("on", s.ytEnabled), this.updatePill(), this.panel.hidden) return;
      let key = JSON.stringify([s, this.subs.counts, this.subs.looping, this.subs.shadowing, this.subs.trackName, this.subs.transcript.open, this.subs.gemini, this.subs.captionState]);
      if (key === this.lastKey) return;
      this.lastKey = key;
      let c = this.subs.counts, total = c.known + c.learning + c.fresh + c.new, pct = (n) => total ? Math.round(n / total * 100) : 0, seg = (k, label) => {
        let b = el("i", `seg ${k}`);
        return b.style.flexGrow = String(c[k]), b.setAttribute("aria-label", `${label}: ${pct(c[k])}%`), b;
      }, chip = (label, action, on, act, tip = "") => {
        let key2 = action && keyOf(s, action), b = el("button", `chip${on ? " on" : ""}`, label, key2 ? el("kbd", "", keyLabel(key2)) : null);
        return tip && b.setAttribute("aria-label", key2 ? `${tip} (${keyLabel(key2)})` : tip), b.addEventListener("click", () => {
          act(), setTimeout(() => this.render(), 50);
        }), b;
      }, save = (settings) => import_browser_polyfill_min.default.runtime.sendMessage({ type: "saveSettings", settings }), gear = el("button", "gear", "\u2699");
      gear.setAttribute("aria-label", "Settings"), gear.addEventListener("click", () => void import_browser_polyfill_min.default.runtime.sendMessage({ type: "openOptions" })), this.panel.replaceChildren(
        gear,
        total ? el(
          "div",
          "cov",
          el("div", "big", el("b", "", `${pct(c.known)}%`), "known"),
          el("div", "bar", seg("known", "\u719F Known"), seg("learning", "\u5B78 Learning"), seg("fresh", "\u65B0 Fresh"), seg("new", "Not in your list"))
        ) : this.noCaptions(),
        total && this.geminiStatus() || "",
        el(
          "div",
          "chips",
          chip("\u25C0", "prev", !1, () => this.subs.seekLine(-1), "Previous line"),
          chip("\u21BA", "replay", !1, () => this.subs.seekLine(0), "Replay line"),
          chip("\u25B6", "next", !1, () => this.subs.seekLine(1), "Next line"),
          chip("Loop", "loop", this.subs.looping, () => this.subs.toggleLoop(), "Repeat this line"),
          chip("Shadow", "shadow", this.subs.shadowing, () => this.subs.toggleShadow(), "Pause after each line so you can repeat it")
        ),
        el(
          "div",
          "chips",
          chip(s.pron === "zhuyin" ? "Zhuyin" : "Pinyin", "pinyin", s.pinyin, () => save({ pinyin: !s.pinyin }), "Pronunciation over the words"),
          chip(s.translation === "blur" ? "English (blur)" : "English", "english", s.translation !== "hide", () => save({ translation: MODES[(MODES.indexOf(s.translation) + 1) % 3] }), "Shown, blurred until you hover, or hidden"),
          chip("Transcript", "transcript", this.subs.transcript.open, () => this.subs.transcript.toggle())
        )
      );
    }
    /** Captions not here (yet): say which, and offer Gemini when the video has none. */
    noCaptions() {
      let g = this.subs.gemini, cs = this.subs.captionState;
      if (g.state !== "working" && (cs === "finding" || cs === "loading")) {
        let what = this.subs.site === "nf" ? "subtitles" : "captions";
        return el("div", "cov", el("div", "note", cs === "finding" ? `Looking for ${what}\u2026` : `Loading ${what}\u2026`));
      }
      let box2 = el("div", "cov", el("div", "", this.subs.site === "nf" ? "No Chinese subtitles." : "No Chinese captions."));
      if (!this.subs.canGemini) return box2;
      if (g.state === "working")
        return box2.append(el("div", "note", this.progressText())), box2;
      let b = el("button", "chip on", state.settings.geminiKey ? "Make subtitles with Gemini" : "Add a Gemini key to make them");
      return state.settings.geminiKey ? b.addEventListener("click", () => void this.subs.transcribeWithGemini()) : b.addEventListener("click", () => void import_browser_polyfill_min.default.runtime.sendMessage({ type: "openOptions", hash: "gemini" })), box2.append(el("div", "gem", b)), state.settings.geminiKey && box2.append(el("div", "note", "Sends this video's link to Google Gemini.")), g.state === "error" && box2.append(el("div", "note err", g.error ?? "Something went wrong.")), box2;
    }
    /** Gemini's progress, from the timestamps it has written so far (so the percentage is real). */
    progressText() {
      let g = this.subs.gemini;
      if (g.pct == null) return el("div", "", "Making subtitles with Gemini\u2026");
      let pct = Math.round(g.pct * 100), bar = el("div", "gbar", el("i"));
      return bar.firstChild.style.width = `${pct}%`, el("div", "", el("div", "", pct ? `Gemini subtitles: ${pct}%` : "Gemini is listening\u2026"), bar);
    }
    /** A small pill on the video while Gemini works, so progress shows without opening the panel. */
    updatePill() {
      let g = this.subs.gemini, on = g.state === "working";
      this.pill.hidden = !on, on && (this.pill.textContent = g.pct ? `Gemini subtitles ${Math.round(g.pct * 100)}%` : "Gemini subtitles\u2026");
    }
    /** Gemini still working on, or stuck on, some parts of a video that already shows lines. */
    geminiStatus() {
      let g = this.subs.gemini;
      if (g.state === "working") return el("div", "note", this.progressText());
      if (g.state !== "error") {
        if (!this.subs.trackName.startsWith("Gemini")) return null;
        let redo = el("button", "chip", "Redo subtitles");
        return redo.addEventListener("click", () => void this.subs.redoGemini()), el("div", "gem", redo);
      }
      let b = el("button", "chip", "Retry missing parts");
      return b.addEventListener("click", () => void this.subs.transcribeWithGemini()), el("div", "", el("div", "note err", g.error ?? "Something went wrong."), el("div", "gem", b));
    }
    flash(key) {
      let msg = TOAST[key];
      msg && setTimeout(() => {
        this.toast.textContent = msg(this.subs), this.toast.hidden = !1, clearTimeout(this.toastTimer), this.toastTimer = setTimeout(() => this.toast.hidden = !0, 1300), this.render();
      }, 60);
    }
  };

  // src/subs/transcript.ts
  init_browser_shim();

  // src/shared/time.ts
  init_browser_shim();
  function clock(secs) {
    let s = Math.max(0, Math.floor(secs)), h2 = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = String(s % 60).padStart(2, "0");
    return h2 ? `${h2}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }

  // src/subs/transcript.css
  var transcript_default = `:host {
  all: initial;
  --bg: #ffffff;
  --bg2: #f6f2ed;
  --line: #e9e1d7;
  --text: #1e1a18;
  --text2: #5e5650;
  --text3: #958c85;
  --fresh: #ef2f42;
  --learning: #ffc81f;
  --known: #1fae4f;
  --fresh-mark: #ffd3d8;
  --learning-mark: #ffe680;
  --known-mark: #c9eed5;
  --sans: -apple-system, 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei', system-ui, sans-serif;
  display: block;
}
:host(.side) { margin-bottom: 16px; }
:host(.over) { position: absolute; top: 12px; right: 12px; bottom: 64px; width: min(380px, 40%); z-index: 60; }
:host(.over.nf) { top: 12%; bottom: 20%; z-index: 10001; }

.box {
  height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
  font: 14px/1.5 var(--sans);
}
:host(.over) .box { background: rgba(255, 255, 255, 0.96); box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25); }
.top { display: flex; align-items: center; border-bottom: 1px solid var(--line); background: var(--bg2); }
.tabs { display: flex; flex: 1; }
.tabs button, .close { all: unset; cursor: pointer; padding: 9px 14px; color: var(--text2); font-size: 13px; }
.tabs button.on { color: var(--text); box-shadow: inset 0 -2px 0 var(--text); }
.close { font-size: 18px; padding: 4px 14px; }
.body { flex: 1; overflow-y: auto; padding: 6px 0 40px; scrollbar-width: thin; }

.line { display: grid; grid-template-columns: 46px 1fr; gap: 8px; padding: 5px 12px 5px 8px; cursor: pointer; border-left: 3px solid transparent; }
.line:hover { background: var(--bg2); }
.line.now { background: #eef0fb; border-left-color: var(--text); }
.time { all: unset; cursor: pointer; font-size: 11.5px; color: var(--text3); padding-top: 4px; text-align: right; }
.zh { font-size: 17px; line-height: 1.55; }
.tok { cursor: pointer; border-radius: 3px; }
.tok:hover, .tok.active { outline: 1.5px solid var(--text3); }
.tok.st-fresh { background: var(--fresh-mark); }
.tok.st-learning { background: var(--learning-mark); }
.tok.st-known { background: var(--known-mark); }
.en { font-size: 12.5px; color: var(--text2); }
.note { font-size: 12px; font-style: italic; color: var(--text3); }
.en.blur { filter: blur(4px); transition: filter 0.15s; }
.line:hover .en.blur { filter: none; }

.learnhead { padding: 8px 14px 10px; color: var(--text2); font-size: 13px; border-bottom: 1px solid var(--line); margin-bottom: 4px; }
.learn { display: grid; grid-template-columns: auto auto 1fr auto auto; gap: 2px 10px; align-items: baseline; padding: 6px 12px 6px 14px; cursor: pointer; border-left: 3px solid transparent; }
.learn:hover { background: var(--bg2); }
.learn.st-fresh { border-left-color: var(--fresh); }
.learn.st-learning { border-left-color: var(--learning); }
.lw { font-size: 18px; }
.lw rt { font-size: 0.6em; color: var(--text2); letter-spacing: -0.04em; }
.lpy { font-size: 12.5px; color: var(--text2); }
.lg { font-size: 12.5px; color: var(--text2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lc { font-size: 12px; color: var(--text3); }
.stamps { display: inline-flex; gap: 3px; }
.stamp { all: unset; cursor: pointer; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; color: var(--text3); border: 1px solid var(--line); }
.stamp.fresh.on { background: var(--fresh); border-color: var(--fresh); color: #fff; }
.stamp.learning.on { background: var(--learning); border-color: var(--learning); color: var(--text); }
.stamp.known.on { background: var(--known); border-color: var(--known); color: #fff; }
`;

  // src/subs/transcript.ts
  function zyRuby(word, numbered) {
    let chars = [...word], sylls = numbered.split(/\s+/).filter(Boolean);
    if (state.settings.pron !== "zhuyin" || sylls.length !== chars.length) return null;
    let ruby = document.createElement("ruby");
    return chars.forEach((c, i) => {
      let rt = document.createElement("rt");
      rt.textContent = numberedToZhuyin(sylls[i]), ruby.append(c, rt);
    }), ruby;
  }
  function el2(tag, cls, ...kids) {
    let e = document.createElement(tag);
    cls && (e.className = cls);
    for (let k of kids) k && e.append(k);
    return e;
  }
  var Transcript = class {
    subs;
    host;
    root;
    box;
    body;
    tabs;
    open = !1;
    tab = "lines";
    lineEls = [];
    active = -1;
    userScrollAt = 0;
    glossCache = /* @__PURE__ */ new Map();
    constructor(subs) {
      this.subs = subs, this.host = document.createElement("div"), this.host.dataset.cbOwn = "", this.root = this.host.attachShadow({ mode: "closed" });
      let style = document.createElement("style");
      style.textContent = transcript_default, this.tabs = el2("div", "tabs"), this.body = el2("div", "body");
      let close = el2("button", "close", "\xD7");
      close.setAttribute("aria-label", "Close"), close.addEventListener("click", () => this.toggle(!1)), this.box = el2("div", "box", el2("div", "top", this.tabs, close), this.body), this.root.append(style, this.box);
      for (let t of ["click", "mousedown", "mouseup", "dblclick", "pointerdown", "pointerup", "wheel"])
        this.host.addEventListener(t, (e) => e.stopPropagation());
      this.body.addEventListener("wheel", () => this.userScrollAt = Date.now(), { passive: !0 }), this.body.addEventListener("mouseover", (e) => {
        e.target.closest(".tok") && !this.subs.popupPinned && this.subs.showFor(e, !1);
      }), this.body.addEventListener("mouseout", (e) => {
        e.target.closest(".tok") && this.subs.hideCardSoon();
      }), this.body.addEventListener("click", (e) => this.onClick(e)), document.addEventListener("fullscreenchange", () => this.place()), state.onChange(() => this.open && this.render());
    }
    toggle(force) {
      this.suspended && force !== !1 || (this.open = force ?? !this.open, this.open ? (this.place(), this.render()) : (this.host.remove(), this.subs.setRightInset(0)));
    }
    suspended = !1;
    /** The subtitles switch: when off, the panel goes too (and comes back when switched on). */
    setSuspended(off) {
      off !== this.suspended && (this.suspended = off, off ? (this.host.remove(), this.subs.setRightInset(0)) : this.open && (this.place(), this.render()));
    }
    /** Called when the cues, tokens or translation change. */
    refresh() {
      this.open && this.render();
    }
    /** Mount beside the video (YouTube's side column) when the site has room, otherwise over the player. */
    place() {
      if (!this.open || this.suspended) return;
      let inSide = this.subs.placeTranscript(this.host);
      inSide != null && this.subs.setRightInset(inSide ? 0 : this.host.offsetWidth + 24);
    }
    /** Highlight the current line (and keep it in view unless the user is scrolling). */
    setActive(i) {
      if (!this.open || this.tab !== "lines" || i === this.active) return;
      this.lineEls[this.active]?.classList.remove("now"), this.active = i;
      let elx = this.lineEls[i];
      if (elx && (elx.classList.add("now"), Date.now() - this.userScrollAt > 4e3)) {
        let b = this.body, top = elx.offsetTop - b.clientHeight / 3;
        b.scrollTo({ top, behavior: "smooth" });
      }
    }
    render() {
      this.place();
      let tab = (id, label) => {
        let b = el2("button", id === this.tab ? "on" : "", label);
        return b.addEventListener("click", () => {
          this.tab = id, this.render();
        }), b;
      };
      this.tabs.replaceChildren(tab("lines", "Transcript"), tab("learn", "Learn first")), this.tab === "lines" ? this.renderLines() : this.renderLearn();
    }
    renderLines() {
      let { cues, tokens, trans, notes } = this.subs.data(), s = state.settings;
      this.lineEls = cues.map((c, i) => {
        let zh = el2("div", "zh");
        (tokens[i] ?? []).forEach((t, k) => {
          let text = t.trad ?? t.text;
          if (!t.word && !CJK.test(t.text)) return zh.append(text);
          let span = el2("span", "tok", text);
          span.dataset.k = String(k), span.dataset.line = String(i);
          let st = state.status(t.word);
          st && span.classList.add("st-" + st), zh.append(span);
        });
        let tr = stripNote(trans[i] ?? "", notes[i] ?? ""), en = s.translation !== "hide" && tr ? el2("div", `en${s.translation === "blur" ? " blur" : ""}`, tr) : null, note2 = notes[i] ? el2("div", "note", notes[i]) : null, line = el2("div", "line", el2("button", "time", clock(c.start)), el2("div", "txt", zh, note2, en));
        return line.dataset.i = String(i), line;
      }), this.body.replaceChildren(...this.lineEls);
      let cur = this.active;
      this.active = -1, this.setActive(cur >= 0 ? cur : this.subs.currentLine());
    }
    async renderLearn() {
      let { cues, tokens } = this.subs.data(), rows = /* @__PURE__ */ new Map(), total = 0, known = 0;
      tokens.forEach(
        (line, i) => line.forEach((t) => {
          if (!t.word || !CJK.test(t.text)) return;
          total++;
          let st = state.status(t.word);
          if (st === "known") return known++;
          let r = rows.get(t.word);
          r ? r.count++ : rows.set(t.word, { w: t.word, count: 1, first: i, status: st, py: t.py ?? "", g: "", zipf: 0 });
        })
      );
      let missing = [...rows.keys()].filter((w2) => !this.glossCache.has(w2));
      if (missing.length) {
        let res = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "glosses", words: missing });
        for (let [w2, v] of Object.entries(res)) this.glossCache.set(w2, v);
      }
      if (this.tab !== "learn" || this.subs.data().tokens !== tokens) return;
      for (let r of rows.values()) {
        let g = this.glossCache.get(r.w);
        g && Object.assign(r, { g: g.g, zipf: g.zipf, py: r.py || g.py });
      }
      let score = (r) => r.count * (1 + Math.max(0, r.zipf - 30) / 10), list = [...rows.values()].filter((r) => r.g).sort((a, b) => score(b) - score(a)).slice(0, 40), gained = known, top = list.slice(0, 15);
      for (let r of top) gained += r.count;
      let pct = (n) => total ? Math.round(n / total * 100) : 0, head = el2(
        "div",
        "learnhead",
        total ? `You know ${pct(known)}% of the words here. Learn the top ${top.length} below and that becomes ${pct(gained)}%.` : "No words yet."
      ), items = list.map((r) => {
        let stamps = el2("span", "stamps");
        for (let [s, zh] of [
          ["fresh", "\u65B0"],
          ["learning", "\u5B78"],
          ["known", "\u719F"]
        ]) {
          let b = el2("button", `stamp ${s}${r.status === s ? " on" : ""}`, zh);
          b.setAttribute("aria-label", s), b.addEventListener("click", (e) => {
            e.stopPropagation(), import_browser_polyfill_min.default.runtime.sendMessage({ type: "setStatus", word: r.w, status: r.status === s ? null : s });
          }), stamps.append(b);
        }
        let row = el2(
          "div",
          `learn${r.status ? " st-" + r.status : ""}`,
          el2("span", "lw", zyRuby(r.w, r.py) ?? r.w),
          el2("span", "lpy", zyRuby(r.w, r.py) ? "" : pron(r.py, state.settings.pron)),
          el2("span", "lg", r.g),
          el2("span", "lc", `\xD7${r.count}`),
          stamps
        );
        return row.setAttribute("aria-label", `${r.w}, first heard at ${clock(cues[r.first]?.start ?? 0)}`), row.dataset.seek = String(r.first), row;
      });
      this.body.replaceChildren(head, ...items);
    }
    onClick(e) {
      let t = e.target;
      if (t.closest(".tok")) {
        this.subs.showFor(e, !0);
        return;
      }
      let line = t.closest(".line");
      if (line) return this.subs.seekTo(Number(line.dataset.i));
      let learn = t.closest(".learn");
      learn && this.subs.seekTo(Number(learn.dataset.seek));
    }
  };

  // src/subs/overlay.css
  var overlay_default = `:host {
  all: initial;
  position: absolute;
  left: 0;
  right: 0;
  bottom: var(--up, 72px);
  z-index: 45;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  transition: bottom 0.15s ease;
  /* Light band (default) */
  --band: rgba(255, 255, 255, 0.9);
  --text: #1e1a18;
  --text2: #3f3833;
  --fresh: #ffccd2;
  --learning: #ffe066;
  --known: #c3ecd0;
  --hover: rgba(30, 26, 24, 0.1);
  --rt: #5e5650;
  --serif: 'Songti TC', 'Noto Serif TC', 'Noto Serif CJK TC', 'PMingLiU', serif;
  --sans: -apple-system, 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei', system-ui, sans-serif;
  --mono: ui-monospace, 'SF Mono', Menlo, monospace;
}
:host(.low) { bottom: var(--down, 3%); }
/* Netflix: its control bar is taller, and its own layers sit above a small z-index. */
:host(.nf) { z-index: 10000; --up: 17%; --down: 8%; }
/* Dark band (setting): status shown as text color. */
:host(.dark) {
  --band: rgba(24, 20, 18, 0.8);
  --text: #ffffff;
  --text2: #efe6dc;
  --hover: rgba(255, 255, 255, 0.18);
  --rt: #e3d8cc;
}
:host([hidden]) { display: none; }

.box {
  pointer-events: auto;
  max-width: 88%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15em;
  font-size: var(--fs, 30px);
}
.zh {
  background: var(--band);
  color: var(--text);
  padding: 0.12em 0.45em 0.16em;
  border-radius: 0.18em;
  font: 400 1em/1.45 var(--sans);
  letter-spacing: 0.03em;
  text-align: center;
}
.zh:empty, .tr:empty { display: none; }
.tok { cursor: pointer; border-radius: 0.12em; padding: 0 0.02em; }
.tok:hover, .tok.active { box-shadow: 0 0 0 2px var(--hover); }
.tok.st-fresh { background: var(--fresh); }
.tok.st-learning { background: var(--learning); }
.tok.st-known { background: var(--known); }
:host(.dark) .tok.st-fresh { background: none; color: #ff6b7a; }
:host(.dark) .tok.st-learning { background: none; color: #ffd84a; }
:host(.dark) .tok.st-known { background: none; color: #5fe08a; }
ruby { ruby-position: over; }
rt { font: 400 0.34em/1 var(--sans); color: var(--rt); opacity: 0.7; letter-spacing: 0; }
/* \u6CE8\u97F3: a touch larger and darker, its strokes are finer than pinyin's letters. */
ruby.zy rt { font-size: 0.36em; opacity: 0.85; }

.note {
  background: var(--band);
  color: var(--text2);
  padding: 0.08em 0.5em 0.12em;
  border-radius: 0.18em;
  font: italic 400 0.5em/1.4 var(--sans);
  text-align: center;
  max-width: 46em;
}
.note:empty { display: none; }
.tr {
  background: var(--band);
  color: var(--text2);
  padding: 0.1em 0.5em 0.14em;
  border-radius: 0.18em;
  font: 400 0.62em/1.4 var(--sans);
  text-align: center;
  transition: filter 0.15s;
}
.tr.blur { filter: blur(5px); }
.tr.blur:hover { filter: none; }
`;

  // src/subs/base.ts
  var TRANSLATION_MODES = ["show", "blur", "hide"], VideoSubs = class {
    popup;
    /** The video being watched ('' when none). */
    videoId = "";
    src;
    cues = [];
    tokens = [];
    trans = [];
    /** English asides split off the Chinese lines ("(Note: …)"), shown on their own line. */
    notes = [];
    trCues;
    idx = -2;
    loop = !1;
    shadow = !1;
    shadowDone = -1;
    pausedByUs = !1;
    requestedTr = !1;
    watchSecs = 0;
    lastTick = 0;
    host;
    root;
    zh;
    note;
    tr;
    controls;
    transcript;
    /** Share of this video's words (running count) per status; 'new' = not in the list. */
    counts = { fresh: 0, learning: 0, known: 0, new: 0 };
    fallbackTimer;
    domObserver;
    /** True when mirroring the site's on-screen subtitles (no track was captured). */
    live = !1;
    wasOn = !1;
    hoverArmed = !1;
    cssDone = !1;
    pendingCues;
    shadowTimer;
    videoTitle = "";
    /** Gemini subtitles for videos without Chinese ones (YouTube only). */
    gemini = { state: "idle" };
    /** The site's track list was read for this video. */
    tracksRead = !1;
    constructor(popup) {
      this.popup = popup, this.host = document.createElement("div"), this.host.dataset.cbOwn = "", this.host.hidden = !0, this.root = this.host.attachShadow({ mode: "closed" });
      let style = document.createElement("style");
      style.textContent = overlay_default;
      let box2 = document.createElement("div");
      box2.className = "box", this.zh = document.createElement("div"), this.zh.className = "zh", this.note = document.createElement("div"), this.note.className = "note", this.tr = document.createElement("div"), this.tr.className = "tr", box2.append(this.zh, this.note, this.tr), this.root.append(style, box2);
      for (let t of ["click", "mousedown", "mouseup", "dblclick", "pointerdown", "pointerup", "touchstart"])
        this.host.addEventListener(t, (e) => e.stopPropagation());
      box2.addEventListener("mouseenter", () => this.hoverArmed = !0), box2.addEventListener("mousemove", () => {
        this.hoverArmed && (this.hoverArmed = !1, this.hoverPause(!0));
      }), box2.addEventListener("mouseleave", () => this.hoverPause(!1)), this.zh.addEventListener("mouseover", (e) => this.onTokenHover(e)), this.zh.addEventListener("mouseout", () => this.popup.hideSoon()), this.zh.addEventListener("click", (e) => this.onTokenClick(e)), this.popup.onHide(() => {
        this.clickStamped = "", this.shownAt = "", this.maybeResume();
      }), this.controls = new Controls(this), this.transcript = new Transcript(this), state.onChange(() => {
        this.applyEnabled(), this.renderLine(!0);
      }), onKeydown((e) => this.onKey(e)), window.addEventListener("pagehide", () => this.flushWatch()), new ResizeObserver(() => this.resize()).observe(document.documentElement), this.tick = this.tick.bind(this);
    }
    videoEl = null;
    video() {
      if (this.videoEl?.isConnected) return this.videoEl;
      this.videoEl = this.findVideo();
      for (let ev of ["play", "playing", "seeked", "loadeddata", "ratechange"]) this.videoEl?.addEventListener(ev, () => this.wake());
      return this.videoEl;
    }
    /** The video's position in the subtitles' time (seconds). */
    now(v) {
      return v.currentTime;
    }
    /** Jump to a time in the subtitles' time (seconds). */
    seekVideo(t) {
      let v = this.video();
      v && (v.currentTime = t);
    }
    pauseVideo() {
      this.video()?.pause();
    }
    playVideo() {
      this.video()?.play();
    }
    /** Light on the browser: the per-frame loop runs only while a video with subtitles plays. */
    ticking = !1;
    wake() {
      this.ticking || (this.ticking = !0, this.lastTick = 0, requestAnimationFrame(this.tick));
    }
    /** While the frame loop sleeps (paused video), still follow the site's controls showing and hiding. */
    followControls() {
      this.ticking || this.setLow(!this.controlsShown());
    }
    /** Our line drops when the site's controls hide; the switch may follow them (switchVisible). */
    setLow(low) {
      this.host.classList.contains("low") !== low && (this.host.classList.toggle("low", low), this.controls.render());
    }
    /** Whether the 中 switch shows now (YouTube: always, it sits in the control bar). */
    switchVisible() {
      return !0;
    }
    reset() {
      clearTimeout(this.fallbackTimer), this.tracksRead = !1, this.domObserver?.disconnect(), this.domObserver = void 0, this.live = !1, this.src = void 0, this.cues = [], this.tokens = [], this.trans = [], this.notes = [], this.trCues = void 0, this.idx = -2, this.requestedTr = !1, this.gemini = { state: "idle" }, this.counts = { fresh: 0, learning: 0, known: 0, new: 0 }, this.clickStamped = "", this.pendingCues = void 0, clearTimeout(this.shadowTimer), this.loop = !1, this.shadow = !1, this.host.hidden = !0, document.documentElement.classList.remove("cb-subs-on"), this.transcript?.refresh();
    }
    /** What the panel says about subtitles: still looking, loading the Chinese track, none, or ready. */
    get captionState() {
      return this.cues.length ? "ready" : this.src ? "loading" : this.tracksRead ? "none" : "finding";
    }
    /**
     * Fallback when no subtitle track was captured: read the text the site renders on screen
     * and show it as a single live line (no timing, no second line). Keeps lookup and coloring working.
     */
    startDomFallback() {
      let p = this.nativeTextRoot() ?? this.playerEl();
      if (!p || this.domObserver) return;
      this.live = !0;
      let last = "", read = async () => {
        let root = this.nativeTextRoot(), text = root ? this.nativeText(root).trim() : "";
        if (text === last || !this.live || (last = text, !CJK.test(text))) return;
        let id = this.videoId, split = splitNote(text), [toks] = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "segment", lines: [split.text] });
        this.videoId !== id || !this.live || (this.cues = [{ start: 0, end: Number.MAX_SAFE_INTEGER, text: split.text }], this.tokens = [toks], this.notes = [split.note], this.trans = [], this.idx = -2, this.mount());
      };
      this.domObserver = new MutationObserver(() => void read()), this.domObserver.observe(p, { subtree: !0, childList: !0, characterData: !0 }), read();
    }
    async setSource(raw) {
      this.live && (this.live = !1, this.domObserver?.disconnect(), this.domObserver = void 0);
      let id = this.videoId, split = raw.map((c) => splitNote(c.text)), cues = raw.map((c, i) => ({ ...c, text: split[i].text }));
      this.pendingCues = cues;
      let tokens = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "segment", lines: cues.map((c) => c.text) });
      this.videoId !== id || this.pendingCues !== cues || (this.cues = cues, this.tokens = tokens, this.notes = split.map((x) => x.note), this.idx = -2, this.videoTitle = this.pageTitle(), this.trCues && (this.trans = alignTranslation(this.cues, this.trCues)), this.computeCoverage(), this.mount(), this.transcript.refresh(), !this.requestedTr && !this.trCues && this.src && (this.requestedTr = !0, this.requestTranslation(), setTimeout(() => {
        this.trCues || this.videoId !== id || !this.cues.length || this.live || this.translateFallback();
      }, 6e3)));
    }
    async translateFallback() {
      let id = this.videoId, cues = this.cues, lines = cues.map((c) => c.text), res = await import_browser_polyfill_min.default.runtime.sendMessage({
        type: "translate",
        lines,
        sl: this.src?.languageCode ?? "zh-TW",
        tl: TRANS_LANG
      });
      !res || this.videoId !== id || this.trCues || this.cues !== cues || (this.trCues = this.cues.map((c, i) => ({ ...c, text: res[i] ?? "" })), this.trans = res, this.renderLine(!0), this.transcript.refresh());
    }
    setTranslation(cues) {
      this.trCues = cues, this.cues.length && (this.trans = alignTranslation(this.cues, cues)), this.renderLine(!0), this.transcript.refresh();
    }
    computeCoverage() {
      let c = { fresh: 0, learning: 0, known: 0, new: 0 };
      for (let line of this.tokens)
        for (let t of line)
          !t.word || !CJK.test(t.text) || c[state.status(t.word) ?? "new"]++;
      this.counts = c;
    }
    /** Known share of the running words, 0..1 (undefined without subtitles). */
    get coverage() {
      let c = this.counts, total = c.fresh + c.learning + c.known + c.new;
      return total ? c.known / total : void 0;
    }
    get videoActive() {
      return !!this.videoId;
    }
    /** Gemini can make subtitles for this site's videos (YouTube). */
    get canGemini() {
      return !1;
    }
    async transcribeWithGemini() {
    }
    async redoGemini() {
    }
    get hasSubs() {
      return this.cues.length > 0;
    }
    get trackName() {
      return this.src ? this.src.name || this.src.languageCode : "";
    }
    get hasTranslation() {
      return !!this.trCues;
    }
    get looping() {
      return this.loop;
    }
    get shadowing() {
      return this.shadow;
    }
    setRightInset(px) {
      this.host.style.right = px ? `${px}px` : "";
    }
    data() {
      return { cues: this.cues, tokens: this.tokens, trans: this.trans, notes: this.notes };
    }
    currentLine() {
      return this.idx;
    }
    get popupPinned() {
      return this.popup.pinned;
    }
    hideCardSoon() {
      this.popup.hideSoon();
    }
    seekTo(i) {
      let c = this.cues[i];
      !this.video() || !c || (this.seekVideo(c.start + 0.01), this.shadowDone = -1);
    }
    toggleLoop() {
      this.loop = !this.loop, this.controls.render();
    }
    toggleShadow() {
      this.shadow = !this.shadow, this.shadowDone = -1, this.controls.render();
    }
    /** The player switch: our subtitles on or off (the site's own come back when off). */
    applyEnabled() {
      let on = state.settings.ytEnabled && this.cues.length > 0;
      this.host.hidden = !on, on && this.wake(), this.host.classList.toggle("dark", state.settings.subStyle === "dark"), document.documentElement.classList.toggle("cb-subs-on", on), this.wasOn && !on && this.popup.src === this.site && this.popup.hide(), this.wasOn = on, this.transcript?.setSuspended(!state.settings.ytEnabled);
    }
    mount() {
      let p = this.playerEl();
      p && (this.host.parentNode !== p && p.append(this.host), this.applyEnabled(), this.controls.mount(), this.cssDone || (this.cssDone = !0, import_browser_polyfill_min.default.runtime.sendMessage({ type: "insertCSS", css: this.nativeCss })), this.resize());
    }
    resize() {
      let p = this.playerEl();
      if (!p) return;
      let h2 = p.clientHeight || 480, w2 = p.clientWidth || 854, scale = Math.max(h2 / 720, w2 / 1280), fs = Math.max(14, Math.min(60, state.settings.subFontSize * scale, h2 / 7));
      this.host.style.setProperty("--fs", `${fs}px`);
    }
    tick(now) {
      let v = this.video();
      if (!this.cues.length || this.host.hidden || !v) {
        this.ticking = !1;
        return;
      }
      if (this.live) {
        this.idx !== 0 && (this.idx = 0, this.renderLine()), this.ticking = !1;
        return;
      }
      v.paused ? this.ticking = !1 : requestAnimationFrame(this.tick);
      let t = this.now(v), dt = this.lastTick ? (now - this.lastTick) / 1e3 : 0;
      this.lastTick = now, !v.paused && dt < 1 && (this.watchSecs += dt), this.setLow(!this.controlsShown());
      let cur = this.idx >= 0 ? this.cues[this.idx] : void 0;
      if (cur && t >= cur.end - 0.05 && t < cur.end + 0.5) {
        if (this.loop) {
          this.seekVideo(cur.start);
          return;
        }
        if (this.shadow && this.shadowDone !== this.idx && !v.paused) {
          this.shadowDone = this.idx, this.pauseVideo();
          let wait = Math.max(1.5, (cur.end - cur.start) * state.settings.shadowFactor);
          clearTimeout(this.shadowTimer), this.shadowTimer = setTimeout(() => {
            !this.shadow || !v.paused || (this.popup.visible || this.root.querySelector(".box:hover") ? this.pausedByUs = !0 : this.playVideo());
          }, wait * 1e3);
          return;
        }
      }
      let i = cueAt(this.cues, t);
      i !== this.idx && !(i < 0 && v.paused && this.idx >= 0) && (this.idx = i, this.renderLine());
    }
    renderLine(force = !1) {
      force && this.computeCoverage();
      let i = this.idx, toks = i >= 0 ? this.tokens[i] : void 0, s = state.settings;
      this.zh.replaceChildren(), toks && toks.forEach((t, k) => {
        let text = t.trad ?? t.text;
        if (!t.word && !CJK.test(t.text)) {
          this.zh.append(text);
          return;
        }
        let span = document.createElement("span");
        span.className = "tok", span.dataset.k = String(k);
        let st = state.status(t.word);
        if (st && span.classList.add("st-" + st), s.pinyin && t.py) {
          let ruby = document.createElement("ruby"), rt = (txt) => {
            let el3 = document.createElement("rt");
            return el3.textContent = txt, el3;
          }, sylls = t.py.split(/\s+/).filter(Boolean), chars = [...text];
          s.pron === "zhuyin" && sylls.length === chars.length ? (ruby.classList.add("zy"), chars.forEach((c, j) => ruby.append(c, rt(numberedToZhuyin(sylls[j]))))) : (s.pron === "zhuyin" && ruby.classList.add("zy"), ruby.append(text, rt(s.pron === "zhuyin" ? numberedToZhuyin(t.py) : numberedToMarked(t.py)))), span.append(ruby);
        } else span.textContent = text;
        this.zh.append(span);
      });
      let note2 = i >= 0 ? this.notes[i] ?? "" : "";
      this.note.textContent = note2;
      let tr = i >= 0 ? stripNote(this.trans[i] ?? "", note2) : "";
      this.tr.textContent = s.translation === "hide" ? "" : tr, this.tr.classList.toggle("blur", s.translation === "blur"), this.resize(), this.controls.render(), this.transcript.setActive(i);
    }
    tokenAt(e) {
      let span = e.target.closest?.(".tok");
      if (!span) return;
      let line = span.dataset.line != null ? Number(span.dataset.line) : this.idx;
      if (line < 0) return;
      let tok = this.tokens[line]?.[Number(span.dataset.k)];
      return tok ? { span, tok, line } : void 0;
    }
    showSeq = 0;
    /** The subtitle or transcript word whose card is open ("sub:line:k"). */
    shownAt = "";
    /** Word just stamped Fresh by a click (a second click undoes only that). */
    clickStamped = "";
    /** Open the card for a word span (subtitles or transcript). */
    async showFor(e, pinned) {
      if (!pinned && e instanceof MouseEvent && this.popup.visible && this.popup.inBridge(e.clientX, e.clientY)) return;
      let seq = ++this.showSeq, hit = this.tokenAt(e);
      if (!hit) return;
      let { span, tok, line } = hit, at = `${span.dataset.line ?? "sub"}:${line}:${span.dataset.k}`;
      if (!pinned && this.popup.visible && !this.popup.pinned && this.popup.src === this.site && this.shownAt === at) {
        this.popup.cancelHide();
        return;
      }
      this.shownAt = at;
      let rest = this.tokens[line].slice(Number(span.dataset.k)).map((t) => t.text).join(""), matches = await lookupText(rest);
      if (seq !== this.showSeq) return;
      let own = matches.findIndex((m) => m.text === tok.text);
      if (own > 0 && (matches = [matches[own], ...matches.filter((_, i) => i !== own)]), !matches.length) return;
      span.getRootNode().querySelectorAll(".tok.active").forEach((el3) => el3.classList.remove("active")), span.classList.add("active");
      let cue = this.cues[line], trLine = stripNote(this.trans[line] ?? "", this.notes[line] ?? ""), ctx2 = {
        text: cue.text + (trLine ? ` \u2014 ${trLine}` : ""),
        url: this.shareUrl(),
        title: this.pageTitle(),
        t: this.live ? void 0 : Math.floor(cue.start),
        at: Date.now(),
        src: this.site
      }, cursor = e instanceof MouseEvent ? { x: e.clientX, y: e.clientY } : void 0;
      await this.popup.show({
        matches,
        rect: span.getBoundingClientRect(),
        cursor,
        src: this.site,
        ctx: ctx2,
        pinned
      });
      let stamp = state.settings.clickStamp;
      if (pinned && stamp !== "off") {
        let w2 = matches[0].word, st = state.status(w2);
        st ? st === stamp && this.clickStamped === w2 && (this.popup.setStatus(null, !1), this.clickStamped = "") : (this.popup.setStatus(stamp, !1), this.clickStamped = w2);
      }
    }
    onTokenHover(e) {
      this.popup.pinned || this.showFor(e, !1);
    }
    onTokenClick(e) {
      this.showFor(e, !0);
    }
    hoverPause(enter) {
      let v = this.video();
      !v || !state.settings.pauseOnHover || (enter ? v.paused || (this.pauseVideo(), this.pausedByUs = !0) : setTimeout(() => this.maybeResume(), 250));
    }
    maybeResume() {
      !this.video() || !this.pausedByUs || this.popup.visible || this.root.querySelector(".box:hover") || (this.pausedByUs = !1, this.playVideo());
    }
    seekLine(delta) {
      let v = this.video();
      if (!v || !this.cues.length) return;
      let base = this.idx >= 0 ? this.idx : cueBefore(this.cues, this.now(v)), j = Math.max(0, Math.min(this.cues.length - 1, base + delta));
      this.seekVideo(this.cues[j].start + 0.01), this.shadowDone = -1, delta === 0 && v.paused && this.playVideo();
    }
    onKey(e) {
      if (this.popup.editKey(e)) return;
      if (this.popup.visible && cardTakes(e, this.popup.age(), this.popup.isHovered) && this.popup.handleKey(e)) {
        e.preventDefault(), e.stopImmediatePropagation();
        return;
      }
      if (isTyping(e) || !state.settings.ytEnabled || !this.cues.length || this.live || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      let s = state.settings, action = actionFor(s, e, "yt");
      switch (action) {
        case "prev":
          this.seekLine(-1);
          break;
        case "replay":
          this.seekLine(0);
          break;
        case "next":
          this.seekLine(1);
          break;
        case "loop":
          this.toggleLoop();
          break;
        case "shadow":
          this.toggleShadow();
          break;
        case "transcript":
          this.transcript.toggle();
          break;
        case "pinyin":
          import_browser_polyfill_min.default.runtime.sendMessage({ type: "saveSettings", settings: { pinyin: !s.pinyin } });
          break;
        case "english": {
          let next = TRANSLATION_MODES[(TRANSLATION_MODES.indexOf(s.translation) + 1) % 3];
          import_browser_polyfill_min.default.runtime.sendMessage({ type: "saveSettings", settings: { translation: next } });
          break;
        }
        default:
          return;
      }
      e.preventDefault(), e.stopImmediatePropagation(), this.controls.flash(action);
    }
    flushWatch() {
      this.watchSecs > 30 && this.videoId && import_browser_polyfill_min.default.runtime.sendMessage({
        type: "watch",
        url: this.shareUrl(),
        title: this.videoTitle,
        secs: Math.round(this.watchSecs),
        coverage: this.coverage,
        lang: this.src?.languageCode
      }), this.watchSecs = 0;
    }
  };
  function withoutNotes(cues) {
    return cues.map((c) => ({ ...c, text: splitNote(c.text).text }));
  }
  function sameCues(a, b) {
    return a.length === b.length && a[0]?.text === b[0]?.text && a[a.length - 1]?.text === b[b.length - 1]?.text;
  }

  // src/platform/yt-player.ts
  init_browser_shim();

  // src/platform/yt-bridge.ts
  init_browser_shim();
  var CALL_EVENT = "cb-yt-player-call-v1", REPLY_EVENT = "cb-yt-player-reply-v1";

  // src/platform/yt-player.ts
  function call(method, args) {
    let reply, onReply = (e) => reply = e.detail;
    document.addEventListener(REPLY_EVENT, onReply);
    try {
      document.dispatchEvent(new CustomEvent(CALL_EVENT, { detail: JSON.stringify({ method, args }) }));
    } finally {
      document.removeEventListener(REPLY_EVENT, onReply);
    }
    if (typeof reply != "string") return;
    let r = JSON.parse(reply);
    if (r.error) throw new Error(r.error);
    return r.value ?? void 0;
  }
  function pagePlayer() {
    if (document.getElementById("movie_player"))
      return {
        getPlayerResponse: () => call("getPlayerResponse", []),
        getOption: (module, key) => call("getOption", [module, key]),
        setOption: (module, key, value) => call("setOption", [module, key, value]),
        loadModule: (module) => call("loadModule", [module]),
        unloadModule: (module) => call("unloadModule", [module])
      };
  }

  // src/youtube/index.ts
  var YouTubeSubs = class extends VideoSubs {
    site = "yt";
    nativeCss = "html.cb-subs-on .ytp-caption-window-container{display:none!important}";
    tracks = [];
    checkedGemini = !1;
    kickTimers = [];
    constructor(popup) {
      super(popup), import_browser_polyfill_min.default.runtime.onMessage.addListener((msg) => {
        msg.type === "ytCaptions" && msg.url && msg.body && this.onBody(msg.url, msg.body), msg.type === "geminiProgress" && this.onGeminiProgress(msg);
      }), document.addEventListener("yt-navigate-finish", () => this.checkVideo()), setInterval(() => this.checkVideo(), 1e3), this.checkVideo(), this.wake();
    }
    player() {
      return pagePlayer();
    }
    playerEl() {
      return document.getElementById("movie_player");
    }
    findVideo() {
      return document.querySelector("#movie_player video");
    }
    controlsShown() {
      return !this.playerEl()?.classList.contains("ytp-autohide");
    }
    pageTitle() {
      return document.title.replace(/ - YouTube$/, "");
    }
    shareUrl() {
      return `https://www.youtube.com/watch?v=${this.videoId}`;
    }
    nativeTextRoot() {
      return this.playerEl();
    }
    nativeText(root) {
      return [...root.querySelectorAll(".ytp-caption-segment")].map((s) => s.textContent ?? "").join(" ");
    }
    placeControls(switchHost, panelHost) {
      let player = this.playerEl(), right = player?.querySelector(".ytp-right-controls-left") ?? player?.querySelector(".ytp-right-controls");
      right && switchHost.parentNode !== right && right.prepend(switchHost), player && panelHost.parentNode !== player && player.append(panelHost);
    }
    /** In YouTube's side column when it is visible, otherwise inside the player. */
    placeTranscript(host2) {
      let flexy = document.querySelector("ytd-watch-flexy"), wide = !!document.fullscreenElement || flexy?.hasAttribute("theater") || flexy?.hasAttribute("fullscreen"), side = document.querySelector("#secondary-inner, #secondary"), player = this.playerEl(), inSide = !wide && !!side && side.offsetWidth > 0, parent = inSide ? side : player;
      if (parent)
        return host2.classList.toggle("side", inSide), host2.classList.toggle("over", !inSide), host2.style.height = inSide ? `${Math.max(360, player?.clientHeight ?? 480)}px` : "", host2.parentNode !== parent && (inSide ? parent.prepend(host2) : parent.append(host2)), inSide;
    }
    currentId() {
      return location.pathname !== "/watch" ? "" : new URLSearchParams(location.search).get("v") ?? "";
    }
    checkVideo() {
      let id = this.currentId();
      if (this.followControls(), id === this.videoId) {
        id && !this.src && this.findTracks(), id && this.controls.mount();
        return;
      }
      this.flushWatch(), this.videoId = id, this.reset(), id && (state.loadStatuses(), this.findTracks(), import_browser_polyfill_min.default.runtime.sendMessage({ type: "ytCached" }).then((list) => {
        for (let item of list) this.onBody(item.url, item.body);
      }));
    }
    reset() {
      this.kickTimers.forEach(clearTimeout), this.kickTimers = [], this.tracks = [], this.checkedGemini = !1, super.reset();
    }
    findTracks() {
      let p = this.player();
      if (!p?.getPlayerResponse) return;
      let resp;
      try {
        resp = p.getPlayerResponse();
      } catch {
        return;
      }
      if (!resp || resp.videoDetails?.videoId !== this.videoId) return;
      let list = resp.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
      this.tracks = [...list].map((t) => ({
        languageCode: String(t.languageCode),
        kind: t.kind ? String(t.kind) : void 0,
        name: String(t.name?.simpleText ?? t.name?.runs?.[0]?.text ?? t.languageCode),
        vssId: t.vssId ? String(t.vssId) : void 0,
        isTranslatable: !!t.isTranslatable
      })), this.tracksRead = !0;
      let zh = pickChinese(this.tracks);
      if (!zh) {
        if (this.controls.mount(), !this.checkedGemini) {
          this.checkedGemini = !0;
          let id2 = this.videoId;
          import_browser_polyfill_min.default.runtime.sendMessage({ type: "geminiCached", videoId: id2 }).then((c) => {
            !c || this.videoId !== id2 || this.cues.length || (Array.isArray(c) ? this.applyGemini(c, !1) : this.applyGemini(c.lines, c.translated));
          });
        }
        return;
      }
      this.src = zh;
      let id = this.videoId;
      this.kickTimers.forEach(clearTimeout), this.kickTimers = [0, 1e3, 2e3, 3200, 5e3, 8e3, 12e3].map(
        (ms, k) => setTimeout(() => {
          if (!(this.videoId !== id || this.cues.length || this.src !== zh)) {
            if (k < 2) return this.setTrack(zh);
            this.restartCaptions(), setTimeout(() => this.videoId === id && !this.cues.length && this.setTrack(zh), 600);
          }
        }, ms)
      ), clearTimeout(this.fallbackTimer), this.fallbackTimer = setTimeout(() => {
        !this.cues.length && this.videoId === id && this.startDomFallback();
      }, 9e3);
    }
    /** Like switching YouTube's CC off and on: reload the player's captions module. */
    restartCaptions() {
      let p = this.player();
      try {
        p?.unloadModule?.("captions"), p?.loadModule?.("captions");
      } catch {
      }
    }
    /** Ask the player to show a track; it downloads it and we capture the body. */
    setTrack(track, tlang) {
      let p = this.player();
      if (p)
        try {
          p.loadModule?.("captions");
          let native = [...p.getOption?.("captions", "tracklist") ?? []].find((t) => t.languageCode === track.languageCode && (t.kind ?? "") === (track.kind ?? "")), obj = native ? { ...native } : { languageCode: track.languageCode, kind: track.kind ?? "" };
          tlang && (obj.translationLanguage = { languageCode: tlang, languageName: tlang }), p.setOption("captions", "track", typeof cloneInto == "function" ? cloneInto(obj, window) : obj);
        } catch (e) {
          console.warn("[chinese-brain] setTrack", e);
        }
    }
    async onBody(url, body) {
      let info = urlInfo(url);
      if (info.v && info.v !== this.videoId) return;
      let cues;
      try {
        cues = parseTimedText(body);
      } catch {
        return;
      }
      if (!cues.length) return;
      let want = TRANS_LANG, isZh = /^zh/i.test(info.lang);
      if (info.tlang) {
        info.tlang.split("-")[0] === want && this.setTranslation(cues);
        return;
      }
      if (isZh) {
        if (this.src && this.src.languageCode !== info.lang && this.cues.length || sameCues(withoutNotes(cues), this.cues)) return;
        this.src || (this.src = { languageCode: info.lang, kind: info.kind || void 0, name: info.lang }), await this.setSource(cues);
        return;
      }
      info.lang.split("-")[0] === want && this.setTranslation(cues);
    }
    /** A real English track if there is one, else YouTube's auto-translation. */
    requestTranslation() {
      let manual = pickTranslation(this.tracks, TRANS_LANG);
      setTimeout(() => {
        manual ? this.setTrack(manual) : this.src?.isTranslatable !== !1 && this.setTrack(this.src, TRANS_LANG), setTimeout(() => this.src && this.setTrack(this.src), 2500);
      }, 300);
    }
    get canGemini() {
      return !0;
    }
    /** Opt-in, per video: subtitles from Gemini with the user's key (translated into Mandarin if the video isn't). */
    async transcribeWithGemini() {
      let id = this.videoId;
      this.gemini = { state: "working", done: 0, total: 0 }, this.controls.render();
      let res = await import_browser_polyfill_min.default.runtime.sendMessage({
        type: "gemini",
        videoId: id,
        duration: this.video()?.duration
      });
      this.videoId === id && (res.lines?.length && this.applyGemini(res.lines, res.translated), this.gemini = res.error ? { state: "error", error: res.error } : { state: "idle" }, this.controls.render());
    }
    /** Throw away this video's saved Gemini subtitles and make new ones. */
    async redoGemini() {
      await import_browser_polyfill_min.default.runtime.sendMessage({ type: "geminiForget", videoId: this.videoId }), await this.transcribeWithGemini();
    }
    /** Parts of a long video arrive one by one: show them as they come. */
    onGeminiProgress(p) {
      p.videoId !== this.videoId || this.gemini.state !== "working" || (this.gemini = { state: "working", done: p.done, total: p.total, pct: p.pct }, p.lines.length && p.lines.length !== this.cues.length && this.applyGemini(p.lines, !1), this.controls.render());
    }
    applyGemini(lines, translated) {
      this.src = { languageCode: "zh-TW", name: translated ? "Gemini (translated)" : "Gemini transcript" }, this.requestedTr = !0, this.trCues = lines.map((l) => ({ start: l.start, end: l.end, text: l.en })), this.trans = lines.map((l) => l.en), this.setSource(lines.map((l) => ({ start: l.start, end: l.end, text: l.zh })));
    }
  };

  // src/netflix/index.ts
  init_browser_shim();

  // src/platform/nf-bridge.ts
  init_browser_shim();
  var NF_TAG = "__chineseBrainNetflix_v1", NF_CALL = "cb-nf-player-call-v1", NF_REPLY = "cb-nf-player-reply-v1";

  // src/netflix/player.ts
  init_browser_shim();
  function nfCall(method, ...args) {
    let reply, onReply = (e) => reply = e.detail;
    document.addEventListener(NF_REPLY, onReply);
    try {
      document.dispatchEvent(new CustomEvent(NF_CALL, { detail: JSON.stringify({ method, args }) }));
    } finally {
      document.removeEventListener(NF_REPLY, onReply);
    }
    if (typeof reply != "string") return { ok: !1 };
    try {
      let r = JSON.parse(reply);
      return r.missing || r.error ? { ok: !1 } : { ok: !0, value: r.value ?? void 0 };
    } catch {
      return { ok: !1 };
    }
  }

  // src/netflix/tracks.ts
  init_browser_shim();
  var TEXT_PROFILES = ["webvtt-lssdh-ios8", "dfxp-ls-sdh", "simplesdh", "imsc1.1"];
  var ZH_ORDER2 = ["zh-hant", "zh-tw", "zh", "cmn", "zh-hans", "zh-cn", "zh-sg", "zh-hk", "yue"];
  function langRank(lang) {
    let l = lang.toLowerCase(), i = ZH_ORDER2.findIndex((c) => l === c || l.startsWith(`${c}-`));
    return i < 0 ? -1 : i;
  }
  function pickChinese2(tracks) {
    let score = (t) => langRank(t.lang) * 10 + (t.kind === "subtitles" ? 0 : 5) + (Object.keys(t.urls).length ? 0 : 1);
    return tracks.filter((t) => !t.forced && langRank(t.lang) >= 0).sort((a, b) => score(a) - score(b))[0];
  }
  function pickTranslation2(tracks, lang) {
    let ok = tracks.filter((t) => !t.forced && t.lang.toLowerCase().split("-")[0] === lang && Object.keys(t.urls).length);
    return ok.find((t) => t.kind === "subtitles") ?? ok[0];
  }
  function subtitleUrl(t) {
    for (let p of TEXT_PROFILES) if (t.urls[p]) return t.urls[p];
  }
  function watchId(path) {
    return /^\/watch\/(\d+)/.exec(path)?.[1] ?? "";
  }

  // src/netflix/index.ts
  var NetflixSubs = class extends VideoSubs {
    site = "nf";
    // Hidden, not removed: the live fallback still reads the text Netflix writes there.
    nativeCss = "html.cb-subs-on .player-timedtext,html.cb-subs-on .image-based-timed-text{visibility:hidden!important}";
    manifests = /* @__PURE__ */ new Map();
    /** Subtitle files asked for (by address), so each is downloaded once. */
    fetched = /* @__PURE__ */ new Set();
    askedTrack = !1;
    /** Netflix's position minus the <video>'s (seconds); 0 unless they really differ. */
    offset = 0;
    lastMove = 0;
    title = "";
    barReadAt = 0;
    shownVal = !0;
    constructor(popup) {
      super(popup), window.addEventListener("message", (e) => {
        if (e.source !== window || e.origin !== location.origin) return;
        let d = e.data;
        if (!d || typeof d != "object" || d[NF_TAG] !== 1 || typeof d.manifest != "string") return;
        let m;
        try {
          m = JSON.parse(d.manifest);
        } catch {
          return;
        }
        isManifest(m) && this.addManifest(m);
      }), document.addEventListener("mousemove", () => this.lastMove = Date.now(), { capture: !0, passive: !0 }), setInterval(() => this.checkVideo(), 1e3), this.checkVideo(), this.wake();
    }
    playerEl() {
      return document.querySelector(".watch-video--player-view") ?? document.querySelector('[data-uia="player"]') ?? document.querySelector(".watch-video") ?? this.findVideo()?.parentElement ?? null;
    }
    findVideo() {
      return document.querySelector(".watch-video video") ?? document.querySelector("video");
    }
    /** Netflix's control bar is on screen (it shows while the mouse moves). Read at most four times a second. */
    controlsShown() {
      let now = Date.now();
      if (now - this.barReadAt < 250) return this.shownVal;
      this.barReadAt = now;
      let bar = document.querySelector('[data-uia="controls-standard"], .watch-video--bottom-controls-container');
      if (bar) {
        let r = bar.getBoundingClientRect(), cs = getComputedStyle(bar);
        this.shownVal = r.height > 0 && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
      } else this.shownVal = now - this.lastMove < 3e3;
      return this.shownVal;
    }
    /** Our switch shows with Netflix's controls (or while its panel is open), not over the film. */
    switchVisible() {
      return this.controlsShown() || this.controls.panelOpen;
    }
    pageTitle() {
      let el3 = document.querySelector('[data-uia="video-title"]'), parts = el3 ? [...el3.children].map((c) => c.textContent?.trim() ?? "").filter(Boolean) : [], t = parts.length ? parts.join(" \xB7 ") : el3?.textContent?.trim() ?? "";
      return t && (this.title = t), this.title || document.title;
    }
    shareUrl() {
      return `https://www.netflix.com/watch/${this.videoId}`;
    }
    nativeTextRoot() {
      return document.querySelector(".player-timedtext");
    }
    nativeText(root) {
      let boxes = [...root.querySelectorAll(".player-timedtext-text-container")];
      return (boxes.length ? boxes.map((b) => b.textContent ?? "").join(" ") : root.textContent ?? "").replace(/\s+/g, " ");
    }
    placeControls(switchHost, panelHost) {
      let player = this.playerEl();
      player && (switchHost.parentNode !== player && player.append(switchHost), panelHost.parentNode !== player && player.append(panelHost));
    }
    /** Always over the player, on the right (Netflix has no side column). */
    placeTranscript(host2) {
      let player = this.playerEl();
      if (player)
        return host2.classList.add("over", "nf"), host2.classList.remove("side"), host2.parentNode !== player && player.append(host2), !1;
    }
    /** Netflix's own position when it differs from the <video>'s (it can, with how Netflix streams). */
    now(v) {
      return v.currentTime + this.offset;
    }
    syncClock() {
      let v = this.video(), r = nfCall("time");
      if (!v || !r.ok || typeof r.value != "number" || !Number.isFinite(r.value)) return;
      let off = r.value / 1e3 - v.currentTime;
      this.offset = Math.abs(off) > 0.5 && Math.abs(off) < 6 * 3600 ? off : 0;
    }
    /** Netflix's player seeks; setting video.currentTime would break it (error M7375). */
    seekVideo(t) {
      nfCall("seek", Math.max(0, Math.round(t * 1e3))), this.wake();
    }
    pauseVideo() {
      nfCall("pause").ok || this.video()?.pause();
    }
    playVideo() {
      nfCall("play").ok || this.video()?.play();
    }
    mount() {
      this.host.classList.add("nf"), super.mount();
    }
    checkVideo() {
      let id = watchId(location.pathname);
      if (this.followControls(), id === this.videoId) {
        if (!id) return;
        this.syncClock(), (!this.cues.length || this.live) && this.findTracks(), this.controls.mount(), this.cues.length && this.host.parentNode !== this.playerEl() && this.mount();
        return;
      }
      if (this.flushWatch(), this.videoId = id, this.reset(), !id) return;
      state.loadStatuses();
      let r = nfCall("manifests");
      if (r.ok && Array.isArray(r.value)) for (let m of r.value) isManifest(m) && this.addManifest(m);
      this.findTracks(), clearTimeout(this.fallbackTimer), this.fallbackTimer = setTimeout(() => {
        !this.cues.length && this.videoId === id && this.startDomFallback();
      }, 12e3);
    }
    reset() {
      this.askedTrack = !1, this.fetched.clear(), this.offset = 0, this.title = "", super.reset();
    }
    addManifest(m) {
      m.movieId && (this.manifests.delete(m.movieId), this.manifests.set(m.movieId, m), this.manifests.size > 12 && this.manifests.delete(this.manifests.keys().next().value), this.videoId && (!this.cues.length || this.live ? this.findTracks() : this.trCues || this.fetchEnglish()));
    }
    /** This title's manifest: by the id in the address, else the one Netflix's player says it plays. */
    manifest() {
      let byUrl = this.manifests.get(this.videoId);
      if (byUrl) return byUrl;
      let r = nfCall("movieId");
      return r.ok && r.value != null ? this.manifests.get(String(r.value)) : void 0;
    }
    findTracks() {
      let m = this.manifest();
      if (!m) return;
      this.tracksRead = !0;
      let zh = pickChinese2(m.tracks);
      if (!zh) {
        this.controls.mount();
        return;
      }
      this.src = { languageCode: zh.lang, name: zh.name };
      let url = subtitleUrl(zh);
      if (!url) {
        this.askedTrack || (this.askedTrack = !0, nfCall("setTextTrack", zh.id, zh.lang));
        return;
      }
      this.load(zh, url, (cues) => this.setSource(cues));
    }
    async fetchEnglish() {
      let m = this.manifest(), en = m && pickTranslation2(m.tracks, TRANS_LANG), url = en && subtitleUrl(en);
      en && url && await this.load(en, url, (cues) => this.setTranslation(cues));
    }
    /** Download a subtitle file once, through the background (it fetches only Netflix's CDN). */
    async load(track, url, use) {
      if (this.fetched.has(url)) return;
      this.fetched.add(url);
      let id = this.videoId, body = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "nfSubs", url });
      if (this.videoId !== id || !body) return;
      let cues;
      try {
        cues = parseTimedText(body);
      } catch {
        return;
      }
      if (!cues.length) return console.warn("[chinese-brain] Netflix subtitles: nothing in", track.lang);
      await use(cues);
    }
    requestTranslation() {
      this.fetchEnglish();
    }
  };
  function isManifest(v) {
    let m = v;
    return !!m && typeof m == "object" && typeof m.movieId == "string" && Array.isArray(m.tracks) && m.tracks.every((t) => t && typeof t.lang == "string" && typeof t.id == "string" && t.urls && typeof t.urls == "object");
  }

  // src/content/bridge.ts
  init_browser_shim();

  // src/shared/page-prefs.ts
  init_browser_shim();
  var PAGE_PREFS = {
    pron: ["zhuyin", "pinyin"],
    pinyin: [!0, !1],
    translation: ["show", "blur", "hide"],
    pageColors: [!0, !1],
    sounds: [!0, !1]
  };
  function pagePrefs(want) {
    if (!want || typeof want != "object" || Array.isArray(want)) return null;
    let entries = Object.entries(want);
    if (!entries.length) return null;
    for (let [k, v] of entries)
      if (!Object.hasOwn(PAGE_PREFS, k) || !PAGE_PREFS[k].includes(v)) return null;
    return want;
  }

  // src/content/bridge.ts
  var PASSED = /* @__PURE__ */ new Set(["allData", "setStatus", "getWord", "importWords", "importList", "account", "syncNow", "resetWords", "restoreList"]);
  function signal(did) {
    location.origin === "https://chinese.cristianbagrin.com" && window === window.top && window.postMessage({ cb: "did", did }, location.origin);
  }
  function startBridge() {
    if (location.origin !== "https://chinese.cristianbagrin.com" || window !== window.top) return;
    window.addEventListener("message", async (e) => {
      let d = e.data;
      if (e.source !== window || e.origin !== location.origin || d?.cb !== "req" || typeof d.id != "number") return;
      let reply = (result, error) => window.postMessage({ cb: "res", id: d.id, result, error }, location.origin);
      try {
        let m = d.msg;
        if (m?.type === "prefs") {
          let s = state.settings, now = Object.fromEntries(Object.keys(PAGE_PREFS).map((k) => [k, s[k]]));
          reply({ sounds: s.sounds, pron: s.pron, version: import_browser_polyfill_min.default.runtime.getManifest().version, can: Object.keys(PAGE_PREFS), now });
        } else if (m?.type === "setPrefs") {
          let want = pagePrefs(m.settings);
          if (!want) return reply(void 0, "Not something the page can ask for.");
          reply(await import_browser_polyfill_min.default.runtime.sendMessage({ type: "saveSettings", settings: want }));
        } else m?.type === "mark" ? (typeof m.at == "number" && await import_browser_polyfill_min.default.storage.local.set({ lastExportAt: m.at }), reply((await import_browser_polyfill_min.default.storage.local.get("lastExportAt")).lastExportAt ?? 0)) : m?.type && PASSED.has(m.type) ? reply(await import_browser_polyfill_min.default.runtime.sendMessage(m)) : reply(void 0, "Not something the page can ask for.");
      } catch (err) {
        reply(void 0, String(err instanceof Error ? err.message : err));
      }
    });
    let pron2 = () => {
      document.documentElement.dataset.cbPron !== state.settings.pron && (document.documentElement.dataset.cbPron = state.settings.pron);
    };
    pron2(), state.onChange(pron2), document.documentElement.dataset.cbExt = import_browser_polyfill_min.default.runtime.getManifest().version, window.postMessage({ cb: "ready" }, location.origin);
  }

  // src/content/hover.ts
  init_browser_shim();

  // src/shared/context.ts
  init_browser_shim();
  var HAN2 = /[㐀-䶿一-鿿豈-﫿]/g, fold = (s) => s.replaceAll("\u81FA", "\u53F0");
  function findWord(text, word, alt) {
    let t = fold(text);
    for (let w2 of [word, alt]) {
      let i = w2 ? t.indexOf(fold(w2)) : -1;
      if (w2 && i >= 0) return { i, len: w2.length };
    }
  }
  function hasWord(text, word, alt) {
    return !!findWord(text, word, alt);
  }
  var CUES = /\[[^\]\n]{1,10}\]|［[^］\n]{1,10}］|【\d+】|\*[^*\n]{1,10}\*|[♪♫]/g;
  function cleanSentence(text, word, alt) {
    let uncue = (s) => s.replace(CUES, (cue) => hasWord(cue, word, alt) ? cue : " "), withWord = uncue(text).split(/\s*(?:[|｜]|\s[-–—]\s|(?<=[^\s\x00-\x7f])[-–—_](?=[^\s\x00-\x7f]))\s*/).map((p) => p.replace(/[ \t]+/g, " ").trim()).filter((p) => p && !/^(pdf|docx?|pptx?|xlsx?|html?|…|\.\.\.)$/i.test(p)).filter((p) => hasWord(p, word, alt));
    return withWord.length ? withWord.sort((a, b) => b.length - a.length)[0] : uncue(text).replace(/[ \t]+/g, " ").trim();
  }
  function usefulSentence(text, word) {
    let han = text.match(HAN2)?.length ?? 0, latinWords2 = text.match(/[A-Za-z][A-Za-z'’-]*/g)?.length ?? 0;
    return han >= [...word].length + 2 && han * 2 >= latinWords2 * 3;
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
  function sentenceAt(s, pos, max = 300) {
    let [a, b] = sentenceBounds(s, pos);
    return trimAround(s.slice(a, b), pos - a, 1, max);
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
  function metSentence(c, word, max = 80) {
    let [zh, ...en] = c.text.split(" \u2014 "), hit = findWord(zh, word, c.q);
    if (!hit) return "";
    let [a, b] = sentenceBounds(zh, hit.i), one = cleanSentence(zh.slice(a, b), word, c.q), at = findWord(one, word, c.q);
    if (!at || !usefulSentence(one, word)) return "";
    let out = trimAround(one, at.i, at.len, max), english = en.join(" \u2014 ").replace(CUES, " ").replace(/\s+/g, " ").trim();
    return english && out === cleanSentence(zh, word, c.q) ? `${out} \u2014 ${english}` : out;
  }

  // src/content/css.ts
  init_browser_shim();
  function addPageCSS(css) {
    if (location.protocol === "moz-extension:" || location.protocol === "chrome-extension:") {
      let style = document.createElement("style");
      style.textContent = css, document.head.append(style);
    } else import_browser_polyfill_min.default.runtime.sendMessage({ type: "insertCSS", css });
  }

  // src/content/hover.ts
  var HIGHLIGHT = "chinese-brain-hit";
  function textFrom(node, offset, max = 10) {
    let text = "", ranges = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    walker.currentNode = node;
    let cur = node, start = offset;
    for (; cur && text.length < max; ) {
      let piece = cur.data.slice(start, start + (max - text.length));
      piece && (ranges.push([cur, start, start + piece.length]), text += piece);
      let next = walker.nextNode();
      if (!next || !sameBlock(cur, next)) break;
      cur = next, start = 0;
    }
    return { text, ranges };
  }
  function textBefore(node, offset, max = 7) {
    let text = node.data.slice(Math.max(0, offset - max), offset), ranges = text ? [[node, offset - text.length, offset]] : [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    walker.currentNode = node;
    let cur = node;
    for (; text.length < max; ) {
      let prev = walker.previousNode();
      if (!prev || !sameBlock(prev, cur)) break;
      let piece = prev.data.slice(Math.max(0, prev.data.length - (max - text.length)));
      piece && (ranges.unshift([prev, prev.data.length - piece.length, prev.data.length]), text = piece + text), cur = prev;
    }
    return { text, ranges };
  }
  function sameBlock(a, b) {
    let block = (n) => {
      let el3 = n.parentElement;
      for (; el3 && getComputedStyle(el3).display.startsWith("inline"); ) el3 = el3.parentElement;
      return el3;
    };
    return block(a) === block(b);
  }
  function sentenceAround(node, offset) {
    let block = node.parentElement?.closest("p,li,td,h1,h2,h3,h4,div,section,article,blockquote") ?? node.parentElement, full = block?.textContent ?? node.data, pos = offset;
    if (block) {
      let w2 = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), acc = 0;
      for (let n = w2.nextNode(); n; n = w2.nextNode()) {
        if (n === node) {
          pos = acc + offset;
          break;
        }
        acc += n.data.length;
      }
    }
    return sentenceAt(full, pos);
  }
  function covers(r, node, offset) {
    try {
      return r.comparePoint(node, offset) === 0 && r.comparePoint(node, offset + 1) === 0;
    } catch {
      return !1;
    }
  }
  function lineSlack(node) {
    let el3 = node.parentElement;
    if (!el3) return 2;
    let cs = getComputedStyle(el3), fs = parseFloat(cs.fontSize) || 16, lh = parseFloat(cs.lineHeight);
    return Math.max(2, Number.isFinite(lh) ? (lh - fs) / 2 + 1 : fs * 0.2);
  }
  function isSearchBox(el3) {
    if (!(el3 instanceof HTMLInputElement) || !/^(text|search|)$/.test(el3.type)) return !1;
    if (el3.type === "search") return !0;
    let hint = `${el3.name} ${el3.id} ${el3.placeholder} ${el3.getAttribute("aria-label") ?? ""} ${el3.getAttribute("role") ?? ""} ${el3.getAttribute("enterkeyhint") ?? ""}`;
    return /search|query|\bq\b|搜尋|搜索|查詢|查询/i.test(hint) || !!el3.closest('[role="search"],form[action*="search" i]');
  }
  function deepActive() {
    let a = document.activeElement;
    for (; a?.shadowRoot?.activeElement; ) a = a.shadowRoot.activeElement;
    return a;
  }
  function currentSelection() {
    let el3 = deepActive();
    if ((el3 instanceof HTMLInputElement || el3 instanceof HTMLTextAreaElement) && el3.selectionStart != null && el3.selectionEnd != null) {
      if (el3.selectionEnd <= el3.selectionStart) return;
      let r = el3.getBoundingClientRect();
      return { text: el3.value.slice(el3.selectionStart, el3.selectionEnd), rect: new DOMRect(r.left, r.top, Math.min(r.width, 40), Math.min(r.height, 40)), context: sentenceAt(el3.value, el3.selectionStart) };
    }
    let sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    let range = sel.getRangeAt(0), text = sel.toString(), node = range.startContainer, context = node.nodeType === Node.TEXT_NODE ? sentenceAround(node, range.startOffset) : text, rects = range.getClientRects(), rect = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
    return { text, rect, context: context.length >= text.length ? context : text };
  }
  var HoverLookup = class {
    popup;
    raf = 0;
    lastX = 0;
    lastY = 0;
    /** Option (Alt) is held: lookup in "hold Option" mode. */
    alt = !1;
    /** Option went down on its own; letting go without another key opens the card for the selection. */
    altTap = !1;
    /** Where the context menu was opened, for a card from the menu. */
    menuAt;
    currentKey = "";
    /** The highlighted word: moving across its characters keeps its card. */
    currentRange;
    cssInjected = !1;
    seq = 0;
    constructor(popup) {
      this.popup = popup, document.addEventListener("mousemove", (e) => this.onMove(e), { passive: !0 }), document.addEventListener("mousedown", (e) => {
        this.popup.contains(e.target) || this.popup.hide();
      }), document.addEventListener(
        "scroll",
        () => {
          !this.popup.visible || this.popup.pinned || (this.popup.isHovered ? this.popup.detach() : this.popup.hide());
        },
        { capture: !0, passive: !0 }
      ), this.popup.onHide(() => {
        this.currentKey = "", this.currentRange = void 0, CSS.highlights?.delete(HIGHLIGHT);
      }), document.addEventListener("mouseup", (e) => {
        this.popup.contains(e.target) || setTimeout(() => this.onSelect(e), 0);
      }), document.addEventListener("keyup", (e) => {
        e.shiftKey && e.key.startsWith("Arrow") && this.onSelect();
      }), window.addEventListener(
        "keydown",
        (e) => {
          if (e.key !== "Alt") {
            this.altTap = !1;
            return;
          }
          this.altTap = !e.repeat && !e.ctrlKey && !e.metaKey && !e.shiftKey, this.alt = !0, !e.repeat && state.cardMode() === "alt" && !currentSelection()?.text.trim() && this.check(document.elementFromPoint(this.lastX, this.lastY));
        },
        !0
      ), window.addEventListener(
        "keyup",
        (e) => {
          if (e.key !== "Alt" || (this.alt = !1, !this.altTap)) return;
          this.altTap = !1;
          let sel = currentSelection();
          sel && CJK.test(sel.text) && state.siteEnabled() && (e.preventDefault(), this.showSelection(sel));
        },
        !0
      ), window.addEventListener("blur", () => {
        this.alt = !1, this.altTap = !1;
      }), document.addEventListener("mousedown", () => this.altTap = !1, !0), document.addEventListener("contextmenu", (e) => this.menuAt = { x: e.clientX, y: e.clientY }, !0), import_browser_polyfill_min.default.runtime.onMessage.addListener((msg) => {
        if (msg.type === "lookupSelection")
          return this.fromMenu(msg.text ?? ""), Promise.resolve(!0);
      });
    }
    /** "Look up" from the context menu: the live selection, or the text the menu saw. */
    async fromMenu(text) {
      let sel = currentSelection();
      if (sel && (!text || ((a, b) => a.replace(/\s+/g, "") === b.replace(/\s+/g, ""))(sel.text, text) || sel.text.length > text.length)) return this.showSelection(sel);
      let at = this.menuAt ?? { x: window.innerWidth / 2, y: window.innerHeight / 3 };
      await this.showSelection({ text, rect: new DOMRect(at.x, at.y - 10, 1, 20), context: text });
    }
    /** The card for selected text, whatever it is: a word, a name, a whole sentence. */
    async showSelection(sel) {
      let text = sel.text.trim();
      if (!CJK.test(text)) return;
      let matches = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "lookupPhrase", text });
      matches?.length && (CSS.highlights?.delete(HIGHLIGHT), this.currentKey = "", this.currentRange = void 0, this.popup.show({
        matches,
        rect: sel.rect,
        src: "web",
        pinned: !0,
        ctx: { text: sel.context, url: location.href, title: document.title, at: Date.now(), src: "web" }
      }), signal("select"));
    }
    /** Selecting Chinese in a search box opens its card (page popups can't be seen there otherwise). */
    async onSelect(e) {
      if (!state.siteEnabled()) return;
      let active = deepActive();
      if (!active || !isSearchBox(active)) return;
      let sel = currentSelection();
      !sel || sel.text.trim().length > 16 || (e && (sel.rect = new DOMRect(e.clientX, sel.rect.top, 1, sel.rect.height)), await this.showSelection(sel));
    }
    onMove(e) {
      this.lastX = e.clientX, this.lastY = e.clientY, this.alt = e.altKey, !this.raf && (this.raf = requestAnimationFrame(() => {
        this.raf = 0, this.check(e.target);
      }));
    }
    async check(target2) {
      let seq = ++this.seq;
      if (this.popup.pinned) return;
      if (this.popup.contains(target2)) {
        if (this.popup.src !== "web" || this.popup.age() > 300) return;
        this.popup.hide();
      }
      if (this.popup.visible && this.popup.inBridge(this.lastX, this.lastY) || target2?.closest?.("[data-cb-own]")) return;
      let s = state.settings;
      if (!state.siteEnabled() || state.cardMode() === "alt" && !this.alt) return this.scheduleHide();
      let pos = document.caretPositionFromPoint?.(this.lastX, this.lastY), node = pos?.offsetNode;
      if (!node || node.nodeType !== Node.TEXT_NODE) return this.scheduleHide();
      let text = node, offset = pos.offset;
      if (offset = this.charUnderPointer(text, offset), offset < 0 || !CJK.test(text.data[offset] ?? "")) return this.scheduleHide();
      if (this.currentRange && this.popup.visible && covers(this.currentRange, text, offset)) {
        this.popup.cancelHide();
        return;
      }
      let before = textBefore(text, offset, 7), after = textFrom(text, offset, 10), back = before.text.length, str = before.text + after.text, ranges = [...before.ranges, ...after.ranges], at = this.charRect(ranges[0][0], ranges[0][1]), key = `${str}@${Math.round(at?.left ?? 0)},${Math.round(at?.top ?? 0)}`, toks = await this.segment(str);
      if (seq !== this.seq) return;
      let start = back, tok;
      for (let pos2 = 0, i = 0; i < toks.length; pos2 += toks[i].text.length, i++)
        if (back < pos2 + toks[i].text.length) {
          tok = toks[i], start = pos2;
          break;
        }
      tok?.word || (start = back);
      let wordKey = `${key}:${start}`;
      if (wordKey === this.currentKey) {
        this.popup.cancelHide();
        return;
      }
      let matches = await lookupText(str.slice(start));
      if (seq !== this.seq) return;
      if (!matches.length) return this.scheduleHide();
      let own = tok?.word ? matches.findIndex((m) => m.text === tok.text) : -1;
      own > 0 && (matches = [matches[own], ...matches.filter((_, i) => i !== own)]), this.currentKey = wordKey;
      let range = this.rangeFor(ranges, matches[0].text.length, start);
      this.currentRange = range, this.highlight(range), this.popup.show({
        matches,
        rect: range.getBoundingClientRect(),
        cursor: { x: this.lastX, y: this.lastY },
        src: "web",
        ctx: { text: sentenceAround(text, offset), url: location.href, title: document.title, at: Date.now(), src: "web" }
      }), signal("card");
    }
    charRect(node, i) {
      if (i < 0 || i >= node.data.length) return;
      let r = document.createRange();
      return r.setStart(node, i), r.setEnd(node, i + 1), r.getBoundingClientRect();
    }
    charUnderPointer(node, offset) {
      let slack = lineSlack(node);
      for (let i of [offset, offset - 1]) {
        let r = this.charRect(node, i);
        if (r && this.lastX >= r.left - 1 && this.lastX <= r.right + 1 && this.lastY >= r.top - slack && this.lastY <= r.bottom + slack) return i;
      }
      return -1;
    }
    /** A DOM range for `len` characters starting `skip` characters into the collected text. */
    rangeFor(ranges, len, skip = 0) {
      let r = document.createRange(), started = !1, left = len;
      for (let [n, s, e] of ranges) {
        if (started) {
          let take = Math.min(left, e - s);
          r.setEnd(n, s + take), left -= take;
        } else {
          if (skip >= e - s) {
            skip -= e - s;
            continue;
          }
          r.setStart(n, s + skip), started = !0;
          let take = Math.min(left, e - s - skip);
          r.setEnd(n, s + skip + take), left -= take;
        }
        if (left <= 0) break;
      }
      return r;
    }
    segCache = /* @__PURE__ */ new Map();
    async segment(str) {
      let hit = this.segCache.get(str);
      if (hit) return hit;
      let [toks] = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "segment", lines: [str] });
      return this.segCache.size > 300 && this.segCache.clear(), this.segCache.set(str, toks ?? []), toks ?? [];
    }
    highlight(range) {
      if (!CSS.highlights) return;
      this.cssInjected || (this.cssInjected = !0, addPageCSS(`::highlight(${HIGHLIGHT}){background:#f3d27a;color:#31261a}`));
      let hl = new Highlight(range);
      hl.priority = 10, CSS.highlights.set(HIGHLIGHT, hl);
    }
    scheduleHide() {
      this.currentKey && this.popup.hideSoon();
    }
  };

  // src/content/pagecolor.ts
  init_browser_shim();
  var NAMES2 = { fresh: "cb-fresh", learning: "cb-learning", known: "cb-known" }, CSS_TEXT = `
::highlight(cb-fresh){background-color:rgba(239,47,66,.24)}
::highlight(cb-learning){background-color:rgba(255,200,31,.42)}
::highlight(cb-known){background-color:rgba(31,174,79,.16)}`, SKIP = "script,style,noscript,textarea,input,select,code,pre,chinese-brain-popup,[data-cb-own]", MAX_CHARS = 3e5, PageColors = class {
    segs = /* @__PURE__ */ new Map();
    chars = 0;
    observer;
    pending = /* @__PURE__ */ new Set();
    timer;
    on = !1;
    cssInjected = !1;
    constructor() {
      state.onChange(() => this.sync()), this.sync(), import_browser_polyfill_min.default.runtime.onMessage.addListener((msg) => {
        if (msg.type === "pageStats") return Promise.resolve(this.stats());
      });
    }
    sync() {
      let want = state.colorsEnabled() && !!CSS.highlights;
      if (want === this.on) {
        want && this.paint();
        return;
      }
      this.on = want, want ? this.start() : this.stop();
    }
    async start() {
      this.cssInjected || (this.cssInjected = !0, addPageCSS(CSS_TEXT)), await state.loadStatuses(), this.on && (this.observer = new MutationObserver((muts) => {
        for (let m of muts)
          m.type === "characterData" ? this.pending.add(m.target) : m.addedNodes.forEach((n) => this.pending.add(n));
        this.timer ??= setTimeout(() => {
          this.timer = void 0;
          let nodes = [...this.pending];
          this.pending.clear(), this.scan(nodes.filter((n) => n.isConnected));
        }, 700);
      }), this.observer.observe(document.body, { childList: !0, subtree: !0, characterData: !0 }), await this.scan([document.body]));
    }
    stop() {
      this.observer?.disconnect(), this.observer = void 0, clearTimeout(this.timer), this.timer = void 0, this.pending.clear();
      for (let name of Object.values(NAMES2)) CSS.highlights?.delete(name);
      this.segs.clear(), this.chars = 0;
    }
    async scan(roots) {
      if (!this.on) return;
      let nodes = [], seen = /* @__PURE__ */ new Set(), back = !1, visit = (t) => {
        seen.has(t) || !CJK.test(t.data) || t.parentElement?.closest(SKIP) || (seen.add(t), this.segs.get(t)?.data !== t.data ? nodes.push(t) : back = !0);
      };
      for (let root of roots) {
        root.nodeType === Node.TEXT_NODE && visit(root);
        let walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n && this.chars < MAX_CHARS; n = walker.nextNode()) visit(n);
      }
      for (let i = 0; i < nodes.length && this.chars < MAX_CHARS; i += 400) {
        let batch = nodes.slice(i, i + 400), data = batch.map((n) => n.data), tokens = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "segment", lines: data });
        if (!this.on) return;
        batch.forEach((node, k) => {
          let seg = { data: data[k], words: [] }, off = 0;
          for (let t of tokens[k])
            t.word && CJK.test(t.text) && seg.words.push({ s: off, e: off + t.text.length, word: t.word }), off += t.text.length;
          this.chars += seg.data.length - (this.segs.get(node)?.data.length ?? 0), this.segs.set(node, seg);
        });
      }
      (nodes.length || back) && this.paint();
    }
    paint() {
      if (!this.on || !CSS.highlights) return;
      let sets = { fresh: [], learning: [], known: [] };
      for (let [node, seg] of this.segs) {
        if (!node.isConnected) {
          this.segs.delete(node), this.chars -= seg.data.length;
          continue;
        }
        if (node.data === seg.data)
          for (let w2 of seg.words) {
            let st = state.status(w2.word);
            st && ((w2.range?.startContainer !== node || w2.range.endContainer !== node || w2.range.collapsed) && (w2.range = document.createRange(), w2.range.setStart(node, w2.s), w2.range.setEnd(node, w2.e)), sets[st].push(w2.range));
          }
      }
      for (let st of Object.keys(sets)) CSS.highlights.set(NAMES2[st], new Highlight(...sets[st]));
    }
    /** Share of the words on this page per status, for the toolbar popup. */
    stats() {
      let c = { fresh: 0, learning: 0, known: 0, new: 0, total: 0, on: this.on };
      for (let [node, seg] of this.segs)
        if (node.isConnected)
          for (let w2 of seg.words)
            c[state.status(w2.word) ?? "new"]++, c.total++;
      return c;
    }
  };

  // src/content/popup.ts
  init_browser_shim();

  // src/content/audio.ts
  init_browser_shim();

  // src/platform/compat.ts
  init_browser_shim();
  function audioIn(data) {
    if (typeof data != "string") return data.slice(0);
    let s = atob(data), bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return bytes.buffer;
  }

  // src/shared/sounds.ts
  init_browser_shim();
  var ctx;
  function audio() {
    return ctx ??= new AudioContext(), ctx.state === "suspended" && ctx.resume(), ctx;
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
  function playSave() {
    try {
      let ac = audio(), t = ac.currentTime + 5e-3;
      noise(ac, t, 0.02, 0.18, "bandpass", 2400, 1), note(ac, 1320, t, 0.1, 0.06, "triangle"), note(ac, 1980, t + 0.045, 0.12, 0.04, "triangle");
    } catch {
    }
  }

  // src/content/audio.ts
  function stampSound(status) {
    state.settings.sounds && playStamp(status);
  }
  function saveSound() {
    state.settings.sounds && playSave();
  }
  var clipCache = /* @__PURE__ */ new Map(), playing;
  async function speak(text) {
    let s = state.settings, order = s.voice === "azure" ? ["azure", "google", "system"] : s.voice === "google" ? ["google", "system"] : ["system"], errors = [];
    for (let engine of order)
      try {
        if (engine === "system")
          return speakSystem(text), { engine, errors };
        if (engine === "azure" && !s.azureKey) {
          errors.push("No Azure key yet.");
          continue;
        }
        return await playClip(engine, text), { engine, errors };
      } catch (e) {
        let msg = String(e instanceof Error ? e.message : e);
        errors.push(msg), console.warn(`[chinese-brain] ${engine} voice failed, trying the next one:`, msg);
      }
    return { engine: "system", errors };
  }
  async function playClip(engine, text) {
    let s = state.settings, key = `${engine}|${engine === "azure" ? s.azureVoice : ""}|${s.speechRate}|${text}`, ac = audio(), buf = clipCache.get(key);
    if (!buf) {
      let res = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "tts", engine, text });
      if (!res?.audio) throw new Error(res?.error ?? "no audio");
      buf = await ac.decodeAudioData(audioIn(res.audio)), clipCache.size > 100 && clipCache.clear(), clipCache.set(key, buf);
    }
    stopPlaying(ac);
    let src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = buf;
    let t = ac.currentTime + 0.01, end = t + buf.duration, fade = Math.min(0.04, buf.duration / 4);
    gain.gain.setValueAtTime(0, t), gain.gain.linearRampToValueAtTime(1, t + 8e-3), gain.gain.setValueAtTime(1, end - fade), gain.gain.linearRampToValueAtTime(0, end), src.connect(gain).connect(ac.destination), src.start(t), src.stop(end + 0.02), playing = { src, gain }, src.onended = () => {
      playing?.src === src && (playing = void 0);
    };
  }
  function stopPlaying(ac) {
    if (!playing) return;
    let { src, gain } = playing, t = ac.currentTime;
    gain.gain.cancelScheduledValues(t), gain.gain.setValueAtTime(gain.gain.value, t), gain.gain.linearRampToValueAtTime(0, t + 0.02);
    try {
      src.stop(t + 0.03);
    } catch {
    }
    playing = void 0;
  }
  var voice;
  function pickVoice() {
    let voices = speechSynthesis.getVoices();
    voice = voices.find((v) => /zh[-_]TW/i.test(v.lang) && /meijia|美佳/i.test(v.name)) ?? voices.find((v) => /zh[-_]TW/i.test(v.lang)) ?? voices.find((v) => /taiwan|台灣|臺灣/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith("zh"));
  }
  "speechSynthesis" in window && speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
  function speakSystem(text) {
    if (!("speechSynthesis" in window)) return;
    voice || pickVoice(), speechSynthesis.speaking && speechSynthesis.cancel();
    let u = new SpeechSynthesisUtterance(/[。！？.!?]$/.test(text) ? text : text + "\u3002");
    u.lang = "zh-TW", voice && (u.voice = voice), u.rate = state.settings.speechRate, speechSynthesis.speak(u);
  }

  // src/content/popup.css
  var popup_default = `:host {
  all: initial;
  --bg: #fffdf9;
  --bg2: #f6f2ed;
  --line: #e9e1d7;
  --text: #1e1a18;
  --text2: #5e5650;
  --text3: #958c85;
  --fresh: #ef2f42;
  --learning: #ffc81f;
  --known: #1fae4f;
  --fresh-mark: #ffd3d8;
  --learning-mark: #ffe680;
  --known-mark: #c9eed5;
  --link: #a3192a;
  --sans: -apple-system, 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei', system-ui, sans-serif;
}

/* Sizes are in em of the card's 14px (16px when large), so the whole card scales together. */
.card {
  position: fixed;
  z-index: 2147483647;
  box-sizing: border-box;
  width: max-content;
  min-width: 17em;
  max-width: min(30em, calc(100vw - 16px));
  max-height: min(72vh, 40em);
  overflow-x: hidden;
  overflow-y: auto;
  overflow-wrap: anywhere;
  overscroll-behavior: contain;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 10px;
  font: 14px/1.45 var(--sans);
  box-shadow: 0 8px 28px rgba(30, 26, 24, 0.16), 0 1px 3px rgba(30, 26, 24, 0.08);
  text-align: left;
  pointer-events: auto;
  scrollbar-width: thin;
}
.card.large { font-size: 16px; }
.card[hidden] { display: none; }

.top { position: relative; padding: 0.86em 1.15em 0.7em; }
.headrow { display: flex; align-items: baseline; gap: 0.85em; flex-wrap: wrap; }
.head { font: 600 2.15em/1.15 var(--sans); letter-spacing: 0.02em; padding: 0 3px; margin: 0 -3px; border-radius: 4px; }
.head.long { font-size: 1.35em; line-height: 1.35; letter-spacing: 0.01em; }
.headrow .copy, .headrow .say { align-self: center; }
.mt { color: var(--text3); font-size: 0.8em; margin-left: 0.5em; }
.head.st-fresh { background: var(--fresh-mark); }
.head.st-learning { background: var(--learning-mark); }
.head.st-known { background: var(--known-mark); }
.py { font-size: 1.07em; color: var(--text3); letter-spacing: 0.01em; }
/* Zhuyin over each character: the headword, a long phrase (it wraps), the parts and measure words. */
.head.zyhead { display: inline-block; padding-top: 0.12em; --zy: 0.42em; --zy-ink: var(--text2); }
.head.long.zyhead { --zy: 0.7em; }
.chars .w .zyw, .cl .w .zyw { --zy: 0.66em; --zy-ink: var(--text2); }
.cl .w:has(.zyw) { font-size: 1.3em; }
.chars:has(.zyw) { row-gap: 0.5em; }

/* How common the word is, in words (the tooltip says what that means for you). */
.freq { margin-left: auto; display: flex; align-items: center; gap: 0.45em; font-size: 0.86em; color: var(--text3); white-space: nowrap; cursor: default; }
.bars { display: inline-flex; gap: 2px; align-items: flex-end; height: 0.9em; }
.bars i { width: 3px; background: var(--line); border-radius: 1px; }
.bars i:nth-child(1) { height: 30%; }
.bars i:nth-child(2) { height: 47%; }
.bars i:nth-child(3) { height: 64%; }
.bars i:nth-child(4) { height: 82%; }
.bars i:nth-child(5) { height: 100%; }
.bars i.on { background: var(--link); }
.freq.f5, .freq.f4 { color: var(--link); }

.defs { margin-top: 0.43em; color: var(--text); }
.defs .sep { color: var(--text3); padding: 0 0.43em; }
.reading + .reading { margin-top: 0.43em; }
.reading .rpy { color: var(--text2); margin-right: 0.57em; }
.cl { margin-top: 0.3em; font-size: 0.93em; color: var(--text2); }

.sect { border-top: 1px solid var(--line); padding: 0.57em 1.15em; }
.chars { display: grid; grid-template-columns: auto auto minmax(0, 1fr); gap: 0.2em 0.7em; align-items: baseline; }
.chars .cw { white-space: nowrap; }
.chars .cw.d2 { padding-left: 0.85em; }
.chars .cw.d3 { padding-left: 1.7em; }
.chars .cw.d1::before, .chars .cw.d2::before, .chars .cw.d3::before { content: '\u2514'; color: var(--text3); opacity: 0.5; margin-right: 0.15em; font-size: 0.85em; }
.chars .cpy { color: var(--text3); font-size: 0.86em; white-space: nowrap; }
.chars .cg { color: var(--text2); font-size: 0.93em; line-height: 1.4; }

.ex { margin: 0; padding: 0; list-style: none; }
.ex li + li { margin-top: 0.36em; }
.ex .zh { font-size: 1.07em; }
.say { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; margin-left: 0.25em; vertical-align: middle; border-radius: 50%; color: var(--text3); }
.say:hover { color: var(--link); background: var(--bg2); }
.say svg { width: 0.95em; height: 0.95em; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round; }
.say svg path { fill: none; }
.copy { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; vertical-align: middle; border-radius: 50%; color: var(--text3); }
.copy:hover { color: var(--link); background: var(--bg2); }
.copy svg { width: 0.85em; height: 0.85em; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linejoin: round; stroke-linecap: round; }
.copy.done { color: var(--known); }
.save { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; vertical-align: middle; border-radius: 50%; color: var(--text3); }
.save:hover { color: var(--link); background: var(--bg2); }
.save svg { width: 0.9em; height: 0.9em; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linejoin: round; }
.save.on { color: var(--link); }
.save.on svg { fill: currentColor; }
.edit { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; vertical-align: middle; border-radius: 50%; color: var(--text3); }
.edit:hover { color: var(--link); background: var(--bg2); }
.edit svg { width: 0.85em; height: 0.85em; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round; }
.editbox { all: unset; box-sizing: border-box; display: block; width: 100%; min-width: 15em; padding: 0.3em 0.45em; border: 1px solid var(--link); border-radius: 6px; background: var(--bg); color: var(--text); font: inherit; font-size: 1.07em; line-height: 1.5; white-space: pre-wrap; resize: vertical; }
.editbox.editen { margin-top: 0.3em; font-size: 0.89em; color: var(--text2); }
.editbox.editen::placeholder { color: var(--text3); }
.editbar { display: flex; align-items: center; gap: 0.6em; margin-top: 0.3em; }
.editsave, .editcancel { all: unset; cursor: pointer; font-size: 0.89em; padding: 0.1em 0.6em; border-radius: 5px; }
.editsave { background: var(--link); color: #fff; }
.editcancel { color: var(--text2); }
.editcancel:hover { background: var(--bg2); }
.edithint { margin-left: auto; font-size: 0.79em; color: var(--text3); }
.del { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 1.2em; height: 1.2em; margin-left: 0.1em; vertical-align: middle; border-radius: 50%; color: var(--text3); font-size: 0.95em; line-height: 1; opacity: 0; transition: opacity 0.12s; }
/* The sentence buttons share one line: centered on the Chinese, whatever the icon's size. */
.ex li > :is(.say, .copy, .save, .edit, .del) { position: relative; top: -0.12em; }
.ex li:hover .del { opacity: 1; }
.del:hover { color: var(--fresh); background: var(--bg2); }
.ex li.gone { opacity: 0.35; pointer-events: none; }
.ex .en { display: block; font-size: 0.89em; color: var(--text2); }
.label { font-size: 0.86em; font-weight: 600; color: var(--text2); margin-bottom: 0.3em; }
.gem { all: unset; cursor: pointer; font-size: 0.89em; color: var(--link); }
.gem:hover { text-decoration: underline; }
.gem[disabled] { cursor: default; color: var(--text3); text-decoration: none; }
.gemrow .err { font-size: 0.86em; color: var(--fresh); margin-top: 0.2em; }

/* The footer keeps one compact size, also on the large card. */
.foot { font-size: 12px; display: flex; align-items: center; gap: 0.7em; padding: 0.55em 0.85em 0.85em 1em; border-top: 1px solid var(--line); background: var(--bg2); overflow: clip; }
.stamps { display: flex; gap: 0.57em; }
.stamp {
  all: unset;
  cursor: pointer;
  box-sizing: border-box;
  position: relative;
  width: 2.57em;
  height: 2.57em;
  border-radius: 0.5em;
  display: grid;
  place-items: center;
  border: 1.5px dashed var(--line);
  background: var(--bg);
  font: 600 1.15em/1 var(--sans);
  color: var(--text2);
  transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.12s, border-color 0.12s, color 0.12s;
}
.stamp small { position: absolute; right: -3px; bottom: -3px; font: 600 8.5px/1 var(--sans); color: var(--text3); background: var(--bg2); padding: 1px 2px; border-radius: 3px; }
.stamp:hover { border-style: solid; color: var(--text); }
/* Pressing answers at once; the springy curve is only for letting go. */
.stamp:active { transform: scale(0.9); transition-duration: 0.05s; }
.stamp.on:active { transform: rotate(-6deg) scale(0.9); }
.stamp.fresh { border-color: color-mix(in srgb, var(--fresh) 45%, var(--line)); }
.stamp.learning { border-color: color-mix(in srgb, var(--learning) 75%, var(--line)); }
.stamp.known { border-color: color-mix(in srgb, var(--known) 45%, var(--line)); }
/* A stamp that's set looks like a seal: filled, a thin inner frame, a little crooked. */
.stamp.on { transform: rotate(-6deg); color: #fff; border-style: solid; }
.stamp.fresh.on { background: var(--fresh); border-color: var(--fresh); box-shadow: inset 0 0 0 2px var(--fresh), inset 0 0 0 3px rgba(255, 255, 255, 0.6); }
.stamp.learning.on { background: var(--learning); border-color: var(--learning); color: var(--text); box-shadow: inset 0 0 0 2px var(--learning), inset 0 0 0 3px rgba(255, 255, 255, 0.6); }
.stamp.known.on { background: var(--known); border-color: var(--known); box-shadow: inset 0 0 0 2px var(--known), inset 0 0 0 3px rgba(255, 255, 255, 0.6); }
/*
 * Stamping lands on the first frame, with the thud: pressed flat, then the rubber springs back
 * while a ring of ink spreads from under it.
 */
.stamp.pop { animation: pop 0.34s cubic-bezier(0.2, 0.8, 0.3, 1); }
.stamp.pop::after { content: ''; position: absolute; inset: -1.5px; border-radius: inherit; border: 2px solid var(--ink, currentColor); pointer-events: none; animation: ink 0.4s cubic-bezier(0.2, 0.7, 0.3, 1) forwards; }
.stamp.fresh { --ink: var(--fresh); }
.stamp.learning { --ink: var(--learning); }
.stamp.known { --ink: var(--known); }
@keyframes pop {
  0% { transform: rotate(-9deg) scale(0.86); }
  40% { transform: rotate(-5deg) scale(1.05); }
  100% { transform: rotate(-6deg) scale(1); }
}
@keyframes ink {
  from { opacity: 0.6; transform: scale(1); }
  to { opacity: 0; transform: scale(1.4); }
}
@media (prefers-reduced-motion: reduce) {
  .stamp { transition: background 0.12s, border-color 0.12s, color 0.12s; }
  .stamp.pop, .stamp.pop::after { animation: none; }
  .stamp.pop::after { display: none; }
}
.tools { margin-left: auto; display: flex; gap: 0.85em; font-size: 12.5px; }
.tools button { all: unset; cursor: pointer; color: var(--link); }
.tools kbd { font: inherit; color: var(--text3); margin-left: 3px; }

/* Every Chinese word in the card is clickable; a quiet underline on hover, plus a small hint. */
.w { cursor: pointer; border-radius: 3px; }
.w:hover { text-decoration: underline; text-decoration-color: var(--text3); text-underline-offset: 3px; }
.w.st-fresh { background: var(--fresh-mark); }
.w.st-learning { background: var(--learning-mark); }
.w.st-known { background: var(--known-mark); }
.ex .w.hw, .ex .w .hwp { box-shadow: inset 0 -2px 0 var(--learning); }
.chars .w.c { font-size: 1.36em; padding: 0 2px; }
.nav { display: flex; gap: 2px; margin: -0.3em 0 0.2em -0.4em; }
.nav button { all: unset; cursor: pointer; font-size: 0.93em; line-height: 1; color: var(--text2); padding: 3px 6px; border-radius: 4px; }
.nav button:hover { color: var(--text); background: var(--bg2); }
.nav button[disabled] { color: var(--line); cursor: default; background: none; }

/* The word hint: read-only, never in the way (the pointer passes straight through it). */
.hint {
  position: fixed;
  z-index: 2147483647;
  pointer-events: none;
  max-width: 22em;
  padding: 0.25em 0.6em 0.3em;
  border-radius: 6px;
  background: var(--text);
  color: #fff;
  font: 12px/1.3 var(--sans);
  box-shadow: 0 3px 10px rgba(30, 26, 24, 0.25);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hint.large { font-size: 13px; }
.hint[hidden] { display: none; }
.hint .hg, .hint .hpy { overflow: hidden; text-overflow: ellipsis; }
.hint .hpy { color: #e3d8cc; font-size: 0.82em; }
`;

  // src/shared/zhuyin.css
  var zhuyin_default = `/*
 * Zhuyin over each character (.zyw.over), on one line, centered, like ruby: the card's headword
 * and parts, the website's demo and Dashboard lists. Drawn from data attributes (src/shared/zhuyin.ts,
 * zhuyinChar), so the element's text stays the character. Size it with --zy (the letters' size, in
 * em of the character); color with --zy-ink. Each character is an inline block whose baseline is the
 * character's, so it sits in a line of text like any word, and a long phrase wraps.
 */
.zyw .zy { display: inline-block; text-align: center; text-indent: 0; }
/* A little air between characters, so each syllable reads as its own (zhuyin runs wider than a character). */
.zyw .zy + .zy { margin-left: 0.14em; }
.zyw .zy::before {
  content: attr(data-over);
  display: block;
  margin-bottom: 0.3em;
  font-size: var(--zy, 0.42em);
  font-weight: 500;
  font-style: normal;
  color: var(--zy-ink, currentColor);
  line-height: 1;
  white-space: nowrap;
  letter-spacing: -0.06em;
}
`;

  // src/content/popup.ts
  var STAMPS = [
    { s: "fresh", zh: "\u65B0", label: "Fresh" },
    { s: "learning", zh: "\u5B78", label: "Learning" },
    { s: "known", zh: "\u719F", label: "Known" }
  ];
  function h(tag, attrs, ...kids) {
    let el3 = document.createElement(tag);
    if (attrs) for (let [k, v] of Object.entries(attrs)) el3.setAttribute(k, v);
    for (let k of kids) k && el3.append(k);
    return el3;
  }
  var readAs = (numbered, joined = !0) => pron(numbered, state.settings.pron, joined), zyOver = (word, numbered) => state.settings.pron === "zhuyin" ? zhuyinWord(word, numbered) : null;
  function prettyDef(d) {
    return d.replace(/([^\s\[|,;(]+)(?:\|([^\s\[,;]+))?\[([a-zA-Z0-9: ]+)\]/g, (_, t, _s, p) => `${t} ${readAs(p)}`);
  }
  var FREQ = [
    { min: 52, bars: 5, label: "essential" },
    { min: 45, bars: 4, label: "very common" },
    { min: 40, bars: 3, label: "common" },
    { min: 33, bars: 2, label: "less common" },
    { min: 1, bars: 1, label: "rare" }
  ];
  function frequency(zipf) {
    return FREQ.find((f) => zipf >= f.min);
  }
  function mainSense(e) {
    let d = e.defs.find((x) => !x.startsWith("CL:") && !/^(old )?variant of|^see /i.test(x)) ?? e.defs[0] ?? "", first = prettyDef(d).split(/;\s*/)[0];
    return first.length > 60 ? first.slice(0, 58) + "\u2026" : first;
  }
  var OWN_WORD = /^[㐀-䶿一-鿿豈-﫿]{2,8}$/;
  function stampable(m) {
    return !m.phrase || OWN_WORD.test(m.word);
  }
  async function copyText(text) {
    try {
      return await navigator.clipboard.writeText(text), !0;
    } catch {
      let ta = document.createElement("textarea");
      ta.value = text, ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0", document.documentElement.append(ta), ta.select();
      let ok = document.execCommand("copy");
      return ta.remove(), ok;
    }
  }
  function place(el3, x, y) {
    el3.style.left = `${x}px`, el3.style.top = `${y}px`;
    let b = el3.getBoundingClientRect();
    Math.abs(b.left - x) > 0.5 && (el3.style.left = `${2 * x - b.left}px`), Math.abs(b.top - y) > 0.5 && (el3.style.top = `${2 * y - b.top}px`);
  }
  var MODAL = 'dialog:modal, [aria-modal="true"], tp-yt-paper-dialog, paper-dialog';
  function modalAt(rect) {
    let starts = [];
    if (rect) {
      let el3 = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      for (; el3?.shadowRoot; ) {
        let inner = el3.shadowRoot.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (!inner || inner === el3) break;
        el3 = inner;
      }
      starts.push(el3);
    }
    let a = document.activeElement;
    for (; a?.shadowRoot?.activeElement; ) a = a.shadowRoot.activeElement;
    starts.push(a);
    for (let start of starts)
      for (let n = start; n; n = n instanceof ShadowRoot ? n.host : n.parentNode)
        if (n instanceof Element && n.localName !== "chinese-brain-popup" && safeMatches(n, MODAL)) return n;
    return null;
  }
  function safeMatches(el3, sel) {
    try {
      return el3.matches(sel);
    } catch {
      return el3.matches(sel.replace("dialog:modal, ", "dialog[open], "));
    }
  }
  function fitBox(box2) {
    if (!box2.isConnected || !box2.offsetHeight) return;
    box2.style.height = "auto";
    let border = box2.offsetHeight - box2.clientHeight;
    box2.style.height = `${box2.scrollHeight + border}px`;
  }
  function inTriangle(p, a, b, c, pad) {
    let side = (u, v, w2, q) => {
      let len = Math.hypot(v.x - u.x, v.y - u.y) || 1, sq = (v.x - u.x) * (q.y - u.y) - (v.y - u.y) * (q.x - u.x), sw = (v.x - u.x) * (w2.y - u.y) - (v.y - u.y) * (w2.x - u.x);
      return sq * Math.sign(sw || 1) >= -pad * len;
    };
    return side(a, b, c, p) && side(b, c, a, p) && side(c, a, b, p);
  }
  function inTrapezoid(p, from, to, lo0, hi0, lo1, hi1, q, pad) {
    let len = Math.abs(to - from), t = (p - from) * (to >= from ? 1 : -1);
    if (t <= 0 || t > len + pad) return !1;
    let f = len ? Math.min(1, t / len) : 0;
    return q >= lo0 + (lo1 - lo0) * f - pad && q <= hi0 + (hi1 - hi0) * f + pad;
  }
  var Popup = class {
    host;
    root;
    card;
    /** The small, non-interactive hint over words inside the card. */
    hint;
    hintSeq = 0;
    opts;
    info;
    gemState;
    editing;
    /** The word the card belongs to, for the corridor between them (gone after a scroll). */
    anchor;
    px = -1;
    py = -1;
    /** The last point where the pointer was on the word: the tip of the "safe triangle" to the card. */
    exit;
    shownAt = 0;
    hovered = !1;
    /** Cards visited by clicking words inside the card, and where we are in them (← →). */
    trail = [];
    pos = 0;
    /** The word inside the card under the pointer: shortcuts act on it while it is hovered. */
    hoverWord;
    lookTimer;
    softTimer;
    /** A hide is counting down (moving on doesn't restart it, so leaving is quick). */
    hiding = !1;
    hideListeners = /* @__PURE__ */ new Set();
    infoCache = /* @__PURE__ */ new Map();
    constructor() {
      this.host = document.createElement("chinese-brain-popup"), this.root = this.host.attachShadow({ mode: "closed" });
      let style = document.createElement("style");
      style.textContent = zhuyin_default + popup_default, this.card = h("div", { class: "card", hidden: "" }), this.hint = h("div", { class: "hint", hidden: "" }), this.root.append(style, this.card, this.hint), document.addEventListener(
        "mousemove",
        (e) => {
          this.px = e.clientX, this.py = e.clientY;
          let a = this.anchor;
          a && e.clientX >= a.left - 2 && e.clientX <= a.right + 2 && e.clientY >= a.top - 2 && e.clientY <= a.bottom + 2 && (this.exit = { x: e.clientX, y: e.clientY });
        },
        { capture: !0, passive: !0 }
      ), this.card.addEventListener("mouseover", (e) => {
        let w2 = e.target.closest(".w");
        this.hoverWord = w2?.dataset.q ? { q: w2.dataset.q, sentence: w2.closest("li")?.querySelector(".zh")?.textContent ?? "" } : void 0, w2 && !w2.classList.contains("c") ? this.showHint(w2) : this.hideHint();
      }), this.card.addEventListener("mouseout", (e) => {
        let w2 = e.target.closest(".w");
        w2 && !w2.contains(e.relatedTarget) && this.hideHint();
      }), this.card.addEventListener("scroll", () => this.hideHint(), { passive: !0 });
      for (let t of ["mousedown", "mouseup", "dblclick", "pointerdown", "pointerup"]) this.card.addEventListener(t, (e) => e.stopPropagation());
      this.card.addEventListener("click", (e) => {
        e.stopPropagation(), this.onCardClick(e);
      }), this.card.addEventListener("mouseenter", () => {
        this.hovered = !0, this.cancelHide();
      }), this.card.addEventListener("mouseleave", () => {
        this.hovered = !1, this.hoverWord = void 0, this.hideHint(), this.pinned || this.hideSoon();
      }), state.onChange(() => {
        this.opts && (this.infoCache.clear(), this.render());
      }), document.addEventListener("fullscreenchange", () => this.mount());
    }
    get visible() {
      return !!this.opts;
    }
    /** Where the open card came from ('yt' or 'nf' subtitles, or 'web'). */
    get src() {
      return this.opts?.src;
    }
    get pinned() {
      return !!this.opts?.pinned;
    }
    /** Milliseconds since the card was last shown. */
    age() {
      return Date.now() - this.shownAt;
    }
    get current() {
      return this.opts?.matches[0];
    }
    get isHovered() {
      return this.hovered;
    }
    contains(node) {
      return node === this.host;
    }
    /**
     * The card lives at the end of the page, or inside the modal dialog the word is in (or the
     * fullscreen element). A modal (YouTube Studio's upload dialog, a <dialog>, an aria-modal
     * box) takes focus back from anything outside it and makes the rest of the page inert:
     * outside it, the card's text box couldn't be typed in.
     */
    mount(rect) {
      let parent = document.fullscreenElement ?? modalAt(rect) ?? document.documentElement;
      this.host.parentNode !== parent && parent.append(this.host);
    }
    onHide(fn) {
      this.hideListeners.add(fn);
    }
    /**
     * Hide after a short grace period, unless the pointer is on the card or on its
     * way there: while it is in the corridor between the word and the card, however
     * slowly it moves, the card waits.
     */
    hideSoon(ms = 140) {
      if (!this.opts || this.pinned || this.hiding) return;
      this.hiding = !0;
      let check = () => {
        if (!this.opts || this.pinned || this.hovered) {
          this.hiding = !1;
          return;
        }
        if (this.inBridge(this.px, this.py)) {
          this.softTimer = setTimeout(check, 50);
          return;
        }
        this.hide();
      };
      this.softTimer = setTimeout(check, ms);
    }
    /**
     * Is (x, y) on the way from the word to the card (whichever side the card is on)? Two
     * shapes count: the corridor between the word's edge and the card's facing edge, and the
     * "safe triangle" from the last point on the word to the card's two near corners, so a
     * diagonal path that leaves the word by another edge still counts.
     */
    inBridge(x, y) {
      let a = this.anchor;
      if (!this.opts || !a || this.card.hidden || x < 0 || x >= a.left && x <= a.right && y >= a.top && y <= a.bottom) return !1;
      let c = this.card.getBoundingClientRect(), pad = 8, p = { x, y }, e = this.exit, near, lane = !1;
      c.top >= a.bottom - 2 ? (lane = inTrapezoid(y, a.bottom, c.top, a.left, a.right, c.left, c.right, x, pad), near = [{ x: c.left, y: c.top }, { x: c.right, y: c.top }]) : c.bottom <= a.top + 2 ? (lane = inTrapezoid(y, a.top, c.bottom, a.left, a.right, c.left, c.right, x, pad), near = [{ x: c.left, y: c.bottom }, { x: c.right, y: c.bottom }]) : c.left >= a.right - 2 ? (lane = inTrapezoid(x, a.right, c.left, a.top, a.bottom, c.top, c.bottom, y, pad), near = [{ x: c.left, y: c.top }, { x: c.left, y: c.bottom }]) : c.right <= a.left + 2 && (lane = inTrapezoid(x, a.left, c.right, a.top, a.bottom, c.top, c.bottom, y, pad), near = [{ x: c.right, y: c.top }, { x: c.right, y: c.bottom }]);
      let past = c.top >= a.bottom - 2 ? y > a.bottom : c.bottom <= a.top + 2 ? y < a.top : !0;
      return lane || past && !!near && !!e && inTriangle(p, e, near[0], near[1], pad);
    }
    /** The page scrolled under a card the pointer rests on: keep it, but the word has moved away. */
    detach() {
      this.anchor = void 0, this.exit = void 0, this.hideHint();
    }
    cancelHide() {
      clearTimeout(this.softTimer), this.hiding = !1;
    }
    async show(opts, keepPlace = !1) {
      let sameWord = this.opts?.matches[0]?.word === opts.matches[0]?.word;
      this.editing?.word !== opts.matches[0]?.word && this.endEdit(), this.opts = opts, this.cancelHide(), keepPlace || (this.trail = [opts], this.pos = 0), (!keepPlace || !this.host.isConnected) && this.mount(opts.rect);
      let appearing = this.card.hidden, m = opts.matches[0], e0 = m.entries[0], [, info] = await Promise.all([state.loadStatuses(), this.wordInfo(m.word, e0.tw || e0.py)]);
      this.opts === opts && (this.info = info, this.hoverWord = void 0, this.hideHint(), this.render(), keepPlace ? this.keepOnScreen() : (this.anchor = opts.rect, this.exit = this.px >= 0 ? { x: this.px, y: this.py } : void 0, this.position(opts)), appearing && this.appear(), this.shownAt = Date.now(), clearTimeout(this.lookTimer), this.lookTimer = setTimeout(() => this.recordLook(), opts.pinned ? 0 : 1200));
    }
    /**
     * A card that wasn't showing settles in from the word's side: a quick fade and a few pixels of
     * travel, so it reads as coming from the word. Moving between words doesn't replay it.
     */
    appear() {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || !this.card.animate) return;
      let below = this.anchor ? this.card.getBoundingClientRect().top >= this.anchor.top : !0;
      this.card.animate([{ opacity: 0, transform: `translateY(${below ? -3 : 3}px)` }, { opacity: 1, transform: "none" }], {
        duration: 130,
        easing: "cubic-bezier(0.2, 0.8, 0.3, 1)"
      });
    }
    async wordInfo(word, py) {
      let hit = this.infoCache.get(word);
      if (hit) return hit;
      let info = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "wordInfo", word, py });
      return this.infoCache.size > 200 && this.infoCache.clear(), this.infoCache.set(word, info), info;
    }
    hide() {
      this.opts && (clearTimeout(this.lookTimer), this.cancelHide(), this.opts = void 0, this.endEdit(), this.trail = [], this.pos = 0, this.hoverWord = void 0, this.hovered = !1, this.anchor = void 0, this.exit = void 0, this.card.hidden = !0, this.hideHint(), this.hideListeners.forEach((f) => f()));
    }
    recordLook() {
      let m = this.current;
      !m || !this.opts || !stampable(m) || import_browser_polyfill_min.default.runtime.sendMessage({ type: "looked", word: m.word, src: this.opts.src, url: this.opts.ctx?.url, ctx: this.ctxFor(m) });
    }
    /**
     * The sentence this word was met in: the page's, but only when the word is in it. A word opened
     * inside the card (from an example or the breakdown) wasn't met there, and neither is one met
     * on the extension's own pages. Carries the word as written there when that differs.
     */
    ctxFor(m, ctx2 = this.opts?.ctx) {
      if (!(!ctx2 || /^(moz|chrome)-extension:/.test(ctx2.url) || !hasWord(ctx2.text.split(" \u2014 ")[0], m.word, m.text)))
        return m.text !== m.word ? { ...ctx2, q: m.text } : ctx2;
    }
    /** Set a status; pressing the active one again clears it. */
    setStatus(status, toggle = !0) {
      let m = this.current;
      if (!m || !this.opts || !stampable(m)) return;
      let cur = state.status(m.word), next = toggle && cur === status ? null : status;
      next !== cur && (next ? state.statuses.set(m.word, next) : state.statuses.delete(m.word), stampSound(next), next && signal("stamp"), this.infoCache.delete(m.word), this.render(next ?? void 0), import_browser_polyfill_min.default.runtime.sendMessage({ type: "setStatus", word: m.word, status: next, entry: m.entries[0], ctx: this.ctxFor(m) }));
    }
    speak() {
      let m = this.current;
      m && speak(m.word);
    }
    images(word = this.current?.word) {
      word && window.open(`https://duckduckgo.com/?q=${encodeURIComponent(word)}&iax=images&ia=images&kl=tw-tzh`, "_blank");
    }
    /** Open a word clicked inside the card, in the same place, with a way back (← and →). */
    async openInside(q) {
      if (!this.opts) return;
      let matches = await lookupText(q);
      if (!matches.length || !this.opts) return;
      let exact = matches.findIndex((m) => m.text === q), ordered = exact > 0 ? [matches[exact], ...matches.filter((_, i) => i !== exact)] : matches;
      if (ordered[0].word === this.current?.word) return;
      let next = { ...this.opts, matches: ordered, pinned: !0 };
      this.trail = [...this.trail.slice(0, this.pos + 1).map((o) => ({ ...o, pinned: !0 })), next], this.pos = this.trail.length - 1, await this.show(next, !0);
    }
    /** ← the word before (true when there was one). */
    back() {
      return this.pos <= 0 ? !1 : (this.pos--, this.show(this.trail[this.pos], !0), !0);
    }
    /** → the word you came back from. */
    forward() {
      return this.pos >= this.trail.length - 1 ? !1 : (this.pos++, this.show(this.trail[this.pos], !0), !0);
    }
    onCardClick(e) {
      let t = e.target.closest("[data-q]");
      t?.dataset.q && this.openInside(t.dataset.q);
    }
    /** Keyboard shortcuts while the card is open. Returns true when handled. */
    /**
     * A key typed into the card's own text box (the page never sees it): Enter saves, Esc
     * cancels, anything else is typing. True when the key belonged to the box.
     */
    editKey(e) {
      return !this.editing || !inOwnBox(e) ? !1 : (e.isComposing || (e.key === "Enter" && !e.shiftKey ? (e.preventDefault(), this.commitEdit()) : e.key === "Escape" && (e.preventDefault(), this.endEdit(), this.render())), !0);
    }
    handleKey(e) {
      if (!this.opts || e.ctrlKey || e.metaKey || e.altKey) return !1;
      let action = e.shiftKey && e.key.toLowerCase() !== e.key.toUpperCase() ? void 0 : actionFor(state.settings, e, "card");
      if (this.hoverWord && this.hovered && action)
        return this.actOnHovered(action, this.hoverWord), !0;
      if (e.key === "Backspace" && !keyOf(state.settings, "remove")) return !1;
      switch (action ?? e.key) {
        case "fresh":
        case "learning":
        case "known":
          return this.setStatus(action), !0;
        case "remove":
        case "Backspace":
          return this.setStatus(null, !1), !0;
        case "say":
          return this.speak(), !0;
        case "images":
          return this.images(), !0;
        case "ArrowLeft":
          return this.back();
        case "ArrowRight":
          return this.forward();
        case "Escape":
          return this.hide(), !0;
      }
      return !1;
    }
    /** A shortcut for the word under the pointer inside the card. */
    async actOnHovered(key, target2) {
      let matches = await lookupText(target2.q), m = matches.find((x) => x.text === target2.q) ?? matches[0];
      if (!m || !this.opts) return;
      if (key === "say") return void speak(m.word);
      if (key === "images") return this.images(m.word);
      let want = key === "fresh" || key === "learning" || key === "known" ? key : null, cur = state.status(m.word), next = want && cur === want ? null : want;
      if (next === cur) return;
      next ? state.statuses.set(m.word, next) : state.statuses.delete(m.word), stampSound(next), next && signal("stamp");
      let ctx2 = target2.sentence ? this.ctxFor(m, { text: target2.sentence, url: location.href, title: document.title, at: Date.now(), src: this.opts.src }) : void 0;
      import_browser_polyfill_min.default.runtime.sendMessage({ type: "setStatus", word: m.word, status: next, entry: m.entries[0], ctx: ctx2 });
    }
    async showHint(el3) {
      let q = el3.dataset.q;
      if (!q) return;
      let seq = ++this.hintSeq, matches = await lookupText(q);
      if (seq !== this.hintSeq || !el3.isConnected || this.card.hidden) return;
      let m = matches.find((x) => x.text === q) ?? matches[0];
      if (!m) return this.hideHint();
      let e = m.entries[0], hint = this.hint;
      hint.classList.toggle("large", state.settings.cardSize === "large"), hint.replaceChildren(
        h("div", { class: "hg" }, mainSense(e)),
        h("div", { class: "hpy" }, readAs(e.tw || e.py, !1))
      ), hint.hidden = !1;
      let r = el3.getBoundingClientRect(), w2 = hint.offsetWidth, ht = hint.offsetHeight, y = r.top - ht - 6;
      y < 4 && (y = r.bottom + 6), place(hint, Math.min(Math.max(4, r.left + r.width / 2 - w2 / 2), window.innerWidth - w2 - 4), y);
    }
    hideHint() {
      this.hintSeq++, this.hint.hidden = !0;
    }
    /** Ask Gemini for sentences when this word has fewer than two. */
    async writeExamples(word, want) {
      this.gemState = { word, busy: !0 }, this.render();
      let res = await import_browser_polyfill_min.default.runtime.sendMessage({ type: "geminiExamples", word, want });
      this.infoCache.delete(word), this.gemState = res.ok ? void 0 : { word, busy: !1, error: res.error };
      let cur = this.current;
      if (cur?.word === word) {
        if (res.ok) {
          let e0 = cur.entries[0];
          if (this.info = await this.wordInfo(word, e0.tw || e0.py), this.current?.word !== word) return;
        }
        this.render();
      }
    }
    /**
     * Never over the word or the pointer: below the word if the card fits there, else above;
     * if it fits in neither, beside the word (right, then left); failing that, in the taller
     * of the two gaps, scrolling inside.
     */
    position(o) {
      let c = this.card;
      c.style.maxHeight = "";
      let r = o.rect, vw = window.innerWidth, vh = window.innerHeight, m = 8, gap = 10, w2 = c.offsetWidth, ht = c.offsetHeight, clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi)), near = clamp((o.cursor?.x ?? r.left) - 28, m, vw - w2 - m), belowTop = Math.max(r.bottom, o.cursor?.y ?? 0) + gap, spaceBelow = vh - m - belowTop, spaceAbove = r.top - gap - m, x, y;
      if (ht <= spaceBelow) [x, y] = [near, belowTop];
      else if (ht <= spaceAbove) [x, y] = [near, r.top - gap - ht];
      else if (vw - m - (r.right + gap) >= w2 || r.left - gap - m >= w2)
        x = vw - m - (r.right + gap) >= w2 ? r.right + gap : r.left - gap - w2, ht > vh - 2 * m && (ht = vh - 2 * m, c.style.maxHeight = `${ht}px`), y = clamp(r.top - 40, m, vh - m - ht);
      else {
        let roomy = spaceBelow >= spaceAbove;
        ht = Math.max(120, roomy ? spaceBelow : spaceAbove), c.style.maxHeight = `${ht}px`, [x, y] = [near, roomy ? belowTop : r.top - gap - ht];
      }
      place(c, x, y);
    }
    /** After the content changed in place (← →, a clicked word), keep the card inside the window. */
    keepOnScreen() {
      let c = this.card, b = c.getBoundingClientRect(), vh = window.innerHeight;
      b.bottom > vh - 8 && place(c, b.left, Math.max(8, vh - 8 - b.height));
    }
    /** Save an example sentence to learn it: it goes into the export for Claude. */
    saveButton(word, zh, en) {
      let on = !!this.info?.saved?.includes(zh), b = h("button", { class: `save${on ? " on" : ""}`, "aria-label": "Save this sentence" }), NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      let path = document.createElementNS(NS, "path");
      return path.setAttribute("d", "M4 2.5h8v11l-4-3-4 3z"), svg.append(path), b.append(svg), b.addEventListener("click", (e) => {
        e.stopPropagation(), e.preventDefault(), this.saveSentence(word, { zh, en, on: !this.info?.saved?.includes(zh) });
      }), b;
    }
    /** Save or unsave a sentence: the card changes at once, the stored list follows (and the card refills from it). */
    saveSentence(word, o) {
      if (this.info) {
        let drop = (x) => x === o.zh || x === o.replace, mine = (this.info.mine ?? []).filter((x) => !drop(x.zh)), old = this.info.mine?.find((x) => x.zh === o.replace);
        o.on && !this.info.examples.some((x) => x.zh === o.zh) && mine.push({ zh: o.zh, en: o.en, from: o.from ?? old?.from, toks: [] });
        let examples = o.on && o.en ? this.info.examples.map((x) => x.zh === o.zh ? { ...x, en: o.en } : x) : this.info.examples;
        this.info = { ...this.info, examples, saved: [...this.info.saved.filter((x) => !drop(x)), ...o.on ? [o.zh] : []], mine };
      }
      o.on && saveSound(), this.infoCache.delete(word), this.render(), import_browser_polyfill_min.default.runtime.sendMessage({ type: "saveSentence", word, ...o }).then(async () => {
        this.infoCache.delete(word);
        let cur = this.current;
        if (cur?.word !== word) return;
        let e0 = cur.entries[0];
        this.info = await this.wordInfo(word, e0.tw || e0.py), this.current?.word === word && this.render();
      });
    }
    /** A small pencil that opens a sentence (Chinese and English) for editing before it is saved. */
    editButton(word, zh, en, from) {
      let b = h("button", { class: "edit", "aria-label": "Edit this sentence" }), NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      let path = document.createElementNS(NS, "path");
      return path.setAttribute("d", "M3 13l.8-3.2 7-7 2.4 2.4-7 7zM9.6 4l2.4 2.4"), svg.append(path), b.append(svg), b.addEventListener("click", (e) => {
        e.stopPropagation(), e.preventDefault();
        let replace = this.info?.saved.includes(zh) ? zh : void 0;
        this.editing = { word, orig: zh, draft: zh, en, origEn: en, replace, from: from ?? zh }, this.opts && (this.opts.pinned = !0), this.render();
      }), b;
    }
    /** The row being edited: the Chinese and its English in text boxes (Enter saves, Esc cancels). */
    editRow(ed) {
      let field = (cls, value, label, set, placeholder) => {
        let box3 = h("textarea", { class: cls, rows: "1", spellcheck: "false", "aria-label": label, ...placeholder ? { placeholder } : {} });
        return box3.value = value, box3.addEventListener("input", () => {
          set(box3.value), fitBox(box3);
        }), box3.addEventListener("focus", () => this.host.setAttribute("data-typing", "")), box3.addEventListener("blur", () => this.host.removeAttribute("data-typing")), box3;
      }, box2 = field("editbox", ed.draft, "Edit the sentence", (v) => ed.draft = v), enBox = field("editbox editen", ed.en, "Edit the English", (v) => ed.en = v, "English (optional)"), save = h("button", { class: "editsave" }, "Save");
      save.addEventListener("click", (e) => {
        e.stopPropagation(), this.commitEdit();
      });
      let cancel = h("button", { class: "editcancel" }, "Cancel");
      return cancel.addEventListener("click", (e) => {
        e.stopPropagation(), this.endEdit(), this.render();
      }), h("li", { class: "editing" }, box2, enBox, h("div", { class: "editbar" }, save, cancel, this.copyButton(() => box2.value), h("span", { class: "edithint" }, `${keyText("enter")} saves \xB7 Esc cancels`)));
    }
    commitEdit() {
      let ed = this.editing;
      if (!ed) return;
      let zh = ed.draft.replace(/\s+/g, " ").trim(), en = ed.en.replace(/\s+/g, " ").trim();
      if (this.endEdit(), !zh || zh === ed.orig && en === ed.origEn.trim() && ed.replace) return this.render();
      this.saveSentence(ed.word, { zh, en, on: !0, replace: ed.replace, from: ed.from });
    }
    endEdit() {
      this.editing = void 0, this.host.removeAttribute("data-typing");
    }
    /** A sentence you met or saved, with its buttons (or its text box while being edited). */
    sentenceRow(word, r) {
      let ed = this.editing;
      return ed?.word === word && ed.orig === r.zh ? this.editRow(ed) : h(
        "li",
        null,
        h("span", { class: "zh" }, ...r.toks?.length ? this.sentence(r.toks, word) : this.plainSentence(r.zh, word)),
        this.sayButton(r.zh),
        this.copyButton(r.zh),
        this.editButton(word, r.zh, r.en, r.from),
        this.saveButton(word, r.zh, r.en),
        r.met ? this.deleteButton(word, { type: "forgetContext", text: r.met }) : null,
        r.showEn && r.en ? h("span", { class: "en" }, r.en) : null
      );
    }
    /** A sentence not split into words yet: the headword underlined, the rest plain. */
    plainSentence(zh, head) {
      let out = [];
      return zh.split(head).forEach((part, i) => {
        i && out.push(h("span", { class: "w hw", "data-q": head }, head)), part && out.push(part);
      }), out;
    }
    /** A small × that deletes a sentence from this word's card for good. */
    deleteButton(word, msg) {
      let b = h("button", { class: "del", "aria-label": "Delete this sentence" }, "\xD7");
      return b.addEventListener("click", (e) => {
        e.stopPropagation(), e.preventDefault(), this.info && this.current?.word === word && (this.info = {
          ...this.info,
          examples: msg.type === "hideExample" ? this.info.examples.filter((x) => x.zh !== msg.zh) : this.info.examples,
          seen: msg.type === "forgetContext" ? this.info.seen.filter((c) => c.text !== msg.text) : this.info.seen
        }, this.render()), this.infoCache.delete(word), import_browser_polyfill_min.default.runtime.sendMessage({ ...msg, word }).then(async () => {
          this.infoCache.delete(word);
          let cur = this.current;
          if (cur?.word !== word) return;
          let e0 = cur.entries[0];
          this.info = await this.wordInfo(word, e0.tw || e0.py), this.current?.word === word && this.render();
        });
      }), b;
    }
    /** A small button that copies a sentence. */
    copyButton(text, what = "sentence") {
      let b = h("button", { class: "copy", "aria-label": `Copy the ${what}` }), NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      let path = document.createElementNS(NS, "path");
      return path.setAttribute("d", "M5.5 5.5h7.5v8h-7.5zM3 10.5V2.5h7.5"), svg.append(path), b.append(svg), b.addEventListener("click", async (e) => {
        e.stopPropagation(), e.preventDefault(), await copyText(typeof text == "string" ? text : text()) && (b.classList.add("done"), b.setAttribute("aria-label", "Copied"), setTimeout(() => {
          b.classList.remove("done"), b.setAttribute("aria-label", `Copy the ${what}`);
        }, 1200));
      }), b;
    }
    /** A small speaker button that reads a sentence aloud. */
    sayButton(text) {
      let b = h("button", { class: "say", "aria-label": "Play the sentence" }), NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      let path = document.createElementNS(NS, "path");
      return path.setAttribute("d", "M2 6h3l4-3v10l-4-3H2zM11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.5a6 6 0 0 1 0 9"), svg.append(path), b.append(svg), b.addEventListener("click", (e) => {
        e.stopPropagation(), speak(text);
      }), b;
    }
    /** A clickable, status-colored word. */
    word(text, q, word) {
      let el3 = h("span", { class: "w", "data-q": q }, text), st = state.settings.cardColors && word ? state.status(word) : void 0;
      return st && el3.classList.add("st-" + st), el3;
    }
    /** Sentence tokens as clickable words; the headword is underlined. */
    sentence(toks, head) {
      return toks.map((t) => {
        let text = t.trad ?? t.text;
        if (!t.word && !CJK.test(t.text)) return text;
        let el3 = this.word(text, t.text, t.word);
        if (t.word === head || text === head) el3.classList.add("hw");
        else if (head && text.includes(head)) {
          let i = text.indexOf(head);
          el3.replaceChildren(text.slice(0, i), h("span", { class: "hwp" }, head), text.slice(i + head.length));
        }
        return el3;
      });
    }
    /** Plain text with its Chinese runs made clickable (definitions, measure words). */
    richText(text) {
      let out = [];
      for (let m of text.matchAll(/[㐀-鿿豈-﫿]+|[^㐀-鿿豈-﫿]+/g))
        out.push(CJK.test(m[0][0]) ? this.word(m[0], m[0], m[0]) : m[0]);
      return out;
    }
    render(stamped) {
      let o = this.opts, m = o?.matches[0];
      if (!o || !m) return;
      let status = state.status(m.word), e0 = m.entries[0], s = state.settings, card = this.card;
      card.classList.toggle("pinned", !!o.pinned), card.classList.toggle("large", s.cardSize === "large"), card.replaceChildren();
      let freq = frequency(Math.max(...m.entries.map((e) => e.zipf))), reading0 = e0.tw || e0.py, long = [...m.word].length > 8, zyHead = zyOver(m.word, reading0), pyEl = zyHead ? null : h("span", { class: `py${s.pron === "zhuyin" ? " zyline" : ""}` }, readAs(reading0, !1)), groups = /* @__PURE__ */ new Map();
      for (let e of m.entries) {
        let k = (e.tw || e.py).toLowerCase();
        groups.has(k) || groups.set(k, []), groups.get(k).push(e);
      }
      let readings = [], first = !0;
      for (let [reading, list] of groups) {
        let defs = [...new Set(list.flatMap((e) => e.defs))], senses = defs.filter((d) => !d.startsWith("CL:")).slice(0, 10).map(prettyDef), cls = defs.filter((d) => d.startsWith("CL:")).flatMap((d) => d.slice(3).split(",")), line = h("div", { class: "defs" });
        first || line.append(h("span", { class: "rpy" }, readAs(reading, !1))), senses.forEach((d, i) => {
          i && line.append(h("span", { class: "sep" }, "\xB7")), line.append(...this.richText(d));
        });
        let block = h("div", { class: "reading" }, line);
        cls.length && block.append(
          h(
            "div",
            { class: "cl" },
            "measure word ",
            ...cls.flatMap((c, i) => {
              let mm = /^([^|\[]+)(?:\|[^\[]+)?\[([^\]]+)\]/.exec(c);
              if (!mm) return [];
              let z = zyOver(mm[1], mm[2]), w2 = this.word(mm[1], mm[1], mm[1]);
              return z && w2.replaceChildren(z), [i ? ", " : "", w2, z ? "" : " " + readAs(mm[2])];
            })
          )
        ), readings.push(block), first = !1;
      }
      let head = h("span", { class: `head${status ? " st-" + status : ""}${long ? " long" : ""}${zyHead ? " zyhead" : ""}` }, zyHead ?? m.word);
      m.phrase && !e0.defs[0]?.startsWith("(") && readings[0]?.querySelector(".defs")?.append(h("span", { class: "mt" }, "machine translation"));
      let top = h("div", { class: "top" });
      if (this.trail.length > 1) {
        let nav = h("div", { class: "nav" }), backBtn = h("button", { "aria-label": "Back" }, "\u2190"), fwdBtn = h("button", { "aria-label": "Forward" }, "\u2192");
        this.pos <= 0 && backBtn.setAttribute("disabled", ""), this.pos >= this.trail.length - 1 && fwdBtn.setAttribute("disabled", ""), backBtn.addEventListener("click", () => this.back()), fwdBtn.addEventListener("click", () => this.forward()), nav.append(backBtn, fwdBtn), top.append(nav);
      }
      top.append(
        h(
          "div",
          { class: "headrow" },
          head,
          m.phrase ? this.copyButton(m.word, long ? "sentence" : "text") : null,
          pyEl,
          freq ? h(
            "span",
            { class: `freq f${freq.bars}` },
            h("span", { class: "bars" }, ...[1, 2, 3, 4, 5].map((i) => h("i", { class: i <= freq.bars ? "on" : "" }))),
            freq.label
          ) : null
        ),
        ...readings
      ), card.append(top);
      let info = this.info;
      if (info?.chars.length) {
        let grid = h("div", { class: "chars" });
        for (let c of info.chars) {
          let ch = this.word(c.ch, c.ch, c.ch);
          ch.classList.add("c");
          let z = zyOver(c.ch, c.py);
          z && ch.replaceChildren(z);
          let cell = h("span", { class: `cw d${Math.min(c.depth, 3)}` }, ch);
          grid.append(cell, h("span", { class: "cpy" }, z ? "" : readAs(c.py, !1)), h("span", { class: "cg" }, c.gloss));
        }
        card.append(h("div", { class: "sect" }, grid));
      }
      let mine = info?.mine ?? [], cutFrom = new Set(mine.map((x) => x.from).filter((x) => !!x)), hereCtx = m.phrase ? void 0 : this.ctxFor(m), [here = "", ...hereEn] = hereCtx ? metSentence(hereCtx, m.word, 120).split(" \u2014 ") : [], showHere = !!here && !cutFrom.has(here), seen = (info?.seen ?? []).filter((c) => c.zh !== here && !cutFrom.has(c.zh)).slice(0, 2), savedRows = mine.filter((x) => x.zh !== here && !seen.some((c) => c.zh === x.zh)), examples = (info?.examples ?? []).filter((x) => !cutFrom.has(x.zh)), canWrite = examples.length < 2 && !!s.geminiKey && !m.phrase;
      if (examples.length || seen.length || canWrite || showHere || savedRows.length) {
        let sect = h("div", { class: "sect" });
        if (examples.length && sect.append(
          h(
            "ul",
            { class: "ex" },
            ...examples.map(
              (x) => this.editing?.word === m.word && this.editing.orig === x.zh ? this.editRow(this.editing) : h(
                "li",
                null,
                h("span", { class: "zh" }, ...this.sentence(x.toks, m.word)),
                this.sayButton(x.zh),
                this.copyButton(x.zh),
                this.editButton(m.word, x.zh, x.en),
                this.saveButton(m.word, x.zh, x.en),
                this.deleteButton(m.word, { type: "hideExample", zh: x.zh }),
                h("span", { class: "en" }, x.en)
              )
            )
          )
        ), canWrite) {
          let g = this.gemState?.word === m.word ? this.gemState : void 0, label = g?.busy ? "Writing\u2026" : examples.length ? "\u2726 Write another example with Gemini" : "\u2726 Write example sentences with Gemini", b = h("button", { class: "gem" }, label);
          g?.busy && b.setAttribute("disabled", ""), b.addEventListener("click", () => void this.writeExamples(m.word, 2 - examples.length)), sect.append(h("div", { class: "gemrow", style: examples.length ? "margin-top:6px" : "" }, b, g?.error ? h("div", { class: "err" }, g.error) : null));
        }
        let lists = [
          ["This sentence", showHere ? [this.sentenceRow(m.word, { zh: here, en: hereEn.join(" \u2014 ").trim() })] : []],
          ["You met it in", seen.map((c) => this.sentenceRow(m.word, { zh: c.zh, en: c.en ?? "", toks: c.toks, met: c.text }))],
          ["Saved", savedRows.map((x) => this.sentenceRow(m.word, { ...x, showEn: !0 }))]
        ], above = examples.length > 0 || canWrite;
        for (let [label, rows] of lists)
          rows.length && (sect.append(h("div", { class: "label", style: above ? "margin-top:8px" : "" }, label), h("ul", { class: "ex seen" }, ...rows)), above = !0);
        card.append(sect);
      }
      let stamps = STAMPS.map((st) => {
        let b = h(
          "button",
          { class: `stamp ${st.s}${status === st.s ? " on" : ""}${stamped === st.s ? " pop" : ""}`, "aria-label": st.label },
          st.zh,
          h("small", null, keyLabel(keyOf(state.settings, st.s)))
        );
        return b.addEventListener("click", () => this.setStatus(st.s)), b;
      }), say = h("button", null, "say", h("kbd", null, keyLabel(keyOf(state.settings, "say")).toLowerCase()));
      say.addEventListener("click", () => this.speak());
      let img = h("button", null, "images", h("kbd", null, keyLabel(keyOf(state.settings, "images")).toLowerCase()));
      img.addEventListener("click", () => this.images()), card.append(h("div", { class: "foot" }, stampable(m) ? h("div", { class: "stamps" }, ...stamps) : null, h("div", { class: "tools" }, say, long ? null : img))), card.hidden = !1;
      for (let b of card.querySelectorAll(".editbox")) fitBox(b);
      let box2 = card.querySelector(".editbox");
      box2 && this.root.activeElement !== box2 && (box2.focus(), box2.setSelectionRange(box2.value.length, box2.value.length));
    }
  };

  // src/content/toast.ts
  init_browser_shim();
  var host, box, timer;
  function toast(text) {
    if (!host || !box) {
      host = document.createElement("chinese-brain-toast"), host.setAttribute("data-cb-own", "");
      let root = host.attachShadow({ mode: "closed" }), style = document.createElement("style");
      style.textContent = `
      div { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2147483647;
        font: 500 14px/1.3 system-ui, sans-serif; color: #fff; background: rgba(30, 26, 24, 0.92);
        padding: 8px 14px; border-radius: 8px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
        pointer-events: none; transition: opacity 0.2s; }
      div.out { opacity: 0; }`, box = document.createElement("div"), root.append(style, box);
    }
    (document.fullscreenElement ?? document.documentElement).append(host), box.textContent = text, box.classList.remove("out"), clearTimeout(timer), timer = setTimeout(() => {
      box?.classList.add("out"), timer = setTimeout(() => host?.remove(), 250);
    }, 1800);
  }

  // src/content/index.ts
  var w = window;
  w.__chineseBrain || (w.__chineseBrain = !0, import_browser_polyfill_min.default.runtime.onMessage.addListener((msg) => {
    msg.type === "toast" && window === window.top && toast(msg.text ?? "");
  }), state.ready().then(() => {
    startBridge();
    let popup = new Popup();
    new HoverLookup(popup), new PageColors();
    let top = window === window.top;
    top && /(^|\.)youtube\.com$/.test(location.hostname) ? new YouTubeSubs(popup) : top && /(^|\.)netflix\.com$/.test(location.hostname) ? new NetflixSubs(popup) : onKeydown((e) => {
      popup.editKey(e) || popup.visible && cardTakes(e, popup.age(), popup.isHovered) && popup.handleKey(e) && (e.preventDefault(), e.stopImmediatePropagation());
    });
  }));
})();
