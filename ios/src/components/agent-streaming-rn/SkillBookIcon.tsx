import React from 'react';
import Svg, { Path } from 'react-native-svg';

export interface SkillBookIconProps {
  size?: number;
  color?: string;
  solid?: boolean;
  strokeWidth?: number;
}

/** Soft, chunky, rounded-stroke open-book icon (2.2px) matching iOS navbar geometry */
export const SkillBookIcon: React.FC<SkillBookIconProps> = React.memo(
  ({ size = 18, color = '#7A7A7E', solid = false, strokeWidth = 2.2 }) => {
    if (solid) {
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
          <Path d="M11.15 6.35C9.25 4.95 6.65 4.35 3.9 4.65A2.4 2.4 0 0 0 1.8 7.05v10.1a2.4 2.4 0 0 0 2.6 2.4c2.45-.25 4.75.3 6.75 1.65V6.35Z" />
          <Path d="M12.85 6.35C14.75 4.95 17.35 4.35 20.1 4.65a2.4 2.4 0 0 1 2.1 2.4v10.1a2.4 2.4 0 0 1-2.6 2.4c-2.45-.25-4.75.3-6.75 1.65V6.35Z" />
        </Svg>
      );
    }

    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 6.8c-1.8-1.45-4.4-2.1-7.2-1.8a1.8 1.8 0 0 0-1.6 1.8v10.2a1.8 1.8 0 0 0 1.95 1.8c2.5-.25 4.85.35 6.85 1.7 2-1.35 4.35-1.95 6.85-1.7a1.8 1.8 0 0 0 1.95-1.8V6.8a1.8 1.8 0 0 0-1.6-1.8c-2.8-.3-5.4.35-7.2 1.8Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M12 6.8v13.7"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
);

SkillBookIcon.displayName = 'SkillBookIcon';
