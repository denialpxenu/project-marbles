import { calculateBonusPoints, isOverflowing } from './gameLogic';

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
  it('returns true if a settled marble is above the rim and threshold met', () => {
    const marbles = Array.from({ length: 6 }, (_, i) => ({
      position: { y: i === 0 ? 50 : 100 },
      velocity: { x: 0, y: 0 },
    }));
    const rimY = 60;
    expect(isOverflowing(marbles, rimY)).toBe(true);
  });

  it('returns false if marble crossing rim is still moving fast (falling)', () => {
    const marbles = Array.from({ length: 6 }, (_, i) => ({
      position: { y: i === 0 ? 50 : 100 },
      velocity: { x: 0, y: i === 0 ? 8 : 0 },
    }));
    const rimY = 60;
    expect(isOverflowing(marbles, rimY)).toBe(false);
  });

  it('returns false if all marbles are below the rim', () => {
    const marbles = Array.from({ length: 6 }, () => ({
      position: { y: 100 },
      velocity: { x: 0, y: 0 },
    }));
    const rimY = 60;
    expect(isOverflowing(marbles, rimY)).toBe(false);
  });

  it('returns false if too few marbles even if one is above the rim', () => {
    const marbles = [{ position: { y: 50 }, velocity: { x: 0, y: 0 } }];
    const rimY = 60;
    expect(isOverflowing(marbles, rimY)).toBe(false);
  });
});
