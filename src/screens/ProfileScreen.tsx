import { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { AppSheetModal } from '../components/AppSheetModal';
import { useApp } from '../context/AppContext';
import { END_BUYER_CATEGORIES, getEndBuyerCategory } from '../data/endBuyerCategories';
import { navigationRef } from '../navigation/MainStackNavigator';
import type { AppTheme, ThemeMode } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { EndBuyerCategory, UserRole } from '../types';

type RowItem = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  value?: string;
  danger?: boolean;
  onPress?: () => void;
};

type SheetKind =
  | 'logout'
  | 'language'
  | 'theme'
  | 'role'
  | 'buyerType'
  | 'about'
  | 'manage'
  | 'security'
  | null;

const ROLE_LABEL: Record<Exclude<UserRole, null>, string> = {
  farmer: 'Farmer',
  manufacturer: 'Manufacturer',
  end_buyer: 'End buyer',
};

const ROLE_OPTIONS = [
  { key: 'farmer', label: 'Farmer', subtitle: 'Grow cocoa and sell husks' },
  {
    key: 'manufacturer',
    label: 'Manufacturer',
    subtitle: 'Buy husks and make feed or biochar',
  },
  {
    key: 'end_buyer',
    label: 'End buyer',
    subtitle: 'Buy processed feed or biochar',
  },
];

const LANGUAGE_OPTIONS = [
  { key: 'en', label: 'English' },
  { key: 'tw', label: 'Twi' },
  { key: 'fr', label: 'French' },
];

const THEME_OPTIONS = [
  { key: 'light', label: 'Light', subtitle: 'Soft green canvas' },
  { key: 'dark', label: 'Dark', subtitle: 'True black with neon green' },
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'H';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function maskGhanaCard(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-2)}`;
}

const FOCUS_LABEL: Record<string, string> = {
  animal_feed: 'Animal feed',
  biochar: 'Biochar',
  both: 'Feed + biochar',
};

function SettingsRow({
  item,
  isLast,
  styles,
  theme,
}: {
  item: RowItem;
  isLast: boolean;
  styles: ReturnType<typeof makeStyles>;
  theme: AppTheme;
}) {
  return (
    <Pressable
      style={[styles.row, !isLast && styles.rowBorder]}
      onPress={item.onPress}
      accessibilityRole="button"
      accessibilityLabel={item.label}
    >
      <Ionicons
        name={item.icon}
        size={moderateScale(20)}
        color={item.danger ? theme.danger : theme.text}
      />
      <Text style={[styles.rowLabel, item.danger && styles.rowLabelDanger]}>
        {item.label}
      </Text>
      {item.value ? <Text style={styles.rowValue}>{item.value}</Text> : null}
      <Ionicons
        name="chevron-forward"
        size={moderateScale(16)}
        color={theme.textMuted}
      />
    </Pressable>
  );
}

function SettingsSection({
  title,
  items,
  styles,
  theme,
}: {
  title: string;
  items: RowItem[];
  styles: ReturnType<typeof makeStyles>;
  theme: AppTheme;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>
        {items.map((item, index) => (
          <SettingsRow
            key={item.key}
            item={item}
            isLast={index === items.length - 1}
            styles={styles}
            theme={theme}
          />
        ))}
      </View>
    </View>
  );
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { theme, themeMode, isDark, setThemeMode } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const {
    userRole,
    endBuyerCategory,
    authDraft,
    userProfile,
    logout,
    goToChat,
    goToEditProfile,
    updateUserRole,
    updateEndBuyerCategory,
    updateAuthDraft,
    avatarUri,
    setAvatarUri,
  } = useApp();

  const [sheet, setSheet] = useState<SheetKind>(null);
  const [language, setLanguage] = useState('en');
  const [draftRole, setDraftRole] = useState<Exclude<UserRole, null>>(
    userRole ?? 'farmer',
  );
  const [draftBuyerType, setDraftBuyerType] = useState<
    Exclude<EndBuyerCategory, null>
  >(endBuyerCategory ?? 'poultry_farmer');
  const [draftName, setDraftName] = useState(authDraft.fullName);
  const [draftEmail, setDraftEmail] = useState(authDraft.email);
  const [draftLang, setDraftLang] = useState(language);
  const [draftTheme, setDraftTheme] = useState<ThemeMode>(themeMode);

  const displayName = authDraft.fullName?.trim() || 'Husker member';
  const email = authDraft.email?.trim() || 'Add your email';
  const buyerDef = getEndBuyerCategory(endBuyerCategory);
  const roleValue = userRole ? ROLE_LABEL[userRole] : 'Not set';
  const buyerTypeValue = buyerDef?.title ?? 'Not set';
  const languageLabel =
    LANGUAGE_OPTIONS.find((o) => o.key === language)?.label ?? 'English';
  const themeLabel =
    THEME_OPTIONS.find((o) => o.key === themeMode)?.label ?? 'Light';
  const locationLine = [userProfile.town, userProfile.region]
    .filter(Boolean)
    .join(', ');
  const addressLine = userProfile.address.trim();
  const maskedCard = maskGhanaCard(userProfile.ghanaCardNumber);
  const isVerified = Boolean(userProfile.ghanaCardUri);
  const focusLabel = userProfile.productFocus
    ? FOCUS_LABEL[userProfile.productFocus] ?? userProfile.productFocus
    : '';

  const openNotifications = () => {
    if (navigationRef.isReady()) navigationRef.navigate('Notifications');
  };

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

  const accountItems: RowItem[] = useMemo(
    () => [
      {
        key: 'manage',
        label: 'Manage Profile',
        icon: 'person-outline',
        onPress: () => {
          setDraftName(authDraft.fullName);
          setDraftEmail(authDraft.email);
          setSheet('manage');
        },
      },
      {
        key: 'security',
        label: 'Password & Security',
        icon: 'shield-checkmark-outline',
        onPress: () => setSheet('security'),
      },
      {
        key: 'notifications',
        label: 'Notifications',
        icon: 'notifications-outline',
        onPress: openNotifications,
      },
      {
        key: 'language',
        label: 'Language',
        icon: 'language-outline',
        value: languageLabel,
        onPress: () => {
          setDraftLang(language);
          setSheet('language');
        },
      },
    ],
    [authDraft.email, authDraft.fullName, languageLabel, language],
  );

  const preferenceItems: RowItem[] = useMemo(() => {
    const items: RowItem[] = [
      {
        key: 'about',
        label: 'About HuskerAI',
        icon: 'information-circle-outline',
        onPress: () => setSheet('about'),
      },
      {
        key: 'theme',
        label: 'Theme',
        icon: isDark ? 'moon-outline' : 'sunny-outline',
        value: themeLabel,
        onPress: () => {
          setDraftTheme(themeMode);
          setSheet('theme');
        },
      },
      {
        key: 'role',
        label: 'My role',
        icon: 'briefcase-outline',
        value: roleValue,
        onPress: () => {
          setDraftRole(userRole ?? 'farmer');
          setSheet('role');
        },
      },
    ];

    if (userRole === 'end_buyer') {
      items.push({
        key: 'buyerType',
        label: 'Buyer type',
        icon: 'paw-outline',
        value: buyerTypeValue,
        onPress: () => {
          setDraftBuyerType(endBuyerCategory ?? 'poultry_farmer');
          setSheet('buyerType');
        },
      });
    }

    return items;
  }, [
    roleValue,
    themeLabel,
    themeMode,
    isDark,
    userRole,
    buyerTypeValue,
    endBuyerCategory,
  ]);

  const supportItems: RowItem[] = [
    {
      key: 'help',
      label: 'Help Center',
      icon: 'help-circle-outline',
      onPress: () => goToChat(),
    },
    {
      key: 'contact',
      label: 'Ask HuskerBot',
      icon: 'chatbubbles-outline',
      onPress: () => goToChat(),
    },
  ];

  const closeSheet = () => setSheet(null);

  return (
    <View style={[styles.root, { paddingTop: insets.top + verticalScale(6) }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <Text style={styles.screenTitle}>Profile</Text>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + verticalScale(24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          <Pressable
            style={styles.avatar}
            onPress={pickPhoto}
            accessibilityLabel="Change profile photo"
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initials(displayName)}</Text>
            )}
            <View style={styles.avatarBadge}>
              <Ionicons name="camera" size={12} color="#FFFFFF" />
            </View>
          </Pressable>
          <View style={styles.profileCopy}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {email}
            </Text>
            <Text style={styles.photoHint}>Tap photo to update</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact & verification</Text>
          <View style={styles.card}>
            {userProfile.phone.trim() ? (
              <View style={[styles.infoRow, styles.rowBorder]}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{userProfile.phone.trim()}</Text>
              </View>
            ) : null}
            {userProfile.whatsapp.trim() ? (
              <View style={[styles.infoRow, styles.rowBorder]}>
                <Text style={styles.infoLabel}>WhatsApp</Text>
                <Text style={styles.infoValue}>{userProfile.whatsapp.trim()}</Text>
              </View>
            ) : null}
            {locationLine || addressLine ? (
              <View style={[styles.infoRow, styles.rowBorder]}>
                <Text style={styles.infoLabel}>Location</Text>
                <Text style={styles.infoValue} numberOfLines={3}>
                  {[locationLine, addressLine].filter(Boolean).join('\n')}
                </Text>
              </View>
            ) : null}
            {userProfile.businessName.trim() ? (
              <View style={[styles.infoRow, styles.rowBorder]}>
                <Text style={styles.infoLabel}>Business</Text>
                <Text style={styles.infoValue}>
                  {userProfile.businessName.trim()}
                </Text>
              </View>
            ) : null}
            {maskedCard ? (
              <View style={[styles.infoRow, styles.rowBorder]}>
                <Text style={styles.infoLabel}>Ghana Card</Text>
                <Text style={styles.infoValue}>{maskedCard}</Text>
              </View>
            ) : null}
            <View
              style={[
                styles.infoRow,
                userRole === 'manufacturer' && focusLabel
                  ? styles.rowBorder
                  : null,
              ]}
            >
              <Text style={styles.infoLabel}>Verification</Text>
              <Text
                style={[
                  styles.infoValue,
                  isVerified ? styles.verifiedText : null,
                ]}
              >
                {isVerified ? 'Verified' : 'Not verified'}
              </Text>
            </View>
            {userRole === 'manufacturer' && focusLabel ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Product focus</Text>
                <Text style={styles.infoValue}>{focusLabel}</Text>
              </View>
            ) : null}
          </View>
          <Pressable
            style={styles.editContactBtn}
            onPress={goToEditProfile}
            accessibilityRole="button"
            accessibilityLabel="Edit contact and verification"
          >
            <Ionicons
              name="create-outline"
              size={moderateScale(16)}
              color={theme.ctaText}
            />
            <Text style={styles.editContactText}>
              Edit contact & verification
            </Text>
          </Pressable>
        </View>

        <SettingsSection
          title="Account"
          items={accountItems}
          styles={styles}
          theme={theme}
        />
        <SettingsSection
          title="Preferences"
          items={preferenceItems}
          styles={styles}
          theme={theme}
        />
        <SettingsSection
          title="Support"
          items={supportItems}
          styles={styles}
          theme={theme}
        />

        <Pressable
          style={styles.logoutCard}
          onPress={() => setSheet('logout')}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <Ionicons
            name="log-out-outline"
            size={moderateScale(20)}
            color={theme.danger}
          />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </ScrollView>

      <AppSheetModal
        visible={sheet === 'logout'}
        title="Log out?"
        message="You will need to sign in again to use HuskerAI."
        cancelLabel="Stay"
        confirmLabel="Log out"
        confirmDanger
        onClose={closeSheet}
        onConfirm={() => {
          closeSheet();
          logout();
        }}
      />

      <AppSheetModal
        visible={sheet === 'language'}
        title="Language"
        message="Choose the language for the app."
        options={LANGUAGE_OPTIONS}
        selectedKey={draftLang}
        onSelect={setDraftLang}
        confirmLabel="Save"
        onClose={closeSheet}
        onConfirm={() => {
          setLanguage(draftLang);
          closeSheet();
        }}
      />

      <AppSheetModal
        visible={sheet === 'theme'}
        title="Theme"
        message="Pick how HuskerAI looks."
        options={THEME_OPTIONS}
        selectedKey={draftTheme}
        onSelect={(key) => setDraftTheme(key as ThemeMode)}
        confirmLabel="Save"
        onClose={closeSheet}
        onConfirm={() => {
          setThemeMode(draftTheme);
          closeSheet();
        }}
      />

      <AppSheetModal
        visible={sheet === 'role'}
        title="My role"
        message="This changes what you see in the marketplace."
        options={ROLE_OPTIONS}
        selectedKey={draftRole}
        onSelect={(key) => setDraftRole(key as Exclude<UserRole, null>)}
        confirmLabel="Save role"
        onClose={closeSheet}
        onConfirm={() => {
          updateUserRole(draftRole);
          closeSheet();
          if (draftRole === 'end_buyer' && navigationRef.isReady()) {
            navigationRef.navigate('EndBuyerCategory');
          }
        }}
      />

      <AppSheetModal
        visible={sheet === 'buyerType'}
        title="Buyer type"
        message="We match products and tips to this."
        options={END_BUYER_CATEGORIES.map((c) => ({
          key: c.id,
          label: c.title,
          subtitle: c.blurb,
        }))}
        selectedKey={draftBuyerType}
        onSelect={(key) =>
          setDraftBuyerType(key as Exclude<EndBuyerCategory, null>)
        }
        confirmLabel="Save"
        onClose={closeSheet}
        onConfirm={() => {
          updateEndBuyerCategory(draftBuyerType);
          closeSheet();
        }}
      />

      <AppSheetModal
        visible={sheet === 'about'}
        title="About HuskerAI"
        message="HuskerAI helps Ghana cocoa farmers grade husks, find manufacturers, and move processed feed and biochar to end buyers."
        cancelLabel="Got it"
        onClose={closeSheet}
      />

      <AppSheetModal
        visible={sheet === 'security'}
        title="Password & security"
        message="Password changes and 2-step options will live here. For now, use Forgot password on the login screen."
        cancelLabel="Got it"
        onClose={closeSheet}
      />

      <AppSheetModal
        visible={sheet === 'manage'}
        title="Manage profile"
        message="Update how your name and email appear."
        confirmLabel="Save"
        onClose={closeSheet}
        onConfirm={() => {
          updateAuthDraft({
            fullName: draftName.trim(),
            email: draftEmail.trim(),
          });
          closeSheet();
        }}
      >
        <Text style={styles.fieldLabel}>Full name</Text>
        <TextInput
          value={draftName}
          onChangeText={setDraftName}
          style={styles.fieldInput}
          placeholder="Your name"
          placeholderTextColor={theme.textMuted}
        />
        <Text style={styles.fieldLabel}>Email</Text>
        <TextInput
          value={draftEmail}
          onChangeText={setDraftEmail}
          style={styles.fieldInput}
          placeholder="you@email.com"
          placeholderTextColor={theme.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </AppSheetModal>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    screenTitle: {
      color: theme.text,
      fontSize: moderateScale(28),
      fontWeight: '800',
      paddingHorizontal: scale(20),
      marginBottom: verticalScale(10),
    },
    scroll: {
      paddingHorizontal: scale(16),
      gap: verticalScale(4),
    },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(12),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(18),
      padding: scale(14),
      marginBottom: verticalScale(12),
    },
    avatar: {
      width: moderateScale(56),
      height: moderateScale(56),
      borderRadius: moderateScale(28),
      backgroundColor: '#1F3D14',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarImage: {
      width: moderateScale(56),
      height: moderateScale(56),
      borderRadius: moderateScale(28),
    },
    avatarText: {
      color: '#FFFFFF',
      fontSize: moderateScale(18),
      fontWeight: '800',
    },
    avatarBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: moderateScale(22),
      height: moderateScale(22),
      borderRadius: moderateScale(11),
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: theme.bgElevated,
    },
    profileCopy: { flex: 1, minWidth: 0 },
    name: {
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '800',
    },
    email: {
      marginTop: 2,
      color: theme.textSecondary,
      fontSize: moderateScale(12),
    },
    photoHint: {
      marginTop: verticalScale(4),
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
    },
    section: { marginBottom: verticalScale(12) },
    sectionTitle: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '700',
      marginBottom: verticalScale(8),
      marginLeft: scale(4),
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    card: {
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(16),
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(12),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(14),
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    rowLabel: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '600',
    },
    rowLabelDanger: { color: theme.danger },
    rowValue: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '600',
      marginRight: scale(4),
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(12),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(12),
    },
    infoLabel: {
      width: scale(92),
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '600',
      paddingTop: 1,
    },
    infoValue: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '600',
      lineHeight: moderateScale(18),
    },
    verifiedText: {
      color: theme.accent,
    },
    editContactBtn: {
      marginTop: verticalScale(10),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: scale(8),
      backgroundColor: theme.cta,
      borderRadius: moderateScale(12),
      paddingVertical: verticalScale(12),
    },
    editContactText: {
      color: theme.ctaText,
      fontSize: moderateScale(13),
      fontWeight: '800',
    },
    logoutCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: scale(8),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(16),
      paddingVertical: verticalScale(14),
      marginTop: verticalScale(4),
    },
    logoutText: {
      color: theme.danger,
      fontSize: moderateScale(14),
      fontWeight: '700',
    },
    fieldLabel: {
      color: theme.text,
      fontSize: moderateScale(12),
      fontWeight: '700',
      marginBottom: verticalScale(6),
      marginTop: verticalScale(4),
    },
    fieldInput: {
      borderWidth: 1.5,
      borderColor: theme.border,
      borderRadius: moderateScale(12),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(10),
      fontSize: moderateScale(14),
      color: theme.text,
      backgroundColor: theme.inputBg,
      marginBottom: verticalScale(8),
    },
  });
}
