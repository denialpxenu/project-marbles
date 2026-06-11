import { calculateBonusPoints, isOverflowing, countInBowl } from './gameLogic';

type Marble = {
  position: { x: number; y: number };
  velocity?: { x: number; y: number };
};

const settled = (x: number, y: number): Marble => ({
  position: { x, y },
  velocity: { x: 0, y: 0 },
});

const falling = (x: number, y: number, vy: number): Marble => ({
  position: { x, y },
  velocity: { x: 0, y: vy },
});

describe('calculateBonusPoints', () => {
  it('returns 1000 for a perfect guess', () => {
    expect(calculateBonusPoints(50, 50)).toBe(1000);
  });

  it('returns 500 for a guess within 3', () => {
    expect(calculateBonusPoints(50, 53)).toBe(500);
    expect(calculateBonusPoints(50, 47)).toBe(500);
  });

  it('returns 100 for a guess within 10', () => {
    expect(calculateBonusPoints(50, 60)).toBe(100);
    expect(calculateBonusPoints(50, 40)).toBe(100);
  });

  it('returns 0 for a wild guess', () => {
    expect(calculateBonusPoints(50, 100)).toBe(0);
  });

  it('returns 0 if no guess is made', () => {
    expect(calculateBonusPoints(null, 50)).toBe(0);
  });
});

describe('isOverflowing', () => {
  const centerX = 200;
  const radius = 100;
  const rimY = 300;

  it('returns false for a circle when tilt clusters only five marbles near the rim', () => {
    const marbles = [
      settled(centerX - 24, rimY - 8),
      settled(centerX, rimY - 10),
      settled(centerX + 24, rimY - 6),
      settled(centerX, rimY + 48),
      settled(centerX - 14, rimY + 74),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'circle')).toBe(false);
  });

  it('returns true for a circle when enough marbles form a settled cap at the rim', () => {
    const marbles = [
      settled(centerX - 24, rimY - 8),
      settled(centerX, rimY - 10),
      settled(centerX + 24, rimY - 6),
      settled(centerX, rimY + 35),
      settled(centerX - 18, rimY + 55),
      settled(centerX + 18, rimY + 70),
      settled(centerX - 8, rimY + 86),
      settled(centerX + 8, rimY + 98),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'circle')).toBe(true);
  });

  it('returns false for a circle when only two marbles touch the rim', () => {
    const marbles = [
      settled(centerX - 20, rimY - 8),
      settled(centerX + 20, rimY - 6),
      settled(centerX, rimY + 40),
      settled(centerX - 16, rimY + 66),
      settled(centerX + 16, rimY + 88),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'circle')).toBe(false);
  });

  it('returns true for a square when two settled marbles rest at the rim near the walls', () => {
    const marbles = [
      settled(centerX - 92, rimY + 2),
      settled(centerX + 92, rimY - 6),
      settled(centerX, rimY + 40),
      settled(centerX - 15, rimY + 55),
      settled(centerX + 15, rimY + 75),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'square')).toBe(true);
  });

  it('returns true for a square when a pile reaches the rim and one marble spills over the wall', () => {
    const marbles = [
      settled(centerX + 86, rimY - 4),
      { ...settled(centerX + 110, rimY - 2), circleRadius: 14 },
      settled(centerX, rimY + 36),
      settled(centerX - 18, rimY + 58),
      settled(centerX + 18, rimY + 80),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'square')).toBe(true);
  });

  it('does not treat a missed marble outside the bowl as overflow on square', () => {
    const marbles = [
      settled(centerX + 130, rimY - 4),
      settled(centerX, rimY + 36),
      settled(centerX - 18, rimY + 58),
      settled(centerX + 18, rimY + 80),
      settled(centerX - 8, rimY + 96),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'square')).toBe(false);
  });

  it('returns true for a hexagon when marbles are inside the narrower opening', () => {
    const marbles = [
      settled(centerX - 84, rimY - 4),
      settled(centerX + 84, rimY + 3),
      settled(centerX, rimY + 44),
      settled(centerX - 10, rimY + 70),
      settled(centerX + 10, rimY + 86),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'hexagon')).toBe(true);
  });

  it('returns false when marbles in the rim band are still falling fast', () => {
    const marbles = [
      falling(centerX - 20, rimY - 6, 4),
      settled(centerX + 18, rimY + 4),
      settled(centerX, rimY + 50),
      settled(centerX - 10, rimY + 70),
      settled(centerX + 10, rimY + 90),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'circle')).toBe(false);
  });

  it('returns false when too few marbles are in play', () => {
    const marbles = [settled(centerX - 20, rimY - 8), settled(centerX + 18, rimY + 4)];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'circle')).toBe(false);
  });

  it('returns false for a hexagon when rim marbles are outside the narrower opening', () => {
    const marbles = [
      settled(centerX - 96, rimY - 4),
      settled(centerX + 96, rimY + 3),
      settled(centerX, rimY + 44),
      settled(centerX - 10, rimY + 70),
      settled(centerX + 10, rimY + 86),
    ];

    expect(isOverflowing(marbles, rimY, centerX, radius, 'hexagon')).toBe(false);
  });
});

describe('countInBowl', () => {
  // Geometry: bowl is a circle of radius `radius` centered at (centerX, centerY).
  // A marble has its own circleRadius. We count any marble whose CENTER lies
  // within `radius - margin` of the bowl center — i.e. mostly inside, with a
  // small inward allowance so a marble resting against the wall still counts.
  //
  // Old impl (build #20 and earlier) had three bugs:
  //   1. `if (m.position.y < centerY) continue` excluded the TOP HALF of the bowl
  //   2. No marble-radius accounting (used center point, not body)
  //   3. No hysteresis — marbles vibrating near the boundary flipped the count
  //      up and down on every tick (user-reported in build #20).
  const centerX = 200;
  const centerY = 400;
  const radius = 100;
  const marbleR = 14;

  const marble = (x: number, y: number, r = marbleR) => ({
    position: { x, y },
    circleRadius: r,
  });

  it('counts a marble settled at the bowl bottom', () => {
    expect(countInBowl([marble(centerX, centerY + 80)], centerX, centerY, radius)).toBe(1);
  });

  it('counts a marble in the UPPER half of the bowl (regression: old bug skipped these)', () => {
    // Build #20 wild bug: marbles stacked above the bowl center were not
    // counted because the old impl used `if (m.position.y < centerY) continue`.
    // A marble inside the bowl whose center is ABOVE the bowl center must count.
    expect(countInBowl([marble(centerX, centerY - 50)], centerX, centerY, radius)).toBe(1);
  });

  it('counts marbles stacked vertically up the inside of the bowl', () => {
    const stack = [
      marble(centerX, centerY + 80),
      marble(centerX, centerY + 50),
      marble(centerX, centerY + 20),
      marble(centerX, centerY - 10),
      marble(centerX, centerY - 40),
    ];
    expect(countInBowl(stack, centerX, centerY, radius)).toBe(5);
  });

  it('does NOT count a marble whose center is well outside the bowl', () => {
    expect(countInBowl([marble(centerX + radius + 50, centerY)], centerX, centerY, radius)).toBe(0);
  });

  it('does NOT count a marble fully above the rim and floating away', () => {
    // A marble center 2*radius ABOVE bowl center is not in the bowl.
    expect(countInBowl([marble(centerX, centerY - radius - 50)], centerX, centerY, radius)).toBe(0);
  });

  it('counts a marble resting against the inside of the wall (within radius - small margin)', () => {
    // Marble center sits one marble-radius inside the bowl wall. Should count.
    expect(countInBowl([marble(centerX + radius - marbleR, centerY)], centerX, centerY, radius)).toBe(1);
  });

  it('handles empty input', () => {
    expect(countInBowl([], centerX, centerY, radius)).toBe(0);
  });

  it('handles marbles with no circleRadius (uses sensible default)', () => {
    // Engine usually populates circleRadius; tolerate absence for robustness.
    expect(countInBowl([{ position: { x: centerX, y: centerY + 40 } }], centerX, centerY, radius)).toBe(1);
  });
});


describe('isOverflowing — inverted bowl', () => {
  // Inverted dome: opening points DOWN. rimY is the bottom edge of the dome
  // (where marbles enter from below and can spill back out). The dome interior
  // extends UPWARDS from rimY by `radius`. Under reversed gravity, "settled"
  // marbles sit at the top of the dome (smallest Y); marbles back near rimY
  // with low velocity = overflow.
  const rimY = 600;                 // bottom of dome
  const bowlCenterX = 200;
  const bowlRadius = 140;
  const marbleR = 14;

  // Helper: a marble whose BOTTOM edge sits at the rim, centered horizontally.
  const atRim = (offsetX = 0): Marble => ({
    position: { x: bowlCenterX + offsetX, y: rimY - marbleR },
    velocity: { x: 0, y: 0 },
  });

  it('returns false when too few marbles are in play (< minMarbles for inverted)', () => {
    // Only 5 settled marbles at the rim — under the inverted minMarbles=8 floor.
    const marbles: Marble[] = Array.from({ length: 5 }, (_, i) => atRim((i - 2) * 4));
    expect(isOverflowing(marbles, rimY, bowlCenterX, bowlRadius, 'inverted')).toBe(false);
  });

  it('returns true when enough settled marbles are piled at the inverted rim opening', () => {
    // 9 marbles, 3 of them sitting at the rim (bottom edge ≈ rimY), settled.
    const piled: Marble[] = [
      atRim(-6), atRim(0), atRim(6),
      // 6 filler marbles deep inside the dome (well above rimY → outside rim window)
      ...Array.from({ length: 6 }, (_, i): Marble => ({
        position: { x: bowlCenterX + (i - 3) * 8, y: rimY - bowlRadius * 0.9 },
        velocity: { x: 0, y: 0 },
      })),
    ];
    expect(isOverflowing(piled, rimY, bowlCenterX, bowlRadius, 'inverted')).toBe(true);
  });

  it('returns false for an inverted bowl when 5 marbles cluster near rim under tilt (small-count guard)', () => {
    // Regression: under tilt, a few marbles can drift toward rim. With only 5
    // total, inverted's minMarbles=8 should prevent a false overflow.
    const marbles: Marble[] = [
      atRim(-8), atRim(-4), atRim(0), atRim(4), atRim(8),
    ];
    expect(isOverflowing(marbles, rimY, bowlCenterX, bowlRadius, 'inverted')).toBe(false);
  });

  it('ignores marbles deep inside the dome (far above rimY)', () => {
    // 10 marbles, all settled near the top of the dome — none at the rim window.
    const marbles: Marble[] = Array.from({ length: 10 }, (_, i): Marble => ({
      position: { x: bowlCenterX + (i - 5) * 10, y: rimY - bowlRadius * 0.95 },
      velocity: { x: 0, y: 0 },
    }));
    expect(isOverflowing(marbles, rimY, bowlCenterX, bowlRadius, 'inverted')).toBe(false);
  });

  it('ignores marbles moving fast through the rim window (in transit, not settled)', () => {
    // 9 marbles total, but the 3 near the rim are still moving (|vy| > maxVerticalSpeed=1.2).
    const movingThroughRim: Marble[] = Array.from({ length: 3 }, (_, i): Marble => ({
      position: { x: bowlCenterX + (i - 1) * 6, y: rimY - marbleR },
      velocity: { x: 0, y: -8 }, // fast upward = still flying into dome
    }));
    const deep: Marble[] = Array.from({ length: 6 }, (_, i): Marble => ({
      position: { x: bowlCenterX + (i - 3) * 8, y: rimY - bowlRadius * 0.9 },
      velocity: { x: 0, y: 0 },
    }));
    expect(isOverflowing(
      [...movingThroughRim, ...deep], rimY, bowlCenterX, bowlRadius, 'inverted'
    )).toBe(false);
  });

  it('ignores marbles outside the dome opening horizontally', () => {
    // 9 marbles total, 3 "at rim Y" but pushed off to the side beyond the opening.
    const outside: Marble[] = Array.from({ length: 3 }, (_, i): Marble => ({
      position: { x: bowlCenterX + bowlRadius + 40 + i * 10, y: rimY - marbleR },
      velocity: { x: 0, y: 0 },
    }));
    const deep: Marble[] = Array.from({ length: 6 }, (_, i): Marble => ({
      position: { x: bowlCenterX + (i - 3) * 8, y: rimY - bowlRadius * 0.9 },
      velocity: { x: 0, y: 0 },
    }));
    expect(isOverflowing(
      [...outside, ...deep], rimY, bowlCenterX, bowlRadius, 'inverted'
    )).toBe(false);
  });
});
