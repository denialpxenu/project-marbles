/**
 * TiltGravity — pure mapping from device accelerometer sample to matter.js
 * gravity vector, with single-pole low-pass filter and dead zone.
 *
 * See TiltGravity.test.ts for the behavioral contract and full coordinate
 * derivation. Short version:
 *
 *   Android accelerometer in portrait: +X = right edge, +Y = top edge.
 *   matter.js screen frame: +x = right, +y = DOWN.
 *
 *   CCW rotation (top tilts left from user view) → device left edge dips
 *   lower → marbles must slide LEFT on screen → gx < 0.
 *   But CCW rotation also makes ax POSITIVE (right edge tips upward,
 *   per Android sensor right-hand rule).
 *   Therefore: gx = -ax. (Negate X.)
 *
 *   Y axis: phone upright reads ay = +1, and matter.js wants +1 to mean
 *   "gravity points down on screen". Direct passthrough.
 *
 *   Mapping: (ax, ay, az) → gravity (-ax, +ay) * scale.
 *
 * Bug history (don't repeat):
 *   - Build #20: negated BOTH → marbles flew up
 *   - OTA d49c7463: negated NEITHER → wrong X direction
 *   - Current: negate X only
 */

/**
 * LPF coefficient. 1 = no smoothing (snap to target). Lower = slower response.
 *
 * Tuning history:
 *   - 0.15 (build #20): too sluggish — user-reported tilt response was slow
 *   - 0.35: better but still slow for puzzle-mechanic use cases (gravity
 *     reversal, multiplayer bowl-flip) where players make big deliberate
 *     motions and want immediate feedback
 *   - 0.6 (current): 95% response in ~4 ticks (~65ms at 60Hz). Near-instant
 *     but still smooths the worst raw-sensor jitter. Right tuning for the
 *     planned "flip phone to invert gravity" secret level mechanic.
 *
 * If a level designer wants a different feel (e.g. extra-floaty for a
 * "zero-g bonus level"), pass a custom `smoothing` value to createTiltGravity.
 */
export const DEFAULT_SMOOTHING = 0.6;

/**
 * Magnitudes below this threshold (in g) are zeroed out on each axis.
 * Stops the bowl from drifting when the phone is "still" on a desk
 * but the accelerometer is noisy at the 0.02-0.04g level.
 */
export const DEFAULT_DEAD_ZONE = 0.05;

/**
 * matter.js gravity scale. Must match the fixed-gravity baseline in
 * `Engine.ts` (`world.gravity.y = 1.4`) so toggling Tilt Gravity on/off
 * doesn't change the perceived weight of the marbles — only the direction.
 *
 * Tuning history:
 *   - 1.0 (build #20): marbles felt 30% lighter when tilt was on. Combined
 *     with the slow LPF (0.15), this made the whole feature feel sluggish.
 *   - 1.4 (current): matches Engine.ts baseline.
 */
export const DEFAULT_GRAVITY_SCALE = 1.4;

export interface AccelSample {
  x: number;
  y: number;
  z: number;
}

export interface GravityVector {
  gx: number;
  gy: number;
}

export interface TiltGravityOptions {
  smoothing?: number;
  deadZone?: number;
  gravityScale?: number;
}

export interface TiltGravity {
  /** Feed a fresh accelerometer sample. */
  update: (sample: AccelSample) => void;
  /** Get the current smoothed gravity vector to plug into engine.gravity. */
  getGravity: () => GravityVector;
  /** Reset to fixed-down (0, 1). Used when the user toggles the feature off. */
  reset: () => void;
}

export function createTiltGravity(opts: TiltGravityOptions = {}): TiltGravity {
  const smoothing = opts.smoothing ?? DEFAULT_SMOOTHING;
  const deadZone = opts.deadZone ?? DEFAULT_DEAD_ZONE;
  const scale = opts.gravityScale ?? DEFAULT_GRAVITY_SCALE;

  // Start at fixed-down: matches what marbles already do when the feature is off.
  let gx = 0;
  let gy = 1 * scale;

  return {
    update(sample: AccelSample): void {
      // Per-axis deadzone (reject sub-threshold jitter). X is negated
      // (Android device-frame +X is the right edge; CCW rotation makes
      // ax positive, but marbles should slide LEFT in that case — see
      // header coordinate derivation). Y is direct passthrough.
      const tx = Math.abs(sample.x) < deadZone ? 0 : -sample.x * scale;
      const ty = Math.abs(sample.y) < deadZone ? 0 : sample.y * scale;
      // Single-pole LPF: new = old + α*(target - old)
      gx = gx + smoothing * (tx - gx);
      gy = gy + smoothing * (ty - gy);
    },
    getGravity(): GravityVector {
      return { gx, gy };
    },
    reset(): void {
      gx = 0;
      gy = 1 * scale;
    },
  };
}
