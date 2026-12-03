/**
 * Netflix's player as the content script sees it: each call goes to the page hook
 * (src/platform/nf-hook.ts) as a DOM event and the answer comes back synchronously.
 * `missing` means no hook or no player (not a player page, or Netflix changed its API).
 */
import { NF_CALL, NF_REPLY, type NfMethod } from '../platform/nf-bridge.ts';

export type Reply = { ok: true; value: unknown } | { ok: false };

export function nfCall(method: NfMethod, ...args: unknown[]): Reply {
  let reply: unknown;
  const onReply = (e: Event) => (reply = (e as CustomEvent).detail);
  document.addEventListener(NF_REPLY, onReply);
  try {
    document.dispatchEvent(new CustomEvent(NF_CALL, { detail: JSON.stringify({ method, args }) }));
  } finally {
    document.removeEventListener(NF_REPLY, onReply);
  }
  if (typeof reply !== 'string') return { ok: false };
  try {
    const r = JSON.parse(reply) as { value?: unknown; error?: string; missing?: true };
    if (r.missing || r.error) return { ok: false };
    return { ok: true, value: r.value ?? undefined };
  } catch {
    return { ok: false };
  }
}
