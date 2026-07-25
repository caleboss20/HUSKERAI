import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { colors } from '../theme/colors';

/** Same size/color as onboarding Get Started track */
export const primaryCta = {
  height: verticalScale(48),
  borderRadius: moderateScale(32),
  backgroundColor: colors.cta,
  labelSize: moderateScale(18),
  labelColor: colors.ctaText,
  // marginBottom:scale(20),
} as const;

type PrimaryCtaButtonProps = {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function PrimaryCtaButton({
  label,
  onPress,
  style,
  accessibilityLabel,
}: PrimaryCtaButtonProps) {
  return (
    <Pressable
      style={[styles.btn, style]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: '90%',
    height: primaryCta.height,
    borderRadius: primaryCta.borderRadius,
    backgroundColor: primaryCta.backgroundColor,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf:'center'
  },
  label: {
    color: primaryCta.labelColor,
    fontSize: primaryCta.labelSize,
    fontWeight: '700',
    textAlign: 'center',
  },
});
