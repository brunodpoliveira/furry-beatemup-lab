// The hit effects and the dust: flat shapes in the scene of the view (GDD, section 11).
// The first part is pure: `effectsOf` turns the events of one tick into effect records.
// Each effect lives for a fixed count of ticks. Nothing here writes the core state.

import * as THREE from 'three';
import { bodyScale, hurtBox, placeBox, type GameEvent, type GameState, type StepContext, type Vec3 } from '../core/index.ts';
import { feelCues, trackProjectiles, withSpawned, type CueKind, type FeelCue, type ProjectileTracks } from './feel.ts';

export { trackProjectiles, type ProjectileTrack, type ProjectileTracks } from './feel.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

// --- the records (pure) -----------------------------------------------------------------------------------------

export type EffectKind =
  | 'hit' | 'guarded' | 'launched' | 'knocked_down' | 'projectile_ended' | 'beam_started' | 'freeze_started' | 'dust';

/** The life of each effect in ticks. */
export const EFFECT_TICKS: Readonly<Record<EffectKind, number>> = {
  hit: 12, guarded: 12, launched: 18, knocked_down: 20, projectile_ended: 14, beam_started: 16, freeze_started: 30, dust: 18,
};

export interface Effect {
  readonly kind: EffectKind;
  /** The place in core units. */
  readonly at: Vec3;
  /** 1 for a normal size. A stronger hit has a larger shape. */
  readonly size: number;
  /** The state tick of the first frame that shows it. */
  readonly bornTick: number;
  /** The cue of a hit, a guard or a dust cloud. */
  readonly cue?: FeelCue;
}

/** The size of a spark: 0.8 for a light hit, and up to 1.7 for the first hit of a hyper. */
function sparkSize(cue: FeelCue): number {
  return (0.6 + 1.1 * (cue.power / 1000)) * (cue.repeat ? 0.6 : 1);
}

/** The cues that send dust up from the floor. */
const DUST: ReadonlySet<CueKind> = new Set<CueKind>(['land', 'fall', 'bounce', 'jump', 'dash']);

/** The dust clouds of the cues of one tick. */
export function dustOf(cues: readonly FeelCue[]): Effect[] {
  return cues.filter((c) => DUST.has(c.kind)).map((cue) => ({ kind: 'dust', at: cue.at, size: 0.5 + cue.power / 1000, bornTick: cue.tick, cue }));
}

/**
 * The effects that start on this tick, without the dust. `state` is the state after the tick, and `before` is
 * `trackProjectiles` of the state before it. `cues` are the feel cues of the tick.
 */
export function effectsOf(
  events: readonly GameEvent[], state: GameState, before: ProjectileTracks, ctx: StepContext,
  cues: readonly FeelCue[] = feelCues(events, state, before, ctx),
): Effect[] {
  const effects: Effect[] = [];
  const tracks = withSpawned(before, events, state, ctx);
  // One cue for each hit event, in the same order.
  const blows = cues.filter((c) => c.kind === 'hit' || c.kind === 'guard');
  const put = (kind: EffectKind, at: Vec3): void => {
    effects.push({ kind, at: { ...at }, size: 1, bornTick: state.tick });
  };
  for (const e of events) {
    const d = e.detail;
    const move = ctx.moveById.get(String(d.moveId));
    switch (e.name) {
      case 'hit':
      case 'guarded': {
        const cue = blows.shift();
        if (cue) effects.push({ kind: e.name, at: { ...cue.at }, size: sparkSize(cue), bornTick: state.tick, cue });
        break;
      }
      case 'launched': {
        // Each hit on a body in the air gives this event. The arrows are for a launcher and a throw only.
        const target = state.fighters[Number(d.target)];
        const blow = blows.find((c) => c.fighter === target?.id);
        const launcher = cues.some((c) => c.kind === 'launch' && c.fighter === target?.id);
        if (target && (launcher || !blow)) put(e.name, target.pos);
        break;
      }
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

/** Thin wedges from radius 1 to about 2. They open toward +x: away from the attacker. */
function impactLines(count: number): THREE.BufferGeometry {
  const shapes = Array.from({ length: count }, (_, i) => {
    const a = (count === 1 ? 0 : i / (count - 1) - 0.5) * 2.6;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const far = i % 2 === 0 ? 2.1 : 1.65;
    const wedge = new THREE.Shape();
    wedge.moveTo(c - s * 0.05, s + c * 0.05);
    wedge.lineTo(c * far, s * far);
    wedge.lineTo(c + s * 0.05, s - c * 0.05);
    return wedge;
  });
  return new THREE.ShapeGeometry(shapes);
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

/** One drawn effect. `set` gets the age, from 0 to below 1. */
interface Shape {
  readonly object: THREE.Object3D;
  set(age: number): void;
  dispose(): void;
}

interface PartLook {
  readonly geometry: THREE.BufferGeometry;
  readonly color: number;
  /** The scale at the start and at the end of the life. */
  readonly from: number;
  readonly to: number;
  readonly opacity?: number;
}

/** The parts of one effect, drawn in this order over the fighters and under the box lines of the view. */
function shapeOf(parts: readonly PartLook[], order = 5): Shape {
  const object = new THREE.Group();
  const made = parts.map((look, i) => {
    const material = new THREE.MeshBasicMaterial({ color: look.color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(look.geometry, material);
    mesh.renderOrder = order + i * 0.1;
    object.add(mesh);
    return { look, mesh, material };
  });
  return {
    object,
    set(age) {
      for (const { look, mesh, material } of made) {
        mesh.scale.setScalar(look.from + (look.to - look.from) * age);
        material.opacity = (look.opacity ?? 1) * (1 - age * age);
      }
    },
    dispose() {
      for (const { material } of made) material.dispose();
    },
  };
}

/** The number of rays and of impact lines by strength. */
const RAYS = { light: 6, medium: 8, heavy: 12, special: 12, hyper: 14 } as const;
const LINES = { light: 0, medium: 3, heavy: 8, special: 7, hyper: 9 } as const;
const SPARK_COLOR = { light: 0xffe27a, medium: 0xffc94a, heavy: 0xff8a2a, special: 0xff9a3c, hyper: 0xffb347 } as const;

/** Where the puffs of a dust cloud go: [along the stage, up, size]. */
const PUFFS = [[-1, 0.12, 0.8], [-0.62, 0.42, 1], [-0.25, 0.16, 0.7], [0.25, 0.2, 0.75], [0.62, 0.38, 1], [1, 0.1, 0.85]] as const;

function makeShapes(): (effect: Effect) => Shape {
  const stars = new Map(Object.values(RAYS).map((n) => [n, star(n, n > 8 ? 0.5 : 0.42)] as const));
  const lines = new Map(Object.values(LINES).filter((n) => n > 0).map((n) => [n, impactLines(n)] as const));
  const plate = new THREE.CircleGeometry(1, 6);
  const plateEdge = new THREE.RingGeometry(0.82, 1, 6);
  const puff = new THREE.CircleGeometry(1, 14);
  const arrows = chevrons();
  const floorRing = new THREE.RingGeometry(0.8, 1, 32);
  const endRing = new THREE.RingGeometry(0.7, 1, 24);
  const freezeRing = new THREE.RingGeometry(0.94, 1, 48);
  const beamStar = star(12, 0.6);

  function spark(cue: FeelCue): Shape {
    const strength = cue.strength ?? 'medium';
    const rays = stars.get(RAYS[strength]) ?? beamStar;
    const burst = lines.get(LINES[strength]);
    const shape = shapeOf([
      ...(burst && !cue.repeat ? [{ geometry: burst, color: 0xffffff, from: 0.2, to: 0.5 }] : []),
      { geometry: rays, color: SPARK_COLOR[strength], from: 0.16, to: 0.36 },
      { geometry: rays, color: 0xfffbe6, from: 0.1, to: 0.14 },
    ]);
    // The lines open away from the attacker. The turn changes with the tick, so two sparks in a row are not equal.
    shape.object.rotation.z = (cue.dir === -1 ? Math.PI : 0) + ((cue.tick % 5) - 2) * 0.09;
    return shape;
  }

  /** A thin blue plate that stands between the two bodies. It has no rays and no lines. */
  function guardPlate(): Shape {
    const shape = shapeOf([
      { geometry: plate, color: 0x3f7fd0, from: 0.4, to: 0.5, opacity: 0.45 },
      { geometry: plateEdge, color: 0xbfe0ff, from: 0.4, to: 0.62 },
    ]);
    const { object } = shape;
    return {
      ...shape,
      set(age) {
        shape.set(age);
        for (const part of object.children) part.scale.x *= 0.42;
      },
    };
  }

  function dust(cue: FeelCue | undefined): Shape {
    const object = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: 0xc9bda6, transparent: true, depthWrite: false });
    const puffs = PUFFS.map(([x, y, size]) => {
      const mesh = new THREE.Mesh(puff, material);
      mesh.renderOrder = 4;
      object.add(mesh);
      return { mesh, x, y, size };
    });
    const dash = cue?.kind === 'dash' ? cue.dir : 0;
    return {
      object,
      set(age) {
        const out = 1 - (1 - age) * (1 - age); // Fast at the start, then slow.
        for (const { mesh, x, y, size } of puffs) {
          // The dust of a dash stays behind the body. The other clouds go to both sides.
          const side = dash === 0 ? x * (0.15 + 0.5 * out) : -dash * Math.abs(x) * (0.1 + 0.8 * out);
          mesh.position.set(side, 0.05 + y * 0.6 * out, 0.1);
          mesh.scale.setScalar(size * (0.07 + 0.1 * out));
        }
        material.opacity = 0.75 * (1 - age);
      },
      dispose: () => material.dispose(),
    };
  }

  return (effect) => {
    switch (effect.kind) {
      case 'hit': return effect.cue ? spark(effect.cue) : shapeOf([{ geometry: beamStar, color: 0xffe27a, from: 0.14, to: 0.36 }]);
      case 'guarded': return guardPlate();
      case 'dust': return dust(effect.cue);
      case 'launched': return shapeOf([{ geometry: arrows, color: 0xffc94a, from: 0.4, to: 0.5 }]);
      case 'knocked_down': {
        const ring = shapeOf([{ geometry: floorRing, color: 0xd8c8a8, from: 0.3, to: 1.1 }]);
        ring.object.rotation.x = -Math.PI / 2;
        return ring;
      }
      case 'projectile_ended': return shapeOf([{ geometry: endRing, color: 0xff9a3c, from: 0.16, to: 0.5 }]);
      case 'beam_started': return shapeOf([{ geometry: beamStar, color: 0xfff0a8, from: 0.2, to: 0.42 }], 4.5);
      case 'freeze_started': return shapeOf([{ geometry: freezeRing, color: 0xffd257, from: 2, to: 0.3 }]);
    }
  };
}

/** The distance that the arrows of a launch rise in their life, in metres. */
const ARROW_RISE = 0.8;

export interface Effects {
  /** Takes the events of one tick, the state after it and the feel cues of the tick. */
  note(events: readonly GameEvent[], state: GameState, cues?: readonly FeelCue[]): void;
  /** Puts the shapes of the live effects in the scene. Call it before the view draws. */
  draw(tick: number): void;
}

export function createEffects(scene: THREE.Scene, ctx: StepContext): Effects {
  const makeShape = makeShapes();
  /** The live effects. The shape is null before the first draw. */
  const live = new Map<Effect, Shape | null>();
  let tracks: ProjectileTracks = new Map();

  return {
    note(events, state, cues = feelCues(events, state, tracks, ctx)) {
      for (const effect of [...dustOf(cues), ...effectsOf(events, state, tracks, ctx, cues)]) live.set(effect, null);
      tracks = trackProjectiles(state, ctx);
    },
    draw(tick) {
      for (const [effect, old] of live) {
        const age = effectAge(effect, tick);
        if (age === null) {
          if (old) {
            scene.remove(old.object);
            old.dispose();
          }
          live.delete(effect);
          continue;
        }
        const shape = old ?? makeShape(effect);
        if (!old) {
          shape.object.scale.setScalar(effect.size);
          scene.add(shape.object);
          live.set(effect, shape);
        }
        const lift = effect.kind === 'launched' ? ARROW_RISE * age : effect.kind === 'knocked_down' ? 0.01 : 0;
        shape.object.position.set(effect.at.x * M, effect.at.y * M + lift, effect.at.z * M);
        shape.set(age);
      }
    },
  };
}
