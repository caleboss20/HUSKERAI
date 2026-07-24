import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { colors } from '../theme/colors';

type HuskScanOverlayProps = {
  width: number;
  height: number;
  active: boolean;
};

/**
 * Plant-AI style overlay: corner brackets, green scan beam, sparkles,
 * and a steady-camera hint — shown while a husk is in the scan frame.
 */
export function HuskScanOverlay({ width, height, active }: HuskScanOverlayProps) {
  const beamY = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0.55)).current;
  const sparkle = useRef(new Animated.Value(0)).current;

  const travel = Math.max(0, height - verticalScale(40));
  const corner = Math.max(moderateScale(26), Math.min(width, height) * 0.1);
  const thick = Math.max(3, Math.min(width, height) * 0.012);

  const dots = useMemo(
    () =>
      [
        { top: height * 0.18, left: width * 0.22, s: 3 },
        { top: height * 0.22, left: width * 0.72, s: 2.5 },
        { top: height * 0.48, left: width * 0.16, s: 2 },
        { top: height * 0.52, left: width * 0.78, s: 3 },
        { top: height * 0.7, left: width * 0.28, s: 2.5 },
        { top: height * 0.74, left: width * 0.68, s: 2 },
        { top: height * 0.36, left: width * 0.5, s: 2 },
        { top: height * 0.62, left: width * 0.48, s: 3 },
      ] as const,
    [width, height],
  );

  useEffect(() => {
    if (!active) {
      beamY.stopAnimation();
      pulse.stopAnimation();
      sparkle.stopAnimation();
      beamY.setValue(0);
      return;
    }

    const beamLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(beamY, {
          toValue: travel,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(beamY, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const sparkleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkle, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(sparkle, {
          toValue: 0.25,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );

    beamLoop.start();
    pulseLoop.start();
    sparkleLoop.start();

    return () => {
      beamLoop.stop();
      pulseLoop.stop();
      sparkleLoop.stop();
    };
  }, [active, beamY, pulse, sparkle, travel]);

  if (!active) return null;

  return (
    <View style={[styles.wrap, { width, height }]} pointerEvents="none">
      {/* Corner brackets */}
      <View
        style={[
          styles.corner,
          styles.tl,
          {
            width: corner,
            height: corner,
            borderTopWidth: thick,
            borderLeftWidth: thick,
          },
        ]}
      />
      <View
        style={[
          styles.corner,
          styles.tr,
          {
            width: corner,
            height: corner,
            borderTopWidth: thick,
            borderRightWidth: thick,
          },
        ]}
      />
      <View
        style={[
          styles.corner,
          styles.bl,
          {
            width: corner,
            height: corner,
            borderBottomWidth: thick,
            borderLeftWidth: thick,
          },
        ]}
      />
      <View
        style={[
          styles.corner,
          styles.br,
          {
            width: corner,
            height: corner,
            borderBottomWidth: thick,
            borderRightWidth: thick,
          },
        ]}
      />

      {/* Sparkles */}
      {dots.map((d, i) => (
        <Animated.View
          key={i}
          style={[
            styles.dot,
            {
              top: d.top,
              left: d.left,
              width: d.s,
              height: d.s,
              borderRadius: d.s,
              opacity: sparkle,
            },
          ]}
        />
      ))}

      {/* Green scanning beam */}
      <Animated.View
        style={[
          styles.beamWrap,
          {
            width: width - scale(28),
            opacity: pulse,
            transform: [{ translateY: beamY }],
          },
        ]}
      >
        <LinearGradient
          colors={[
            'transparent',
            'rgba(46,204,113,0.2)',
            'rgba(183,227,59,1)',
            'rgba(46,204,113,0.2)',
            'transparent',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.beamLine}
        />
        <LinearGradient
          colors={['rgba(46,204,113,0)', 'rgba(183,227,59,0.35)', 'rgba(46,204,113,0)']}
          style={styles.beamGlow}
        />
      </Animated.View>

      {/* Steady camera hint */}
      <View style={styles.hintPill}>
        <Ionicons name="camera-outline" size={14} color="#FFFFFF" />
        <Text style={styles.hintText}>Don't shake camera!</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    borderColor: '#FFFFFF',
  },
  tl: {
    top: 0,
    left: 0,
    borderTopLeftRadius: 8,
  },
  tr: {
    top: 0,
    right: 0,
    borderTopRightRadius: 8,
  },
  bl: {
    bottom: 0,
    left: 0,
    borderBottomLeftRadius: 8,
  },
  br: {
    bottom: 0,
    right: 0,
    borderBottomRightRadius: 8,
  },
  dot: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    shadowColor: colors.cta,
    shadowOpacity: 0.9,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  beamWrap: {
    position: 'absolute',
    top: verticalScale(8),
    alignSelf: 'center',
    height: verticalScale(36),
    justifyContent: 'center',
  },
  beamLine: {
    height: 2.5,
    width: '100%',
    borderRadius: 2,
    shadowColor: '#B7E33B',
    shadowOpacity: 1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  beamGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: verticalScale(32),
  },
  hintPill: {
    position: 'absolute',
    bottom: verticalScale(18),
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(7),
    borderRadius: moderateScale(999),
  },
  hintText: {
    color: '#FFFFFF',
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
});
