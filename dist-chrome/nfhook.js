"use strict";
(() => {
  // src/platform/nf-bridge.ts
  var NF_TAG = "__chineseBrainNetflix_v1", NF_CALL = "cb-nf-player-call-v1", NF_REPLY = "cb-nf-player-reply-v1", NF_METHODS = ["manifests", "time", "seek", "play", "pause", "movieId", "setTextTrack"];

  // src/netflix/tracks.ts
  var TEXT_PROFILES = ["webvtt-lssdh-ios8", "dfxp-ls-sdh", "simplesdh", "imsc1.1"], isObj = (v) => !!v && typeof v == "object";
  function tracksFromManifest(data) {
    if (!isObj(data)) return;
    let r = isObj(data.result) ? data.result : data, list = r.timedtexttracks;
    if (!Array.isArray(list)) return;
    let movieId = r.movieId, tracks = [];
    for (let t of list) {
      if (!isObj(t) || t.isNoneTrack || typeof t.language != "string") continue;
      let urls = {}, dl = isObj(t.ttDownloadables) ? t.ttDownloadables : {};
      for (let [profile, d] of Object.entries(dl)) {
        if (!TEXT_PROFILES.includes(profile) || !isObj(d) || d.isImage) continue;
        let first = Array.isArray(d.urls) ? d.urls.find((u) => isObj(u) && typeof u.url == "string") : void 0, url = isObj(first) ? first.url : isObj(d.downloadUrls) ? Object.values(d.downloadUrls).find((u) => typeof u == "string") : void 0;
        typeof url == "string" && (urls[profile] = url);
      }
      tracks.push({
        id: String(t.new_track_id ?? t.id ?? ""),
        lang: t.language,
        name: typeof t.languageDescription == "string" ? t.languageDescription : t.language,
        kind: typeof t.rawTrackType == "string" ? t.rawTrackType : "subtitles",
        forced: !!t.isForcedNarrative,
        urls
      });
    }
    return { movieId: movieId == null ? "" : String(movieId), tracks };
  }
  function widenManifestRequest(value) {
    if (!isObj(value) || typeof value.url != "string" || !/manifest/i.test(value.url)) return !1;
    let changed = !1;
    for (let v of [value, ...Object.values(value)])
      if (isObj(v)) {
        if (Array.isArray(v.profiles) && v.profiles.every((p) => typeof p == "string"))
          for (let p of TEXT_PROFILES)
            v.profiles.includes(p) || (v.profiles.push(p), changed = !0);
        v.showAllSubDubTracks === !1 && (v.showAllSubDubTracks = !0, changed = !0);
      }
    return changed;
  }

  // src/platform/nf-hook.ts
  var w = window, manifests = [], origParse = JSON.parse, origStringify = JSON.stringify;
  w[NF_TAG] || (w[NF_TAG] = !0, hookJson(), answerCalls());
  function hookJson() {
    let parse = origParse, stringify = origStringify;
    JSON.parse = function(text, reviver) {
      let out = parse.call(this, text, reviver);
      try {
        typeof text == "string" && text.length > 100 && text.includes("timedtexttracks") && found(out);
      } catch {
      }
      return out;
    }, JSON.stringify = function(value, ...rest) {
      try {
        widenManifestRequest(value);
      } catch {
      }
      return stringify.call(this, value, ...rest);
    };
  }
  function found(data) {
    let m = tracksFromManifest(data);
    if (!m || !m.tracks.length) return;
    let i = manifests.findIndex((x) => x.movieId === m.movieId);
    i >= 0 && manifests.splice(i, 1), manifests.push(m), manifests.length > 8 && manifests.shift(), window.postMessage({ [NF_TAG]: 1, manifest: origStringify(m) }, location.origin);
  }
  function player() {
    let vp = window.netflix?.appContext?.state?.playerApp?.getAPI?.()?.videoPlayer, ids = vp?.getAllPlayerSessionIds?.() ?? [], id = ids.find((s) => s.startsWith("watch")) ?? ids[ids.length - 1];
    return id ? vp.getVideoPlayerBySessionId(id) : void 0;
  }
  function call(method, args) {
    if (method === "manifests") return manifests;
    let p = player();
    if (p)
      switch (method) {
        case "time":
          return p.getCurrentTime();
        case "seek":
          return p.seek(Number(args[0]));
        case "play":
          return p.play();
        case "pause":
          return p.pause();
        case "movieId":
          return p.getMovieId?.();
        case "setTextTrack": {
          let [id, lang] = args, list = p.getTextTrackList?.() ?? [], t = list.find((x) => x.trackId === id) ?? list.find((x) => x.bcp47 === lang && !x.isForcedNarrative);
          return t ? p.setTextTrack(t) : void 0;
        }
      }
  }
  function answerCalls() {
    document.addEventListener(NF_CALL, (e) => {
      let out;
      try {
        let { method, args } = origParse(String(e.detail));
        if (!NF_METHODS.includes(method) || method !== "manifests" && !player()) out = { missing: !0 };
        else {
          let value = call(method, Array.isArray(args) ? args : []);
          out = { value: value instanceof Promise ? null : value ?? null };
        }
      } catch (err) {
        out = { error: String(err instanceof Error ? err.message : err) };
      }
      let json;
      try {
        json = origStringify(out);
      } catch {
        json = '{"value":null}';
      }
      document.dispatchEvent(new CustomEvent(NF_REPLY, { detail: json }));
    });
  }
})();
