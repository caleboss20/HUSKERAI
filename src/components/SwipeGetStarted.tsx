import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { colors } from '../theme/colors';
import { primaryCta } from './PrimaryCtaButton';

const THUMB_SIZE = moderateScale(42);
const TRACK_PADDING = scale(8);
const COMPLETE_THRESHOLD = 0.78;

type SwipeGetStartedProps = {
  onComplete: () => void;
};

export function SwipeGetStarted({ onComplete }: SwipeGetStartedProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const completedRef = useRef(false);
  const translateX = useRef(new Animated.Value(0)).current;
  const startOffset = useRef(0);

  const maxTravel = useMemo(() => {
    if (trackWidth <= 0) return 0;
    return Math.max(0, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);
  }, [trackWidth]);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  const snapBack = useCallback(() => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: false,
      bounciness: 6,
    }).start();
  }, [translateX]);

  const completeSwipe = useCallback(() => {
    Animated.spring(translateX, {
      toValue: maxTravel,
      useNativeDriver: false,
      bounciness: 0,
    }).start(({ finished }) => {
      if (finished) finish();
    });
  }, [finish, maxTravel, translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 4 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => {
          translateX.stopAnimation((value) => {
            startOffset.current = value;
          });
        },
        onPanResponderMove: (_, gesture) => {
          const next = Math.min(
            Math.max(0, startOffset.current + gesture.dx),
            maxTravel,
          );
          translateX.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          const current = Math.min(
            Math.max(0, startOffset.current + gesture.dx),
            maxTravel,
          );
          const progress = maxTravel > 0 ? current / maxTravel : 0;
          if (progress >= COMPLETE_THRESHOLD) {
            completeSwipe();
          } else {
            snapBack();
          }
        },
        onPanResponderTerminate: () => {
          snapBack();
        },
      }),
    [completeSwipe, maxTravel, snapBack, translateX],
  );

  const onTrackLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  };

  const fillWidth = Animated.add(translateX, THUMB_SIZE);
  const labelOpacity = translateX.interpolate({
    inputRange: [0, maxTravel * 0.55 || 1, maxTravel || 1],
    outputRange: [1, 0.35, 0],
    extrapolate: 'clamp',
  });
  const chevronOpacity = translateX.interpolate({
    inputRange: [0, maxTravel * 0.4 || 1, maxTravel * 0.85 || 1],
    outputRange: [0.55, 0.25, 0],
    extrapolate: 'clamp',
  });

  return (
    <Pressable
      style={styles.cta}
      onLayout={onTrackLayout}
      onPress={completeSwipe}
      accessibilityRole="button"
      accessibilityLabel="Get Started"
    >
      <Animated.View style={[styles.ctaFill, { width: fillWidth }]} />

      <Animated.Text style={[styles.ctaLabel, { opacity: labelOpacity }]}>
        Get Started
      </Animated.Text>

      <Animated.View style={[styles.ctaChevrons, { opacity: chevronOpacity }]}>
        <Ionicons
          name="chevron-forward"
          size={moderateScale(16)}
          color={colors.ctaText}
          style={styles.chevronDim}
        />
        <Ionicons
          name="chevron-forward"
          size={moderateScale(16)}
          color={colors.ctaText}
          style={[styles.chevronDim, { marginLeft: scale(-8) }]}
        />
        <Ionicons
          name="chevron-forward"
          size={moderateScale(16)}
          color={colors.ctaText}
          style={[styles.chevronDim, { marginLeft: scale(-8) }]}
        />
      </Animated.View>

      <Animated.View
        style={[styles.ctaThumb, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        <Ionicons
          name="arrow-forward"
          size={moderateScale(20)}
          color={colors.white}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cta: {
    height: primaryCta.height,
    borderRadius: primaryCta.borderRadius,
    backgroundColor: primaryCta.backgroundColor,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: TRACK_PADDING,
  },
  ctaFill: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: moderateScale(24),
    backgroundColor: 'rgba(20, 36, 10, 0.12)',
  },
  ctaThumb: {
    position: 'absolute',
    left: TRACK_PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: colors.ctaText,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  ctaLabel: {
    textAlign: 'center',
    color: primaryCta.labelColor,
    fontSize: primaryCta.labelSize,
    fontWeight: '700',
    zIndex: 1,
  },
  ctaChevrons: {
    position: 'absolute',
    right: scale(14),
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  chevronDim: {
    opacity: 0.5,
  },
});
