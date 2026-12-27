---
id: 0307-shell-sound
title: Shell sound - synth sounds made by code for hits, guards, moves and landings
owns:
  - src/shell/sound.ts
  - src/shell/sound-cues.ts
  - src/shell/feel.ts
  - src/shell/main.ts
  - src/shell/hook.ts
  - src/shell/hud.ts
  - tests/shell-sound.test.ts
  - tests/shell-input.test.ts
  - docs/CONTRACT.md
  - docs/GDD.md
depends: [0306-shell-impact]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-sound.test.ts
  - pnpm fb shots
---

## Goal

A hit has a sound. Bruno chose "Synth sounds in code" on 2026-12-27: short sounds made by code with WebAudio, as placeholders. His own samples from Furnace replace them later. The game uses no sample file and no sound of another game.

## Acceptance

- A pure module `src/shell/sound-cues.ts` turns the core events, or the feel cues of task 0306, into sound cues: the name, the strength, and the place along the stage for the stereo position. It uses no DOM and no clock.
- `src/shell/sound.ts` plays a cue with WebAudio nodes only: oscillators, noise from a buffer that the code fills with a seeded generator, filters and gain envelopes. No audio file and no network.
- Sounds, each one clearly different: a light, a medium and a heavy hit (the heavy one has more low end and lasts longer), a guard, a whiff (a soft whoosh when a strike becomes active and does not connect), a jump, a landing, a dash, a knockdown, a floor bounce, a throw, the fire ball start and its hit, the beam (it lasts while the beam lives), and the freeze of the hyper.
- The sound of a hit starts on the tick of the hit, before the hit stop ends.
- A browser blocks sound before the first key press. The module starts its audio context on the first key press or button press, and it never throws when the context is not ready.
- A master limit keeps the output from clipping when 17 beam hits come in a row.
- A new URL option `sound=0` (default on) and `volume=N` in percent (default 70) in `src/shell/hook.ts`. A free key turns the sound off and on. The key line of the page shows it. Update `docs/CONTRACT.md`, section 7, and the options test.
- The test hook `window.__fb` gets a count of the cues that the page played, so a tool can check the sound without ears.
- With `bot=1&skip=N`, the skipped ticks play no sound.
- `tests/shell-sound.test.ts`: at least 12 tests on the pure module: each event gives its cue, the strength order, the stereo position, no cue for a skipped tick.
- `docs/GDD.md`, section 11: the slice now has placeholder synth sounds.
- Proof in the page: with `boxes=1`, the tick panel shows the count of played cues. Take one shot with `--play` steps that hit the dummy three times, and read the count in the PNG file.

## Notes

- Headless Chrome runs with its audio off. The WebAudio graph still runs there.
- Originality: design each sound from basic waves and noise. Copy no sound of another game, and use no sample (CLAUDE.md, "Originality").
- `feel.ts` belongs to task 0306. Change it only to add what the sound needs.

## Open questions

## Runner report (2026-12-27T21:53:48.625Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-185226-verify-437420 (81.8 s))
- Run folder: runs/task-0307-shell-sound/20261227-183959
- Time: 13.8 min. Tokens: 3.28 M.
