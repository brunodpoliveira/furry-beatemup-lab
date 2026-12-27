---
id: 0306-shell-impact
title: Shell impact - shake, flash, strong sparks, dust and camera for each hit
owns:
  - src/shell/feel.ts
  - src/shell/effects.ts
  - src/shell/view.ts
  - src/shell/main.ts
  - src/shell/hook.ts
  - src/shell/rig/model.ts
  - src/shell/rig/toon.ts
  - tests/shell-feel.test.ts
  - tests/shell-input.test.ts
  - docs/CONTRACT.md
depends: [0305-core-air-spike]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-feel.test.ts
  - pnpm fb shots
  - pnpm fb perf --seconds 10
---

## Goal

Bruno played the training room and said: "the impacts are not as satisfying as they need to be (hit feedback)". Now a hit gives a small star and 6 to 12 ticks of hit stop. This task makes the picture answer each hit by its strength. It changes no rule of the core.

## Acceptance

- A new pure module `src/shell/feel.ts` turns the core events into feel cues: what, where, how strong and for how many ticks. It uses no DOM, no clock and no random source of the browser. A cue list is the same for the same events.
- The strength of a cue comes from the data: the strength of the move (light, medium, heavy, special, hyper) and the damage of the hit.
- Camera shake on `hit`: the size and the time grow with the strength. A light hit shakes very little. A guarded hit shakes less than a hit. The shake stops fully in at most 20 ticks.
- A flash on the body that takes the hit: the model goes white for 2 to 4 ticks, then back. A guarded hit gives a short blue or grey tint, not white.
- The body that takes the hit shakes a little on the spot during the hit stop. The core position does not change.
- Sparks by strength: a larger star with more points for a heavy hit, with impact lines away from the contact point. The spark of a guard looks clearly different from the spark of a hit.
- Dust on the floor for `landed`, `knocked_down`, `dash_started`, `bounced` and a `jumped` from the floor.
- The camera moves in a little for a launcher hit, a spike hit and the first frame of a hyper, then goes back in a smooth way. The camera follows the midpoint in a smooth way: it never moves more than 0.2 m in one tick, except on a `training_reset` by command.
- The camera follows the height of an air combo. With the rules of task 0304, the two fighters go above 3 m, and the fixed camera cuts them at the top of the picture. Both fighters stay fully in the picture, below the display panels, during the air combo of the bot (seed 1, ticks 3429 to 3555 before task 0305: find the new ticks from the events). The camera moves back or up in a smooth way, and the floor stays in the picture as long as that is possible.
- A new URL option `shake=N` in percent (0 to 200, default 100) in `src/shell/hook.ts`. `shake=0` gives no shake and no camera move. Update `docs/CONTRACT.md`, section 7, and the options test in `tests/shell-input.test.ts`.
- Effects read events and the state. They never write the state (CLAUDE.md, rule 4). With `pause=1`, an effect holds its picture.
- `tests/shell-feel.test.ts`: at least 12 tests on the pure module (strength order, time limits, guard against hit, `shake=0`, the camera limit).
- Shots with the bot, which give the same picture each time: take 6 shots at ticks where a light hit, a heavy hit, a guard, a launcher, a spike with a bounce and the hyper show. Find the ticks from the events of `pnpm fb run training-keys --seed 1`. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf --seconds 10` stays CLEAN, or "not judged" under load with a p95 below 16.7 ms.

## Notes

- All effects are original plain shapes (CLAUDE.md, "Originality"). Copy no effect of another game.
- The camera is in `view.ts`, at the end of `draw`. The effects are in `effects.ts`, and `main.ts` joins them.
- `src/shell/feel.ts` is pure. The lead adds it to the lint rule after this task. Until then, a test checks that it is pure, as the rig test does.
- Task 0307 adds the sound from the same cues. Keep the cue type open for it.

## Open questions

## Runner report (2026-12-27T21:39:58.061Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-183917-verify-431337 (40.6 s))
- Run folder: runs/task-0306-shell-impact/20261227-181936
- Time: 20.4 min. Tokens: 6.98 M.
