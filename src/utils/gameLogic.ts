export type Marble = {
  position: { x: number; y: number };
  velocity?: { x: number; y: number };
  circleRadius?: number;
};

type BowlShape = 'circle' | 'square' | 'hexagon';

const SHAPE_RULES: Record<BowlShape, {
  innerOpeningFactor: number;
  rimBelowAllowance: number;
  rimAboveAllowance: number;
  maxVerticalSpeed: number;
  maxTotalSpeed: number;
  requiredAtRim: number;
  allowEdgeSpill: boolean;
}> = {
  circle: {
    innerOpeningFactor: 1,
    rimBelowAllowance: 10,
    rimAboveAllowance: 80,
    maxVerticalSpeed: 1.2,
    maxTotalSpeed: 1.6,
    requiredAtRim: 3,
    allowEdgeSpill: false,
  },
  square: {
    innerOpeningFactor: 1,
    rimBelowAllowance: 12,
    rimAboveAllowance: 90,
    maxVerticalSpeed: 1.8,
    maxTotalSpeed: 2.8,
    requiredAtRim: 2,
    allowEdgeSpill: true,
  },
  hexagon: {
    innerOpeningFactor: 0.88,
    rimBelowAllowance: 12,
    rimAboveAllowance: 85,
    maxVerticalSpeed: 1.5,
    maxTotalSpeed: 2.0,
    requiredAtRim: 2,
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
 * - need at least 5 marbles in play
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
  const MIN_MARBLES = 5;
  if (marbles.length < MIN_MARBLES) return false;

  const rules = getShapeRules(shape);
  let piledAtRim = 0;
  let edgeSpill = 0;

  for (const m of marbles) {
    const radius = m.circleRadius ?? 14;
    const dx = bowlCenterX !== undefined ? Math.abs(m.position.x - bowlCenterX) : 0;
    const topY = m.position.y - radius;
    const vy = m.velocity?.y ?? 0;
    const vx = m.velocity?.x ?? 0;
    const speed = Math.sqrt(vx * vx + vy * vy);

    // 1) Stick to rim window per shape
    if (topY > rimY + rules.rimBelowAllowance) continue;
    if (topY < rimY - rules.rimAboveAllowance) continue;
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