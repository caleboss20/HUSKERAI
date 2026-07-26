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
import { useApp } from '../context/AppContext';
import { authLayout } from '../theme/authLayout';
import { colors } from '../theme/colors';
import { validatePassword } from '../utils/authValidation';

/** Final step of the reset flow, reached after the OTP is verified - the code proved account
 * ownership, this is where the farmer/manufacturer actually sets their new password. */
export function ResetPasswordScreen() {
  const { goToLogin, setNewPassword } = useApp();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ password: false, confirm: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const passwordError =
    touched.password || submitAttempted ? validatePassword(password, { min: 8 }) : null;
  const confirmError =
    touched.confirm || submitAttempted
      ? confirm !== password
        ? 'Passwords do not match'
        : null
      : null;

  const formValid = useMemo(
    () => !validatePassword(password, { min: 8 }) && confirm === password,
    [password, confirm],
  );

  const onSubmit = () => {
    setSubmitAttempted(true);
    setTouched({ password: true, confirm: true });
    if (!formValid) return;
    setNewPassword(password);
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
            <Ionicons name="chevron-back" size={moderateScale(20)} color={colors.cocoaDeep} />
          </Pressable>

          <Text style={styles.title}>Set New Password</Text>
          <Text style={styles.subtitle}>
            Choose a new password for your account. Use at least 8 characters with letters and
            numbers.
          </Text>

          <Text style={styles.label}>New password</Text>
          <AuthTextField
            icon="lock-closed-outline"
            placeholder="New password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              setTouched((prev) => ({ ...prev, password: true }));
            }}
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
            secureTextEntry={!showPassword}
            error={passwordError}
            isValid={!validatePassword(password, { min: 8 }) && touched.password}
            rightSlot={
              <PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />
            }
          />

          <Text style={styles.label}>Confirm password</Text>
          <AuthTextField
            icon="lock-closed-outline"
            placeholder="Confirm new password"
            value={confirm}
            onChangeText={(value) => {
              setConfirm(value);
              setTouched((prev) => ({ ...prev, confirm: true }));
            }}
            onBlur={() => setTouched((prev) => ({ ...prev, confirm: true }))}
            secureTextEntry={!showPassword}
            error={confirmError}
            isValid={confirm.length > 0 && confirm === password && touched.confirm}
          />

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              !formValid && styles.primaryBtnDisabled,
              pressed && formValid && styles.pressed,
            ]}
            onPress={onSubmit}
            accessibilityRole="button"
            accessibilityLabel="Save new password"
          >
            <Text style={styles.primaryBtnText}>Save password</Text>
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
  pressed: {
    opacity: 0.88,
  },
});
