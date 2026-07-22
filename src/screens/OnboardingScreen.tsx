import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  ImageBackground,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
  ViewToken,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { SwipeGetStarted } from '../components/SwipeGetStarted';
import {
  ONBOARDING_SLIDES,
  type OnboardingSlide,
} from '../constants/onboarding';
import { useApp } from '../context/AppContext';
import { colors } from '../theme/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const AUTO_SLIDE_MS = 4000;

export function OnboardingScreen() {
  const { completeOnboarding } = useApp();
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const indexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const goToIndex = useCallback((nextIndex: number) => {
    listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    indexRef.current = nextIndex;
    setActiveIndex(nextIndex);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = (indexRef.current + 1) % ONBOARDING_SLIDES.length;
      goToIndex(next);
    }, AUTO_SLIDE_MS);

    return () => clearInterval(timer);
  }, [goToIndex]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const first = viewableItems[0];
      if (first?.index == null) return;
      indexRef.current = first.index;
      setActiveIndex(first.index);
    },
  ).current;

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 60,
  }).current;

  const onMomentumScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    indexRef.current = next;
    setActiveIndex(next);
  };

  const renderItem = ({ item }: { item: OnboardingSlide }) => (
    <View style={styles.slide}>
      <ImageBackground
        source={item.image}
        style={styles.background}
        resizeMode="cover"
      >
        <LinearGradient
          colors={['transparent', 'rgba(8,16,4,0.35)', 'rgba(8,16,4,0.92)']}
          locations={[0.35, 0.58, 1]}
          style={styles.gradient}
        >
          <View style={styles.copy}>
            <Text style={styles.headline}>{item.headline}</Text>
            <Text style={styles.subtitle}>{item.subtitle}</Text>
          </View>
        </LinearGradient>
      </ImageBackground>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <FlatList
        ref={listRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
      />

      <View style={styles.footer} pointerEvents="box-none">
        <View style={styles.dots}>
          {ONBOARDING_SLIDES.map((slide, index) => (
            <View
              key={slide.id}
              style={[styles.dot, index === activeIndex && styles.dotActive]}
            />
          ))}
        </View>

        <SwipeGetStarted onComplete={completeOnboarding} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.splash,
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
  },
  background: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  gradient: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  copy: {
    paddingHorizontal: scale(24),
    paddingBottom: verticalScale(150),
  },
  headline: {
    color: colors.white,
    fontSize: moderateScale(38),
    fontWeight: '800',
    letterSpacing: 0.4,
    lineHeight: moderateScale(42),
    marginBottom: verticalScale(14),
  },
  subtitle: {
    color: colors.white,
    fontSize: moderateScale(15),
    lineHeight: moderateScale(22),
    opacity: 0.92,
    maxWidth: scale(320),
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: scale(24),
    paddingBottom: verticalScale(48),
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
    marginBottom: verticalScale(18),
  },
  dot: {
    width: scale(8),
    height: scale(8),
    borderRadius: scale(4),
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  dotActive: {
    width: scale(22),
    backgroundColor: colors.cta,
  },
});
