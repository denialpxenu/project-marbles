import { calculateBonusPoints, isOverflowing } from './gameLogic';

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

  it('returns true for a circle when three settled marbles form a cap at the rim', () => {
    const marbles = [
      settled(centerX - 24, rimY - 8),
      settled(centerX, rimY - 10),
      settled(centerX + 24, rimY - 6),
      settled(centerX, rimY + 48),
      settled(centerX - 14, rimY + 74),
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
