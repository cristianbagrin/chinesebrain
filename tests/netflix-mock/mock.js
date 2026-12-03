// Stand-in for Netflix's player (Cadmium) on /watch/<id>: the player API the extension calls,
// a manifest request written with JSON.stringify and a manifest read with JSON.parse, as the
// real player does after decrypting it. ?unhydrated: the Chinese track comes without
// addresses until it is chosen (setTextTrack), like Netflix's lazily filled tracks.
(() => {
  const video = document.querySelector('video');
  // The title playing: the address's (a single-page app changes it without a page load).
  const movieId = () => Number(location.pathname.split('/')[2]);
  const q = new URLSearchParams(location.search);
  window.__seeks = [];
  window.__directSeeks = 0;
  window.__textTrack = null;

  // Setting video.currentTime breaks the real Netflix player (M7375): count any that happen.
  const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  let viaApi = false;
  Object.defineProperty(video, 'currentTime', {
    get() {
      return desc.get.call(this);
    },
    set(v) {
      if (!viaApi) window.__directSeeks++;
      desc.set.call(this, v);
    },
  });

  const tracks = [
    { trackId: 'T:2:0;1;en;0;0;0;', bcp47: 'en', displayName: 'English', isForcedNarrative: false },
    { trackId: 'T:6:0;1;zh-Hant;0;0;0;', bcp47: 'zh-Hant', displayName: '中文（繁體）', isForcedNarrative: false },
  ];
  const player = {
    getCurrentTime: () => Math.round(video.currentTime * 1000),
    seek: (ms) => {
      window.__seeks.push(ms);
      viaApi = true;
      video.currentTime = ms / 1000;
      viaApi = false;
    },
    play: () => video.play(),
    pause: () => video.pause(),
    isPaused: () => video.paused,
    getMovieId: movieId,
    getTextTrackList: () => tracks,
    setTextTrack: (t) => {
      window.__textTrack = t.trackId;
      if (t.bcp47 === 'zh-Hant') setTimeout(() => loadManifest(true), 300);
    },
  };
  window.netflix = {
    appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer: { getAllPlayerSessionIds: () => ['watch-1'], getVideoPlayerBySessionId: () => player } }) } } },
  };

  async function loadManifest(hydrated) {
    const req = JSON.stringify({ version: 2, url: 'manifest', params: { viewableId: movieId(), profiles: ['playready-h264mpl30-dash', 'imsc1.1'], showAllSubDubTracks: false } });
    window.__manifestReq = req;
    const text = await (await fetch(`/manifest.json?hydrated=${hydrated ? 1 : 0}&id=${movieId()}${q.has('nozh') ? '&nozh=1' : ''}`)).text();
    window.__manifest = JSON.parse(text);
  }
  loadManifest(!q.has('unhydrated'));

  // Netflix hides its controls a few seconds after the mouse stops.
  let idle;
  const player_ = document.querySelector('.watch-video');
  const wake = () => {
    player_.classList.remove('hidden-controls');
    clearTimeout(idle);
    idle = setTimeout(() => player_.classList.add('hidden-controls'), 3000);
  };
  document.addEventListener('mousemove', wake);
  wake();
  video.play().catch(() => {});
})();
