// The plain hit effects: flat shapes in the scene of the view (GDD, section 11).
// The first part is pure: `effectsOf` turns the events of one tick into effect records.
// Each effect lives for a fixed count of ticks. Nothing here writes the core state.

import * as THREE from 'three';
import type { Move } from '../content/schema.ts';
import {
  bodyScale, clamp, hurtBox, placeBox,
  type Facing, type FighterState, type GameEvent, type GameState, type StepContext, type Vec3,
} from '../core/index.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

// --- the records (pure) -----------------------------------------------------------------------------------------

export type EffectKind = 'hit' | 'guarded' | 'launched' | 'knocked_down' | 'projectile_ended' | 'beam_started' | 'freeze_started';

/** The life of each effect in ticks. */
export const EFFECT_TICKS: Readonly<Record<EffectKind, number>> = {
  hit: 12, guarded: 12, launched: 18, knocked_down: 20, projectile_ended: 14, beam_started: 16, freeze_started: 30,
};

export interface Effect {
  readonly kind: EffectKind;
  /** The place in core units. */
  readonly at: Vec3;
  /** 1 for a medium hit. A stronger hit has a larger shape. */
  readonly size: number;
  /** The state tick of the first frame that shows it. */
  readonly bornTick: number;
}

/** The last known place of a projectile. `projectile_ended` has only the id, and the state no longer has the object. */
export interface ProjectileTrack {
  readonly owner: number;
  readonly moveId: string;
  readonly pos: Vec3;
}
export type ProjectileTracks = ReadonlyMap<number, ProjectileTrack>;

const SIZE_OF: Readonly<Record<Move['strength'], number>> = { light: 0.75, medium: 1, heavy: 1.35, special: 1.2, hyper: 0.8 };

/** The place after one more tick of flight. A projectile moves before it ends. */
function flown(pos: Vec3, facing: Facing, move: Move): Vec3 {
  return { ...pos, x: pos.x + facing * (move.projectile?.speed ?? 0) };
}

/** The place where each projectile of the state is on the next tick. */
export function trackProjectiles(state: GameState, ctx: StepContext): ProjectileTracks {
  const tracks = new Map<number, ProjectileTrack>();
  for (const p of state.projectiles) {
    const move = ctx.moveById.get(p.moveId);
    if (move) tracks.set(p.id, { owner: p.owner, moveId: p.moveId, pos: flown(p.pos, p.facing, move) });
  }
  return tracks;
}

/** The place where a hit touches: the near side of the target, at the height of the thing that hits. */
function contactPoint(attacker: FighterState, target: FighterState, move: Move, tracks: ProjectileTracks, ctx: StepContext): Vec3 {
  const body = hurtBox(target, ctx);
  const shot = move.projectile ? [...tracks.values()].find((t) => t.owner === attacker.id && t.moveId === move.id) : undefined;
  let fromX = attacker.pos.x;
  let y = (body.y0 + body.y1) / 2;
  if (shot) {
    fromX = shot.pos.x;
    y = shot.pos.y;
  } else {
    const frame = attacker.move?.moveId === move.id ? attacker.move.frame : 0;
    const box = move.beam?.box ?? (move.hits.find((h) => frame >= h.fromFrame && frame <= h.toFrame) ?? move.hits[0])?.box;
    if (box) {
      const placed = placeBox(box, attacker.pos, attacker.facing, bodyScale(attacker, ctx));
      y = (Math.max(placed.y0, body.y0) + Math.min(placed.y1, body.y1)) / 2;
    }
  }
  return { x: clamp(fromX, body.x0, body.x1), y: clamp(y, body.y0, body.y1), z: target.pos.z };
}

/**
 * The effects that start on this tick. `state` is the state after the tick, and `before` is `trackProjectiles`
 * of the state before it.
 */
export function effectsOf(events: readonly GameEvent[], state: GameState, before: ProjectileTracks, ctx: StepContext): Effect[] {
  const effects: Effect[] = [];
  const tracks = new Map(before);
  const put = (kind: EffectKind, at: Vec3, size = 1): void => {
    effects.push({ kind, at: { ...at }, size, bornTick: state.tick });
  };
  for (const e of events) {
    const d = e.detail;
    const move = ctx.moveById.get(String(d.moveId));
    switch (e.name) {
      case 'projectile_spawned': {
        // It can end on the tick that makes it, so no state ever shows it.
        const owner = state.fighters[Number(d.owner)];
        if (!owner || !move?.projectile) break;
        const { x, y } = move.projectile.offset;
        const start = { x: owner.pos.x + owner.facing * x, y: owner.pos.y + y, z: owner.pos.z };
        tracks.set(Number(d.id), { owner: owner.id, moveId: move.id, pos: flown(start, owner.facing, move) });
        break;
      }
      case 'hit':
      case 'guarded': {
        const attacker = state.fighters[Number(d.attacker)];
        const target = state.fighters[Number(d.target)];
        if (attacker && target && move) put(e.name, contactPoint(attacker, target, move, tracks, ctx), SIZE_OF[move.strength]);
        break;
      }
      case 'launched':
      case 'knocked_down': {
        const target = state.fighters[Number(d.target)];
        if (target) put(e.name, target.pos);
        break;
      }
      case 'projectile_ended': {
        const track = tracks.get(Number(d.id));
        if (track) put(e.name, track.pos);
        break;
      }
      case 'beam_started': {
        const owner = state.fighters[Number(d.owner)];
        if (!owner || !move?.beam) break;
        const box = placeBox(move.beam.box, owner.pos, owner.facing, bodyScale(owner, ctx));
        put(e.name, { x: owner.facing === 1 ? box.x0 : box.x1, y: (box.y0 + box.y1) / 2, z: owner.pos.z });
        break;
      }
      case 'freeze_started': {
        const f = state.fighters[Number(d.fighter)];
        if (!f) break;
        const box = hurtBox(f, ctx);
        put(e.name, { x: f.pos.x, y: (box.y0 + box.y1) / 2, z: f.pos.z });
        break;
      }
      default:
    }
  }
  return effects;
}

/** The part of the life that is over, from 0 to below 1, or null when the effect is not alive at this tick. */
export function effectAge(effect: Effect, tick: number): number | null {
  const age = tick - effect.bornTick;
  return age >= 0 && age < EFFECT_TICKS[effect.kind] ? age / EFFECT_TICKS[effect.kind] : null;
}

// --- the shapes -------------------------------------------------------------------------------------------------

interface Look {
  readonly geometry: THREE.BufferGeometry;
  readonly color: number;
  /** The scale at the start and at the end of the life. */
  readonly from: number;
  readonly to: number;
  /** Lies on the floor. The others face the camera. */
  readonly flat?: boolean;
  /** The distance that it rises in its life, in metres. */
  readonly rise?: number;
}

type EffectMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

/** A star with `points` rays and radius 1. */
function star(points: number, inner: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 1 : inner;
    const a = (i * Math.PI) / points + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape);
}

/** Three arrow heads that point up, one above the other. */
function chevrons(): THREE.BufferGeometry {
  const shapes = [0, 0.45, 0.9].map((y) => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, y);
    s.lineTo(0, y + 0.4);
    s.lineTo(0.5, y);
    s.lineTo(0.5, y + 0.16);
    s.lineTo(0, y + 0.56);
    s.lineTo(-0.5, y + 0.16);
    return s;
  });
  return new THREE.ShapeGeometry(shapes);
}

function makeLooks(): Record<EffectKind, Look> {
  return {
    hit: { geometry: star(8, 0.42), color: 0xffe27a, from: 0.14, to: 0.36 },
    guarded: { geometry: new THREE.RingGeometry(0.72, 1, 6), color: 0x6db8ff, from: 0.2, to: 0.42 },
    launched: { geometry: chevrons(), color: 0xffffff, from: 0.4, to: 0.5, rise: 0.8 },
    knocked_down: { geometry: new THREE.RingGeometry(0.8, 1, 32), color: 0xd8c8a8, from: 0.3, to: 1.1, flat: true },
    projectile_ended: { geometry: new THREE.RingGeometry(0.7, 1, 24), color: 0xff9a3c, from: 0.16, to: 0.5 },
    beam_started: { geometry: star(12, 0.6), color: 0xfff0a8, from: 0.2, to: 0.42 },
    freeze_started: { geometry: new THREE.RingGeometry(0.94, 1, 48), color: 0xffd257, from: 2, to: 0.3 },
  };
}

export interface Effects {
  /** Takes the events of one tick, and the state after it. */
  note(events: readonly GameEvent[], state: GameState): void;
  /** Puts the shapes of the live effects in the scene. Call it before the view draws. */
  draw(tick: number): void;
}

export function createEffects(scene: THREE.Scene, ctx: StepContext): Effects {
  const looks = makeLooks();
  /** The live effects. The mesh is null before the first draw. */
  const live = new Map<Effect, EffectMesh | null>();
  let tracks: ProjectileTracks = new Map();

  function makeMesh(look: Look): EffectMesh {
    const material = new THREE.MeshBasicMaterial({ color: look.color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(look.geometry, material);
    mesh.renderOrder = 5; // Over the fighters, and under the box lines of the view.
    if (look.flat) mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    return mesh;
  }

  return {
    note(events, state) {
      for (const effect of effectsOf(events, state, tracks, ctx)) live.set(effect, null);
      tracks = trackProjectiles(state, ctx);
    },
    draw(tick) {
      for (const [effect, old] of live) {
        const age = effectAge(effect, tick);
        if (age === null) {
          if (old) {
            scene.remove(old);
            old.material.dispose();
          }
          live.delete(effect);
          continue;
        }
        const look = looks[effect.kind];
        const mesh = old ?? makeMesh(look);
        live.set(effect, mesh);
        mesh.position.set(effect.at.x * M, effect.at.y * M + (look.flat ? 0.01 : 0) + (look.rise ?? 0) * age, effect.at.z * M);
        mesh.scale.setScalar((look.from + (look.to - look.from) * age) * effect.size);
        mesh.material.opacity = 1 - age * age;
      }
    },
  };
}
