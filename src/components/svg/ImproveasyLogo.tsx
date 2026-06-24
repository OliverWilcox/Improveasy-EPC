import React from 'react';
import Svg, { G, Path, Defs, ClipPath } from 'react-native-svg';

export function ImproveasyLogo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 479 479" fill="none">
      <Defs>
        <ClipPath id="improveasy_clip">
          <Path d="M0 150C0 67.1573 67.1573 0 150 0H479V329C479 411.843 411.843 479 329 479H0V150Z" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#improveasy_clip)">
        <Path
          d="M0 150C0 67.1573 67.1573 0 150 0H479V329C479 411.843 411.843 479 329 479H0V150Z"
          fill="#C5F000"
        />
        <Path
          d="M224.003 307.225L96.4931 476.321C87.8499 487.783 102.977 501.998 113.88 492.66L134.5 475L419.275 223.809C427.676 216.398 422.24 202.537 411.04 202.814L266.035 206.394C256.051 206.641 250.152 195.296 256.089 187.265L391.812 3.66014C399.711 -7.02537 386.962 -20.7223 375.738 -13.6088L359.856 -3.54226C359.286 -3.1814 358.748 -2.77319 358.247 -2.32199L59.2154 267.085C51.0468 274.444 56.2528 288 67.2475 288H214.422C224.325 288 229.965 299.318 224.003 307.225Z"
          fill="#0D1F3C"
        />
      </G>
    </Svg>
  );
}
