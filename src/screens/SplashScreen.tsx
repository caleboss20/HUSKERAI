import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { moderateScale } from 'react-native-size-matters';
import { CocoaPodIcon } from '../components/CocoaPodIcon';
import { useApp } from '../context/AppContext';
import { colors } from '../theme/colors';

const BRAND = 'HuskerAI';
const TYPE_MS = 90;
const HOLD_MS = 420;
const SPLIT_MS = 420;

export function SplashScreen() {
  const { hideSplash } = useApp();
  const [typedCount, setTypedCount] = useState(0);
  const [splitting, setSplitting] = useState(false);
  const pieceAnims = useRef(
    BRAND.split('').map(() => ({
      y: new Animated.Value(0),
      opacity: new Animated.Value(1),
      rotate: new Animated.Value(0),
    })),
  ).current;

  const visible = useMemo(() => BRAND.slice(0, typedCount), [typedCount]);

  useEffect(() => {
    if (typedCount >= BRAND.length) {
      const hold = setTimeout(() => setSplitting(true), HOLD_MS);
      return () => clearTimeout(hold);
    }

    const timer = setTimeout(() => {
      setTypedCount((c) => c + 1);
    }, TYPE_MS);

    return () => clearTimeout(timer);
  }, [typedCount]);

  useEffect(() => {
    if (!splitting) return;

    const animations = pieceAnims.map((anim, index) =>
      Animated.parallel([
        Animated.timing(anim.y, {
          toValue: 18 + (index % 3) * 14,
          duration: SPLIT_MS,
          delay: index * 35,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(anim.opacity, {
          toValue: 0,
          duration: SPLIT_MS,
          delay: index * 35,
          useNativeDriver: true,
        }),
        Animated.timing(anim.rotate, {
          toValue: index % 2 === 0 ? 1 : -1,
          duration: SPLIT_MS,
          delay: index * 35,
          useNativeDriver: true,
        }),
      ]),
    );

    Animated.stagger(20, animations).start(({ finished }) => {
      if (finished) hideSplash();
    });
  }, [splitting, hideSplash, pieceAnims]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.logoRow}>
        <CocoaPodIcon size={48} />
        <View style={styles.brandRow}>
          {splitting
            ? BRAND.split('').map((char, index) => {
                const anim = pieceAnims[index];
                const rotate = anim.rotate.interpolate({
                  inputRange: [-1, 1],
                  outputRange: ['-18deg', '18deg'],
                });
                return (
                  <Animated.Text
                    key={`${char}-${index}`}
                    style={[
                      styles.brand,
                      {
                        opacity: anim.opacity,
                        transform: [
                          { translateY: anim.y },
                          { rotate },
                        ],
                      },
                    ]}
                  >
                    {char}
                  </Animated.Text>
                );
              })
            : (
              <Text style={styles.brand}>
                {visible}
                <Text style={styles.caret}>
                  {typedCount < BRAND.length ? '|' : ''}
                </Text>
              </Text>
            )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.splash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brand: {
    color: colors.white,
    fontSize: moderateScale(40),
    fontWeight: '800',
    letterSpacing: -0.8,
    includeFontPadding: false,
  },
  caret: {
    color: colors.cta,
    fontWeight: '400',
  },
});
