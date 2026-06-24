import React from 'react';
import Svg, { Path } from 'react-native-svg';

export function CheckmarkIcon({ size = 16, color = '#0D1F3C' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" fill="none">
      <Path
        d="M416 128 192 384l-96-96"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={32}
      />
    </Svg>
  );
}
