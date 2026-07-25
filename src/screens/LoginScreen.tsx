import { useMemo, useState } from 'react';
import {
  ImageBackground,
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
  isLoginValid,
  validateFullName,
  validatePassword,
} from '../utils/authValidation';

export function LoginScreen() {
  const {
    authDraft,
    updateAuthDraft,
    goToAuthWelcome,
    goToRegister,
    goToForgotPassword,
    goToChat,
    login,
  } = useApp();
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ fullName: false, password: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const nameError =
    touched.fullName || submitAttempted
      ? validateFullName(authDraft.fullName)
      : null;
  const passwordError =
    touched.password || submitAttempted
      ? validatePassword(authDraft.password, { min: 6 })
      : null;

  const formValid = useMemo(
    () => isLoginValid(authDraft.fullName, authDraft.password),
    [authDraft.fullName, authDraft.password],
  );

  const onSubmit = () => {
    setSubmitAttempted(true);
    setTouched({ fullName: true, password: true });
    if (!formValid) return;
    login();
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          bounces={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          <ImageBackground
            source={require('../../assets/images/auth-cocoa-pods.png')}
            style={styles.hero}
            resizeMode="cover"
          >
            <View style={styles.heroOverlay} />
            <Pressable
              style={styles.backBtn}
              onPress={goToAuthWelcome}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons
                name="chevron-back"
                size={moderateScale(20)}
                color={colors.white}
              />
            </Pressable>
            <View style={styles.wave} />
          </ImageBackground>

          <View style={styles.form}>
            <View style={styles.headerBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>Welcome Back</Text>
                <CocoaPodIcon
                  size={moderateScale(26)}
                  color={colors.cocoaBrown}
                />
              </View>
              <Text style={styles.subtitle}>Login to your account</Text>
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
                !validatePassword(authDraft.password, { min: 6 }) &&
                touched.password
              }
              rightSlot={
                <PasswordToggle
                  visible={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                />
              }
            />

            <View style={styles.row}>
              <Pressable
                style={styles.rememberRow}
                onPress={() =>
                  updateAuthDraft({ rememberMe: !authDraft.rememberMe })
                }
              >
                <View
                  style={[
                    styles.checkbox,
                    authDraft.rememberMe && styles.checkboxChecked,
                  ]}
                >
                  {authDraft.rememberMe ? (
                    <Ionicons
                      name="checkmark"
                      size={moderateScale(11)}
                      color={colors.white}
                    />
                  ) : null}
                </View>
                <Text style={styles.rememberText}>Remember Me</Text>
              </Pressable>

              <Pressable hitSlop={8} onPress={goToForgotPassword}>
                <Text style={styles.forgot}>Forgot Password?</Text>
              </Pressable>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                !formValid && styles.primaryBtnDisabled,
                pressed && formValid && styles.pressed,
              ]}
              onPress={onSubmit}
              accessibilityRole="button"
              accessibilityLabel="Login"
            >
              <Text style={styles.primaryBtnText}>Login</Text>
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

            <Pressable onPress={goToRegister} style={styles.footerLink}>
              <Text style={styles.footerText}>
                Don&apos;t have account?{' '}
                <Text style={styles.footerAccent}>Sign up</Text>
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
  hero: {
    height: verticalScale(authLayout.heroHeight),
    justifyContent: 'flex-end',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(31,51,7,0.28)',
  },
  backBtn: {
    position: 'absolute',
    top: verticalScale(50),
    left: scale(authLayout.pagePadX),
    width: moderateScale(authLayout.backSize),
    height: moderateScale(authLayout.backSize),
    borderRadius: moderateScale(authLayout.backSize / 2),
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wave: {
    height: verticalScale(authLayout.waveHeight),
    backgroundColor: colors.white,
    borderTopLeftRadius: moderateScale(28),
    borderTopRightRadius: moderateScale(28),
  },
  form: {
    flexGrow: 1,
    backgroundColor: colors.white,
    paddingHorizontal: scale(authLayout.pagePadX),
    paddingTop: verticalScale(4),
    paddingBottom: verticalScale(36),
  },
  headerBlock: {
    marginBottom: verticalScale(22),
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
    marginBottom: verticalScale(6),
  },
  title: {
    color: colors.cocoaBrown,
    fontSize: moderateScale(authLayout.titleSize),
    fontWeight: '700',
  },
  subtitle: {
    color: colors.muted,
    fontSize: moderateScale(authLayout.subtitleSize),
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: verticalScale(2),
    marginBottom: verticalScale(22),
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  checkbox: {
    width: moderateScale(16),
    height: moderateScale(16),
    borderRadius: moderateScale(3),
    borderWidth: 1.5,
    borderColor: colors.cocoaMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.cocoaBrown,
    borderColor: colors.cocoaBrown,
  },
  rememberText: {
    color: colors.cocoaDeep,
    fontSize: moderateScale(13),
  },
  forgot: {
    color: colors.cocoaMid,
    fontSize: moderateScale(13),
    fontWeight: '500',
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
