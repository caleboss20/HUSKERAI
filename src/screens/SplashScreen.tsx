import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { CocoaPodIcon } from '../components/CocoaPodIcon';
import { useApp } from '../context/AppContext';
import { colors } from '../theme/colors';

/** Total time farmers see the splash before moving on */
const SPLASH_MS = 5000;

/**
 * Calm cocoa-farm splash — no typing / GenAI effects.
 * Pod rises softly, brand fades in, gentle hold, then fades out.
 */
export function SplashScreen() {
  const { hideSplash } = useApp();

  const podScale = useRef(new Animated.Value(0.72)).current;
  const podOpacity = useRef(new Animated.Value(0)).current;
  const podY = useRef(new Animated.Value(18)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const brandY = useRef(new Animated.Value(10)).current;
  const tagOpacity = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);

    // Soft glow pulse (like warm farm light)
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 0.7,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0.35,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    // Entrance (~1.6s)
    Animated.sequence([
      Animated.parallel([
        Animated.timing(podOpacity, {
          toValue: 1,
          duration: 700,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(podScale, {
          toValue: 1,
          duration: 900,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(podY, {
          toValue: 0,
          duration: 900,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(brandOpacity, {
          toValue: 1,
          duration: 650,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(brandY, {
          toValue: 0,
          duration: 650,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(tagOpacity, {
        toValue: 1,
        duration: 500,
        easing: ease,
        useNativeDriver: true,
      }),
    ]).start();

    pulse.start();

    // Hold, then fade out and leave (~5s total)
    const leave = setTimeout(() => {
      pulse.stop();
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 480,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) hideSplash();
      });
    }, SPLASH_MS - 480);

    return () => {
      clearTimeout(leave);
      pulse.stop();
    };
  }, [
    hideSplash,
    podScale,
    podOpacity,
    podY,
    brandOpacity,
    brandY,
    tagOpacity,
    screenOpacity,
    glow,
  ]);

  return (
    <Animated.View style={[styles.container, { opacity: screenOpacity }]}>
      <StatusBar style="light" />

      <Animated.View style={[styles.glow, { opacity: glow }]} />

      <View style={styles.center}>
        <Animated.View
          style={[
            styles.podWrap,
            {
              opacity: podOpacity,
              transform: [{ translateY: podY }, { scale: podScale }],
            },
          ]}
        >
          <CocoaPodIcon size={72} color={colors.white} />
        </Animated.View>

        <Animated.Text
          style={[
            styles.brand,
            {
              opacity: brandOpacity,
              transform: [{ translateY: brandY }],
            },
          ]}
        >
          HuskerAI
        </Animated.Text>

        {/* <Animated.Text style={[styles.tagline, { opacity: tagOpacity }]}>
          From husk to value
        </Animated.Text> */}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.splash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: scale(240),
    height: scale(240),
    borderRadius: scale(160),
    backgroundColor: 'rgba(183,227,59,0.16)',
  },
  center: {
    alignItems: 'center',
    paddingHorizontal: scale(28),
  },
  podWrap: {
    marginBottom: verticalScale(18),
  },
  brand: {
    color: colors.white,
    fontSize: moderateScale(36),
    fontWeight: '800',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  tagline: {
    marginTop: verticalScale(10),
    color: 'rgba(255,255,255,0.72)',
    fontSize: moderateScale(15),
    fontWeight: '500',
    textAlign: 'center',
  },
});
