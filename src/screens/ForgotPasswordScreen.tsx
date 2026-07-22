import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { AuthTextField } from '../components/AuthTextField';
import { useApp } from '../context/AppContext';
import { authLayout } from '../theme/authLayout';
import { colors } from '../theme/colors';
import { validateEmail } from '../utils/authValidation';

export function ForgotPasswordScreen() {
  const { authDraft, updateAuthDraft, goToLogin, sendResetCode } = useApp();
  const [touched, setTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const emailError =
    touched || submitAttempted ? validateEmail(authDraft.email) : null;
  const formValid = useMemo(
    () => !validateEmail(authDraft.email),
    [authDraft.email],
  );

  const onSubmit = () => {
    setSubmitAttempted(true);
    setTouched(true);
    if (!formValid) return;
    sendResetCode();
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          bounces={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          <Pressable
            style={styles.backBtn}
            onPress={goToLogin}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons
              name="chevron-back"
              size={moderateScale(20)}
              color={colors.cocoaDeep}
            />
          </Pressable>

          <Text style={styles.title}>Forgot Password</Text>
          <Text style={styles.subtitle}>
            Enter your email address and we&apos;ll send you a verification code
            to reset your password.
          </Text>

          <Text style={styles.label}>Email</Text>
          <AuthTextField
            icon="mail-outline"
            placeholder="example@gmail.com"
            value={authDraft.email}
            onChangeText={(email) => {
              updateAuthDraft({ email });
              setTouched(true);
            }}
            onBlur={() => setTouched(true)}
            keyboardType="email-address"
            autoCapitalize="none"
            error={emailError}
            isValid={!validateEmail(authDraft.email) && touched}
          />

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              !formValid && styles.primaryBtnDisabled,
              pressed && formValid && styles.pressed,
            ]}
            onPress={onSubmit}
            accessibilityRole="button"
            accessibilityLabel="Send code"
          >
            <Text style={styles.primaryBtnText}>Send Code</Text>
          </Pressable>

          <Pressable onPress={goToLogin} style={styles.footerLink}>
            <Text style={styles.footerText}>
              Remember password?{' '}
              <Text style={styles.footerAccent}>Sign In</Text>
            </Text>
          </Pressable>
        </ScrollView>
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
  scroll: {
    flexGrow: 1,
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
    marginBottom: verticalScale(8),
  },
  subtitle: {
    color: colors.muted,
    fontSize: moderateScale(14),
    lineHeight: moderateScale(20),
    marginBottom: verticalScale(28),
  },
  label: {
    color: colors.cocoaDeep,
    fontSize: moderateScale(13),
    fontWeight: '600',
    marginBottom: verticalScale(8),
  },
  primaryBtn: {
    width: '100%',
    height: verticalScale(authLayout.buttonHeight),
    borderRadius: moderateScale(authLayout.buttonRadius),
    backgroundColor: colors.cocoaBrown,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: verticalScale(8),
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: moderateScale(authLayout.buttonText),
    fontWeight: '600',
  },
  footerLink: {
    marginTop: verticalScale(28),
    alignItems: 'center',
  },
  footerText: {
    color: colors.muted,
    fontSize: moderateScale(13),
  },
  footerAccent: {
    color: colors.cocoaBrown,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.88,
  },
});
