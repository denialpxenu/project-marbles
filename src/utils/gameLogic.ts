export const calculateBonusPoints = (guess: number | null, actual: number): number => {
  if (guess === null) return 0;
  const diff = Math.abs(guess - actual);
  if (diff === 0) return 1000;
  if (diff <= 3) return 500;
  if (diff <= 10) return 100;
  return 0;
};

type Marble = {
  position: { x: number; y: number };
  velocity?: { x: number; y: number };
};

/**
 * Returns true when the bowl is overflowing — i.e. settled marbles are stacked
 * up to or above the rim line. Filters out:
 *   - marbles below the rim (still inside the bowl, fine)
 *   - marbles far above the rim (still falling from the spawn point)
 *   - fast-moving marbles (in flight, not settled)
 *   - marbles outside the bowl's horizontal range (missed the bowl entirely)
 *
 * Also requires at least MIN_MARBLES total to be in play, so we don't fire on
 * the very first drops.
 */
export const isOverflowing = (
  marbles: Marble[],
  rimY: number,
  bowlCenterX?: number,
  bowlRadius?: number,
): boolean => {
  const MIN_MARBLES = 8;
  const VELOCITY_THRESHOLD = 1.5; // px/tick — settled marble is near zero
  const RIM_BAND_ABOVE = 60; // marble must be within this many px ABOVE the rim
  if (marbles.length < MIN_MARBLES) return false;
  return marbles.some(m => {
    // Only marbles in the rim band (just above the rim) count.
    if (m.position.y >= rimY) return false; // below rim = inside bowl, fine
    if (m.position.y < rimY - RIM_BAND_ABOVE) return false; // too high = still falling
    // Must be roughly over the bowl horizontally.
    if (bowlCenterX !== undefined && bowlRadius !== undefined) {
      if (Math.abs(m.position.x - bowlCenterX) > bowlRadius) return false;
    }
    const v = m.velocity;
    if (!v) return true; // backward-compat for tests with no velocity
    const speed = Math.sqrt(v.x * v.x + v.y * v.y);
    return speed < VELOCITY_THRESHOLD;
  });
};
