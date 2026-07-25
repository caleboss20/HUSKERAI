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
import { AuthTextField, PasswordToggle } from '../components/AuthTextField';
import { CocoaPodIcon } from '../components/CocoaPodIcon';
import { HuskerBotAvatar } from '../components/HuskerBotAvatar';
import { useApp } from '../context/AppContext';
import { authLayout } from '../theme/authLayout';
import { colors } from '../theme/colors';
import {
  isRegisterValid,
  validateEmail,
  validateFullName,
  validatePassword,
} from '../utils/authValidation';

export function RegisterScreen() {
  const {
    authDraft,
    updateAuthDraft,
    goToAuthWelcome,
    goToLogin,
    goToChat,
    register,
  } = useApp();
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({
    fullName: false,
    email: false,
    password: false,
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const nameError =
    touched.fullName || submitAttempted
      ? validateFullName(authDraft.fullName)
      : null;
  const emailError =
    touched.email || submitAttempted ? validateEmail(authDraft.email) : null;
  const passwordError =
    touched.password || submitAttempted
      ? validatePassword(authDraft.password, { min: 8 })
      : null;
  const termsError =
    submitAttempted && !authDraft.agreeTerms
      ? 'Please agree to the terms to continue'
      : null;

  const formValid = useMemo(
    () =>
      isRegisterValid(
        authDraft.fullName,
        authDraft.email,
        authDraft.password,
      ) && authDraft.agreeTerms,
    [
      authDraft.fullName,
      authDraft.email,
      authDraft.password,
      authDraft.agreeTerms,
    ],
  );

  const onSubmit = () => {
    setSubmitAttempted(true);
    setTouched({ fullName: true, email: true, password: true });
    if (!formValid) return;
    register();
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
          <View style={styles.topBar}>
            <Pressable
              style={styles.backBtn}
              onPress={goToAuthWelcome}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons
                name="chevron-back"
                size={moderateScale(20)}
                color={colors.cocoaBrown}
              />
            </Pressable>
            <CocoaPodIcon size={moderateScale(32)} color={colors.cocoaBrown} />
          </View>

          <View style={styles.form}>
            <View style={styles.headerBlock}>
              <Text style={styles.title}>Register</Text>
              <Text style={styles.subtitle}>Create your new account</Text>
            </View>

            <AuthTextField
              icon="person-outline"
              placeholder="Full Name"
              value={authDraft.fullName}
              onChangeText={(fullName) => {
                updateAuthDraft({ fullName });
                setTouched((prev) => ({ ...prev, fullName: true }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, fullName: true }))}
              autoCapitalize="words"
              error={nameError}
              isValid={!validateFullName(authDraft.fullName) && touched.fullName}
            />

            <AuthTextField
              icon="mail-outline"
              placeholder="user@mail.com"
              value={authDraft.email}
              onChangeText={(email) => {
                updateAuthDraft({ email });
                setTouched((prev) => ({ ...prev, email: true }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
              keyboardType="email-address"
              autoCapitalize="none"
              error={emailError}
              isValid={!validateEmail(authDraft.email) && touched.email}
            />

            <AuthTextField
              icon="lock-closed-outline"
              placeholder="Password"
              value={authDraft.password}
              onChangeText={(password) => {
                updateAuthDraft({ password });
                setTouched((prev) => ({ ...prev, password: true }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
              secureTextEntry={!showPassword}
              error={passwordError}
              isValid={
                !validatePassword(authDraft.password, { min: 8 }) &&
                touched.password
              }
              rightSlot={
                <PasswordToggle
                  visible={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                />
              }
            />

            <Pressable
              style={styles.termsRow}
              onPress={() =>
                updateAuthDraft({ agreeTerms: !authDraft.agreeTerms })
              }
              accessibilityRole="checkbox"
              accessibilityState={{ checked: authDraft.agreeTerms }}
            >
              <View
                style={[
                  styles.checkbox,
                  authDraft.agreeTerms && styles.checkboxOn,
                  termsError ? styles.checkboxError : null,
                ]}
              >
                {authDraft.agreeTerms ? (
                  <Ionicons
                    name="checkmark"
                    size={moderateScale(14)}
                    color={colors.white}
                  />
                ) : null}
              </View>
              <Text style={styles.termsText}>
                I agree to the Terms of Service and Privacy Policy
              </Text>
            </Pressable>
            {termsError ? (
              <Text style={styles.termsError}>{termsError}</Text>
            ) : null}

            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                !formValid && styles.primaryBtnDisabled,
                pressed && formValid && styles.pressed,
              ]}
              onPress={onSubmit}
              accessibilityRole="button"
              accessibilityLabel="Sign up"
            >
              <Text style={styles.primaryBtnText}>Sign up</Text>
            </Pressable>

            <View style={styles.footerSpacer} />

            <View style={styles.botRow}>
              <HuskerBotAvatar
                size={56}
                bounceHeight={16}
                bounceDuration={1800}
                onPress={goToChat}
                accessibilityLabel="Open HuskerAI chat"
              />
            </View>

            <Pressable onPress={goToLogin} style={styles.footerLink}>
              <Text style={styles.footerText}>
                Already have an account?{' '}
                <Text style={styles.footerAccent}>Sign in</Text>
              </Text>
            </Pressable>
          </View>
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
  },
  topBar: {
    paddingTop: verticalScale(50),
    paddingHorizontal: scale(authLayout.pagePadX),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: moderateScale(authLayout.backSize),
    height: moderateScale(authLayout.backSize),
    borderRadius: moderateScale(authLayout.backSize / 2),
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    flexGrow: 1,
    paddingHorizontal: scale(authLayout.pagePadX),
    paddingTop: verticalScale(18),
    paddingBottom: verticalScale(36),
  },
  headerBlock: {
    marginBottom: verticalScale(22),
  },
  title: {
    color: colors.cocoaBrown,
    fontSize: moderateScale(authLayout.titleSize),
    fontWeight: '700',
    marginBottom: verticalScale(6),
  },
  subtitle: {
    color: colors.muted,
    fontSize: moderateScale(authLayout.subtitleSize),
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(10),
    marginTop: verticalScale(4),
    marginBottom: verticalScale(4),
  },
  checkbox: {
    width: moderateScale(20),
    height: moderateScale(20),
    borderRadius: moderateScale(6),
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    backgroundColor: colors.white,
  },
  checkboxOn: {
    backgroundColor: colors.cocoaBrown,
    borderColor: colors.cocoaBrown,
  },
  checkboxError: {
    borderColor: colors.danger,
  },
  termsText: {
    flex: 1,
    color: colors.muted,
    fontSize: moderateScale(13),
    lineHeight: moderateScale(18),
  },
  termsError: {
    color: colors.danger,
    fontSize: moderateScale(12),
    marginBottom: verticalScale(6),
  },
  primaryBtn: {
    width: '100%',
    height: verticalScale(authLayout.buttonHeight),
    borderRadius: moderateScale(authLayout.buttonRadius),
    backgroundColor: colors.cocoaBrown,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: verticalScale(6),
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: moderateScale(authLayout.buttonText),
    fontWeight: '600',
  },
  footerSpacer: {
    flexGrow: 1,
    minHeight: verticalScale(28),
  },
  botRow: {
    alignItems: 'center',
    marginBottom: verticalScale(14),
  },
  footerLink: {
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
