/**
 * TiltGravity — pure mapping from device accelerometer to matter.js gravity.
 *
 * Why this is non-trivial:
 *  - Accelerometer reports gravity in DEVICE frame; matter.js needs SCREEN frame.
 *  - Raw samples are noisy. 60Hz sensor + 60Hz physics tick = jitter feedback
 *    loop that makes marbles shake. We apply a single-pole low-pass filter.
 *  - Device coords: +x right, +y up, +z out of screen. Matter coords: +x right,
 *    +y DOWN. So gravity.y = -accelerometer.y (axis flip).
 *  - At rest, accelerometer reads ~(0, -1, 0) when phone is upright and ~(0, 0, -1)
 *    when flat on a table. We project onto the screen plane; the z component
 *    is discarded.
 *  - A dead zone near zero tilt keeps the bowl stable when the user just wants
 *    to set the phone down.
 *
 * Contract:
 *   const tg = createTiltGravity({ smoothing: 0.15 });
 *   tg.update({ x: 0.1, y: -0.95, z: 0.05 });  // sample from Accelerometer.addListener
 *   const { gx, gy } = tg.getGravity();          // feed into engine.gravity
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

  it('maps upright phone (y=-1) to gravity straight down (gy positive)', () => {
    const tg = createTiltGravity({ smoothing: 1 }); // no filtering for deterministic test
    tg.update({ x: 0, y: -1, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBeCloseTo(DEFAULT_GRAVITY_SCALE, 5);
  });

  it('maps left-tilt (x positive) to gravity-left (gx negative in screen frame)', () => {
    // Tilting the phone clockwise as viewed from user: top moves right,
    // accelerometer reads x > 0. Marbles should slide LEFT.
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0.5, y: -0.87, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBeLessThan(0); // marbles roll left on the screen
    expect(g.gy).toBeGreaterThan(0);
  });

  it('maps right-tilt (x negative) to gravity-right (gx positive)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: -0.5, y: -0.87, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBeGreaterThan(0);
  });

  it('applies low-pass smoothing — single sample only partially moves toward target', () => {
    const tg = createTiltGravity({ smoothing: DEFAULT_SMOOTHING });
    const before = tg.getGravity().gy;
    // Hard tilt; with smoothing < 1 we shouldn't snap to target in one tick.
    tg.update({ x: 0.5, y: -0.87, z: 0 });
    const after = tg.getGravity().gy;
    // Moved, but not all the way.
    expect(after).not.toBe(before);
    expect(after).toBeLessThan(DEFAULT_GRAVITY_SCALE);
  });

  it('converges to target after many samples', () => {
    const tg = createTiltGravity({ smoothing: 0.2 });
    for (let i = 0; i < 200; i++) tg.update({ x: 0, y: -1, z: 0 });
    const g = tg.getGravity();
    expect(g.gx).toBeCloseTo(0, 3);
    expect(g.gy).toBeCloseTo(DEFAULT_GRAVITY_SCALE, 3);
  });

  it('respects deadZone — tiny tilts produce zero horizontal gravity', () => {
    // Smoothing=1 to skip the LPF and isolate the deadzone logic.
    const tg = createTiltGravity({ smoothing: 1, deadZone: DEFAULT_DEAD_ZONE });
    tg.update({ x: DEFAULT_DEAD_ZONE / 2, y: -1, z: 0 });
    expect(tg.getGravity().gx).toBe(0);
  });

  it('respects deadZone — tilts ABOVE the threshold do produce horizontal gravity', () => {
    const tg = createTiltGravity({ smoothing: 1, deadZone: DEFAULT_DEAD_ZONE });
    tg.update({ x: DEFAULT_DEAD_ZONE * 3, y: -1, z: 0 });
    expect(tg.getGravity().gx).not.toBe(0);
  });

  it('reset() returns to fixed-down gravity (gx=0, gy=1)', () => {
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0.5, y: -0.5, z: 0 });
    tg.reset();
    const g = tg.getGravity();
    expect(g.gx).toBe(0);
    expect(g.gy).toBe(1);
  });

  it('handles phone-flat-on-table (z dominant) without exploding', () => {
    // x=0, y=0, z=-1 — phone face up on a table. No tilt in the screen plane.
    const tg = createTiltGravity({ smoothing: 1 });
    tg.update({ x: 0, y: 0, z: -1 });
    const g = tg.getGravity();
    // Should be near zero in both axes (no down direction in screen plane).
    expect(Math.abs(g.gx)).toBeLessThanOrEqual(DEFAULT_GRAVITY_SCALE);
    expect(Math.abs(g.gy)).toBeLessThanOrEqual(DEFAULT_GRAVITY_SCALE);
  });
});
