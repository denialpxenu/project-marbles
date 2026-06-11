export type Marble = {
  position: { x: number; y: number };
  velocity?: { x: number; y: number };
  circleRadius?: number;
};

/**
 * Count marbles inside the bowl. Pure function — does not mutate bodies.
 *
 * Geometry: bowl is a circle of `radius` centered at (centerX, centerY).
 * We count any marble whose CENTER lies within (radius - INNER_MARGIN) of
 * the bowl center.
 *
 * Why full-circle and not lower-half:
 *   The original impl had `if (m.position.y < centerY) continue` which
 *   excluded the entire top half of the bowl. Marbles stacked above the
 *   bowl's geometric center (which is normal — bowls fill from the bottom
 *   up, and a typical pile of 5+ marbles already extends above center)
 *   were invisible to the counter. User-reported in build #20.
 *
 * Why the small INNER_MARGIN:
 *   Without it, marbles vibrating slightly against the wall (a known
 *   matter.js artifact at the rim where the static bowl segments meet
 *   the dynamic marble bodies) cross the `radius` threshold on every
 *   physics tick, flickering the count up and down. The margin gives
 *   the boundary a stable inset where wall-contact jitter stays inside.
 *   8px ≈ 0.5 marble-radius, plenty to mask the jitter, small enough
 *   not to under-count marbles that are genuinely settled at the rim.
 */
const INNER_MARGIN = 8;

export const countInBowl = (
  marbles: { position: { x: number; y: number }; circleRadius?: number }[],
  centerX: number,
  centerY: number,
  radius: number,
): number => {
  const effective = radius - INNER_MARGIN;
  const r2 = effective * effective;
  let count = 0;
  for (const m of marbles) {
    const dx = m.position.x - centerX;
    const dy = m.position.y - centerY;
    if (dx * dx + dy * dy <= r2) count++;
  }
  return count;
};

export type BowlShape = 'circle' | 'square' | 'hexagon' | 'inverted';

const SHAPE_RULES: Record<BowlShape, {
  innerOpeningFactor: number;
  rimBelowAllowance: number;
  rimAboveAllowance: number;
  maxVerticalSpeed: number;
  maxTotalSpeed: number;
  minMarbles: number;
  requiredAtRim: number;
  allowEdgeSpill: boolean;
}> = {
  circle: {
    innerOpeningFactor: 1,
    rimBelowAllowance: 10,
    rimAboveAllowance: 80,
    maxVerticalSpeed: 1.2,
    maxTotalSpeed: 1.6,
    minMarbles: 8,
    requiredAtRim: 3,
    allowEdgeSpill: false,
  },
  square: {
    innerOpeningFactor: 1,
    rimBelowAllowance: 12,
    rimAboveAllowance: 90,
    maxVerticalSpeed: 1.8,
    maxTotalSpeed: 2.8,
    minMarbles: 5,
    requiredAtRim: 2,
    allowEdgeSpill: true,
  },
  hexagon: {
    innerOpeningFactor: 0.88,
    rimBelowAllowance: 12,
    rimAboveAllowance: 85,
    maxVerticalSpeed: 1.5,
    maxTotalSpeed: 2.0,
    minMarbles: 5,
    requiredAtRim: 2,
    allowEdgeSpill: false,
  },
  // Inverted = dome (half-circle opening downward) under reversed gravity.
  // Y-axis is mirrored relative to a normal circle: rim is at the BOTTOM of the bowl,
  // marbles "fall up" into the dome, and overflow = settled marbles back at the rim opening.
  inverted: {
    innerOpeningFactor: 1,
    rimBelowAllowance: 80, // mirrored: above-allowance for normal becomes below-allowance for inverted
    rimAboveAllowance: 10,
    maxVerticalSpeed: 1.2,
    maxTotalSpeed: 1.6,
    minMarbles: 8,
    requiredAtRim: 3,
    allowEdgeSpill: false,
  },
};

export const calculateBonusPoints = (guess: number | null, actual: number): number => {
  if (guess === null) return 0;
  const diff = Math.abs(guess - actual);
  if (diff === 0) return 1000;
  if (diff <= 3) return 500;
  if (diff <= 10) return 100;
  return 0;
};

const getShapeRules = (shape?: BowlShape) => SHAPE_RULES[shape ?? 'circle'];

/**
 * Deterministic overflow rule:
 * - need enough marbles in play for the current shape
 * - only consider marbles whose TOP edge has reached the rim zone
 * - require those marbles to be horizontally inside the active bowl opening
 * - require them to be settled enough for the current shape
 * - circle needs a more obvious cap (3 marbles); square/hex need 2
 * - square can also overflow via a rim spill: 1 settled marble in the opening + 1 settled marble just outside a wall
 */
export const isOverflowing = (
  marbles: Marble[],
  rimY: number,
  bowlCenterX?: number,
  bowlRadius?: number,
  shape?: BowlShape,
): boolean => {
  // New, deterministic, shape-aware overflow tester
  const rules = getShapeRules(shape);
  if (marbles.length < rules.minMarbles) return false;
  let piledAtRim = 0;
  let edgeSpill = 0;

  for (const m of marbles) {
    const radius = m.circleRadius ?? 14;
    const dx = bowlCenterX !== undefined ? Math.abs(m.position.x - bowlCenterX) : 0;
    // For inverted bowls, rim is at the bottom of the dome: track BOTTOM edge of marble.
    // For normal bowls, track TOP edge of marble (existing behaviour).
    const probeY = shape === 'inverted'
      ? m.position.y + radius   // bottom edge — closest to inverted rim opening
      : m.position.y - radius;  // top edge — closest to normal rim opening
    const vy = m.velocity?.y ?? 0;
    const vx = m.velocity?.x ?? 0;
    const speed = Math.sqrt(vx * vx + vy * vy);

    // 1) Stick to rim window per shape
    if (probeY > rimY + rules.rimBelowAllowance) continue;
    if (probeY < rimY - rules.rimAboveAllowance) continue;
    if (Math.abs(vy) > rules.maxVerticalSpeed) continue;
    if (speed > rules.maxTotalSpeed) continue;

    // 2) Horizontal constraint: must be within opening (or spill if allowed)
    if (bowlCenterX !== undefined && bowlRadius !== undefined) {
      const openingDx = bowlRadius * rules.innerOpeningFactor + radius * 0.25;
      if (dx <= openingDx) {
        piledAtRim++;
        continue;
      }
      if (rules.allowEdgeSpill) {
        const spillDx = bowlRadius + radius * 1.1;
        if (dx <= spillDx) {
          edgeSpill++;
        }
      }
    } else {
      // No bowl boundaries defined; count as rim value
      piledAtRim++;
    }
  }

  // 3) Overflow triggers when either enough marbles are piled at rim OR a spill condition exists
  if (edgeSpill >= 1 && rules.allowEdgeSpill) return true;
  return piledAtRim >= rules.requiredAtRim;
};