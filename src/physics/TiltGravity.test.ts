/**
 * TiltGravity — pure mapping from device accelerometer to matter.js gravity.
 *
 * EXPO ACCELEROMETER CONVENTION (verified on Pixel 9 Pro, build #20 wild test):
 *   Phone held upright in portrait → sample reads ~(0, +1, 0)
 *   Phone face-up flat on a table → sample reads ~(0, 0, +1)
 *   Tilting top of phone toward user (forward) → y decreases toward 0
 *   Right side of phone dips down (CW rotation from user's view) → x positive
 *
 * Build #20 wild bug: marbles flew UP when the user enabled gravity. Root
 * cause was that the original tests assumed +y meant phone-up-in-device-frame
 * (so we negated to get matter.js gravity-down). But Expo's Accelerometer
 * reports +y when the device is upright — same direction as gravity in the
 * matter.js frame. No negation needed.
 *
 * matter.js gravity frame: +x right (screen), +y DOWN (screen). Direct passthrough.
 */
import {
  createTiltGravity,
  DEFAULT_SMOOTHING,
  DEFAULT_DEAD_ZONE,
  DEFAULT_GRAVITY_SCALE,
} from './TiltGravity';

describe('TiltGravity', () => {
  it('starts at fixed-down gravity (gx=0, gy=1)', () => {
    const tg = createTiltGravity();
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBe(1);
  });

  it('maps upright phone (y=+1) to gravity straight down (gy positive)', () => {
    const tg = createTiltGravity({ smoothing: 1 }); // no filtering for deterministic test
    tg.update({ x: 0, y: 1, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBeCloseTo(DEFAULT_GRAVITY_SCALE, 5);
  });

  it('marbles fly UP regression: phone upright must NOT produce upward gravity', () => {
    // Build #20: tilting on caused marbles to leave the bowl upward. Lock in
    // the contract that an upright phone produces strictly-positive gy.
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0, y: 1, z: 0 });
    expect(tg.getGravity().gy).toBeGreaterThan(0);
  });

  it('right-side-down (x=+0.5) → marbles slide RIGHT (gx positive)', () => {
    // Tilting clockwise from user view: top of phone moves right, right edge
    // dips lower. Accelerometer reads x > 0 on Android. Marbles roll right.
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0.5, y: 0.87, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBeGreaterThan(0);
    expect(g.gy).toBeGreaterThan(0);
  });

  it('left-side-down (x=-0.5) → marbles slide LEFT (gx negative)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: -0.5, y: 0.87, z: 0 });
    expect(tg.getGravity().gx).toBeLessThan(0);
  });

  it('applies low-pass smoothing — single sample only partially moves toward target', () => {
    const tg = createTiltGravity({ smoothing: DEFAULT_SMOOTHING });
    const before = tg.getGravity().gy;
    // Hard tilt; with smoothing < 1 we shouldn't snap to target in one tick.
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

  it('reset() returns to fixed-down gravity (gx=0, gy=1)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0.5, y: 0.5, z: 0 });
    tg.reset();
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBe(1);
  });

  it('handles phone-flat-on-table (z dominant) without exploding', () => {
    // x=0, y=0, z=+1 — phone face up on a table. No tilt in the screen plane.
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0, y: 0, z: 1 });
    const g = tg.getGravity();
    expect(Math.abs(g.gx)).toBeLessThanOrEqual(DEFAULT_GRAVITY_SCALE);
    expect(Math.abs(g.gy)).toBeLessThanOrEqual(DEFAULT_GRAVITY_SCALE);
  });
});

