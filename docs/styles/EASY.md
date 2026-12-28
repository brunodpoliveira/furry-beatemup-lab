# The easy inputs of the styles

**Proposal, not confirmed by Bruno.** PROPOSED: each rule, each field name and each value in this file.

The easy mode lets a player start a special or a hyper with two buttons and no motion. This file has the data of that mode and the rules of the content check. Task 0705 built the schema and the check. The core does not read this data yet, and no style has a table yet.

## 1. The words

**Proposal, not confirmed by Bruno.**

| Word | Meaning |
|---|---|
| chord | Two attack buttons that go down together. |
| slot | The stick direction that goes with a chord: `neutral`, `side`, `up` or `down`. |
| family | The moves of a style with the same name, group, stance, motion and `onlyFrom`. They are the strengths of one move. |
| auto list | The moves that repeated presses give, in their order. |

## 2. The data

**Proposal, not confirmed by Bruno.**

The block `easy` of `content/rules.json` holds the two chords. Each style uses the same chords.

```json
"easy": { "special": ["mp", "hp"], "hyper": ["mk", "hk"] }
```

The block `easy` of a style in `content/styles.json` holds the table of that style. This is the table of the brawler in the design:

```json
"easy": {
  "ground": {
    "special": { "neutral": "fox-fire-m", "side": "dash-kicks-m", "up": "rising-fang-m", "down": "crescent-tail-m" },
    "hyper": { "neutral": "nine-tail-flare-m" },
    "auto": ["jab", "shin-kick", "cross", "side-kick", "hook", "roundhouse", "sky-upper", "jump"]
  },
  "air": {
    "special": {},
    "hyper": {},
    "auto": ["air-jab", "air-knee", "air-elbow", "air-kick", "hammer-fist", "drop-kick"]
  }
}
```

- `special` and `hyper` map a slot to a move id. `auto` is the auto list.
- The block needs the two parts `ground` and `air`. Each part needs `special`, `hyper` and `auto`. Each of the three can be empty.
- A slot with no entry uses the entry of `neutral`.
- `side` is left or right, also with up or down.
- The word `jump` in an auto list is the jump of a `jump` cancel. It is not a move id.
- A style can have no block. Such a style has no easy input.

## 3. The rules of the content check

**Proposal, not confirmed by Bruno.**

`pnpm fb content-check` proves these rules. Each problem starts with the number of its rule, for example `easy rule 4`.

1. Each id is a move of the style, and its stance is the stance of its part.
2. An id under `special` has the group `special`. An id under `hyper` has the group `hyper`.
3. Each special family and each hyper family of the style has an entry. The entry is in the part of its stance.
4. A map with an entry has the slot `neutral`.
5. An entry of `auto` is a normal, a command move or a special, or the word `jump`. Only the last entry can be `jump`.
6. No id is in an `auto` list two times. No hyper is in an `auto` list, because a combo spends no meter by itself.
7. Each entry of `auto` after the first one has its cancel in the data of the entry before it.
8. Each chord has two different attack buttons. The two chords share no button.
9. No move has the two buttons of a chord in its own input.

### The cancel of rule 7

| The entry | The cancel that the entry before it needs |
|---|---|
| a normal | `chain`, and the entry has a higher `chainStep` |
| a command move | `command` |
| a special | `special` |
| `jump` | `jump` |

- The core starts no move of the type `grab` and no move from a run with a cancel. So such a move can only be the first entry.
- The check does not read the cause and the frames of the cancel. It does not prove that the entry hits.

### One fault gives one problem

- Rule 3 does not run for a map with an entry that breaks rule 1 or rule 2. The wrong entry can be the family that rule 3 does not find.
- Rule 7 does not read an entry that breaks another rule.
- Rule 9 does not run for a chord that has not two different attack buttons.
- So a second problem can show after the repair of the first one. Run the check again after each repair.

The tests are in `tests/content-easy.test.ts`.
