import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';

import Dashboard from '../screens/HomeScreen';
import { ScanScreen } from '../screens/ScanScreen';
import { MarketplaceScreen } from '../screens/MarketplaceScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { useApp } from '../context/AppContext';
import { getRolePermissions } from '../data/rolePermissions';
import { useTheme } from '../theme/useTheme';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

type TabIcon = keyof typeof Ionicons.glyphMap;

const TAB_META: Record<
  keyof TabParamList,
  { label: string; icon: TabIcon; iconFocused: TabIcon }
> = {
  Home: { label: 'Home', icon: 'home-outline', iconFocused: 'home' },
  Marketplace: {
    label: 'Market',
    icon: 'storefront-outline',
    iconFocused: 'storefront',
  },
  Scan: { label: 'Scan', icon: 'scan-outline', iconFocused: 'scan' },
  AskAI: {
    label: 'Ask AI',
    icon: 'chatbubbles-outline',
    iconFocused: 'chatbubbles',
  },
  Profile: { label: 'Profile', icon: 'person-outline', iconFocused: 'person' },
};

function AskAIPlaceholder() {
  const { theme } = useTheme();
  return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
}

function HuskerTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { goToChat, userRole, endBuyerCategory } = useApp();
  const { theme } = useTheme();
  const canScan = getRolePermissions(userRole, endBuyerCategory).canScanHusks;
  const bottomPad = Math.max(insets.bottom, verticalScale(8));

  const visibleRoutes = state.routes.filter(
    (route) => route.name !== 'Scan' || canScan,
  );

  return (
    <View
      style={[
        styles.barWrap,
        {
          paddingBottom: bottomPad,
          backgroundColor: theme.bgElevated,
          borderTopColor: theme.border,
        },
      ]}
    >
      <View style={[styles.bar, !canScan && styles.barFlat]}>
        {visibleRoutes.map((route) => {
          const index = state.routes.findIndex((r) => r.key === route.key);
          const focused = state.index === index;
          const meta = TAB_META[route.name as keyof TabParamList];
          const isScan = route.name === 'Scan';

          const onPress = () => {
            if (route.name === 'AskAI') {
              goToChat();
              return;
            }

            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          if (isScan) {
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={styles.scanSlot}
                accessibilityRole="button"
                accessibilityLabel="Scan husks"
                accessibilityState={{ selected: focused }}
              >
                <View
                  style={[
                    styles.scanFab,
                    {
                      backgroundColor: theme.cta,
                      borderColor: theme.bgElevated,
                    },
                    focused && { opacity: 0.9 },
                  ]}
                >
                  <Ionicons
                    name="scan"
                    size={moderateScale(22)}
                    color={theme.ctaText}
                  />
                </View>
                <Text
                  style={[
                    styles.scanLabel,
                    { color: focused ? theme.accent : theme.tabInactive },
                  ]}
                >
                  Scan
                </Text>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={[styles.tabItem, !canScan && styles.tabItemSpaced]}
              accessibilityRole="button"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: focused }}
            >
              <Ionicons
                name={focused ? meta.iconFocused : meta.icon}
                size={moderateScale(18)}
                color={focused ? theme.accent : theme.tabInactive}
              />
              <Text
                style={[
                  styles.label,
                  { color: focused ? theme.accent : theme.tabInactive },
                  focused && styles.labelActive,
                ]}
              >
                {meta.label}
              </Text>
              {focused ? (
                <View
                  style={[styles.activeDot, { backgroundColor: theme.accent }]}
                />
              ) : (
                <View style={styles.activeDotSpacer} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function TabNavigator() {
  const { userRole, endBuyerCategory } = useApp();
  const canScan = getRolePermissions(userRole, endBuyerCategory).canScanHusks;

  return (
    <Tab.Navigator
      tabBar={(props) => <HuskerTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={Dashboard} />
      <Tab.Screen name="Marketplace" component={MarketplaceScreen} />
      {canScan ? <Tab.Screen name="Scan" component={ScanScreen} /> : null}
      <Tab.Screen name="AskAI" component={AskAIPlaceholder} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  barWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: scale(8),
    paddingTop: verticalScale(6),
    minHeight: verticalScale(48),
  },
  barFlat: {
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: scale(16),
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: verticalScale(1),
    paddingBottom: verticalScale(2),
  },
  tabItemSpaced: {
    maxWidth: scale(84),
  },
  label: {
    fontSize: moderateScale(9),
    fontWeight: '600',
  },
  labelActive: {
    fontWeight: '700',
  },
  activeDot: {
    width: moderateScale(3),
    height: moderateScale(3),
    borderRadius: moderateScale(1.5),
    marginTop: verticalScale(2),
  },
  activeDotSpacer: {
    height: moderateScale(3) + verticalScale(2),
  },
  scanSlot: {
    flex: 1,
    alignItems: 'center',
    marginTop: -verticalScale(22),
  },
  scanFab: {
    width: moderateScale(48),
    height: moderateScale(48),
    borderRadius: moderateScale(24),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  scanLabel: {
    marginTop: verticalScale(2),
    fontSize: moderateScale(9),
    fontWeight: '700',
  },
});
