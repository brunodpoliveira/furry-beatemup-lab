// Lead-only. The event names from docs/CONTRACT.md, section 3.
// Add a name to the contract first, then here.

export const EVENT_NAMES = [
  'run_started',
  'driver_assist',
  'run_finished',
  'command_rejected',
  // M2: inputs and movement
  'motion_read',
  'facing_changed',
  'status_changed',
  'jumped',
  'landed',
  'dash_started',
  'air_dash_ended',
  // M2: moves
  'move_started',
  'move_active',
  'shot_fired',
  'move_recovery',
  'move_ended',
  'freeze_started',
  'meter_short',
  'warped',
  // The forms of a style. Proposal, not confirmed by Bruno.
  'form_started',
  'form_ended',
  'buff_started',
  'buff_ended',
  // M2: hits
  'hit',
  'guarded',
  'launched',
  'bounced',
  'knocked_down',
  'got_up',
  'combo_ended',
  'drained',
  'meter_changed',
  // The mass: the end of a hold, the start of a move, a knockdown and the command `set-mass` give it.
  'mass_changed',
  // M2: move types
  'projectile_spawned',
  'projectile_ended',
  'beam_started',
  'beam_ended',
  'grab_connected',
  'grab_missed',
  'grab_ended',
  // The planes, the guard levels and the shove. No rule emits the last three yet.
  'plane_change_started',
  'plane_changed',
  'plane_change_ended',
  'plane_change_refused',
  'plane_miss',
  'guard_failed',
  'shoved',
  // M2: training
  'training_reset',
  'training_setting_changed',
  'fighter_changed',
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

/** One thing that happened. `time` is the tick. */
export interface GameEvent {
  readonly time: number;
  readonly name: EventName;
  readonly detail: Readonly<Record<string, unknown>>;
}
