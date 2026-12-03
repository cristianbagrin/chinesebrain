"use strict";
(() => {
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
  var KEY_IDS = new Set(Object.keys(NAMES));

  // site/src/keys.ts
  function markComputer(root = document.documentElement) {
    root.dataset.os = isMac() ? "mac" : "pc";
  }

  // site/src/early.ts
  markComputer();
})();
