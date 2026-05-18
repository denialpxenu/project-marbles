import Matter from 'matter-js';
import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export type BowlShape = 'circle' | 'square' | 'hexagon' | 'irregular';

export const createPhysicsEngine = (width: number, height: number, shape: BowlShape = 'circle') => {
  const engine = Matter.Engine.create();
  const world = engine.world;
  world.gravity.y = 1.4;

  const floor = Matter.Bodies.rectangle(width / 2, height, width, 40, {
    isStatic: true,
    friction: 0.5,
    label: 'countertop',
    render: { fillStyle: '#334155' } // Store color in body for rendering
  });

  const bowlParts = [];
  const centerX = width / 2;
  const centerY = height * 0.6;
  const radius = width * 0.42;

  if (shape === 'circle') {
    const segments = 32;
    for (let i = 0; i <= segments; i++) {
      const angle = Math.PI + (i / segments) * Math.PI;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      bowlParts.push(
        Matter.Bodies.rectangle(x, y, 40, 20, {
          isStatic: true,
          angle: angle + Math.PI / 2,
          friction: 0.02,
          restitution: 0.5,
          label: 'glass-bowl'
        })
      );
    }
  } else if (shape === 'square') {
    // Bottom
    bowlParts.push(Matter.Bodies.rectangle(centerX, centerY + radius, radius * 2, 20, { isStatic: true, label: 'glass-bowl' }));
    // Left
    bowlParts.push(Matter.Bodies.rectangle(centerX - radius, centerY, 20, radius * 2, { isStatic: true, label: 'glass-bowl' }));
    // Right
    bowlParts.push(Matter.Bodies.rectangle(centerX + radius, centerY, 20, radius * 2, { isStatic: true, label: 'glass-bowl' }));
  } else if (shape === 'hexagon') {
    const segments = 6;
    for (let i = 0; i < 4; i++) { 
      const angle = Math.PI + (i / 3) * Math.PI;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      bowlParts.push(
        Matter.Bodies.rectangle(x, y, radius, 20, {
          isStatic: true,
          angle: angle + Math.PI / 2,
          label: 'glass-bowl'
        })
      );
    }
  }

  Matter.World.add(world, [floor, ...bowlParts]);

  return { engine, world, centerX, centerY, radius, rimY: centerY - radius * 0.8, staticBodies: [floor, ...bowlParts] };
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
