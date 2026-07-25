import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { moderateScale } from 'react-native-size-matters';

type HuskerBotAvatarProps = {
  size?: number;
  /** How far the bounce travels (px). Higher = more jump. */
  bounceHeight?: number;
  /** One-way duration in ms. Higher = slower. */
  bounceDuration?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
};

export function HuskerBotAvatar({
  size = 36,
  bounceHeight = 10,
  bounceDuration = 1600,
  onPress,
  accessibilityLabel = 'HuskerAI assistant',
}: HuskerBotAvatarProps) {
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, {
          toValue: -bounceHeight,
          duration: bounceDuration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bounce, {
          toValue: 0,
          duration: bounceDuration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bounce, bounceHeight, bounceDuration]);

  const avatar = (
    <Animated.View style={{ transform: [{ translateY: bounce }] }}>
      <Image
        source={require('../../assets/images/husker-bot-green.png')}
        style={[
          styles.avatar,
          {
            width: moderateScale(size),
            height: moderateScale(size),
            borderRadius: moderateScale(size / 2),
          },
        ]}
      />
    </Animated.View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        hitSlop={8}
      >
        {avatar}
      </Pressable>
    );
  }

  return <View>{avatar}</View>;
}

const styles = StyleSheet.create({
  avatar: {
    backgroundColor: '#F3F4F6',
  },
});
