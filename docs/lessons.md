# Lessons

Each lesson with the evidence behind it (see `docs/improve-plan.md`, Method).

## Card pictures (lane H, 2026-12-03)

Set: 8 recent words (失望 拒絕 果然 浪費 遲到 只好 心意 密碼), his own Gemini picture for each as the gold, judged blind
by fresh subagents ("would he keep this instead of making his own", 1–10, plus look / meaning / composition notes).

- **The prompt, not the drawer, was most of the gap.** Same drawer (MAI 2.7): old skill-derived prompt 4.0, scene
  prompt v1 5.3, v2 6.0. What changed: Claude writes one everyday Taiwan moment per picture (cause and reaction, real
  people, no symbols), and a fixed style block closes every drawing prompt instead of Claude describing the style each
  time. The old prompts drifted into crayon texture, saturated reds, scales/arrows/ribbons and crowded frames.
- **Fix the look in code.** His pictures share one look: loose brush-pen ink with light watercolor, muted clothes colors
  (navy, sage, mustard, denim, khaki), full-body figures about half the frame tall, pure white background with ~60% empty
  space, no frame. Written once as `STYLE` in cards.ts; the judges scored the look close to his on MAI.
- **Situation-first beats gag-first.** Round 2 (a second fresh judge, v2 against v3, which asks for one memorable gag):
  v2 6.3, v3 5.4; v2 won 5 words, v3 2, one tie. Forced gags read as random; his grow out of a plain situation.
- **Drawers.** MAI 2.7 (6.0) > FLUX.2 Flex (4.9) > Workers AI FLUX.2 klein 9B/4B (2.4/2.5): klein garbles any Chinese
  text, so `forDrawer` strips the spoken line for drawers that can't write Chinese. MAI refused 浪費 once (moderation 422).
- **What still separates his:** one memorable visual idea per picture (a ghost leaving the body, a cat tipping a cup),
  quieter acting for mild words, fewer stray props, one rich focal color. Two of v2's examples (果然, 心意) came from his
  gold pictures, so those two scores are partly contaminated; v2 still wins without them (6.0 vs 5.0).
- **Real Gemini.** The free Gemini key reaches Google from the Worker through the wnam Relay (no HK refusal), but image
  models have zero quota on the free tier (429). Paid routes: Cloudflare AI Gateway unified billing credits
  (`workers-ai:google/nano-banana-2-lite`, ~$0.039 a picture, code ready as `GEMINI_DRAWER`), billing on the Google AI
  Studio project of the same key, or a Pollinations paid top-up (its Gemini models return 402 on free pollen). ~80 words a
  month at one picture each is ~$3 a month; two a word, or Nano Banana 2 (~$0.077), breaks the $6–10 budget.
- **Workers AI's free 10,000 neurons a day go fast**: klein 9B is ~1,364 a picture, so 8 pictures use the day, and
  everything else on the account (the nightly test's scene photos) fails until 00:00 UTC. Don't experiment with it on
  the production account in the evening.

## Card pictures, round 2: his Gemini skill (lead, 2026-12-03)

His updated Gemini skill (Dec 3): three looks (brush ink + mineral watercolor, his go-to; chunky oil pastel; soft
gouache + colored pencil), slate-indigo/ochre/sage/terracotta palette, two angles per word (comic, then warm or
metaphorical), absurd touches welcome (ghost-soul, deadpan vs melodrama, extreme scale), synonym ruled out.

- **v3 copied its own examples.** Listing "dot eyes, slumped shoulders, a sweat drop" and "a rain cloud overhead" put
  them in almost every scene (rain cloud in 4 of 16, a floral-blouse grandma in 6 of 8 second pictures). Examples in a
  prompt become the default: name the stock tricks as a last resort and the stock characters as off-limits, and keep
  example lines from the gold words out of the prompt (all four 果然 pictures said 我就知道).
- **Blind head-to-head (fresh judge, gold + two hidden sets per word, same 8 words, MAI 2.7):** v3.2 6.6 vs v2 5.9;
  v3.2 won 5 (失望 浪費 只好 心意 密碼), v2 won 2 (果然 遲到), 1 tie. v3.2 more often finds the one small idea his
  pictures have (a code dissolving out of a thought bubble, footprints to a far house, a smirking clock); v2 stays
  closer to his look but loses the exact word (crying turns 失望/心意 into sadness, 密碼 shows no code).
- **Where v3.2 lost:** the oil-pastel look drifts from his (heavy, European storybook), and a new stock character
  appeared (a delivery rider in a rain jacket, 5 of 16). Shipped as v3.3: pastel only for a cozy food or family scene,
  the rider added to the off-limits list, example lines from words outside the set.
- **Pollinations allows one picture at a time per key**: two batches in parallel got 429 on 14 of 16.
- **A worktree that symlinks the main checkout's `node_modules` rebuilds `dist/` with different paths** (esbuild's
  `// ../../../node_modules/…` comments): every built file shows as changed. Copy it (`cp -Rc`, a clone, instant) instead.
- **A Reset is safe across browsers because a deletion is an ordinary change with a time** (CB-B, Dec 3): `_sync` keeps
  the null as a tombstone and an older copy sent later loses to it (`old.t > t`), so no new server code was needed;
  `tests/dash2.test.ts` runs it end to end (two browsers' real Store + Sync against the real Account on SQLite).
