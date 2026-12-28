---
id: 0602-shell-skins
title: Roster 2 - a model for each species with a skins table, and models that load when a fighter needs them
owns:
  - docs/styles/**
  - docs/GDD.md
  - docs/CONTRACT.md
  - art/species/**
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - content/rules.json
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/**
  - src/drivers/**
  - src/shell/rig/**
  - src/shell/anim/**
  - src/shell/view.ts
  - src/shell/effects.ts
  - src/shell/hud.ts
  - src/shell/main.ts
  - src/shell/sound.ts
  - src/shell/sound-cues.ts
  - src/shell/feel.ts
  - tests/core*.test.ts
  - tests/content*.test.ts
  - tests/drivers-*.test.ts
  - tests/shell-rig*.test.ts
  - tests/shell-anim*.test.ts
  - tests/shell-skins*.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-sound.test.ts
  - tests/shell-feel.test.ts
  - tests/determinism.test.ts
  - tests/golden/hashes.json
  - tests/helpers/bundle.ts
  - src/arcade/**
  - content/arcade.json
  - tests/arcade*.test.ts
  - docs/ARCADE.md
  - eslint.config.js
  - tests/lint-boundaries.test.ts
  - arcade.html
  - src/shell/arcade/**
  - tests/shell-arcade*.test.ts
  - tools/browser.ts
  - tools/fb.ts
  - tools/arcade.ts
  - tests/tools-arcade.test.ts
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-skins.test.ts
  - pnpm fb shots --shot protogen 'p1=protogen&p2=dragon&seed=1&skip=30&pause=1' --shot sergal 'p1=sergal&p2=bear&seed=1&skip=30&pause=1' --shot wolf 'p1=wolf&p2=tiger&seed=1&skip=30&pause=1' --shot rabbit 'p1=rabbit&p2=quad-wolf&seed=1&skip=30&pause=1' --shot panther 'p1=quad-panther&p2=slime-cat&seed=1&skip=30&pause=1' --shot kraken 'p1=tent-kraken&p2=slime-dragon&seed=1&skip=30&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=dragon&p2=tent-kraken&seed=1&boxes=1'
  - pnpm fb arcade --seeds 1..5
---

## Goal

Each fighter of the roster shows the model of its own species in the page. The models are in `art/species/`. The page loads only the models that the two fighters in the room need.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0601-roster-species/stack-0601-roster-species.patch`. It holds the work of the roster tasks before this one.
- Then apply the art: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/design/species/lead-patch-b.patch`. It adds 18 model files, the id files of the new models, three tools and a README in `art/species/`. The patch file is 14 MB.

The skins table:

- A new pure file `src/shell/rig/skins.ts` has one table: for each body plan, the species that have a model, and the files of each model.
- The table has 16 rows. Each row uses files of `art/species/`:

| Body plan | Species | Files in `art/species/` |
|---|---|---|
| biped | `fox` | `fox/fox.glb` |
| quad | `fox` | `quad-fox/quad-fox.glb` |
| slime | `slime` | `slime/slime.glb` |
| tentacle | `tentacle` | `tentacle/tentacle_core.glb` and `tentacle/tentacle_arm.glb` |
| biped | `protogen` | `protogen/protogen.glb` |
| biped | `wolf` | `wolf/wolf.glb` |
| biped | `dragon` | `dragon/dragon.glb` |
| biped | `sergal` | `sergal/sergal.glb` |
| biped | `bear` | `bear/bear.glb` |
| biped | `tiger` | `tiger/tiger.glb` |
| biped | `rabbit` | `rabbit/rabbit.glb` |
| quad | `wolf` | `quad-wolf/quad-wolf.glb` |
| quad | `panther` | `quad-panther/quad-panther.glb` |
| slime | `cat` | `slime-cat/slime-cat.glb` |
| slime | `dragon` | `slime-dragon/slime-dragon.glb` |
| tentacle | `kraken` | `tent-kraken/tent-kraken_core.glb` and `tent-kraken/tent-kraken_arm.glb` |

- The first four rows are the fighters of now. Their files are game copies of the lab files: the same mesh, with one texture of 2048 dots.
- The five lab files that the page loads now are 41 MB together, with 15 textures of 4096 dots. The five game copies are 3 MB together.
- After this task the game loads no file of `art/model3d/` or `art/plans/`. Do not delete those files, because the lab page reads them.
- The dummy has no row of its own. It uses the row of its body plan and its species, as each fighter does.

- A fighter gets the row of its body plan and its species (`bodyPlan` and `species` of `content/fighters.json`). No code names a fighter id.
- `src/shell/rig/registry.ts` gives the rig of a row. The loader of each body plan stays the one of now: a new species is only other files.
- A test proves that each fighter of the content has a row, and that each file of the table exists.
- A test reads each model file with no browser and no Three.js (the JSON part of a GLB file). A biped file has each bone name that `src/shell/rig/model.ts` drives. A creature file has one mesh and no skin, as the lab files have.

Loading:

- Now the page loads the model of each body plan before the game starts. With 16 models that is too slow, and it uses too much memory of the graphics card.
- The page loads the models of the two fighters of the start, and then sets `ready` of the test hook.
- When a key changes a fighter (keys 5 and 6), the page loads the model of the new fighter. Until the model is there, the fighter shows as its plain body with its name. The game does not wait.
- The page keeps at most 4 loaded models. It frees the geometry and the textures of a model that no fighter in the room uses, the oldest first.
- A model that does not load gives one line in `errors` of the test hook, and the fighter keeps its plain body.
- `greybox=1` loads no model, as now.

The view keeps its interface:

- `createView(canvas, ctx, options)` and each member of `View` keep their names and their arguments. A new member or a new optional argument is allowed.
- `draw` starts the load of a model that a fighter of the state needs. The caller does not start it. A test proves that a page that only calls `draw` gets the model.
- A second page, `arcade.html`, is in another stack. It is not in your base, so you cannot run it. It calls `createView(canvas, core, { boxes: false })`, `draw`, `resize` and `scene`.
- At its start, that page calls `draw` one time for each fighter of the roster, with a new state each time. So a sequence of `draw` calls with more fighters than the limit does not throw, and it leaves at most 4 loaded models. A test proves it with a loader that the test controls.

The look:

- The dummy keeps its flat grey color on each model, so two equal fighters are not the same.
- A model fits the standing box of its fighter, as now. A large fighter shows a larger model.
- If a model stands wrong (off the floor, turned, or a wrong size), fix it with data in the skins table. Never change a model file.

Proof:

- At least 20 new tests in `tests/shell-skins.test.ts`.
- Shots: each of the four first fighters and each of the 12 new species one time as the player, standing, and 4 shots of a new biped in a move of the brawler style (`--play` with real keys, or `bot=1` with `skip`). Look at each PNG file. The report lists each shot and what it shows: the right species, feet on the floor, the face to the opponent, the texture and the outline.
- A shot after a key change: `--play 'tap:Digit5 wait:240'` shows the model of the next fighter, not the plain body.
- `pnpm fb perf` with two new models is CLEAN, or "not judged" under load with a p95 below 16.7 ms. The report gives the time from the page load to `ready` for the fox and for a new species.

## Notes

- The lead made the game copies in `art/species/` from the files of the 3D service. Each copy has only its base color texture, because the shader of the game reads no other texture. The mesh and the base color are the same bytes.
- `src/shell/view.ts` loads the models in `loadRigs`. `src/shell/rig/model.ts` loads a biped with Mixamo bone names. `quad-model.ts`, `slime-model.ts` and `tentacle-model.ts` bind a mesh with no skin.
- The lead loaded each of the 12 models in the page with the loaders of now, in a scratch copy (2026-12-28). Each model stands on the floor, faces the opponent, and shows its texture and its outline. A biped kicks with its tail in one piece. So the lead expects no data fix for a model.
- The black panther is dark on the dark room. Do not change the model or the room for this. Write it in the report as an open point.
- Vite must see each model path as a literal text. Use `new URL('<path>', import.meta.url)` for each file, or `import.meta.glob` with `query: '?url'`. A path that the code builds at run time works with `pnpm dev` only, and `pnpm build` then has no model.
- `art/species/README.md` says how the lead made the files. Do not change the files of the patch.
- The lead took a picture of each of the four first fighters with its lab file and with its game copy (2026-12-28). No pixel differs by more than 11 of 255 levels.
- Each model file has one texture of 2048 dots, and it is 0.5 MB to 1.0 MB. The lead made the texture smaller on purpose (README, "The game copy"). The limit of 4 loaded models stays.
- A new pure shell module needs a row in the lint list `PURE_SHELL` of `eslint.config.js`. You do not own that file: write a lead request.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `src/shell/rig/**`, `src/shell/view.ts`, `src/shell/main.ts`, `tests/shell-skins*.test.ts`, `tests/shell-rig*.test.ts`, and the new files of `art/species/`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T09:28:29.293Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-062738-verify-229303 (50.6 s)). Not merged: the branch task/0602-shell-skins waits for Bruno (pnpm runner merge 0602-shell-skins).
- Run folder: runs/task-0602-shell-skins/20261228-061337
- Time: 14.9 min. Tokens: 4.30 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
