import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface StarburstProps {
  size?: number;
  color?: string;
}

const RAY_SPECS: Array<{ angleDeg: number; outerR: number; outerHalfW: number }> = [
  { angleDeg: -95, outerR: 21.8, outerHalfW: 2.2 },
  { angleDeg: -67, outerR: 19.6, outerHalfW: 2.4 },
  { angleDeg: -38, outerR: 22.0, outerHalfW: 2.15 },
  { angleDeg: -10, outerR: 19.8, outerHalfW: 2.35 },
  { angleDeg: 15, outerR: 21.5, outerHalfW: 2.2 },
  { angleDeg: 44, outerR: 19.4, outerHalfW: 2.45 },
  { angleDeg: 76, outerR: 21.8, outerHalfW: 2.2 },
  { angleDeg: 105, outerR: 19.8, outerHalfW: 2.4 },
  { angleDeg: 135, outerR: 22.0, outerHalfW: 2.15 },
  { angleDeg: 166, outerR: 19.5, outerHalfW: 2.4 },
  { angleDeg: 195, outerR: 21.4, outerHalfW: 2.2 },
  { angleDeg: 228, outerR: 20.0, outerHalfW: 2.3 },
];

function buildRayPath(angleDeg: number, outerR: number, outerHalfW: number): string {
  const cx = 24;
  const cy = 24;
  const innerR = 3.2;
  const innerHalfW = 1.5;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const px = -sin;
  const py = cos;

  const tipR = outerR - outerHalfW;
  const ix1 = (cx + innerR * cos - innerHalfW * px).toFixed(2);
  const iy1 = (cy + innerR * sin - innerHalfW * py).toFixed(2);
  const ix2 = (cx + innerR * cos + innerHalfW * px).toFixed(2);
  const iy2 = (cy + innerR * sin + innerHalfW * py).toFixed(2);
  const ox1 = (cx + tipR * cos - outerHalfW * px).toFixed(2);
  const oy1 = (cy + tipR * sin - outerHalfW * py).toFixed(2);
  const ox2 = (cx + tipR * cos + outerHalfW * px).toFixed(2);
  const oy2 = (cy + tipR * sin + outerHalfW * py).toFixed(2);
  const capX = (cx + (outerR + 0.5) * cos).toFixed(2);
  const capY = (cy + (outerR + 0.5) * sin).toFixed(2);

  return `M ${ix1} ${iy1} L ${ox1} ${oy1} Q ${capX} ${capY} ${ox2} ${oy2} L ${ix2} ${iy2} Z`;
}

const STARBURST_PATHS = RAY_SPECS.map((spec) =>
  buildRayPath(spec.angleDeg, spec.outerR, spec.outerHalfW)
);

/** Organic twelve-ray tapered terracotta starburst used as the empty-chat logo mark. */
export function Starburst({ size = 38, color = '#C77D63' }: StarburstProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={24} cy={24} r={4.6} fill={color} />
      {STARBURST_PATHS.map((d, i) => (
        <Path key={i} d={d} fill={color} />
      ))}
    </Svg>
  );
}
