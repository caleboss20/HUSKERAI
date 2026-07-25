import { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { useApp } from '../context/AppContext';
import { getEndBuyerCategory } from '../data/endBuyerCategories';
import { getRolePermissions } from '../data/rolePermissions';
import { navigationRef } from '../navigation/MainStackNavigator';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { UserRole } from '../types';

const DRAWER_W = Math.min(Dimensions.get('window').width * 0.82, scale(320));

const ROLE_LABEL: Record<Exclude<UserRole, null>, string> = {
  farmer: 'Farmer',
  manufacturer: 'Manufacturer',
  end_buyer: 'End buyer',
};

type Props = {
  visible: boolean;
  onClose: () => void;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'H';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function actionCopy(role: UserRole): { title: string; sub: string; icon: keyof typeof Ionicons.glyphMap } {
  if (role === 'manufacturer') {
    return {
      title: 'Buy husks',
      sub: 'Browse farmer supply',
      icon: 'basket-outline',
    };
  }
  if (role === 'end_buyer') {
    return {
      title: 'Buy products',
      sub: 'Feed & biochar near you',
      icon: 'cart-outline',
    };
  }
  return {
    title: 'Sell husks',
    sub: 'List your cocoa husks',
    icon: 'pricetag-outline',
  };
}

export function ProfileDrawer({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, themeMode, setThemeMode } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const {
    authDraft,
    userRole,
    endBuyerCategory,
    userProfile,
    avatarUri,
    setAvatarUri,
    goToChat,
  } = useApp();
  const perms = getRolePermissions(userRole, endBuyerCategory);
  const buyer = getEndBuyerCategory(endBuyerCategory);
  const slide = useRef(new Animated.Value(-DRAWER_W)).current;

  const displayName = authDraft.fullName?.trim() || 'Husker member';
  const email = authDraft.email?.trim() || 'Add your email';
  const locationLine = [userProfile.town, userProfile.region]
    .filter(Boolean)
    .join(', ');
  const phoneLine = userProfile.phone.trim();
  const roleLabel = userRole ? ROLE_LABEL[userRole] : 'Member';
  const action = actionCopy(userRole);

  useEffect(() => {
    Animated.timing(slide, {
      toValue: visible ? 0 : -DRAWER_W,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [visible, slide]);

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const uri =
        asset.base64 != null
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;
      await setAvatarUri(uri);
    }
  };

  const goMarket = () => {
    onClose();
    if (navigationRef.isReady()) {
      navigationRef.navigate('Main', { screen: 'Marketplace' });
    }
  };

  const goProfile = () => {
    onClose();
    if (navigationRef.isReady()) {
      navigationRef.navigate('Main', { screen: 'Profile' });
    }
  };

  const goOrders = () => {
    onClose();
    if (navigationRef.isReady()) {
      navigationRef.navigate('MyOrders');
    }
  };

  const goNotify = () => {
    onClose();
    if (navigationRef.isReady()) {
      navigationRef.navigate('Notifications');
    }
  };

  const goAsk = () => {
    onClose();
    goToChat();
  };

  const goScan = () => {
    onClose();
    if (navigationRef.isReady() && perms.canScanHusks) {
      navigationRef.navigate('Main', { screen: 'Scan' });
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          style={[
            styles.drawer,
            {
              paddingTop: insets.top + verticalScale(10),
              paddingBottom: insets.bottom + verticalScale(14),
              transform: [{ translateX: slide }],
            },
          ]}
        >
          <View style={styles.drawerHeader}>
            <Text style={styles.brand}>HuskerAI</Text>
            <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close">
              <Ionicons name="chevron-back" size={18} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <Pressable style={styles.avatarWrap} onPress={pickPhoto} accessibilityLabel="Change photo">
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitials}>{initials(displayName)}</Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={12} color="#FFFFFF" />
              </View>
            </Pressable>

            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {email}
            </Text>
            {phoneLine ? (
              <Text style={styles.email} numberOfLines={1}>
                {phoneLine}
                {userProfile.completed && userProfile.ghanaCardUri ? ' · Verified' : ''}
              </Text>
            ) : null}
            {locationLine ? (
              <Text style={styles.email} numberOfLines={1}>
                {locationLine}
              </Text>
            ) : null}
            <View style={styles.rolePill}>
              <Text style={styles.rolePillText}>
                {roleLabel}
                {buyer ? ` · ${buyer.title}` : ''}
              </Text>
            </View>

            <Pressable style={styles.uploadCard} onPress={goMarket}>
              <View style={styles.uploadIcon}>
                <Ionicons name={action.icon} size={22} color={theme.ctaText} />
              </View>
              <Text style={styles.uploadTitle}>{action.title}</Text>
              <Text style={styles.uploadSub}>{action.sub}</Text>
            </Pressable>

            <Text style={styles.sectionLabel}>Quick links</Text>

            <NavRow
              styles={styles}
              theme={theme}
              icon="person-outline"
              label="Full profile"
              onPress={goProfile}
            />
            <NavRow
              styles={styles}
              theme={theme}
              icon="notifications-outline"
              label="Notifications"
              onPress={goNotify}
            />
            <NavRow
              styles={styles}
              theme={theme}
              icon="receipt-outline"
              label="My orders"
              onPress={goOrders}
            />
            {perms.canScanHusks ? (
              <NavRow
                styles={styles}
                theme={theme}
                icon="scan-outline"
                label="Scan husks"
                onPress={goScan}
              />
            ) : null}
            <NavRow
              styles={styles}
              theme={theme}
              icon="chatbubbles-outline"
              label="Ask HuskerBot"
              onPress={goAsk}
            />

            <Text style={[styles.sectionLabel, { marginTop: verticalScale(14) }]}>Appearance</Text>
            <View style={styles.themeToggle}>
              <Pressable
                style={[styles.themeOption, themeMode === 'light' && styles.themeOptionActive]}
                onPress={() => setThemeMode('light')}
              >
                <Ionicons
                  name="sunny-outline"
                  size={16}
                  color={themeMode === 'light' ? theme.accent : theme.textMuted}
                />
                <Text
                  style={[
                    styles.themeOptionText,
                    themeMode === 'light' && styles.themeOptionTextActive,
                  ]}
                >
                  Light
                </Text>
              </Pressable>
              <Pressable
                style={[styles.themeOption, themeMode === 'dark' && styles.themeOptionActive]}
                onPress={() => setThemeMode('dark')}
              >
                <Ionicons
                  name="moon-outline"
                  size={16}
                  color={themeMode === 'dark' ? theme.accent : theme.textMuted}
                />
                <Text
                  style={[
                    styles.themeOptionText,
                    themeMode === 'dark' && styles.themeOptionTextActive,
                  ]}
                >
                  Dark
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function NavRow({
  styles,
  theme,
  icon,
  label,
  onPress,
}: {
  styles: ReturnType<typeof makeStyles>;
  theme: AppTheme;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.navRow} onPress={onPress}>
      <Ionicons name={icon} size={18} color={theme.text} />
      <Text style={styles.navLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={14} color={theme.textMuted} />
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      flexDirection: 'row',
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: theme.overlay,
    },
    drawer: {
      width: DRAWER_W,
      height: '100%',
      backgroundColor: theme.bgElevated,
      paddingHorizontal: scale(16),
      borderTopRightRadius: moderateScale(20),
      borderBottomRightRadius: moderateScale(20),
    },
    drawerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: verticalScale(12),
    },
    brand: {
      color: theme.text,
      fontSize: moderateScale(18),
      fontWeight: '800',
    },
    closeBtn: {
      width: moderateScale(34),
      height: moderateScale(34),
      borderRadius: moderateScale(17),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scroll: {
      paddingBottom: verticalScale(20),
    },
    avatarWrap: {
      alignSelf: 'center',
      marginBottom: verticalScale(10),
    },
    avatarImage: {
      width: moderateScale(78),
      height: moderateScale(78),
      borderRadius: moderateScale(39),
    },
    avatarFallback: {
      width: moderateScale(78),
      height: moderateScale(78),
      borderRadius: moderateScale(39),
      backgroundColor: '#1F3D14',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitials: {
      color: '#FFFFFF',
      fontSize: moderateScale(24),
      fontWeight: '800',
    },
    cameraBadge: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: moderateScale(26),
      height: moderateScale(26),
      borderRadius: moderateScale(13),
      backgroundColor: '#1F3D14',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: theme.bgElevated,
    },
    name: {
      textAlign: 'center',
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '800',
    },
    email: {
      textAlign: 'center',
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      marginTop: 2,
    },
    rolePill: {
      alignSelf: 'center',
      marginTop: verticalScale(8),
      marginBottom: verticalScale(14),
      backgroundColor: theme.successSoft,
      borderRadius: moderateScale(999),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(5),
    },
    rolePillText: {
      color: theme.accent,
      fontSize: moderateScale(11),
      fontWeight: '700',
    },
    uploadCard: {
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: theme.border,
      borderRadius: moderateScale(16),
      paddingVertical: verticalScale(18),
      paddingHorizontal: scale(14),
      alignItems: 'center',
      marginBottom: verticalScale(16),
      backgroundColor: theme.bgMuted,
    },
    uploadIcon: {
      width: moderateScale(44),
      height: moderateScale(44),
      borderRadius: moderateScale(22),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: verticalScale(8),
    },
    uploadTitle: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    uploadSub: {
      marginTop: 2,
      color: theme.textMuted,
      fontSize: moderateScale(12),
    },
    sectionLabel: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginBottom: verticalScale(8),
      marginLeft: scale(2),
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(12),
      paddingVertical: verticalScale(12),
      paddingHorizontal: scale(10),
      borderRadius: moderateScale(12),
      marginBottom: verticalScale(2),
    },
    navLabel: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '600',
    },
    themeToggle: {
      flexDirection: 'row',
      backgroundColor: theme.bgMuted,
      borderRadius: moderateScale(999),
      padding: scale(4),
      gap: scale(4),
    },
    themeOption: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: scale(6),
      paddingVertical: verticalScale(9),
      borderRadius: moderateScale(999),
    },
    themeOptionActive: {
      backgroundColor: theme.bgElevated,
    },
    themeOptionText: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '600',
    },
    themeOptionTextActive: {
      color: theme.accent,
      fontWeight: '700',
    },
  });
}
