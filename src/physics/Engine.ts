import Matter from 'matter-js';
import { Dimensions } from 'react-native';

const screen = Dimensions.get('window');

export type BowlShape = 'circle' | 'square' | 'hexagon' | 'irregular';

export const createPhysicsEngine = (
  shape: BowlShape = 'circle',
  width: number = screen.width,
  height: number = screen.height,
) => {
  const engine = Matter.Engine.create();
  const world = engine.world;
  world.gravity.y = 1.4;

  const floor = Matter.Bodies.rectangle(width / 2, height, width, 40, {
    isStatic: true,
    friction: 0.5,
    label: 'countertop',
    plugin: { w: width, h: 40 }
  });

  const bowlParts: Matter.Body[] = [];
  const centerX = width / 2;
  // Bowl is a half-circle opening upward. centerY is the rim line; bowl extends DOWN by `radius`.
  // Reserve ~120pt at the bottom for the boost button + safe area, so bowl bottom = centerY + radius < height - 120.
  const radius = Math.min(width * 0.38, (height - 240) * 0.4);
  const centerY = height - 120 - radius;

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
  } else if (shape === 'square') {
    bowlParts.push(Matter.Bodies.rectangle(centerX, centerY + radius, radius * 2, 20, { isStatic: true, label: 'glass-bowl', plugin: { w: radius * 2, h: 20 } }));
    bowlParts.push(Matter.Bodies.rectangle(centerX - radius, centerY, 20, radius * 2, { isStatic: true, label: 'glass-bowl', plugin: { w: 20, h: radius * 2 } }));
    bowlParts.push(Matter.Bodies.rectangle(centerX + radius, centerY, 20, radius * 2, { isStatic: true, label: 'glass-bowl', plugin: { w: 20, h: radius * 2 } }));
  } else if (shape === 'hexagon') {
    for (let i = 0; i < 4; i++) {
      const angle = (i / 3) * Math.PI;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      bowlParts.push(
        Matter.Bodies.rectangle(x, y, radius, 20, {
          isStatic: true,
          angle: angle + Math.PI / 2,
          label: 'glass-bowl',
          plugin: { w: radius, h: 20 }
        })
      );
    }
  }

  Matter.World.add(world, [floor, ...bowlParts]);

  // Describe the continuous arc so the render layer can draw it smoothly.
  // Bowl opens upward: visual arc spans [0, π] from left rim → bottom → right rim.
  const topRimX = centerX - radius;   // left edge
  const botY = centerY + radius;      // bottommost point
  const botRimX = centerX + radius;   // right edge
  const depth = radius - 15;          // visual depth of the glass pool
  const rimDepth = 4;                   // how deep the fill goes below the rim line

  return {
    engine,
    world,
    centerX,
    centerY,
    radius,
    rimY: centerY - 10,
    staticBodies: [floor, ...bowlParts],
    bowlArcInfo: { topRimX, botY, botRimX, depth, rimDepth, centerY }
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
