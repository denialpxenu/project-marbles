/**
 * TiltGravity — pure mapping from device accelerometer to matter.js gravity.
 *
 * VERIFIED ANDROID SENSOR CONVENTION (Pixel 9 Pro, builds #20 + OTA d49c7463):
 *
 *   Device axes (per Android SensorManager docs):
 *     +X = right side of device (in portrait)
 *     +Y = top of device       (in portrait)
 *     +Z = out of screen toward user
 *
 *   Accelerometer reports the REACTION force (g-force pushing UP in world):
 *     Phone upright in portrait → (0, +1, 0)
 *     Phone face-up flat        → (0, 0, +1)
 *     CCW rotation by θ (top tilts toward user's LEFT):
 *       ax = +sin θ   (positive — right edge tips upward)
 *       ay = +cos θ   (still positive, decreasing as θ grows)
 *
 *   Physical truth: CCW rotation tips the LEFT side of the phone LOWER.
 *   Marbles in a real bowl would slide LEFT on the screen.
 *   matter.js screen frame: +x = right, +y = DOWN. So gx must be NEGATIVE
 *   on CCW rotation. That requires negating X. Y is direct passthrough
 *   (decreasing ay = phone tilting toward horizontal = less downward gravity
 *   on screen, which is correct).
 *
 * Mapping: (ax, ay, az) → gravity (-ax, +ay) * scale, after LPF + deadzone.
 *
 * Bug history:
 *   - Build #20: negated BOTH axes (wrong) → marbles flew up
 *   - OTA d49c7463: negated NEITHER (wrong x direction) → marbles slid
 *     right and out the top during CCW rotation (user-reported)
 *   - This change: negate X only. The "CCW slides marbles LEFT" regression
 *     test below locks it in.
 */
import {
  createTiltGravity,
  DEFAULT_SMOOTHING,
  DEFAULT_DEAD_ZONE,
  DEFAULT_GRAVITY_SCALE,
} from './TiltGravity';

describe('TiltGravity', () => {
  it('starts at fixed-down gravity (gx=0, gy=scale)', () => {
    const tg = createTiltGravity();
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBe(DEFAULT_GRAVITY_SCALE);
  });

  it('upright phone (y=+1) → gravity straight down (gy positive)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0, y: 1, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBeCloseTo(DEFAULT_GRAVITY_SCALE, 5);
  });

  it('regression: phone upright must NOT produce upward gravity (build #20)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0, y: 1, z: 0 });
    expect(tg.getGravity().gy).toBeGreaterThan(0);
  });

  it('regression: CCW rotation (ax positive) → marbles slide LEFT (gx negative)', () => {
    // OTA d49c7463 wild bug: rotating CCW made marbles fly out the right
    // side / top of the bowl instead of pooling at the lower-left corner.
    // CCW rotation makes the LEFT side of the phone the lower one, so
    // marbles must slide LEFT on screen (gx negative in matter.js).
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0.5, y: 0.87, z: 0 });
    expect(tg.getGravity().gx).toBeLessThan(0);
    expect(tg.getGravity().gy).toBeGreaterThan(0);
  });

  it('CW rotation (ax negative) → marbles slide RIGHT (gx positive)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: -0.5, y: 0.87, z: 0 });
    expect(tg.getGravity().gx).toBeGreaterThan(0);
  });

  it('applies low-pass smoothing — single sample only partially moves toward target', () => {
    const tg = createTiltGravity({ smoothing: DEFAULT_SMOOTHING });
    const before = tg.getGravity().gy;
    tg.update({ x: 0.5, y: 0.87, z: 0 });
    const after = tg.getGravity().gy;
    expect(after).not.toBe(before);
    expect(after).toBeLessThan(DEFAULT_GRAVITY_SCALE);
  });

  it('converges to target after many samples', () => {
    const tg = createTiltGravity({ smoothing: 0.2 });
    for (let i = 0; i < 200; i++) tg.update({ x: 0, y: 1, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBeCloseTo(0, 3);
    expect(g.gy).toBeCloseTo(DEFAULT_GRAVITY_SCALE, 3);
  });

  it('respects deadZone — tiny tilts produce zero horizontal gravity', () => {
    const tg = createTiltGravity({ smoothing: 1, deadZone: DEFAULT_DEAD_ZONE });
    tg.update({ x: DEFAULT_DEAD_ZONE / 2, y: 1, z: 0 });
    expect(tg.getGravity().gx).toBe(0);
  });

  it('respects deadZone — tilts ABOVE the threshold do produce horizontal gravity', () => {
    const tg = createTiltGravity({ smoothing: 1, deadZone: DEFAULT_DEAD_ZONE });
    tg.update({ x: DEFAULT_DEAD_ZONE * 3, y: 1, z: 0 });
    expect(tg.getGravity().gx).not.toBe(0);
  });

  it('reset() returns to fixed-down gravity (gx=0, gy=scale)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0.5, y: 0.5, z: 0 });
    tg.reset();
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBe(DEFAULT_GRAVITY_SCALE);
  });

  it('handles phone-flat-on-table (z dominant) without exploding', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0, y: 0, z: 1 });
    const g = tg.getGravity();
    expect(Math.abs(g.gx)).toBeLessThanOrEqual(DEFAULT_GRAVITY_SCALE);
    expect(Math.abs(g.gy)).toBeLessThanOrEqual(DEFAULT_GRAVITY_SCALE);
  });
});


