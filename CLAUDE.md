# CLAUDE.md — Furry beat-em-up

A furry 2D beat-em-up in the browser, with a character creator and movesets as complex as a fighting game. TypeScript core, Three.js shell. These rules bind every agent in this repo. `docs/PROJECT.md` holds Bruno's answers. `docs/CONTRACT.md` holds the ownership table, the events, the budgets and the units. `docs/GDD.md` holds the design. `docs/RULINGS.md` holds Bruno's words.

## Originality

The game is original. Arcade fighting games and beat-em-ups inspire its mechanics: chain combos, motion inputs, a beam hyper. Mechanics are free. Never copy the names, characters, poses, effects, art, music or sound of another game. Never use samples from arcade ROMs.

## Before you work

1. Read `docs/PROJECT.md`, `docs/CONTRACT.md` and the sections of `docs/GDD.md` that your task touches.
2. If your task needs a decision that these files do not hold, ask Bruno. Do not guess. In a runner task, stop and write the question in your report.

## Commands

- `pnpm verify` before every commit. Never commit with a DIRTY verify.
- `pnpm verify --changed` while you work.
- `pnpm fb run <scenario> --seed N` for a headless scenario run. `--seeds 1..50` for a seed sweep.
- `pnpm fb triage [run folder]` prints CLEAN or DIRTY with the reasons. `pnpm fb replay <run folder>` checks the final hash again.
- `pnpm fb content-check` after a change in `content/`.
- `pnpm fb hashes --write` only when a change alters the golden hashes on purpose (rule 6 below).
- `tools/runner/run-next.sh status` shows the task queue. `queue/README.md` explains the overnight runner.
- `pnpm dev` serves the game page on port 5198. `docs/CONTRACT.md`, section 7, has the URL options.
- `pnpm fb shots` and `pnpm fb perf` run the page in headless Chrome. They take the browser lock. Wait for it.
- `pnpm lab` starts the art method test of 2026-12-26 on port 5173 (`README.md`).

## Architecture rules

1. The core (`src/core/`) has no DOM, no network, no file system, no clock and no unseeded randomness. Lint enforces this.
2. All core randomness uses the seeded generator in `src/core/rng.ts`.
3. The core changes state only through its `step` and command functions.
4. The shell never writes core state. Shell effects start from core events.
5. Content is JSON with a Zod schema in `src/content/`. Change it by editing the data in `content/`, then run `pnpm fb content-check`.
6. A change to a stored determinism hash updates the hash in the same commit, with the reason in the commit message.
7. Lengths are integer tenths of a millimetre. Time is integer ticks at 60 Hz. Never use floats in core state.
8. A move is data. The core has one implementation for each move type (strike, projectile, beam and so on), and every style shares it. Never write code for one named move.
9. Animation never decides an outcome. The core decides hits from frame data and boxes. The shell only shows the pose.
10. `lab/` is reference code. Game code never imports it. Port what you need into `src/shell/`.

## Ownership

- Change only the paths in your task's `owns` list.
- Lead-only paths: `src/core/contracts/`, the core skeleton (`game.ts`, `context.ts`, `geometry.ts`, `status.ts`, `emit.ts`, `hash.ts`, `rng.ts`, `index.ts` in `src/core/`), `src/content/`, `tests/helpers/`, `src/shell/hook.ts`, `src/shell/loop.ts`, `src/shell/content.ts`, `index.html`, `vite.config.ts`, `tools/`, `eslint.config.js`, `docs/PROJECT.md`, `docs/CONTRACT.md`, `CLAUDE.md`, `README.md`, `.claude/agents/`, `lab/`, `art/`, `out/`. Write a request in your report for a change there.

## Git

- Commit only with Bruno's authorization (Bruno, 2026-12-08). Keep finished work in the working tree and say which files are not committed. When Bruno authorizes a commit, commit to `main` only the files of your task.
- A runner builder commits on its task branch in its worktree. That branch reaches `main` only when Bruno merges it, or when the task has `merge: authorized`.
- Never git push. Bruno pushes, or tells you to push.
- Never change history on `main`.
- Never commit `runs/`, `node_modules/`, `dist/` or generated files.
- Commit messages: a short subject in the imperative, then a body in STE if needed.

## Machine rules

- This PC has 4 cores, 15 GB RAM, a GPU with 2 GB and little free disk. Keep 6 GB RAM free for Bruno by day.
- Start tool runs only through the project commands. They apply the RAM and disk gates and the out-of-memory priority.
- Never kill a process that you did not start.
- Paid art (RFab) needs Bruno's word for each job. Read the balance first (`rfab balance`).
- Know the usual time of each long job. At 2 times that time, check whether it is hung (Bruno's global rule).
  The usual times: `pnpm verify` takes 5 to 9 minutes and 330 to 350 CPU seconds at a load of 11 to 18, and about 2.5 minutes at a load of 6 (measured 2026-12-28). `fb run` one seed under 2 s, the fake runner self-test about 4 min (2026-12-27).
  `pnpm verify` judges CPU seconds, not wall time: its budget is 519 CPU s, and 130 CPU s with `--changed`. It kills a step only when the step is hung or runs for 15 minutes (`docs/CONTRACT.md`, section 4).

## Evidence

- Every "done" names a run folder with `"clean": true` in `summary.json`.
- Look at every screenshot before you describe it.
- Prove a cause with a test, an event log or a replay before you fix it.

## Report format

End every task with this block:

```
STATUS: done | blocked | partial | question
RUNS: runs/<id> (CLEAN|DIRTY), ...
FILES: <changed paths>
METRICS: <numbers from the acceptance criteria, with run ids>
QUESTIONS: <decisions Bruno must make, or "none">
OPEN: <issues left, or "none">
LEAD-REQUESTS: <changes needed in lead-only paths, or "none">
```

## Writing

ASD-STE100 Simplified Technical English, STE-flavored mode: active voice, simple tenses, short sentences, one idea for each sentence. Check saved prose with `python3 ~/.claude/skills/ste-writing/ste-lint.py --fail-over 2.5 FILE`.
