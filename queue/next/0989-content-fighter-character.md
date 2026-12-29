---
id: 0989-content-fighter-character
title: Themes - each fighter has a character for its taunt
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - content/fighters.json
  - tests/content-roster.test.ts
  - tests/content.test.ts
  - docs/GDD.md
  - docs/styles/ROSTER.md
depends: [0900-content-theme-keys, 0790-content-small-body]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-roster.test.ts tests/content.test.ts
  - pnpm fb content-check
---

## Goal

Each fighter of the roster has one of four characters for its taunt and its win pose. They are bold, shy, cold and rough.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/themes/THEMES.md`. Its part "Tasks" has this task as `90`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`.
- The task `0900-content-theme-keys` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0900-content-theme-keys/` (the newest folder, `builder-report.md`).
- The task `0790-content-small-body` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0790-content-small-body/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `content/fighters.json`, `tests/content-roster.test.ts`, `tests/content.test.ts`, `docs/GDD.md`, `docs/styles/ROSTER.md`.

The acceptance items, from the design text:

1. A fighter gets the optional key `character`: `bold`, `shy`, `cold` or `rough`. With no key, the value is `bold`.
2. The roster gets these values: Fox bold, Saffron rough, Clover shy, Diode shy, Tithe cold, Scoria bold, Gloam cold and Burl rough.
3. Bracken bold, Tundra cold, Soot shy, Dollop shy, Gumdrop bold, Tarn rough, Sargasso cold and Brine rough. A fighter that is not in this list keeps `bold`.
4. The core does not read the key. So no golden hash changes.
5. A custom fighter of the build mode has `bold`. This pack gives the creator no row for the character.
6. `pnpm fb content-check` passes. The two docs get the key and the table, as a proposal.

## Notes

- This task has the merge marker of Bruno (2026-12-28): its branch goes to `main` when the builder, the critic and verify pass.
- Each rule and each value of the design text is a proposal that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new section of a doc.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule of the core is general (CLAUDE.md, rule 8): no move id, style id or fighter id in a rule. A table of the shell (poses, looks, sounds) can have such an id as its key.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5.
- This PC always has other jobs. If verify is DIRTY only for its time or its CPU budget, write each number and the load (`cat /proc/loadavg`) in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- If a test fails only with "Test timed out" at a high load, run it one more time. It is not a fault of the code.
- The folder `runs/` of your worktree is empty at the start. Each run folder that you make is in your worktree, and the lead keeps a copy of each picture folder.
- `pnpm fb shots` takes the browser lock: wait for it. The waits of `--play` are in ticks and are not exact. The tool stops the clock for the picture, so do not send the pause key.
- All shots of one `pnpm fb shots` run share the stored settings of the page. A tap of `0`, `7` or `8` in one shot changes the start of each later shot of that run. Put such a shot last, or give it a run of its own.
- The graphics card of this PC has 2 GB, and other programs use it. A run of pictures can fail with `A WebGL context could not be created`. A CLEAN run can also have an empty picture of one color, or a scene that is cut or 2 times too large. This is not a fault of your code. Wait 2 minutes, make the picture again, and say so in the report. Never accept such a picture as a proof.
- While other programs use the graphics card, the page draws on the processor. Then one picture run takes up to 2 minutes, and one frame can have 10 ticks. So the steps of `--play` are less exact. For an exact tick, use `bot=1` with `skip=N` and `pause=1`.
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- **The three planes come before this task** (Bruno, 2026-12-29). The design text of this task is older, so use the rules of your `main`: `docs/GDD.md`, `docs/CONTRACT.md` and `src/core/planes.ts`. Up on the stick is the jump, and Down is the crouch. `KeyQ` and `KeyE` change the plane, and no fighter walks in depth. The data has no `depth`, no `depthTmm` and no `walkSpeedZ`. Each box has `reach`: 2 in a hyper, 1 where the design text gives a depth of 0.50 m or more, and 0 for each other box. The grab of a hyper has `reach` 2. Each hit has a `level` by the rule of `tools/planes-data.ts`. In a test, put two fighters on the same plane when the plane is not its subject.
- The six limits of the design text (section 1) bind this task. Limit 1: each fighter is an adult, and the body type `small` is a short adult with adult proportions. Limit 2: a theme shows in rules, poses, sizes, materials and effects, with no nudity and no sex act. Limit 3: a grab, a hold or an ailment is combat between fighters, and nothing frames it as sexual violence. Limit 4: no real person, and no real animal in a sexual frame. No theme is about a race or an ethnic group. Limit 5: each text has plain, neutral words, with no erotic text and no explicit detail. Limit 6: leave out a part that cannot meet these limits, and say so in the report.
- The design text is long. Read section 1 and these parts: card C27 in section 5.3. Read the notes at the start of the part "Tasks" too. Where another part of the design text and this task differ, this task is right.
- The design text has the facts of 2026-12-28 at 20:00. Many tasks merge before this one, so the code of your `main` can differ from the text. Read the code first, and trust the code when the two differ. Name each fact that you found stale in the report.
- A content that does not use the new key gives the same game as before. So each golden hash stays, if the task text does not say that the state changes. CLAUDE.md, rule 6, is for each hash that changes: the hash and the reason go into the same commit.
- Facts of this task that can be stale: The fighter schema and the roster. On 2026-12-28 the roster has 16 fighters and the dummy, and the build mode changes the body type `cub` to `small`.

## Open questions
