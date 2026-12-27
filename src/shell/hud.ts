// The training displays, as text panels over the 3D view (GDD, section 10).
// Lead skeleton (M3): the status, the meter, the combo, the last move and its frame data, and the input history.
// It reads the core state and the core events. It never writes the state.

import { BUTTON_ORDER, DUMMY, PLAYER, type GameEvent, type GameState, type InputSample, type StepContext } from '../core/index.ts';

/** The frame data of the last move of the player, from the move events. */
interface MoveReadout {
  name: string;
  startup: number;
  active: number;
  recovery: number;
  /** The advantage on hit or on guard, or null. */
  advantage: number | null;
  result: string;
}

export interface Hud {
  /** Takes the events of the ticks of this frame. */
  note(events: readonly GameEvent[]): void;
  draw(state: GameState, boxes: boolean, paused: boolean): void;
}

const ARROWS: Record<string, string> = {
  '0,0': '·', '1,0': '→', '-1,0': '←', '0,-1': '↑', '0,1': '↓', '1,-1': '↗', '1,1': '↘', '-1,-1': '↖', '-1,1': '↙',
};

function sampleText(s: InputSample): string {
  const names = BUTTON_ORDER.filter((_, i) => (s.buttons & (1 << i)) !== 0).map((b) => b.toUpperCase());
  return `${ARROWS[`${s.x},${s.z}`] ?? '?'} ${names.join('+')}`.trimEnd();
}

function panel(root: HTMLElement, place: string): HTMLElement {
  const el = document.createElement('div');
  el.className = `panel ${place}`;
  root.appendChild(el);
  return el;
}

export function createHud(root: HTMLElement, ctx: StepContext, on: boolean): Hud {
  root.style.display = on ? 'block' : 'none';
  const left = panel(root, 'tl');
  const right = panel(root, 'tr');
  const centre = panel(root, 'tc');
  const keys = panel(root, 'bl');
  const inputs = panel(root, 'br');
  keys.textContent = 'move W A S D   punch U I O   kick J K L\njump Space   guard + lock Left Shift\nB boxes   P pause   N one tick   R reset   1-4 dummy   M meter';

  let last: MoveReadout | null = null;
  let combo = { hits: 0, damage: 0, age: 0 };
  let motion = '';

  function note(events: readonly GameEvent[]): void {
    for (const e of events) {
      const d = e.detail;
      if (e.name === 'move_started' && d.fighter === PLAYER) {
        const move = ctx.moveById.get(String(d.moveId));
        if (move) last = { name: move.name, startup: move.startup, active: move.active, recovery: move.recovery, advantage: null, result: 'whiff' };
      } else if ((e.name === 'hit' || e.name === 'guarded') && d.attacker === PLAYER && last) {
        last.result = e.name === 'hit' ? 'hit' : 'guard';
        last.advantage = typeof d.advantage === 'number' ? d.advantage : null;
        if (e.name === 'hit') combo = { hits: Number(d.comboHits ?? 0), damage: combo.age > 0 ? Number(d.damage ?? 0) : combo.damage + Number(d.damage ?? 0), age: 0 };
      } else if (e.name === 'combo_ended' && d.target === DUMMY) {
        combo = { hits: Number(d.hits ?? 0), damage: Number(d.damage ?? 0), age: 1 };
      } else if (e.name === 'motion_read' && d.fighter === PLAYER) {
        motion = String(d.motion);
      }
    }
  }

  function draw(state: GameState, boxes: boolean, paused: boolean): void {
    if (!on) return;
    const player = state.fighters[PLAYER];
    const dummy = state.fighters[DUMMY];
    if (!player || !dummy) return;
    const { barPoints, bars } = ctx.content.rules.meter;
    const full = Math.floor(player.meter / barPoints);
    const part = Math.floor(((player.meter % barPoints) / barPoints) * 10);
    const meter = `${'■'.repeat(full)}${full < bars ? `[${'='.repeat(part)}${' '.repeat(10 - part)}]` : ''}`;
    const data = last
      ? `${last.name}\nstartup ${last.startup}  active ${last.active}  recovery ${last.recovery}\n${last.result}${last.advantage === null ? '' : `  advantage ${last.advantage > 0 ? '+' : ''}${last.advantage}`}`
      : 'no move yet';
    left.textContent = `PLAYER  ${player.status}${player.move ? ` f${player.move.frame}` : ''}\nmeter ${full}/${bars} ${meter}\n\n${data}${motion ? `\nmotion ${motion}` : ''}`;
    right.textContent = `DUMMY  ${dummy.status}\nhealth ${dummy.health}\nmode ${state.training.dummyMode}   meter ${state.training.meterMode}`;
    const live = dummy.combo.hits > 0 ? `${dummy.combo.hits} hits  ${dummy.combo.damage} damage  next ${dummy.combo.scalePermille / 10}%` : '';
    const done = combo.hits > 1 && combo.age > 0 ? `last combo: ${combo.hits} hits  ${combo.damage} damage` : '';
    centre.textContent = `tick ${state.tick}${paused ? '  PAUSED' : ''}${boxes ? '  boxes on' : ''}${state.freeze > 0 ? '  FREEZE' : ''}\n${live || done}`;
    inputs.textContent = player.input.history.slice(-12).map((s, i, list) => {
      const next = list[i + 1];
      const held = (next ? next.tick : state.tick) - s.tick;
      return `${String(held).padStart(3)}  ${sampleText(s)}`;
    }).join('\n') || 'no input yet';
  }

  return { note, draw };
}
