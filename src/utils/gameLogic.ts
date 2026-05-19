export const calculateBonusPoints = (guess: number | null, actual: number): number => {
  if (guess === null) return 0;
  const diff = Math.abs(guess - actual);
  if (diff === 0) return 1000;
  if (diff <= 3) return 500;
  if (diff <= 10) return 100;
  return 0;
};

type Marble = {
  position: { y: number };
  velocity?: { x: number; y: number };
};

/**
 * Returns true when at least one marble has crossed above the rim AND is moving slowly
 * (i.e., it's resting/settling near the top of a full bowl, not a marble in flight).
 * Also requires at least MIN_MARBLES marbles to be in play, so we don't fire on the
 * very first drop.
 */
export const isOverflowing = (marbles: Marble[], rimY: number): boolean => {
  const MIN_MARBLES = 5;
  const VELOCITY_THRESHOLD = 1.5; // px/tick — settled marble is near zero
  if (marbles.length < MIN_MARBLES) return false;
  return marbles.some(m => {
    if (m.position.y >= rimY) return false;
    const v = m.velocity;
    if (!v) return true; // backward-compat for tests with no velocity
    const speed = Math.sqrt(v.x * v.x + v.y * v.y);
    return speed < VELOCITY_THRESHOLD;
  });
};
