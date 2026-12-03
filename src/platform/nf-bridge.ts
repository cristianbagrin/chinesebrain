/**
 * Names shared by the Netflix page hook (src/platform/nf-hook.ts, the page's own world) and the
 * content script (src/netflix/, the isolated world). Nothing here touches extension APIs.
 */

/** window.postMessage key: a manifest with subtitle tracks arrived. */
export const NF_TAG = '__chineseBrainNetflix_v1';
/** DOM events for synchronous player calls: the content script asks, the page hook answers. */
export const NF_CALL = 'cb-nf-player-call-v1';
export const NF_REPLY = 'cb-nf-player-reply-v1';

/** What the content script may ask the page hook. */
export const NF_METHODS = ['manifests', 'time', 'seek', 'play', 'pause', 'movieId', 'setTextTrack'] as const;
export type NfMethod = (typeof NF_METHODS)[number];
