import { calculateBonusPoints } from './gameLogic';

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
