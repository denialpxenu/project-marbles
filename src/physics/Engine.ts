import Matter from 'matter-js';
import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export const createPhysicsEngine = () => {
  const engine = Matter.Engine.create();
  const world = engine.world;
  world.gravity.y = 1.4;

  const floor = Matter.Bodies.rectangle(width / 2, height, width, 40, {
    isStatic: true,
    friction: 0.5,
    label: 'countertop'
  });

  const bowlParts = [];
  const segments = 32;
  const radius = width * 0.42;
  const centerX = width / 2;
  const centerY = height * 0.6;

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

  Matter.World.add(world, [floor, ...bowlParts]);

  return { engine, world, centerX, centerY, radius };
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
