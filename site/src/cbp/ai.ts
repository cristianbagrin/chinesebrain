// Chinese Brain Plus: the AI layer. Every model call goes through here, with the keys kept as Worker secrets:
//   ANTHROPIC_API_KEY  Chris's Claude API key (text: Sonnet by default, Opus where it earns it)
//   POLLINATIONS_KEY   Chris's Pollinations key (images; its credits pay for them)
//   GEMINI_KEY         a free key from Google AI Studio (tried, not used: slow and often refused)
// A model is named by where it runs: "anthropic:<model>", "pollinations:<model>" or "gemini:<model>".
import Anthropic from '@anthropic-ai/sdk';

type Relay = { call(url: string, init: { method: string; headers: Record<string, string>; body?: string }): Promise<{ status: number; type: string; body: ArrayBuffer }> };
/** Messages for Claude: a prompt alone, or the turns of a conversation. */
export type Block = { type: 'text'; text: string; cache?: boolean } | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } };
export type Input = string | { role: 'user' | 'assistant'; content: string | Block[] }[];
export type TextOpts = { json?: boolean; effort?: 'low' | 'medium' | 'high'; maxTokens?: number; job?: string };
/** Production's AI, for the staging copy (which has no keys of its own): the Brains entrypoint in worker.js. */
type Brains = {
  text(model: string, input: Input, opts: TextOpts): Promise<{ text: string; usage: Record<string, number> }>;
  image(model: string, prompt: string): Promise<{ bytes: ArrayBuffer; type: string }>;
};
type Env = { CBP?: D1Like; ANTHROPIC_API_KEY?: string; GEMINI_KEY?: string; POLLINATIONS_KEY?: string; BRAINS?: Brains; RELAY?: { idFromName(n: string): unknown; get(id: unknown, o?: { locationHint?: string }): Relay } };

/** Google and Anthropic refuse requests from some places (Cloudflare often serves Taiwan from Hong Kong), so their
 *  calls go through the Relay Durable Object, which lives in western North America (worker.js). */
async function gfetch(env: Env, url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) {
  if (!env.RELAY) return fetch(url, init);
  const { signal, ...req } = init;
  // the Relay's call can't carry a signal: the caller's timeout (the SDK's) ends the wait here instead
  const r = await Promise.race([env.RELAY.get(env.RELAY.idFromName('us'), { locationHint: 'wnam' }).call(url, req), ...(signal ? [aborted(signal)] : [])]);
  return new Response(r.body, { status: r.status, headers: { 'Content-Type': r.type } });
}
/** Rejects (as an AbortError, which the SDK reads as its timeout) once the signal fires. */
function aborted(signal: AbortSignal) {
  return new Promise<never>((_, no) => {
    const fail = () => no(Object.assign(new Error('The request timed out.'), { name: 'AbortError' }));
    if (signal.aborted) fail();
    else signal.addEventListener('abort', fail, { once: true });
  });
}

/** The provider said "not now" (a free tier's daily or per-minute limit). Try again later. */
export class Quota extends Error {}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

/** $ per million tokens (in, out) by model; a cache read costs 5% of an input token. Unknown models count as Opus. */
export const PRICE: Record<string, [number, number]> = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] };
export type SpendRow = { model: string; job: string; calls: number; input: number; output: number; cache_read: number };
export const usd = (r: SpendRow) => {
  const [i, o] = PRICE[r.model] ?? PRICE['claude-opus-5-5'];
  return (i * r.input + o * r.output + i * 0.05 * r.cache_read) / 1e6;
};

type D1Like ={ prepare(q: string): { bind(...v: unknown[]): { run(): Promise<unknown> } } };
/** What each Claude call cost, by month, model and job (D1 table spend), so the budget is measured, not guessed. */
async function spend(env: Env, model: string, job: string, u: Record<string, number> | undefined) {
  if (!env.CBP || !u) return;
  const month = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 7);
  await env.CBP.prepare('INSERT INTO spend (month, model, job, calls, input, output, cache_read) VALUES (?, ?, ?, 1, ?, ?, ?) ON CONFLICT (month, model, job) DO UPDATE SET calls = calls + 1, input = input + excluded.input, output = output + excluded.output, cache_read = cache_read + excluded.cache_read')
    .bind(month, model, job, (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), u.output_tokens ?? 0, u.cache_read_input_tokens ?? 0).run().catch(() => {});
}
export async function text(env: Env, model: string, prompt: Input, opts: TextOpts = {}) {
  const [where, name] = split(model);
  if (where === 'anthropic') {
    const r = !env.ANTHROPIC_API_KEY && env.BRAINS ? await quota(() => env.BRAINS!.text(model, prompt, { ...opts, job: undefined })) : await claude(env, name, prompt, opts.effort, opts.maxTokens);
    await spend(env, name, opts.job ?? 'other', (r as { usage?: Record<string, number> }).usage);
    return r;
  }
  if (typeof prompt !== 'string') throw new Error(`${model}: one prompt only.`);
  if (where !== 'gemini') throw new Error(`No text route for ${model}.`);
  if (!env.GEMINI_KEY) throw new Quota('No GEMINI_KEY yet.'); // not a failure: it waits for the key
  const r = await gfetch(env, `${GEMINI}/models/${name}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      ...(opts.json ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
    }),
  });
  if (r.status === 429 || r.status === 503 || r.status === 504) throw new Quota(`${model}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  if (!r.ok) throw new Error(`${model}: ${r.status} ${(await r.text()).slice(0, 500)}`);
  const d = (await r.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]; usageMetadata?: Record<string, number> };
  const out = (d.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
  if (!out) throw new Error(`${model}: empty answer ${JSON.stringify(d).slice(0, 300)}`);
  return { text: out, usage: d.usageMetadata ?? {} };
}

/** The Gemini models this key can call (for choosing which take the test). */
export async function geminiModels(env: Env) {
  if (!env.GEMINI_KEY) throw new Error('No GEMINI_KEY.');
  const r = await gfetch(env, `${GEMINI}/models?pageSize=200`, { method: 'GET', headers: { 'x-goog-api-key': env.GEMINI_KEY } });
  if (!r.ok) throw new Error(`models: ${r.status} ${(await r.text()).slice(0, 300)}`);
  const d = (await r.json()) as { models?: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[] };
  return (d.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => ({ name: m.name.replace(/^models\//, ''), label: m.displayName ?? '' }));
}

/** One square image; returns its bytes and type. */
export async function image(env: Env, model: string, prompt: string) {
  const [where, name] = split(model);
  if (where === 'pollinations' && !env.POLLINATIONS_KEY && env.BRAINS) return quota(() => env.BRAINS!.image(model, prompt));
  if (where === 'gemini') return geminiImage(env, name, prompt);
  if (where !== 'pollinations') throw new Error(`No image route for ${model}.`);
  if (!env.POLLINATIONS_KEY) throw new Quota('No POLLINATIONS_KEY yet.');
  const q = new URLSearchParams({ model: name, width: '1024', height: '1024', nologo: 'true', enhance: 'false', seed: String(Math.floor(Math.random() * 1e6)) });
  const r = await fetch(`https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?${q}`, { headers: { Authorization: `Bearer ${env.POLLINATIONS_KEY}` } });
  if (r.status === 429) throw new Quota(`${model}: 429`);
  const type = r.headers.get('Content-Type') ?? '';
  if (!r.ok || !type.startsWith('image/')) throw new Error(`${model}: ${r.status} ${(await r.text()).slice(0, 400)}`);
  return { bytes: await r.arrayBuffer(), type };
}

/** A Quota thrown inside production arrives here as a plain Error with its message: make it a Quota again. */
async function quota<T>(f: () => Promise<T>) {
  try {
    return await f();
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (/^QUOTA: /.test(m)) throw new Quota(m.slice(7));
    throw e;
  }
}

/** "where:model#variant" → [where, model]; the variant (a picture style, say) is the caller's business. */
function split(model: string): [string, string] {
  const i = model.indexOf(':');
  return [model.slice(0, i), model.slice(i + 1).split('#')[0]];
}

/** Nano Banana on the Gemini key: the picture comes back inside the answer. */
async function geminiImage(env: Env, name: string, prompt: string) {
  if (!env.GEMINI_KEY) throw new Quota('No GEMINI_KEY yet.');
  const r = await gfetch(env, `${GEMINI}/models/${name}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1' } } }),
  });
  if (r.status === 429 || r.status === 503) throw new Quota(`gemini:${name}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  if (!r.ok) throw new Error(`gemini:${name}: ${r.status} ${(await r.text()).slice(0, 500)}`);
  const d = (await r.json()) as { candidates?: { content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] } }[] };
  const img = (d.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData)?.inlineData;
  if (!img) throw new Error(`gemini:${name}: no picture ${JSON.stringify(d).slice(0, 300)}`);
  const bin = atob(img.data), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes: bytes.buffer, type: img.mimeType };
}

/** Claude through the official SDK, its requests sent by way of the Relay. Same thinking depth for every model,
 *  so a comparison between them is fair. */
/** A text block marked `cache` becomes a cache breakpoint: the long, unchanging start of a prompt (the card kit) is
 *  read back at a tenth of the price for five minutes, while he writes several cards in a row. */
const cached = (p: Exclude<Input, string>) => p.map((m) => (typeof m.content === 'string' ? m : { ...m, content: m.content.map((b) => (b.type === 'text' && 'cache' in b ? (({ cache, ...t }) => (cache ? { ...t, cache_control: { type: 'ephemeral' } } : t))(b) : b)) }));
async function claude(env: Env, name: string, prompt: Input, effort: TextOpts['effort'] = 'medium', maxTokens = 16000) {
  if (!env.ANTHROPIC_API_KEY) throw new Quota('No ANTHROPIC_API_KEY yet.');
  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    maxRetries: 1,
    timeout: 290_000,
    fetch: async (url: string | URL | Request, init?: RequestInit) => {
      const h: Record<string, string> = {};
      new Headers(init?.headers).forEach((v, k) => (h[k] = v));
      return gfetch(env, String(url instanceof Request ? url.url : url), { method: init?.method ?? 'GET', headers: h, body: typeof init?.body === 'string' ? init.body : undefined, signal: init?.signal ?? undefined });
    },
  });
  let m;
  try {
    m = await client.messages.create({ model: name, max_tokens: maxTokens, thinking: { type: 'adaptive' }, output_config: { effort }, messages: typeof prompt === 'string' ? [{ role: 'user', content: prompt }] : (cached(prompt) as never) });
  } catch (e) {
    const st = (e as { status?: number }).status;
    if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.APIConnectionError || st === 529 || st === 503 || st === 504 || /credit balance/i.test(String((e as Error).message))) throw new Quota(`anthropic:${name}: ${String((e as Error).message).slice(0, 300)}`);
    throw e;
  }
  if (m.stop_reason === 'refusal') throw new Error(`anthropic:${name}: refused`);
  if (m.stop_reason === 'max_tokens') throw new Error(`anthropic:${name}: the answer was cut off at max_tokens (${maxTokens})`);
  const out = m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  if (!out) throw new Error(`anthropic:${name}: empty answer (${m.stop_reason})`);
  return { text: out, usage: m.usage as unknown as Record<string, number> };
}
