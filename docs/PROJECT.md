# FUR & IRON: REPRISAL

The intake answers. Every later document reads its values from here. The source of each answer is in `docs/RULINGS.md`.

## Product
- Purpose: a furry 2D beat-em-up with a character creator and movesets as complex as a fighting game. Single player.
- Users: Bruno first. Later, players on the web.
- Reference: the art method test in `lab/`, `art/` and `out/` (2026-12-26). `README.md` holds its results.
- First slice: a training room. One biped fox with the brawler style fights a training dummy. The full move system works: frame data, hit boxes, cancels, motion inputs and hit stop. No enemy AI and no stage.
- Fixed parts (Bruno's rulings):
  - Belt scroll with depth. Jump is a button.
  - 6 attack buttons (three punches, three kicks), jump, and one button for guard and facing lock.
  - Motion inputs select the specials and the hyper.
  - The stick turns the fighter. The lock button holds the facing.
  - The brawler uses a chain series. Each move stores its cancel rules as data.
  - No crouch. No air guard. No guard limit for now.
  - The brawler move list of GDD section 8, with a projectile (the fox fire).
  - One 3D skeleton with 3D motion data drives every character. The skin is a toon-shaded AI 3D model.
  - Body types cub, normal and large are a scale on the bones.
  - A species gives parts (head, tail) to the base body.
  - Move logic is shared: one move type for all beam hypers, and so on.
  - Later: the body plans quadruped, slime and tentacle creature, each with its own moveset. Slimes grow when they eat.
  - Audio: no samples from CPS2 ROMs. Own samples in Furnace.
  - The game is original. It never copies names, characters, poses, effects, art or sound of another game.
- Free parts: the agents propose numbers, move lists, layout and content. Bruno approves them through the GDD (`docs/GDD.md`).

## Platform
- Runs on: desktop browser (Chrome and Firefox). Keyboard and gamepad.
- Stack: TypeScript core with a fixed 60 Hz tick, Three.js shell, Vite, Vitest, pnpm. This is the browser game row of the blueprint stack table, and the stack of the lab.
- Art: the fox model of the lab for the first slice. The room is greybox. New paid art needs Bruno's word.
- External services: none at run time. RFab makes art, and each paid job needs Bruno's word.
- Offline: yes. The built game is static files.
- CLI name: `fb` (`pnpm fb run <scenario> --seed N`).

## Machine
- CPU / RAM / GPU / disk: 4 cores, 15 GB RAM, GeForce GTX 1050 with 2 GB, 26 GB free of 457 GB (95% used) (detected 2026-12-27).
- Node 22.22.1 and pnpm 10.34.9 are installed.
- RAM kept free for Bruno: 6 GB by day (the bottoms-up value).
- Agent hours: day 1 runner slot, night 2 runner slots. Night is 23:00-07:00 (the bottoms-up values).
- Crash history / UPS: the PC has a UPS and is stable (Bruno, bottoms-up round 4).
- Disk warning: the free disk gate is 10 GB. Only 16 GB is above the gate now. Each runner worktree holds about 90 MB of art.

## Quality
- Done for the first slice (proposal, see "Decided by agent"):
  - A structural driver and a real-input driver both finish the training script on 20 seeds with no stuck state.
  - Each move of the brawler hits the dummy at least one time in the sweep.
  - The measured startup, active and recovery frames of each move are equal to its data.
  - One chain combo into a special into the hyper counts as one combo.
  - Each motion input works with the fighter facing left and facing right.
  - Screenshots show the room, the fox, a hit with the hit boxes on, the input display and the frame data display.
- Budgets: 60 fps in the shell on this PC (frame time under 16.7 ms at the 95th percentile). One core step under 0.5 ms. `verify` under 2 minutes.
- Must never break: the same inputs and seed give the same state hash. The frame data in a run equals the move data. A motion input gives the same move for both facings.

## Process
- Branch rule: commit and push only with Bruno's authorization (Bruno, 2026-12-08). When Bruno authorizes a commit, commit to main directly, and only the files of the task. The runner stops each task in `queue/review/`, and Bruno merges it with `pnpm runner merge <id>`. The runner merges a task itself only when the task has `merge: authorized`.
- Push / PR / deploy: the remote is the public repo `github.com/brunodpoliveira/furry-beatemup-lab` (Bruno, 2026-12-27). Push only when Bruno says. No pull request and no deploy unless Bruno asks.
- Runner state: started on 2026-12-27 at the word of Bruno, with `tools/runner/drain.sh`. The systemd timer is not installed. `touch queue/PAUSE` stops it after the current task.
- Token limit: none. The runner records the token usage of each `claude -p` call in `runs/runner-tokens.jsonl`.
- Report channel: `runs/NIGHT-REPORT.md` for the runner, and the agent's final report in chat.
- Runner worktrees: `~/worktrees/furry-beatemup/`, outside MEGA, so MEGA does not sync them.
- Sync: the repo is in MEGA. `.megaignore` leaves out `node_modules`, `runs`, `dist` and `.vite`.
- Writing style: ASD-STE100 Simplified Technical English, STE-flavored mode. Check prose with `python3 ~/.claude/skills/ste-writing/ste-lint.py --fail-over 2.5 FILE`.

## Agents
| Agent | Job | Writes |
|---|---|---|
| `furry-beatemup-game` | Builds and tests the game: harness, core, shell, drivers | `src/`, `tests/`, `tools/` (lead tasks only) |
| `furry-beatemup-designer` | Keeps the GDD and the rulings. Asks Bruno questions. Writes no code. | `docs/GDD.md`, `docs/RULINGS.md` |
| `furry-beatemup-content` | Writes moves, styles, fighters and rules as data. Runs `content-check`. | `content/` (not the schema) |
| Overnight runner | Starts one `claude -p` builder for each task in `queue/`, then a critic | `queue/`, `runs/` |

The agent files are in `.claude/agents/`. A session that starts in this repo loads them.

## Milestones
| Id | Milestone | Status |
|---|---|---|
| M0 | Harness: pnpm, typecheck, lint with import rules, Vitest, `verify`, `fb run`, `fb replay`, `fb triage`, run folders, seeded RNG, empty core | done 2026-12-27 |
| M1 | Overnight runner and queue, ported from bottoms-up | done 2026-12-27. The fake self-test is CLEAN. The real self-test (it costs tokens) did not run. |
| M2 | Core of the first slice: movement in the belt, inputs and motions, moves with frame data, hit boxes, hits, guard, cancels, hit stop, the dummy | done 2026-12-27. The tasks 0101 to 0108 are in `main`. A structural bot does each move and two combos on 10 seeds (`runs/20261227-151126-sweep-345645`). |
| M3 | Shell of the first slice: Three.js room, the fox model on the lab skeleton, keyboard and gamepad, training displays, `fb shots`, `fb perf` | done 2026-12-27. The tasks 0201 to 0204 are in `main`. Open: the tail of the fox has no lag, and no real controller tested the gamepad. |
| M4 | Real-input driver, seed sweep and tuning (first slice done) | The driver is done 2026-12-27 (task 0205). Bruno played the room two times. The feel pass is built (tasks 0301 and 0304 to 0307): the two-button window, the air combo rules, hit feedback and synth sounds. The bot does an air combo with a spike and a bounce on 20 of 20 seeds. Open: Bruno judges the feel and the sound levels. |

## Decided by agent
- The stack: Bruno said "we can use whatever will help". The agent recommended TypeScript with Three.js on 2026-12-26, and the lab used it.
- The game stays in this repo. `lab/`, `art/` and `out/` stay as the reference. The lab scripts moved from `tools/` to `lab/tools/`, because `tools/` now holds the harness.
- CLI name `fb`, package name `furry-beatemup`. Bruno chose the title of the game: it is FUR & IRON, the subtitle is REPRISAL, and there is no tagline (`docs/RULINGS.md`, rounds 19 and 20).
- The "done" list for the first slice: the blueprint asks for things that a test, a number or a screenshot can show.
- Budgets (60 fps, 0.5 ms step, 2 min verify): the blueprint defaults for a browser game.
- 6 GB RAM kept free, night hours 23:00-07:00, the slot counts, the report channel and no token limit: the values that Bruno accepted for bottoms-up. Bruno can change them.
- The runner stays paused and has no timer until Bruno starts it, because it uses tokens with nobody at the PC.
- The fox model of the lab is the first fighter. No new paid art for the first slice.
- Core lengths are integer tenths of a millimetre. Integers keep the core deterministic.
