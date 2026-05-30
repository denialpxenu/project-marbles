/**
 * TiltGravity — pure mapping from device accelerometer sample to matter.js
 * gravity vector, with single-pole low-pass filter and dead zone.
 *
 * See TiltGravity.test.ts for the behavioral contract.
 *
 * Coordinate systems:
 *   - Expo Accelerometer on Android (verified Pixel 9 Pro, build #20):
 *       Phone upright in portrait → sample (0, +1, 0)
 *       Phone face-up flat → sample (0, 0, +1)
 *       Right side dips down → x positive
 *   - matter.js gravity: +x right (screen), +y DOWN (screen).
 *
 * These two frames match directly. NO axis negation. (Build #20 originally
 * negated both axes based on a wrong-direction assumption, causing marbles
 * to fly UP out of the bowl. The "marbles fly UP regression" test locks
 * this in.)
 *
 * The mapping is therefore: (ax, ay, az) → gravity (ax, ay) * scale,
 * after LPF + deadzone. z is ignored (out-of-screen-plane).
 */

/** LPF coefficient. 1 = no smoothing (snap to target). Lower = slower. */
export const DEFAULT_SMOOTHING = 0.15;

/**
 * Magnitudes below this threshold (in g) are zeroed out on each axis.
 * Stops the bowl from drifting when the phone is "still" on a desk
 * but the accelerometer is noisy at the 0.02-0.04g level.
 */
export const DEFAULT_DEAD_ZONE = 0.05;

/**
 * matter.js engine.gravity is unitless; 1.0 ≈ Earth gravity in its native
 * scale. Keeping this at 1.0 matches the existing fixed-down feel exactly,
 * so users toggling between modes don't see a "marbles got heavier" jump.
 */
export const DEFAULT_GRAVITY_SCALE = 1.0;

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
      // Per-axis deadzone (reject sub-threshold jitter), then direct
      // passthrough — Expo's accelerometer and matter.js share the same
      // sign convention on Android. (Build #20 wrongly negated both axes;
      // see header for the wild bug that fixed.)
      const tx = Math.abs(sample.x) < deadZone ? 0 : sample.x * scale;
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
