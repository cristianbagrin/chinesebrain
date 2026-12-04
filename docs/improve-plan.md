# Chinese Brain Plus: the long improvement run

The one plan every agent in this run reads first and updates when its lane changes state. Each lane owns its files;
nobody edits another lane's files. Shared rules: CLAUDE.md, DESIGN.md (incl. `scripts/align-check.js` on every page
touched, desktop and phone), no production writes except by the lead, staging for anything that calls AI
(`/push/try-test`, never staging `/push/nightly`: it writes his real extension account and Todoist).

Method (from harness2's Propose–Probe–Compose): for anything judged by taste or quality (prompts, a screen's design),
make 2–3 variants, run them on the same real inputs, and have a separate judge (a rubric, a gold set, a measurement, a
fresh subagent) pick, never the agent that wrote them. Lessons only go in `docs/lessons.md` with the evidence behind them.

## Lanes

| Lane | Owner | Files (only these) | State |
|---|---|---|---|
| A · Essays corrections rebuild | agent | board/js/essays.js, improve.js, board/css/essays.css, improve.css, site/src/cbp/essays.ts, jobs.ts `essayPrompt` + essay() | done Dec 2 |
| B · Tests + grading quality | agent | site/src/cbp/nightly.ts (testPrompt, grading), engine.ts, board/js/test.js, css/test.css | done, merged Dec 2: new grading prompt (gold set: Opus 30/30 acceptable), grading and tests on Opus, retest right forms + backfill of 15 |
| C · Reviews on the phone | agent | site/src/cbp/review/** (main.ts…), plus/anki.css | done Dec 2 |
| D · Cards | lead | board/js/cards.js, plus/review.js, board/css/cards.css, cards.ts `voice` | done Dec 2 |
| E · Two-way status sync incl. 新 | lead | site/src/cbp/brain.ts, nightly.ts writeBack/freshBack | done Dec 3: kept-L hold, 新 out to the extension (first run tonight, dry run: 280 words, 0 drops) |
| K · Phone tabs → menu | lead | board/css/base.css, board/js/core.js tab bar | done Dec 3: ≤520px shows the open tab + chevron, a tap opens a popover of all tabs |
| J · Trees: see a month's work | agent | board/js/progress.js forest part, board/js/fun.js forest part, board/css/fun.css, board/js/grove.js (new) | done Dec 3, merged: growth from the habit's days, never capped; looks behind `plus.trees` (on for Chris) |
| I · "Order it" + play | agent | board/js/test.js, board/css/test.css, nightly.ts testPrompt + item checks, engine.ts plan items, board/js/fun.js only for game pieces it owns | done Dec 3, merged, `plus.play` on for Chris: Order it (2 a test, his word-order leaks, graded by code), the clean run, a retest beaten |
| H · Pictures toward his Gemini cards | agent | cards.ts picture code only (`DRAWERS`, the picture prompt, the drawer calls), a new `docs/lessons.md` entry | done Dec 3, merged, `plus.pics` on for Chris: scene prompt + fixed look on MAI 2.7 behind `plus.pics` (judges 6.0–6.3 vs today's 4.0); real Gemini ready (`GEMINI_DRAWER`) but needs paid credits |
| L · Live sync, no waiting for 10 pm | lead | site/src/cbp/live.ts (new), nightly.ts readMarks, plus.ts change hook, worker.js sync + plus/db, extension src/background/sync.ts | done Dec 3, live: word sync within seconds both ways, cards filed at once, extension 1.9.2 pulls on tab switch |
| M · Trees final + Progress fits a phone | lead | board/js/fun.js forest, board/css/progress.css, board/js/progress.js labels | done Dec 3, live |
| N · Pictures: his Gemini skill (3 looks) | lead | cards.ts scene prompt + `STYLES` | done Dec 3, live behind `plus.pics`: blind judge v3.2 6.6 vs v2 5.9 (5–2–1); shipped v3.3 |
| G · Card prompt quality (resumed) | agent | card prompts only (cards.ts sample prompt, combine.ts, the card kit) — not the essay prompt (lane A) | done, merged Dec 2 |

## What each lane must do (Chris's words, Dec 2, condensed)

**A · Essays.** The sloppiest part of CBP: review it head to toe until it's right.
- The popup on hover is broken (an empty grey field under "grip strength"), slow to appear, and looks off.
- "Try first" (guess the fix before seeing it) only on select marks, chosen per essay: zero some days, several others,
  no minimum or maximum. Pedagogy: only where he can retrieve it (his leaks, words he knows); never new vocabulary.
- A click/tap on the marked words shows the fix at once.
- The dictionary popup only for new words inside a mistake; Chinese Brain covers the rest.
- New words must not be split into single characters in the DOM: one text run, so the Chinese Brain extension reads them.

**B · Tests + grading.** Quality fell badly lately (Sonnet). Build a gold set from his real past test answers in D1
(test docs + test-log.tsv), grade it with the current prompt on Sonnet and Opus and with improved prompts, judge
against a careful reference grading, and pick by data. Then the test writer the same way. Tests can be far more creative
and interactive than now. Also:
- The "To improve" item gave 想多練一點模擬考: never put words in a fix or model answer that he hasn't carded / doesn't know.
- Monthly review (Dec 1) found: retests opened without a right form (光, 放輕鬆, 紓壓, 之一, 卻, 提供, 詳細, 無法, 孝順,
  心意, 籃球, 認識, 搞定, 規劃, 難搞) can't be graded. Fix: a fail/partial opens its retest with that row's model answer
  as the right form; filing refuses a retest without one; backfill these 15 from their rows.

**C · Reviews (phone).**
- Pinyin control to the right, near the thumb; most-used controls closest to the finger.
- No resizing: the front's text is the same size on the back; big or many pictures must not shrink the card's text.
- Phrase cards ("Chinese phrases" note type) are broken on the back side.
- The done screen (今天複習完了) is boring, blends in, reads like a flashcard: iterate variants until it can't improve.

**D · Cards.**
- Any word + Enter: write the card but keep him on the tab he's on.
- Phone: with pinyin on, sentences run off the screen.
- Azure pauses too long at 。 (dialogue especially): shorter sentence pauses, gracefully.

**E · Sync.** Every learning state, 新 (queued to learn) included, syncs both ways between CBP and the extension, so
the extension's colors on any site show what he really knows.
Design (lead, Dec 2): extension → Plus already works for all three (F words are queued, L/K merged). Missing: Plus → extension
for 新. Nightly, after the merge: every word in learn-next.md that his account has never had gets a `fresh` record (pinyin,
gloss from the queue); one he deleted in the extension (a tombstone row, `v IS NULL`) leaves Plus's queue instead of coming
back; a word the extension already has at any status is left alone (never downgraded). Needs a new Account method that
tells "never had" from "deleted" (brainGet returns null for both). Built after lane B lands (both touch nightly.ts).

## Log
- 2026-12-04 · Sweep (lead): Plus tabs became a menu up to 660 px (they ran under the countdown at 521–660), a hidden tab's dot sits beside the chevron; Progress chart labels measured, not estimated (~20% short: numbers collided on a phone); Progress's "Next goal" line removed (his call: the goal shows on the chart only). Every HTML page says `no-transform`, so Cloudflare's zone-wide analytics beacon and bot script (the privacy page promises no analytics; the CSP blocked both anyway) stay out. Worker logs on (`observability`; 30 uncaught errors on Dec 3 had left no trace). The keeper runs on its own 6 am tick, and after 5:30 expects today's night job. Retired Mac scripts (cbp-push/board/taste.py) removed. Found, his to do: Chrome Web Store still serves 1.4.0 (every publish since 1.5.0 refused: `alarms` needs its justification in the dashboard); Workers Builds lost its configuration with the repo rename (chinese-brain → chinesebrain), so pushes to main no longer deploy (deployed by hand meanwhile).
- 2026-12-03 · L: the K/L/新 sync was already plain code (no AI); only its timing was the nightly's. `live.ts` runs the same three steps (readMarks → merge, writeBack, freshBack) seconds after a change on either side: the owner's extension sync when a word's status changed (`matters`: hist as new as the record; lookups skipped), and `plus.ts change()` whenever known-words or the queue changed. 4 s quiet wait (meta `brain_poke`), a D1 compare-and-set lock (`brain_lock`, 60 s), never on staging (its Accounts are production's). Carding on the board files the card within seconds (`fileCardsNow`: the ledger keeps it idempotent with the nightly), so Next up refills without waiting for 10 pm (verified on staging: 一回家 filed at 17:37, 果然 joined Next up). Extension 1.9.2 pulls when a tab is switched to or a page loads (≤1/min) instead of only every 20 min. writeBack now always looks two days back from its last run, so a K the 5 am job dates yesterday still goes out. Production: first run by hand merged 284 records (all echoes but one new word, 開頭 → queue), a second run found nothing. Meta `brain_live` keeps each run's report.
- 2026-12-03 · M: Trees kept (his pick), the other four looks and `plus.trees` deleted; trees ~30% taller (band 250 px desktop, 160 phone) and 1.08 × their month wide, so neighbours may touch. Progress on a phone was 942 px wide inside a 343 px screen on any load (the grid column's min-content), not only after a resize: `.pr` gets `minmax(0,1fr)`. Chart numbers that would overlap are left out (newest kept).
- 2026-12-03 · Sync: `brain-back?full=1` checked all 1,972 K/L: 55 written to the extension (7 were same-day ties: Plus keeps only the day, so Plus wins those), 5 he changed later in the extension (可惜 行動 訓練 →L, 幾乎 比賽 →K) set in Plus, 282 新 sent. A second pass finds nothing. Mondays the nightly runs the full check.
- 2026-12-03 · Cards: the kit is a cached prompt block (verified: ~29k tokens read from cache on a burst of three); the sprint's R/S/H tag reaches the card; his Leaks and Watch list are in the kit (probe: 變成 點餐 很久 warn with his own wrong version, 爆胎 stays clean). Retest cap: no sprint → 5 while >10 overdue, else 3 (his call: mine). Phone tabs → menu.
- 2026-12-03 · J done on its branch (not merged). Growth bug: a tree grew to full size at 80% of a month's essay days, so his real Sep (27 done of 30) and Oct (20 done + 8 partly of 31) stood at the same full height; it counted any essay text (habit counts Chinese only, once he leaves the box) and nothing else, so Jan–Aug (reviews every day, no essays) were bare saplings. No growth from an empty day in the real data. Fix: `board/js/grove.js` levels each day by the habit's own rules (HB_state: 0 nothing/rest, 1 partly, 2 done, 3 done + test); a month fills by done 1 + partly .35 over all its days (test: tests/cbp-grove.test.ts). Switch `plus.trees` (off; lead flips it for Chris) adds a picker under the forest: Trees (the fixed forest), Leaves, Flowers, Bamboo, Plum; phone shows two rows of six. Judge (fresh subagent, 2 rounds on his real months): Plum and Bamboo. For the lead: habit.js `HB_map` sets `chars=Math.max(1,han)`, so an English-only essay counts as written in the habit too; Progress's chart SVG keeps its width when the window narrows (Progress overflows after a desktop→phone resize until reload).
- 2026-12-03 · I done on its branch (not merged), switch `plus.play`. Order it: up to 2 items closing the test (on top of the ten, never in a comeback), each on a word-order leak picked by code (`orderTargets`: a due retest or drill first, then a recent miss, then the one longest out of Order it); the writer gives tiles + other natural orders, code cleans them, rebuilds the model, adds the subject/time swap (我昨天/昨天我), deals the shuffle and grades on the board (`accept`); a tile that pins its neighbor (…的, 等我嗎) or a loose 都/也 is refused, a new word refused once, a bad order item dropped on the last try (never the test). Logged as kind `order`: moves no retest, no K→L, no situation. Board: tap to place, tap back, drag to a spot, ←/→/Enter/Backspace (KEYS test.left/right/back), the line sized for every tile so the tray never moves; a clean order goes on by itself. Play: three clean answers in a row thread their pips; a retest a clean pass retires shows its name struck through with a small burst. Judge (fresh agents, 3 rounds, 9 staging runs): v1 2/6 clean (的 and 嗎 pinned tiles, a forced 在那裡, a missing order) → v2 4/6 → v3 5/5. AI ≈ $1.27 of $1.50.
- 2026-12-03 · H done on its branch (not merged): studied 16 of his Gemini pictures; Claude now writes two everyday Taiwan scenes per word (`scenePrompt`, v2) and every drawing ends with one fixed look (`STYLE`: brush-pen ink + light watercolor, muted navy/sage/mustard, white background, ≥60% empty, a short handwritten line only when it helps). Blind judges, 8 real words: old prompt 4.0, v1 5.3, v2 6.0 (round 2: v2 6.3 vs gag-first v3 5.4); MAI 2.7 > FLUX.2 Flex 4.9 > Workers AI klein 2.4 (garbled Chinese). Switch `plus.pics`; old plans are rewritten on open, drawn pictures kept. Real Gemini (Nano Banana 2 Lite, ~$0.04/picture) works from the Worker via AI Gateway credits, Google billing or a Pollinations top-up: all Chris's to pay. Spend ≈ $0.25 Sonnet. Side effect: Workers AI's free neurons were used up Dec 3, so tonight's test scene photos may be missing.
- 2026-12-03 · Essays: a listed fix (To improve) is checked for words he hasn't learned (`newWordsIn`, the test writer's rule); Opus is asked again, and on the last try the mark stays but leaves the list. Fixes the 想多練一點模擬考 item. Dry run of 新: 280 out tonight, 0 drops.
- 2026-12-02 · Usage limit hit. Running when cut off: B (tests + grading, its worktree) and G (card prompts, its worktree): resume both with SendMessage. Lane E groundwork on main (brainHas, freshPlan + test); left: call freshPlan in the nightly after the merge (put fresh records, dequeue deleted) once B is merged.
- 2026-12-02 · G done on its branch: card prompt (cards.js) keeps the sprint's R rule to queue words, know points in English and only sure claims, think-first line, card writes at effort high; code strips "(which you know)" asides and skips second cards for carded words; pairPrompt (review/partners.ts, one line) starts exchanges at A：. Staging runs: Sonnet 13 → ~4 defects on 10 cards; Opus 0 vs Sonnet 4 on 4 hard words. $1.45 of $1.50 spent. Recommendations for B/E in the lane G report (R/S tag in nextUp, Watch-list lines in the card kit, prompt caching).
- 2026-12-02 · A done: popover variant A (DESIGN shell, ~70 ms, data prefetched), try-first only on recallable marks (`try:true` + code check tryOk), tap shows the fix, no dictionary on plain words, words whole; lead dropped a meaning the note already gives.
- 2026-12-02 · C done: thumb-side Pinyin/speaker, text never scales (pictures share --pic-h, ≥120px, then scroll), phrase back fixed (an @import URL's ; broke the CSS split), done screen = the 完 seal (variants a–d; d picked, lead agreed on screenshots). DESIGN.md Reviews rule updated.
- 2026-12-02 · D done: Any word writes its card in its own tab and keeps him where he is; pinyin on a phone wraps (the sentence grid column sized itself to the unbroken ruby line); Azure pauses set by SSML (`PAUSES` in cards.ts): a 2-line exchange 9.6 s → 6.6 s, the 。 pause 1.2 s → 0.3 s. Lane B asked to apply PAUSES to test audio.
- 2026-12-02 · Plan written. Leak teaching merged (switch plus.drill). Weekly (Nov 30) and monthly (Dec 1) ran clean.

## Chris, Dec 3 (condensed)
- Retest cap: my call. Phone tabs: collapse to a menu. "Order it": yes, and more ways to make it a game.
- Pictures: his own Gemini cards (his flashcard skill) are levels ahead; get ours closer.
- CB always mirrors CBP for K, L and 新, both ways (he adds every new word in CB first). Run the 新 sync now, once.
- Trees: hard to see how a month went; a tree grows only on days he did something. Experiment (petals, other models, or clearer trees).

## Waiting on you
- Accept Mozilla's updated Firefox Add-on Distribution Agreement (addons.mozilla.org › Developer Hub › API keys): extension 1.9.2's release stopped there (Chrome waits behind it). Then re-run the failed Release run.
- Essays marked when you finish writing, instead of at 5 am? Same Opus job, only the timing changes (you'd lose editing after "done").
- Real Gemini pictures: not now (Dec 3).

## Next wave (lead)
- Dec 4: check meta `brain_live` (first automatic runs: why = extension / plus), tonight's test for Order it items and a listening item without a false premise.
- Listening questions without a false premise (test prompt: after lane I lands).

- 2026-12-03 · CBP-Q merged (aaf530f): health check at 5:30 (code), Focus sprints under Next up, monthly queue review (Opus, rank changes only). Behind `plus.keeper`, on for Chris; on staging. Open: add "a focus goes first" to chinese.md once he approves.
- 2026-12-04 · Iansui for all Chinese (Plus, extension, taste page; WenKai Bold kept only for the seal and the 完 stamp). Board loader fixed: plus.js found core.js by exact path, so core.js?v=2 loaded kit.js first and broke settings, habit, ruby and the Reviews tab on production for part of the day; lookup now ignores ?v=. Workers Builds turned out to be working again (trigger on `chinesebrain`, builds succeed): pushes deploy. Daily test retries continue the conversation (cached prompt, patch of fixed items) instead of a full rewrite. chinese.md Part 2 brought up to date; chinese.md is Claude's file.
