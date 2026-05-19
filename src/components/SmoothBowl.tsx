import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Svg, Path } from 'react-native-svg';

interface SmoothBowlProps {
  centerX: number;
  centerY: number;
  radius: number;
  rimY: number;
  depth: number;
  bowlFill: string;
  bowlStroke: string;
}

/**
 * Renders a smooth SVG bowl arc that matches the bowl geometry
 * used by the physics engine. The segments still exist in the engine
 * for collision but this visual layer draws a continuous curve.
 */
export default function SmoothBowl({
  centerX,
  centerY,
  radius,
  rimY,
  depth,
  bowlFill,
  bowlStroke
}: SmoothBowlProps) {
  // The arc starts at left rim, goes through bottom arc, ends at right rim
  // SVG arc: M startX startY A rx ry rotation largeArcFlag sweepFlag endX endY
  const startPt = centerX - radius;  // left rim
  const startPtY = rimY;
  const endPt = centerX + radius;    // right rim
  const endPtY = rimY;
  
  // Path: arc from left → bottom → right, then fill to create the pool
  const d = [
    `M ${startPt} ${startPtY}`,           // Move to left rim
    `A ${radius} ${radius} 0 0 1 ${endPt} ${endPtY}`,  // Arc (lower semicircle)
    `L ${endPt} ${endPtY + depth} Q ${centerX} ${centerY + radius + 30} ${startPt} ${startPtY + depth}`,  // Pool fill
    `Z`,  // Close path
  ].join(' ');

  // Inner highlight — a thinner, more transparent arc offset outward
  const insetRad = radius - 8;
  const insetD = [
    `M ${centerX - insetRad} ${startPtY}`,
    `A ${insetRad} ${insetRad} 0 0 1 ${centerX + insetRad} ${startPtY}`,
  ].join(' ');

  return (
    <View pointerEvents="none" style={{ position: 'absolute', zIndex: 6 }}>
      <Svg width={radius * 2 + 80} height={depth + 80} style={{ position: 'absolute', left: centerX - radius - 40, top: rimY - 20 }}>
        {/* Smooth glass bowl outline */}
        <Path
          d={d}
          fill={bowlFill}
          stroke={bowlStroke}
          strokeWidth={2.5}
        />
        {/* Inner highlight (top edge glow) */}
        <Path
          d={insetD}
          fill="none"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth={1}
        />
      </Svg>
    </View>
  );
}
