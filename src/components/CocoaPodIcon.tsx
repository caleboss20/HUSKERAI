import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme/colors';

type CocoaPodIconProps = {
  size?: number;
  color?: string;
};

/** White cocoa-pod SVG mark for the splash wordmark. */
export function CocoaPodIcon({
  size = 52,
  color = colors.white,
}: CocoaPodIconProps) {
  const height = Math.round(size * 1.22);

  return (
    <Svg width={size} height={height} viewBox="0 0 64 78" fill="none">
      {/* Stem */}
      <Path
        d="M31.2 1.8c.2-.9 1.4-.9 1.6 0 .6 2.4.3 5.2-.4 7.6-.2.7-1.2.9-1.7.3C29.7 8.2 29.5 5 31.2 1.8Z"
        fill={color}
      />
      {/* Pod body — classic cacao silhouette */}
      <Path
        d="M32 11.5
           C20.5 12.2 11.5 22.5 10.2 35.5
           C8.8 49.8 15.5 64.2 26.8 71.2
           C29.2 72.7 30.8 74.8 32 77
           C33.2 74.8 34.8 72.7 37.2 71.2
           C48.5 64.2 55.2 49.8 53.8 35.5
           C52.5 22.5 43.5 12.2 32 11.5Z"
        fill={color}
      />
      {/* Segment ridges (cut through with splash green) */}
      <Path
        d="M32 15.5C29.6 30 29.6 52 32 71"
        stroke={colors.splash}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <Path
        d="M22.5 19C19.8 33 20.2 53 24.5 68"
        stroke={colors.splash}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <Path
        d="M41.5 19C44.2 33 43.8 53 39.5 68"
        stroke={colors.splash}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <Path
        d="M15.2 30C13.4 41 14.2 53 17.8 63"
        stroke={colors.splash}
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity={0.9}
      />
      <Path
        d="M48.8 30C50.6 41 49.8 53 46.2 63"
        stroke={colors.splash}
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity={0.9}
      />
    </Svg>
  );
}
