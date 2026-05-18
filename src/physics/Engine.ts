import Matter from 'matter-js';
import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export const createPhysicsEngine = () => {
  const engine = Matter.Engine.create();
  const world = engine.world;
  world.gravity.y = 1.2; // Slightly higher gravity for "Onyx" feel

  // Floor (Kitchen Counter)
  const floor = Matter.Bodies.rectangle(width / 2, height - 20, width, 40, {
    isStatic: true,
    friction: 0.5,
    label: 'countertop'
  });

  // Bowl Segments (Semi-circle)
  const bowlParts = [];
  const segments = 32;
  const radius = width * 0.4;
  const centerX = width / 2;
  const centerY = height * 0.6;

  for (let i = 0; i <= segments; i++) {
    const angle = Math.PI + (i / segments) * Math.PI;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    
    bowlParts.push(
      Matter.Bodies.rectangle(x, y, 30, 10, {
        isStatic: true,
        angle: angle + Math.PI / 2,
        friction: 0.05,
        restitution: 0.4,
        label: 'glass-bowl'
      })
    );
  }

  Matter.World.add(world, [floor, ...bowlParts]);

  return { engine, world, centerX, centerY, radius };
};

export const spawnMarble = (world: Matter.World, x: number, y: number, isBoosted: boolean = false) => {
  const size = isBoosted ? 25 : 15;
  const marble = Matter.Bodies.circle(x, y, size, {
    restitution: 0.5,
    friction: 0.1,
    density: isBoosted ? 0.005 : 0.001, // Boosted marbles are heavier
    label: 'marble',
    render: {
      fillStyle: isBoosted ? '#F59E0B' : '#6366F1' // Amber for boost, Indigo for standard
    }
  });
  Matter.World.add(world, marble);
  return marble;
};
