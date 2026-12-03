import { YouTubeSubs } from '../youtube/index.ts';
import { NetflixSubs } from '../netflix/index.ts';
import { startBridge } from './bridge.ts';
import { HoverLookup } from './hover.ts';
import { cardTakes, onKeydown } from './keys.ts';
import { PageColors } from './pagecolor.ts';
import { Popup } from './popup.ts';
import { state } from './state.ts';
import { toast } from './toast.ts';

declare const __TEST__: boolean;

const w = window as Window & { __chineseBrain?: boolean };
if (__TEST__) {
  window.addEventListener('message', (e) => {
    if (e.data?.cbOpen) browser.runtime.sendMessage({ type: 'openPage', page: e.data.cbOpen });
    if (e.data?.cbMsg) browser.runtime.sendMessage(e.data.cbMsg);
  });
}
if (!w.__chineseBrain) {
  w.__chineseBrain = true;
  browser.runtime.onMessage.addListener((msg: { type: string; text?: string }) => {
    if (msg.type === 'toast' && window === window.top) toast(msg.text ?? '');
    return undefined;
  });
  state.ready().then(() => {
    startBridge();
    const popup = new Popup();
    new HoverLookup(popup);
    new PageColors();
    // Runs in every frame (pages like Claude's artifacts show their text in one); the
    // subtitles belong to the YouTube or Netflix page itself, not to embeds or their own frames.
    const top = window === window.top;
    if (top && /(^|\.)youtube\.com$/.test(location.hostname)) new YouTubeSubs(popup);
    else if (top && /(^|\.)netflix\.com$/.test(location.hostname)) new NetflixSubs(popup);
    else {
      onKeydown((e) => {
        if (popup.editKey(e)) return;
        if (popup.visible && cardTakes(e, popup.age(), popup.isHovered) && popup.handleKey(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      });
    }
  });
}
