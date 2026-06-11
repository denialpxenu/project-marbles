import Matter from 'matter-js';
import { Dimensions } from 'react-native';

const screen = Dimensions.get('window');

export type BowlShape = 'circle' | 'square' | 'hexagon' | 'inverted';

export const createPhysicsEngine = (
  shape: BowlShape = 'circle',
  width: number = screen.width,
  height: number = screen.height,
) => {
  const engine = Matter.Engine.create();
  const world = engine.world;
  // Inverted bowl flips world gravity — marbles "fall up" into the dome.
  world.gravity.y = shape === 'inverted' ? -1.4 : 1.4;

  // Floor / ceiling depending on orientation. For inverted gravity, we need a
  // CEILING at y=0 so marbles that escape the dome don't fly off-screen forever,
  // and the standard floor at y=height also stays (marbles spawn from there).
  const floor = Matter.Bodies.rectangle(width / 2, height, width, 40, {
    isStatic: true,
    friction: 0.5,
    label: 'countertop',
    plugin: { w: width, h: 40 }
  });
  const ceiling = shape === 'inverted'
    ? Matter.Bodies.rectangle(width / 2, 0, width, 40, {
        isStatic: true,
        friction: 0.5,
        label: 'ceiling',
        plugin: { w: width, h: 40 }
      })
    : null;

  const bowlParts: Matter.Body[] = [];
  const centerX = width / 2;
  // Bowl is a half-circle opening upward. centerY is the rim line; bowl extends DOWN by `radius`.
  // Reserve ~120pt at the bottom for the boost button + safe area, so bowl bottom = centerY + radius < height - 120.
  const radius = Math.min(width * 0.38, (height - 240) * 0.4);
  // For inverted dome, mirror vertically: dome sits at TOP, rim opens DOWN.
  // centerY for inverted = rim line at bottom of dome (mirror of normal bowl placement).
  const centerY = shape === 'inverted'
    ? 120 + radius           // rim opens at y = 120+radius, dome extends UP to y = 120
    : height - 120 - radius; // rim opens at y = height-120-radius, bowl extends DOWN

  let svgPath = '';

  let actualRimY = centerY;

  if (shape === 'circle') {
    const segments = 32;
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      bowlParts.push(
        Matter.Bodies.rectangle(x, y, 40, 20, {
          isStatic: true,
          angle: angle + Math.PI / 2,
          friction: 0.02,
          restitution: 0.5,
          label: 'glass-bowl',
          plugin: { w: 40, h: 20 }
        })
      );
    }
    // A single simple arc matching the physics center-line.
    // Sweep flag 0: draws the lower semicircle in SVG (bulges down towards +Y)
    svgPath = `M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 0 0 ${centerX + radius} ${centerY}`;
  } else if (shape === 'square') {
    bowlParts.push(Matter.Bodies.rectangle(centerX, centerY + radius, radius * 2, 20, { isStatic: true, label: 'glass-bowl', plugin: { w: radius * 2, h: 20 } }));
    bowlParts.push(Matter.Bodies.rectangle(centerX - radius, centerY, 20, radius * 2, { isStatic: true, label: 'glass-bowl', plugin: { w: 20, h: radius * 2 } }));
    bowlParts.push(Matter.Bodies.rectangle(centerX + radius, centerY, 20, radius * 2, { isStatic: true, label: 'glass-bowl', plugin: { w: 20, h: radius * 2 } }));
    
    // Draw the 3 walls of the square. Left wall goes from centerY-radius down to centerY+radius, then across, then up.
    svgPath = `M ${centerX - radius} ${centerY - radius} L ${centerX - radius} ${centerY + radius} L ${centerX + radius} ${centerY + radius} L ${centerX + radius} ${centerY - radius}`;
    actualRimY = centerY - radius;
  } else if (shape === 'hexagon') {
    const hexPoints = [];
    for (let i = 0; i < 4; i++) {
      const angle = (i / 3) * Math.PI;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      hexPoints.push({x, y});
      bowlParts.push(
        Matter.Bodies.rectangle(x, y, radius, 20, {
          isStatic: true,
          angle: angle + Math.PI / 2,
          label: 'glass-bowl',
          plugin: { w: radius, h: 20 }
        })
      );
    }
    // The physics segments are placed at angle 0, PI/3, 2PI/3, PI.
    // To draw a continuous line connecting their centers from left to right:
    // PI (left) -> 2PI/3 (bottom left) -> PI/3 (bottom right) -> 0 (right)
    svgPath = `M ${hexPoints[3].x} ${hexPoints[3].y} L ${hexPoints[2].x} ${hexPoints[2].y} L ${hexPoints[1].x} ${hexPoints[1].y} L ${hexPoints[0].x} ${hexPoints[0].y}`;
  } else if (shape === 'inverted') {
    // Inverted = half-circle opening DOWNWARD (dome / cup hanging).
    // Sweep angles π..2π trace the upper semicircle (smaller Y values).
    // centerY is the rim line (bottom of dome). Marbles enter from below.
    const segments = 32;
    for (let i = 0; i <= segments; i++) {
      const angle = Math.PI + (i / segments) * Math.PI; // π..2π
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius; // sin(π..2π) ∈ [-1,0] → y ∈ [centerY-radius, centerY]
      bowlParts.push(
        Matter.Bodies.rectangle(x, y, 40, 20, {
          isStatic: true,
          angle: angle + Math.PI / 2,
          friction: 0.02,
          restitution: 0.5,
          label: 'glass-bowl',
          plugin: { w: 40, h: 20 }
        })
      );
    }
    // SVG arc for the dome: from left rim point (centerX-radius, centerY) up
    // and over to (centerX+radius, centerY). Sweep flag 1 = upper semicircle.
    svgPath = `M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 0 1 ${centerX + radius} ${centerY}`;
    actualRimY = centerY;
  }

  const allStatic = ceiling ? [floor, ceiling, ...bowlParts] : [floor, ...bowlParts];
  Matter.World.add(world, allStatic);

  return {
    engine,
    world,
    centerX,
    centerY,
    radius,
    rimY: actualRimY,
    staticBodies: [floor, ...bowlParts],
    svgPath // Export the perfectly matching visual path
  };
};

export const spawnMarble = (world: Matter.World, x: number, y: number, color: string, isBoosted: boolean = false) => {
  const size = isBoosted ? 24 : 14;
  const marble = Matter.Bodies.circle(x, y, size, {
    restitution: 0.6,
    friction: 0.05,
    density: isBoosted ? 0.008 : 0.001,
    label: 'marble',
    render: {
      fillStyle: color
    }
  });
  Matter.World.add(world, marble);
  return marble;
};
