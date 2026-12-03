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
