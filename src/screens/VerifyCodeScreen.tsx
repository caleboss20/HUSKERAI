import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { useApp } from '../context/AppContext';
import { authLayout } from '../theme/authLayout';
import { colors } from '../theme/colors';

const OTP_LENGTH = 4;

export function VerifyCodeScreen() {
  const {
    authDraft,
    updateAuthDraft,
    verifyPurpose,
    verifyCode,
    resendCode,
    goToLogin,
    goToRegister,
    goToForgotPassword,
  } = useApp();

  const [digits, setDigits] = useState(['', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const inputs = useRef<Array<TextInput | null>>([]);

  const emailDisplay =
    authDraft.email.trim() ||
    authDraft.fullName.trim() ||
    'your account';

  const titleCopy = useMemo(() => {
    if (verifyPurpose === 'reset') {
      return {
        title: 'Verify Code',
        subtitle: `Enter the code we sent to reset your password at `,
      };
    }
    if (verifyPurpose === 'login') {
      return {
        title: 'Verify Code',
        subtitle: `Please enter the code we just sent to `,
      };
    }
    return {
      title: 'Verify Code',
      subtitle: `Please enter the code we just sent to `,
    };
  }, [verifyPurpose]);

  const goBack = () => {
    if (verifyPurpose === 'reset') {
      goToForgotPassword();
    } else if (verifyPurpose === 'login') {
      goToLogin();
    } else {
      goToRegister();
    }
  };

  const syncOtp = (next: string[]) => {
    const otp = next.join('');
    updateAuthDraft({ otp });
    setDigits(next);
    if (error) setError(null);
  };

  const onChangeDigit = (value: string, index: number) => {
    const clean = value.replace(/[^0-9]/g, '').slice(-1);
    const next = [...digits];
    next[index] = clean;
    syncOtp(next);

    if (clean && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  };

  const onKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const isComplete = digits.every((d) => d.length === 1);

  const onVerify = () => {
    if (!isComplete) {
      setError('Enter the 4-digit code');
      return;
    }
    verifyCode();
  };

  const onResend = () => {
    setDigits(['', '', '', '']);
    updateAuthDraft({ otp: '' });
    setError(null);
    resendCode();
    inputs.current[0]?.focus();
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.content}>
          <Pressable
            style={styles.backBtn}
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons
              name="chevron-back"
              size={moderateScale(20)}
              color={colors.cocoaDeep}
            />
          </Pressable>

          <Text style={styles.title}>{titleCopy.title}</Text>
          <Text style={styles.subtitle}>
            {titleCopy.subtitle}
            <Text style={styles.emailAccent}>{emailDisplay}</Text>
          </Text>

          <View style={styles.otpRow}>
            {digits.map((digit, index) => (
              <TextInput
                key={`otp-${index}`}
                ref={(ref) => {
                  inputs.current[index] = ref;
                }}
                style={[
                  styles.otpBox,
                  digit ? styles.otpBoxFilled : null,
                  error ? styles.otpBoxError : null,
                ]}
                value={digit || ''}
                placeholder="-"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                maxLength={1}
                onChangeText={(value) => onChangeDigit(value, index)}
                onKeyPress={({ nativeEvent }) =>
                  onKeyPress(nativeEvent.key, index)
                }
                textAlign="center"
                selectTextOnFocus
              />
            ))}
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable onPress={onResend} style={styles.resendWrap}>
            <Text style={styles.resendText}>
              Didn&apos;t receive OTP?{' '}
              <Text style={styles.resendAccent}>Resend code</Text>
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              !isComplete && styles.primaryBtnDisabled,
              pressed && isComplete && styles.pressed,
            ]}
            onPress={onVerify}
            accessibilityRole="button"
            accessibilityLabel="Verify"
          >
            <Text style={styles.primaryBtnText}>Verify</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },
  flex: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: scale(authLayout.pagePadX),
    paddingTop: verticalScale(50),
    paddingBottom: verticalScale(36),
  },
  backBtn: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: verticalScale(24),
  },
  title: {
    color: colors.cocoaDeep,
    fontSize: moderateScale(28),
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: verticalScale(10),
  },
  subtitle: {
    color: colors.muted,
    fontSize: moderateScale(14),
    lineHeight: moderateScale(20),
    textAlign: 'center',
    marginBottom: verticalScale(32),
    paddingHorizontal: scale(8),
  },
  emailAccent: {
    color: colors.cocoaBrown,
    fontWeight: '700',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: scale(12),
    marginBottom: verticalScale(14),
  },
  otpBox: {
    width: moderateScale(58),
    height: moderateScale(58),
    borderRadius: moderateScale(14),
    backgroundColor: colors.inputBg,
    color: colors.cocoaDeep,
    fontSize: moderateScale(22),
    fontWeight: '700',
  },
  otpBoxFilled: {
    borderWidth: 1.5,
    borderColor: colors.cocoaMid,
  },
  otpBoxError: {
    borderWidth: 1.5,
    borderColor: colors.danger,
  },
  errorText: {
    color: colors.danger,
    fontSize: moderateScale(12),
    textAlign: 'center',
    marginBottom: verticalScale(8),
  },
  resendWrap: {
    alignItems: 'center',
    marginTop: verticalScale(8),
    marginBottom: verticalScale(28),
  },
  resendText: {
    color: colors.muted,
    fontSize: moderateScale(13),
  },
  resendAccent: {
    color: colors.cocoaBrown,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  primaryBtn: {
    width: '100%',
    height: verticalScale(authLayout.buttonHeight),
    borderRadius: moderateScale(authLayout.buttonRadius),
    backgroundColor: colors.cocoaBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: moderateScale(authLayout.buttonText),
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.88,
  },
});
