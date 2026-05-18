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
  it('returns true if any marble is above the rim', () => {
    const marbles = [{ position: { y: 100 } }, { position: { y: 50 } }];
    const rimY = 60;
    expect(isOverflowing(marbles, rimY)).toBe(true);
  });

  it('returns false if all marbles are below the rim', () => {
    const marbles = [{ position: { y: 100 } }, { position: { y: 80 } }];
    const rimY = 60;
    expect(isOverflowing(marbles, rimY)).toBe(false);
  });
});
