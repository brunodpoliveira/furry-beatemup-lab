// The picture of the select screen: only the fighter of the player, near the camera. Pure.
// It gives `view.ts` a copy of the fight and a camera. The fight state of the cabinet does not change.

import { PLAYER, type GameState } from '../../core/index.ts';
import type { CameraPose, Feel } from '../feel.ts';

const M = 1 / 10000;
/** Past the far end of the camera, in core units. The view then draws no dummy and no shadow of it. */
const AWAY = 10_000_000;
const DISTANCE = 6.4;
const HEIGHT = 0.9;
/** The camera swings by this angle to each side, in radians, and one swing takes these ticks. */
const SWING = 0.45;
const SWING_TICKS = 360;

/** A copy of the fight with the dummy out of the picture. */
export function onlyPlayer(fight: GameState): GameState {
  return { ...fight, fighters: fight.fighters.map((f) => (f.id === PLAYER ? f : { ...f, pos: { ...f.pos, x: f.pos.x + AWAY } })) };
}

/** The camera at one tick of the screen. No body flashes or shakes. */
export function fighterFeel(fight: GameState, ticks: number): Pick<Feel, 'camera' | 'body'> {
  const pos = fight.fighters[PLAYER]?.pos ?? { x: 0, y: 0, z: 0 };
  const angle = SWING * Math.sin((2 * Math.PI * ticks) / SWING_TICKS);
  const look = { x: pos.x * M, y: HEIGHT, z: pos.z * M };
  const pose: CameraPose = {
    look, eye: { x: look.x + DISTANCE * Math.sin(angle), y: HEIGHT + 0.5, z: look.z + DISTANCE * Math.cos(angle) },
  };
  return { camera: () => pose, body: () => ({ flash: null, shakeX: 0 }) };
}
