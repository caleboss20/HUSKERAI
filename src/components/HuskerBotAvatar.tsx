import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { moderateScale } from 'react-native-size-matters';

type HuskerBotAvatarProps = {
  size?: number;
};

export function HuskerBotAvatar({ size = 36 }: HuskerBotAvatarProps) {
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, {
          toValue: -5,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bounce, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bounce]);

  return (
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
}

const styles = StyleSheet.create({
  avatar: {
    backgroundColor: '#F3F4F6',
  },
});
