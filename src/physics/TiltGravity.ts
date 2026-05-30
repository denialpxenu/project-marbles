/**
 * TiltGravity — pure mapping from device accelerometer sample to matter.js
 * gravity vector, with single-pole low-pass filter and dead zone.
 *
 * See TiltGravity.test.ts for the behavioral contract.
 *
 * Coordinate systems:
 *   - Accelerometer (Expo): +x right, +y up, +z out of screen. Units of g.
 *     Phone upright at rest reads roughly (0, -1, 0). Phone flat face-up
 *     reads roughly (0, 0, -1).
 *   - matter.js gravity: +x right, +y DOWN. So we negate the y axis.
 *     The x axis matches in sign but the *physical* meaning is also opposite
 *     (positive accelerometer x = phone tilted right = marbles slide LEFT
 *     because gravity now points left in screen frame). So we negate x too.
 *
 * The mapping is therefore: (ax, ay, az) → gravity (-ax, -ay) * scale,
 * after LPF + deadzone.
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
      // Apply deadzone to each axis independently. Then flip both axes
      // (see header comment for coordinate-system rationale).
      const tx = Math.abs(sample.x) < deadZone ? 0 : -sample.x * scale;
      const ty = Math.abs(sample.y) < deadZone ? 0 : -sample.y * scale;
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
