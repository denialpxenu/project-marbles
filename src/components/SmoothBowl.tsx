import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Svg, Path } from 'react-native-svg';

interface SmoothBowlProps {
  centerX: number;
  centerY: number;
  radius: number;
  bowlStroke: string;
  svgPath: string;
  vfxEnabled?: boolean;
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
  bowlStroke,
  svgPath,
  vfxEnabled = true
}: SmoothBowlProps) {
  // Compute path bounds to define the viewBox
  const startX = centerX - radius;
  const startY = centerY - radius; // Needed for shapes like square that extend up to centerY-radius
  const endX = centerX + radius;
  const endY = centerY + radius;
  
  // SVG coordinate space: viewBox must encompass the path
  const margin = 40;
  const viewBoxMinX = startX - margin;
  const viewBoxMinY = startY - margin;
  const viewBoxWidth = (endX + margin) - viewBoxMinX;
  const viewBoxHeight = (endY + margin) - viewBoxMinY;
  const viewBox = `${viewBoxMinX} ${viewBoxMinY} ${viewBoxWidth} ${viewBoxHeight}`;
  
  return (
    <View pointerEvents="none" style={{ position: 'absolute', zIndex: 6, left: viewBoxMinX, top: viewBoxMinY }}>
      <Svg width={viewBoxWidth} height={viewBoxHeight} viewBox={viewBox}>
        {/* Outer thick frosted glass (covers physics bodies) — only when VFX is on */}
        {vfxEnabled && (
          <Path
            d={svgPath}
            fill="none"
            stroke="rgba(103, 232, 249, 0.15)"
            strokeWidth={24}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {/* Core glass edge — always rendered so the bowl is visible */}
        <Path
          d={svgPath}
          fill="none"
          stroke={vfxEnabled ? "rgba(103, 232, 249, 0.4)" : "rgba(103, 232, 249, 0.7)"}
          strokeWidth={vfxEnabled ? 12 : 4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Inner bright highlight — only when VFX is on */}
        {vfxEnabled && (
          <Path
            d={svgPath}
            fill="none"
            stroke="rgba(255, 255, 255, 0.8)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </Svg>
    </View>
  );
}
