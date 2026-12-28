# Parked tasks

A task here passed its proofs, its critic and the trial merge. It has no merge marker, so it is not in `main`. Bruno decides the merge.

## State on 2026-12-28

- The first stack is in `main`: the cabinet tasks 0501 to 0506 and the roster tasks 0601 to 0620 and 0622 to 0624. Bruno gave the word (`docs/RULINGS.md`, round 9). Their files are in `queue/done/`.
- Two tasks are left: 0621-lead-cleanup and then 0625-core-turn-forward. Each one waits here for Bruno's word when it passes.

## How a stack works

- Each task builds on the task before it. So the top task holds the work of each task below it. Its branch is `task/<id>`, and its patch is `runs/task-<id>/stack-<id>.patch`.
- The runner does not start a task while its paths overlap the paths of a task in `queue/doing/` or `queue/review/`. So a task in review stops the next task of the stack.
- The lead parks a task in review at once with `runs/design/lead/roster_step.sh <id>`. The runner does not read this folder.
- The tasks that did not start yet are in `queue/next/`. The lead moves one to `queue/todo/` when the task before it passes.

## To merge a stack

1. Move the file of the top task from this folder to `queue/review/`.
2. Run `pnpm runner merge <id of that task>`. It makes a trial merge with the `main` of now, runs verify, and moves `main` only when verify is CLEAN.
3. Move the other parked files of the stack to `queue/done/`.

To leave the turn rule out, merge 0621-lead-cleanup as the top. The turn rule is PROPOSED (row E26 of `runs/status/DECISIONS.md`).
