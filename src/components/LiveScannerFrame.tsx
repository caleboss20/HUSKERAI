import { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  View,
} from 'react-native';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { colors } from '../theme/colors';

const { width: SCREEN_W } = Dimensions.get('window');

type LiveScannerFrameProps = {
  size: number;
  scanning?: boolean;
};

export function LiveScannerFrame({
  size,
  scanning = true,
}: LiveScannerFrameProps) {
  const beamY = useRef(new Animated.Value(0)).current;
  const corner = Math.max(moderateScale(28), size * 0.1);
  const thick = Math.max(3, size * 0.012);

  useEffect(() => {
    if (!scanning) {
      beamY.stopAnimation();
      beamY.setValue(0);
      return;
    }

    const travel = size - verticalScale(56);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beamY, {
          toValue: travel,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(beamY, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [beamY, scanning, size]);

  return (
    <View style={[styles.frame, { width: size, height: size }]}>
      <View
        style={[
          styles.corner,
          styles.tl,
          { width: corner, height: corner, borderTopWidth: thick, borderLeftWidth: thick },
        ]}
      />
      <View
        style={[
          styles.corner,
          styles.tr,
          { width: corner, height: corner, borderTopWidth: thick, borderRightWidth: thick },
        ]}
      />
      <View
        style={[
          styles.corner,
          styles.bl,
          { width: corner, height: corner, borderBottomWidth: thick, borderLeftWidth: thick },
        ]}
      />
      <View
        style={[
          styles.corner,
          styles.br,
          { width: corner, height: corner, borderBottomWidth: thick, borderRightWidth: thick },
        ]}
      />

      {scanning ? (
        <Animated.View
          style={[
            styles.beam,
            {
              width: size - scale(36),
              transform: [{ translateY: beamY }],
            },
          ]}
        />
      ) : null}
    </View>
  );
}

export function getScannerSize() {
  return Math.min(SCREEN_W - scale(48), scale(320));
}

const styles = StyleSheet.create({
  frame: {
    alignSelf: 'center',
    justifyContent: 'flex-start',
    alignItems: 'center',
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    borderColor: colors.white,
  },
  tl: {
    top: 0,
    left: 0,
    borderTopLeftRadius: 6,
  },
  tr: {
    top: 0,
    right: 0,
    borderTopRightRadius: 6,
  },
  bl: {
    bottom: 0,
    left: 0,
    borderBottomLeftRadius: 6,
  },
  br: {
    bottom: 0,
    right: 0,
    borderBottomRightRadius: 6,
  },
  beam: {
    height: verticalScale(48),
    marginTop: verticalScale(12),
    borderRadius: moderateScale(10),
    backgroundColor: 'rgba(255,255,255,0.28)',
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: 'rgba(183,227,59,0.85)',
  },
});
