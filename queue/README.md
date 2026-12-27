# Task queue and the overnight runner

The runner takes one task from `todo/`, builds it in a git worktree with `claude -p`, checks it again, asks a read-only critic, and tries the merge with `main` in the worktree. The task then waits in `review/` for Bruno. Only a task with `merge: authorized` goes into `main` by itself. It keeps no state in memory. Everything lives in this folder, in `runs/` and in git.

## Folders

| Path | Content |
|---|---|
| `todo/` | Tasks that wait. The runner takes the oldest one whose `depends` are all in `done/` and whose `owns` paths do not overlap a task in `doing/` or `review/`. |
| `doing/` | Tasks that run now |
| `review/` | Tasks that passed the proofs, the critic and verify of a trial merge. Not merged. The branch `task/<id>` waits for Bruno: `pnpm runner merge <id>`. |
| `done/` | Merged tasks, with a runner report at the end |
| `failed/` | Failed tasks and questions, with the reason at the end. The branch `task/<id>` stays for review. |
| `PAUSE` | While this file exists, the runner starts nothing |

## Write a task

1. Copy `TASK-TEMPLATE.md` to `todo/<id>.md`. The id looks like `0012-short-slug`.
2. Give 60 to 90 minutes of work. Name the `owns` paths, the `proof` commands and a measurable acceptance.
3. Put `pnpm verify` in `proof`. The runner also runs `verify` on the trial merge with `main`.
4. Leave "Open questions" empty. A task with a question goes to `failed/` and is not started.
5. Add `merge: authorized` only when Bruno lets the runner merge this task by itself.
6. Commit the task file.

## Commands

| Command | What it does |
|---|---|
| `tools/runner/run-next.sh` | One tick by hand: one task, then exit |
| `tools/runner/run-next.sh status` | The tasks in each folder, and the tokens used in this window |
| `pnpm runner merge <id>` | Bruno merges a task from `review/`: a new trial merge with `main`, `pnpm verify`, a fast-forward of `main`, then the task goes to `done/` and the queue move is committed |
| `tools/runner/install-timer.sh` | Installs the systemd user timer: one tick every 5 minutes |
| `tools/runner/install-timer.sh --remove` | Removes the timer |
| `tools/runner/drain.sh [hours]` | Runs ticks with the night settings (2 slots, 3 GB RAM) until the queue is empty. Start it two times for two slots. |
| `touch queue/PAUSE` | Pauses the runner. `rm queue/PAUSE` starts it again. |
| `tools/runner/selftest.sh fake` | Tests the runner with a fake `claude` on a copy of the repo (about 2 min, no tokens) |
| `tools/runner/selftest.sh real` | Tests it with the real `claude -p`: 3 dummy tasks and 1 question |

## One task, step by step

1. Check `PAUSE`, free disk (10 GB) and free RAM (6 GB by day, 3 GB at night). There is no token cap. `runs/runner-tokens.jsonl` records the usage.
2. Under the queue lock: recover stale tasks in `doing/`, fail broken files and tasks with questions, pick one task, move it to `doing/`.
3. Make the worktree `~/worktrees/furry-beatemup/<id>` on branch `task/<id>`, then `pnpm install --offline`.
4. Start the builder: `claude -p` with `acceptEdits`, a fixed tool list, no MCP servers and a hard time limit (`timeout_min`).
5. Check the builder report (STATUS), the commits, and that every changed path is in `owns`.
6. Run each `proof` command again.
7. Start the read-only critic. It ends with `VERDICT: PASS` or `VERDICT: FAIL - <reasons>`.
8. In the worktree, merge the branch with `--no-ff` into a detached copy of `main`, then run `pnpm verify` there. The main checkout does not change. A DIRTY verify fails the task.
9. With `merge: authorized`: fast-forward `main` to that merge. Else, or when `main` moved: the task goes to `review/`.
10. Move the task to `review/`, `done/` or `failed/` with a report. Commit the queue files only for a task with `merge: authorized`.
11. Add one line to `runs/NIGHT-REPORT.md`. The timer log is `runs/runner.log`.

## Recovery

- A task in `doing/` whose runner is dead (killed, crash, reboot) goes back to `todo/` one time. The runner kills any process left in its worktree. The second time, the task goes to `failed/`.
- A task that runs more than 2 times its `timeout_min` is killed and handled the same way.
- The slot locks are `flock` locks. They free themselves when a process dies.

## Limits

- The timer is a systemd user timer. It runs only while Bruno is logged in, because lingering is off (`loginctl enable-linger` changes that).
- A merge moves `main` in `~/MEGA/code/furry-beatemup-lab` by a fast-forward only. It does not merge when that checkout is on another branch, in a merge, or when `main` moved after the trial merge. The task then stays in `review/`.
