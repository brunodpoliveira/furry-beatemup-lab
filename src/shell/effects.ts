// The hit effects and the dust: flat shapes in the scene of the view (GDD, section 11).
// The first part is pure: `effectsOf` turns the events of one tick into effect records.
// Each effect lives for a fixed count of ticks. Nothing here writes the core state.

import * as THREE from 'three';
import { bodyScale, hurtBox, placeBox, type FighterState, type GameEvent, type GameState, type StepContext, type Vec3 } from '../core/index.ts';
import type { Buff } from '../content/schema.ts';
import { shotLook, STRIKE_LOOKS, type StrikeLook } from './anim/shot-looks.ts';
import { feelCues, shotStart, trackProjectiles, withSpawned, type CueKind, type FeelCue, type ProjectileTracks } from './feel.ts';

export { trackProjectiles, type ProjectileTrack, type ProjectileTracks } from './feel.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

// --- the records (pure) -----------------------------------------------------------------------------------------

/**
 * armor: the armor of a move takes a hit. warp_sink: a body starts to go into the floor. warp_out, warp_in: the two ends of a warp.
 * shot_spark: a shot starts. strike: a strike with a row in `STRIKE_LOOKS` fills its box.
 */
export type EffectKind =
  | 'hit' | 'guarded' | 'launched' | 'knocked_down' | 'projectile_ended' | 'beam_started' | 'freeze_started' | 'dust'
  | 'armor' | 'warp_sink' | 'warp_out' | 'warp_in' | 'air_dash' | 'air_dash_ended' | 'buff_started' | 'buff_ended' | 'drained'
  | 'shot_spark' | 'strike';

/** The life of each effect in ticks. The data of the move gives the life of a warp and of a strike (`Effect.ticks`). */
export const EFFECT_TICKS: Readonly<Record<EffectKind, number>> = {
  hit: 12, guarded: 12, launched: 18, knocked_down: 20, projectile_ended: 14, beam_started: 16, freeze_started: 30, dust: 18,
  armor: 18, warp_sink: 8, warp_out: 10, warp_in: 11, air_dash: 14, air_dash_ended: 10, buff_started: 30, buff_ended: 18, drained: 26,
  shot_spark: 9, strike: 16,
};

/** What a buff gives. Each one has its own shape and its own color. */
export type BuffKind = 'plain' | 'flight' | 'borrow';

export function buffKind({ flight, borrow }: Pick<Buff, 'flight' | 'borrow'>): BuffKind {
  return flight ? 'flight' : borrow ? 'borrow' : 'plain';
}

export interface Effect {
  readonly kind: EffectKind;
  /** The place in core units. */
  readonly at: Vec3;
  /** 1 for a normal size. A stronger hit has a larger shape. */
  readonly size: number;
  /** The state tick of the first frame that shows it. */
  readonly bornTick: number;
  /** The cue of a hit, a guard, armor, a dust cloud or a dash in the air. */
  readonly cue?: FeelCue;
  /** A life in ticks that replaces `EFFECT_TICKS`. */
  readonly ticks?: number;
  /** The way that the effect goes along the stage. */
  readonly dir?: -1 | 1;
  /** The other end of a drain. */
  readonly to?: Vec3;
  /** The drain took health, meter, or both. */
  readonly drain?: { readonly health: boolean; readonly meter: boolean };
  readonly buff?: BuffKind;
  /** The move of a shot or of a strike. Its look is in `anim/shot-looks.ts`. */
  readonly moveId?: string;
  /** The size of the box of a strike, in core units. */
  readonly box?: { readonly w: number; readonly h: number };
}

/** The light of a strike stays for these ticks after the last active frame. */
const STRIKE_FADE = 8;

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
  const put = (kind: EffectKind, at: Vec3, more: Partial<Effect> = {}): void => {
    effects.push({ kind, at: { ...at }, size: 1, bornTick: state.tick, ...more });
  };
  /** The middle of the body. For a held body, it is the place of the hold. */
  const middle = (f: FighterState): Vec3 => {
    const box = hurtBox(f, ctx);
    return { x: f.pos.x, y: (box.y0 + box.y1) / 2, z: f.pos.z };
  };
  for (const e of events) {
    const d = e.detail;
    const move = ctx.moveById.get(String(d.moveId));
    const fighter = state.fighters[Number(d.fighter)];
    switch (e.name) {
      case 'hit':
      case 'guarded': {
        const cue = blows.shift();
        if (cue) put(cue.armorLeft === null ? e.name : 'armor', cue.at, { size: sparkSize(cue), cue });
        break;
      }
      case 'move_started':
        // The pose of a warp goes into the floor from frame 1 to the frame of the warp.
        if (fighter && move?.warp && move.warp.frame > 1) put('warp_sink', fighter.pos, { ticks: move.warp.frame - 1 });
        break;
      case 'warped':
        put('warp_out', d.from as Vec3);
        // The pose comes up in the rest of the move.
        put('warp_in', d.to as Vec3, move?.warp ? { ticks: Math.max(1, move.startup + move.active + move.recovery - move.warp.frame + 1) } : {});
        break;
      case 'dash_started': {
        const cue = cues.find((c) => c.kind === 'air-dash' && c.fighter === d.fighter);
        if (cue && d.air === true) put('air_dash', cue.at, { cue, dir: cue.dir === -1 ? -1 : 1 });
        break;
      }
      case 'air_dash_ended':
        if (fighter) put(e.name, middle(fighter), { dir: (fighter.vel.x || fighter.facing) < 0 ? -1 : 1 });
        break;
      case 'buff_started':
      case 'buff_ended':
        // After `replaced`, the start of the new buff comes on the same tick. It is the only one that shows.
        if (fighter && move?.buff && d.reason !== 'replaced') put(e.name, fighter.pos, { buff: buffKind(move.buff) });
        break;
      case 'drained': {
        const [attacker, target] = [state.fighters[Number(d.attacker)], state.fighters[Number(d.target)]];
        if (attacker && target) put(e.name, middle(target), { to: middle(attacker), drain: { health: Number(d.health) > 0, meter: Number(d.meter) > 0 } });
        break;
      }
      case 'projectile_spawned': {
        const owner = state.fighters[Number(d.owner)];
        const at = owner && move ? shotStart(owner, move) : null;
        if (owner && move && at && shotLook(move.id).spark) put('shot_spark', at, { dir: owner.facing, moveId: move.id });
        break;
      }
      case 'move_active': {
        const hit = move?.hits[0];
        if (!fighter || !move || !hit || !STRIKE_LOOKS[move.id]) break;
        const box = placeBox(hit.box, fighter.pos, fighter.facing, bodyScale(fighter, ctx));
        put('strike', { x: (box.x0 + box.x1) / 2, y: box.y0, z: fighter.pos.z }, {
          moveId: move.id, box: { w: box.x1 - box.x0, h: box.y1 - box.y0 }, ticks: move.active + STRIKE_FADE,
        });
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
        if (track) put(e.name, track.pos, { moveId: track.moveId });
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
        if (fighter) put(e.name, middle(fighter));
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
  const life = effect.ticks ?? EFFECT_TICKS[effect.kind];
  return age >= 0 && age < life ? age / life : null;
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

/** A thin flat drop from (0, 0) to (1, 0). Its thick end is at 0. */
function streak(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.08, 0.5);
  s.lineTo(1, 0);
  s.lineTo(0.08, -0.5);
  return new THREE.ShapeGeometry(s);
}

/** A flat flame that points down from (0, 0) to (0, -1). */
export function flameGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.12);
  s.quadraticCurveTo(0, 0.18, 0.5, -0.12);
  s.quadraticCurveTo(0.34, -0.55, 0, -1);
  s.quadraticCurveTo(-0.34, -0.55, -0.5, -0.12);
  return new THREE.ShapeGeometry(s);
}

/** Cracks from the middle of a plate of radius 1, as thin bent wedges. */
function cracks(count: number): THREE.BufferGeometry {
  const shapes = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + 0.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const side = i % 2 === 0 ? 0.16 : -0.16;
    const crack = new THREE.Shape();
    crack.moveTo(-s * 0.05, c * 0.05);
    crack.lineTo(c * 0.5 - s * side, s * 0.5 + c * side);
    crack.lineTo(c * 0.95, s * 0.95);
    crack.lineTo(c * 0.44 - s * (side - 0.09), s * 0.44 + c * (side - 0.09));
    crack.lineTo(s * 0.05, -c * 0.05);
    return crack;
  });
  return new THREE.ShapeGeometry(shapes);
}

/** One flat part of an effect that moves by its own rule. */
interface Piece {
  readonly geometry: THREE.BufferGeometry;
  readonly color: number;
  /** False: the bodies and the room can hide it. Default: it is over the bodies. */
  readonly front?: boolean;
  readonly order?: number;
  /** Sets the place, the turn and the scale. Gives the opacity. `age` goes from 0 to below 1. */
  move(mesh: THREE.Mesh, age: number): number;
}

function piecesOf(pieces: readonly Piece[]): Shape {
  const object = new THREE.Group();
  const made = pieces.map((piece, i) => {
    const over = piece.front !== false;
    const material = new THREE.MeshBasicMaterial({ color: piece.color, transparent: true, depthTest: !over, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(piece.geometry, material);
    mesh.renderOrder = (piece.order ?? (over ? 5 : 3)) + i * 0.01;
    object.add(mesh);
    return { piece, mesh, material };
  });
  return {
    object,
    set(age) {
      for (const { piece, mesh, material } of made) material.opacity = piece.move(mesh, age);
    },
    dispose() {
      for (const { material } of made) material.dispose();
    },
  };
}

const NIGHT = { dark: 0x0b0618, edge: 0xcdbcff } as const;
const STONE = { plate: 0xb8762a, edge: 0xffd08a, crack: 0x2a1606 } as const;
const AIR_COLOR = 0xbfe6ff;
/** The color of each buff, and the light one that goes with it. */
const BUFF_COLORS: Readonly<Record<BuffKind, readonly [number, number]>> = {
  plain: [0xff4d4d, 0xffb3a0], flight: [0xff8a2a, 0xfff0a8], borrow: [0xe8dcc0, 0xffffff],
};
/** Health is green, as the bar in the display. Meter is yellow. */
const DRAIN_COLORS = { health: 0x4dff88, meter: 0xffd257 } as const;
/** A warp to a place over this height opens in the air and not on the floor, in core units. */
const FLOOR_NEAR = 500;
const fadeOut = (age: number): number => 1 - age * age;
const slowEnd = (age: number): number => 1 - (1 - age) * (1 - age);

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

  const drop = streak();
  const flame = flameGeometry();
  const ring = new THREE.RingGeometry(0.86, 1, 40);
  const sheet = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const crackSets = [1, 2, 3].map((n) => cracks(n * 3));
  const glint = star(4, 0.22);
  const chip = new THREE.CircleGeometry(1, 3);
  /** The front third of a ring, open to -x. */
  const arc = new THREE.RingGeometry(0.88, 1, 20, 1, -Math.PI / 3, (Math.PI * 2) / 3);

  /** A stone plate on the side of the blow. It has more cracks when less armor is left. With none left, it breaks. */
  function armorPlate(cue: FeelCue | undefined): Shape {
    const left = cue?.armorLeft ?? 0;
    const crackSet = crackSets[Math.max(0, 2 - left)] ?? crackSets[0] ?? drop;
    const thin = 0.62;
    const plates: Piece[] = [
      { geometry: plate, color: STONE.plate, move: (m, age) => (m.scale.set(0.42 * thin, 0.42, 1), 0.85 * fadeOut(age)) },
      { geometry: plateEdge, color: STONE.edge, move: (m, age) => (m.scale.set((0.42 + 0.1 * age) * thin, 0.42 + 0.1 * age, 1), fadeOut(age)) },
      { geometry: crackSet, color: STONE.crack, move: (m, age) => (m.scale.set(0.4 * thin, 0.4, 1), fadeOut(age)) },
    ];
    const shards = Array.from({ length: left === 0 ? 8 : 3 }, (_, i): Piece => {
      const a = (i / (left === 0 ? 8 : 3)) * Math.PI * 2 + 0.4;
      return {
        geometry: chip, color: i % 2 === 0 ? STONE.plate : STONE.edge,
        move(m, age) {
          const out = 0.2 + 0.55 * slowEnd(age);
          m.position.set(Math.cos(a) * out, Math.sin(a) * out - 0.5 * age * age, 0);
          m.rotation.z = a + age * 4;
          m.scale.setScalar(0.09 * (1 - 0.5 * age));
          return fadeOut(age);
        },
      };
    });
    const flash: Piece = { geometry: glint, color: 0xffffff, move: (m, age) => (m.scale.setScalar(0.3 * (1 - age)), age < 0.4 ? 1 : 0) };
    // A plate that breaks is there for a short time only. Then the shards are alone.
    const shown = left === 0 ? plates.map((p) => ({ ...p, move: (m: THREE.Mesh, age: number) => (age < 0.3 ? p.move(m, age) : 0) })) : plates;
    return piecesOf([...shown, ...shards, flash]);
  }

  /**
   * One end of a warp. `open` gives the size of the pool from the age. On the floor it is a flat pool under the body,
   * and in the air it is a disc behind the body.
   */
  function pool(at: Vec3, open: (age: number) => number, wisps: number): Shape {
    const flat = at.y < FLOOR_NEAR;
    const lay = (size: number) => (m: THREE.Mesh, age: number): number => {
      if (flat) m.rotation.x = -Math.PI / 2;
      m.position.set(0, flat ? 0.012 : 0.75, flat ? 0 : -0.35);
      m.scale.setScalar(Math.max(0.001, open(age) * size));
      return 0.95;
    };
    const rising = Array.from({ length: wisps }, (_, i): Piece => {
      const x = (i / Math.max(1, wisps - 1) - 0.5) * 1.1;
      return {
        geometry: drop, color: i % 2 === 0 ? NIGHT.edge : 0x6a4fc0,
        move(m, age) {
          m.rotation.z = Math.PI / 2;
          m.position.set(x * (0.6 + 0.5 * age), (flat ? 0 : 0.4) + 0.5 * age * (1 + (i % 3) * 0.4), 0);
          m.scale.set(0.35 + 0.45 * age, 0.09, 1);
          return 0.9 * (1 - age);
        },
      };
    });
    return piecesOf([
      { geometry: puff, color: NIGHT.edge, front: false, move: lay(0.78) },
      { geometry: puff, color: NIGHT.dark, front: false, move: lay(0.66) },
      ...rising,
    ]);
  }

  /** Lines of air that go with the dash, and a ring at the place where it starts. */
  function airDash(dir: 1 | -1): Shape {
    const lines5 = [0.5, 0.22, -0.05, -0.34, -0.6].map((y, i): Piece => ({
      geometry: drop, color: i % 2 === 0 ? AIR_COLOR : 0xffffff,
      move(m, age) {
        // The thick end follows the body, and the thin end points back to the start.
        const far = 1.05 * slowEnd(age) - 0.12 * (i % 3);
        m.position.set(dir * far, y, 0);
        m.scale.set(-dir * (0.35 + 0.7 * slowEnd(age)), 0.07, 1);
        return 0.9 * fadeOut(age);
      },
    }));
    return piecesOf([
      { geometry: ring, color: AIR_COLOR, move: (m, age) => (m.position.set(-dir * 0.2, 0, 0), m.scale.set(0.16 + 0.12 * age, 0.45 + 0.5 * slowEnd(age), 1), fadeOut(age)) },
      ...lines5,
    ]);
  }

  /** Two short arcs of air in front of the body, where the dash stops. */
  function airStop(dir: 1 | -1): Shape {
    return piecesOf([0.34, 0.5].map((x, i): Piece => ({
      geometry: arc, color: i === 0 ? 0xffffff : AIR_COLOR,
      move(m, age) {
        m.position.set(dir * (x - 0.25 + 0.14 * slowEnd(age)), 0, 0);
        m.scale.set(dir * (0.3 + 0.1 * age), 0.42 + 0.18 * age - 0.08 * i, 1);
        return 0.85 * (1 - age);
      },
    })));
  }

  /** A ring that lies round the body. The camera is low, so the ring is a flat ellipse. */
  const hoop = (color: number, path: (age: number) => readonly [y: number, size: number, opacity: number]): Piece => ({
    geometry: ring, color,
    move(m, age) {
      const [y, size, opacity] = path(age);
      m.position.set(0, y, 0);
      m.scale.set(size, size * 0.26, 1);
      return opacity;
    },
  });

  function buffStart(kind: BuffKind): Shape {
    const [color, light] = BUFF_COLORS[kind];
    if (kind === 'flight') {
      // The feet fire down: three flames, and a ring of heat on the way out.
      const flames = [-0.2, 0, 0.2].map((x, i): Piece => ({
        geometry: flame, color: i === 1 ? light : color,
        move: (m, age) => (m.position.set(x * (1 + age), 0.05, 0), m.scale.set(0.24 * (1 - 0.5 * age), (i === 1 ? 0.75 : 0.55) * (1 - 0.6 * age), 1), fadeOut(age)),
      }));
      return piecesOf([hoop(color, (age) => [-0.12, 0.25 + 0.95 * slowEnd(age), fadeOut(age)]), hoop(light, (age) => [-0.2, 0.15 + 0.6 * slowEnd(age), fadeOut(age)]), ...flames]);
    }
    const hoops = [0, 0.22].map((late, i) => hoop(i === 0 ? color : light, (age) => {
      const t = Math.min(1, Math.max(0, (age - late) / (1 - late)));
      return [0.1 + 1.6 * slowEnd(t), 0.62 - 0.14 * t, age < late ? 0 : fadeOut(t)];
    }));
    // A plain buff: spikes go up, as fur that stands. A borrow: soft balls of wool come to the body.
    const extra = Array.from({ length: kind === 'plain' ? 6 : 9 }, (_, i): Piece => {
      const a = (i / 9) * Math.PI * 2;
      if (kind === 'plain') {
        const x = (i / 5 - 0.5) * 0.9;
        return {
          geometry: drop, color: i % 2 === 0 ? color : light,
          move: (m, age) => (m.rotation.z = Math.PI / 2 - x * 0.5, m.position.set(x, 0.35 + (i % 3) * 0.35 + 0.5 * slowEnd(age), 0), m.scale.set(0.3 + 0.25 * age, 0.11, 1), fadeOut(age)),
        };
      }
      return {
        geometry: puff, color: i % 3 === 0 ? light : color,
        move(m, age) {
          const far = 1.05 - 0.72 * slowEnd(age);
          m.position.set(Math.cos(a) * far * 0.8, 0.9 + Math.sin(a) * far, 0);
          m.scale.setScalar(0.1 + 0.05 * age);
          return 0.9 * fadeOut(age);
        },
      };
    });
    return piecesOf([...hoops, ...extra]);
  }

  function buffEnd(kind: BuffKind): Shape {
    const [color, light] = BUFF_COLORS[kind];
    if (kind === 'flight') {
      // The fire goes out: one last small flame, and smoke.
      const smoke = [-0.22, 0.02, 0.24].map((x, i): Piece => ({
        geometry: puff, color: 0x9aa0ac,
        move: (m, age) => (m.position.set(x * (1 + 0.8 * age), -0.08 + (0.25 + 0.1 * i) * age, 0), m.scale.setScalar(0.09 + 0.13 * age), 0.7 * (1 - age)),
      }));
      return piecesOf([...smoke, { geometry: flame, color, move: (m, age) => (m.scale.set(0.16 * (1 - age), 0.32 * (1 - age), 1), age < 0.5 ? 1 : 0) }]);
    }
    // The ring of the start goes back down to the floor and gets dark.
    return piecesOf([hoop(color, (age) => [1.3 * (1 - age), 0.45 + 0.2 * age, 0.8 * (1 - age)]), hoop(light, (age) => [0.9 * (1 - age), 0.4 + 0.2 * age, 0.5 * (1 - age)])]);
  }

  /** Drops that go from the target to the attacker, one after the other. */
  function drainFlow(effect: Effect): Shape {
    const { at, to = at, drain } = effect;
    const colors = [...(drain?.health ? [DRAIN_COLORS.health] : []), ...(drain?.meter ? [DRAIN_COLORS.meter] : [])];
    const [dx, dy, dz] = [(to.x - at.x) * M, (to.y - at.y) * M, (to.z - at.z) * M];
    const count = 7;
    const drops = Array.from({ length: count }, (_, i) => {
      const color = colors[i % Math.max(1, colors.length)] ?? 0xffffff;
      const move = (size: number) => (m: THREE.Mesh, age: number): number => {
        const t = Math.min(1, Math.max(0, age * 1.7 - (i / count) * 0.7));
        const wave = Math.sin(t * Math.PI) * (i % 2 === 0 ? 0.34 : -0.2);
        m.position.set(dx * t, dy * t + wave, dz * t);
        m.scale.setScalar(size * (1 - 0.3 * (i / count)));
        return t <= 0 || t >= 1 ? 0 : 1;
      };
      return [{ geometry: puff, color, move: move(0.105) }, { geometry: puff, color: 0xffffff, move: move(0.045) }];
    }).flat();
    // The attacker takes the drops: a ring that closes round it.
    const gather: Piece = {
      geometry: endRing, color: colors[0] ?? 0xffffff,
      move: (m, age) => (m.position.set(dx, dy, dz), m.scale.setScalar(Math.max(0.01, 0.55 * (1 - age))), age < 0.4 ? 0 : 0.9 * (1 - age) + 0.1),
    };
    return piecesOf([...drops, gather]);
  }

  /** The spark at the paw when a shot starts. The shot of stone throws chips up from the floor. */
  function shotSpark({ moveId = '', dir = 1 }: Effect): Shape {
    const { shape, color, edge, end } = shotLook(moveId);
    if (shape === 'wave') {
      return piecesOf(Array.from({ length: 7 }, (_, i): Piece => {
        const x = (i / 6 - 0.5) * 0.9;
        return {
          geometry: chip, color: i % 2 === 0 ? color : end,
          move: (m, age) => (m.position.set(x * (0.5 + age), 0.08 + (0.75 - Math.abs(x)) * slowEnd(age) * (1 - 0.6 * age), 0), m.rotation.z = i + age * 5, m.scale.setScalar(0.1 * (1 - 0.4 * age)), fadeOut(age)),
        };
      }));
    }
    const rays = [-0.5, 0, 0.5].map((a, i): Piece => ({
      geometry: drop, color: i === 1 ? 0xffffff : edge,
      move: (m, age) => (m.rotation.z = dir === 1 ? a : Math.PI - a, m.scale.set(0.3 + 0.3 * slowEnd(age), 0.1, 1), fadeOut(age)),
    }));
    return piecesOf([...rays, { geometry: glint, color: edge, move: (m, age) => (m.scale.setScalar(0.3 * (1 - 0.7 * age)), fadeOut(age)) },
      { geometry: glint, color: 0xffffff, move: (m, age) => (m.scale.setScalar(0.17 * (1 - 0.7 * age)), fadeOut(age)) }]);
  }

  /** A column of light with the size of the hit box. It is full on the first active frame. */
  function column({ color, core }: StrikeLook, box: { readonly w: number; readonly h: number }): Shape {
    const [w, h] = [box.w * M, box.h * M];
    const wall = (part: number, color_: number, opacity: number): Piece => ({
      geometry: sheet, color: color_,
      move: (m, age) => (m.scale.set(w * part * (1 - 0.75 * age * age), h * (0.96 + 0.04 * age), 1), opacity * (1 - age * age * age)),
    });
    const foot: Piece = { geometry: puff, color, move: (m, age) => (m.scale.set(w * 0.7 * (1 + 0.25 * age), w * 0.12, 1), 0.8 * fadeOut(age)) };
    const motes = [-0.34, -0.1, 0.16, 0.38].map((x, i): Piece => ({
      geometry: drop, color: core,
      move: (m, age) => (m.rotation.z = Math.PI / 2, m.position.set(x * w, h * ((0.12 + 0.23 * i + 0.8 * age) % 0.85), 0), m.scale.set(0.34, 0.05, 1), 0.9 * fadeOut(age)),
    }));
    return piecesOf([wall(1, color, 0.42), wall(0.62, color, 0.45), wall(0.28, core, 0.9), foot, ...motes]);
  }

  return (effect) => {
    switch (effect.kind) {
      case 'armor': return armorPlate(effect.cue);
      case 'warp_sink': return pool(effect.at, (age) => 0.35 + 0.65 * age, 4);
      case 'warp_out': return pool(effect.at, (age) => 1 - age, 6);
      // The pose is out of the floor at 0.4 of its recovery. Then the pool closes.
      case 'warp_in': return pool(effect.at, (age) => (age < 0.45 ? 1 : 1 - (age - 0.45) / 0.55), 6);
      case 'air_dash': return airDash(effect.dir ?? 1);
      case 'air_dash_ended': return airStop(effect.dir ?? 1);
      case 'buff_started': return buffStart(effect.buff ?? 'plain');
      case 'buff_ended': return buffEnd(effect.buff ?? 'plain');
      case 'drained': return drainFlow(effect);
      case 'shot_spark': return shotSpark(effect);
      case 'strike': {
        const look = STRIKE_LOOKS[effect.moveId ?? ''];
        if (!look || !effect.box) throw new Error(`the strike "${effect.moveId}" has no look or no box`);
        return column(look, effect.box);
      }
      case 'hit': return effect.cue ? spark(effect.cue) : shapeOf([{ geometry: beamStar, color: 0xffe27a, from: 0.14, to: 0.36 }]);
      case 'guarded': return guardPlate();
      case 'dust': return dust(effect.cue);
      case 'launched': return shapeOf([{ geometry: arrows, color: 0xffc94a, from: 0.4, to: 0.5 }]);
      case 'knocked_down': {
        const ring = shapeOf([{ geometry: floorRing, color: 0xd8c8a8, from: 0.3, to: 1.1 }]);
        ring.object.rotation.x = -Math.PI / 2;
        return ring;
      }
      case 'projectile_ended': return shapeOf([{ geometry: endRing, color: shotLook(effect.moveId ?? '').end, from: 0.16, to: 0.5 }]);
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
