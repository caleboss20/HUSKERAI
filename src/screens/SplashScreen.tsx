import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CocoaPodIcon } from '../components/CocoaPodIcon';
import { useApp } from '../context/AppContext';
import { colors } from '../theme/colors';

const SPLASH_DURATION_MS = 72200;

export function SplashScreen() {
  const { hideSplash } = useApp();

  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [hideSplash]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.logoRow}>
        <CocoaPodIcon size={52} />
        <Text style={styles.brand}>Husker AI</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.splash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  brand: {
    color: colors.brandDark,
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: -0.8,
    includeFontPadding: false,
  },
});
