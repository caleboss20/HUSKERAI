import { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { authLayout } from '../theme/authLayout';
import { colors } from '../theme/colors';

type AuthTextFieldProps = TextInputProps & {
  icon: keyof typeof Ionicons.glyphMap;
  rightSlot?: ReactNode;
  error?: string | null;
  isValid?: boolean;
};

export function AuthTextField({
  icon,
  rightSlot,
  error,
  isValid = false,
  style,
  ...props
}: AuthTextFieldProps) {
  const showError = Boolean(error);
  const showValid = isValid && !showError;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.field,
          showError && styles.fieldError,
          showValid && styles.fieldValid,
        ]}
      >
        <Ionicons
          name={icon}
          size={moderateScale(17)}
          color={
            showError ? colors.danger : showValid ? colors.cocoaMid : colors.muted
          }
          style={styles.leftIcon}
        />
        <TextInput
          placeholderTextColor={colors.muted}
          style={[styles.input, style]}
          {...props}
        />
        {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
        {!rightSlot && showValid ? (
          <Ionicons
            name="checkmark-circle"
            size={moderateScale(18)}
            color={colors.cocoaMid}
            style={styles.rightSlot}
          />
        ) : null}
      </View>
      {showError ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

type PasswordToggleProps = {
  visible: boolean;
  onToggle: () => void;
};

export function PasswordToggle({ visible, onToggle }: PasswordToggleProps) {
  return (
    <Pressable onPress={onToggle} hitSlop={10} accessibilityRole="button">
      <Ionicons
        name={visible ? 'eye-outline' : 'eye-off-outline'}
        size={moderateScale(18)}
        color={colors.muted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: verticalScale(authLayout.fieldGap),
  },
  field: {
    height: verticalScale(authLayout.fieldHeight),
    borderRadius: moderateScale(authLayout.fieldRadius),
    backgroundColor: colors.inputBg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(18),
    borderWidth: 1,
    borderColor: 'transparent',
  },
  fieldError: {
    borderColor: colors.danger,
    backgroundColor: '#FCEEEB',
  },
  fieldValid: {
    borderColor: colors.cocoaMid,
  },
  leftIcon: {
    marginRight: scale(12),
  },
  input: {
    flex: 1,
    color: colors.cocoaDeep,
    fontSize: moderateScale(15),
    paddingVertical: 0,
  },
  rightSlot: {
    marginLeft: scale(8),
  },
  errorText: {
    color: colors.danger,
    fontSize: moderateScale(12),
    marginTop: verticalScale(6),
    marginLeft: scale(16),
  },
});
