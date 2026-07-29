import { useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { AuthTextField } from '../components/AuthTextField';
import { PrimaryCtaButton } from '../components/PrimaryCtaButton';
import { useApp } from '../context/AppContext';
import { GHANA_REGIONS } from '../data/ghanaRegions';
import { getEndBuyerCategory } from '../data/endBuyerCategories';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { ManufacturerFocus, UserProfile } from '../types';
import {
  validateEmail,
  validateFullName,
  validateGhanaCardNumber,
  validateGhanaCardUpload,
  validateGhanaPhone,
  validateOptionalWhatsApp,
  validatePositiveNumber,
  validateRegion,
  validateRequiredText,
} from '../utils/authValidation';

const FOCUS_OPTIONS: { key: Exclude<ManufacturerFocus, null>; label: string }[] = [
  { key: 'animal_feed', label: 'Animal feed' },
  { key: 'biochar', label: 'Biochar' },
  { key: 'both', label: 'Feed + biochar' },
];

function formatGhanaCardInput(raw: string) {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let body = cleaned;
  if (body.startsWith('GHA')) body = body.slice(3);
  body = body.replace(/\D/g, '').slice(0, 10);
  if (body.length <= 9) return body ? `GHA-${body}` : raw.toUpperCase().startsWith('G') ? 'GHA-' : '';
  return `GHA-${body.slice(0, 9)}-${body.slice(9)}`;
}

export function CompleteProfileScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const {
    authDraft,
    userRole,
    endBuyerCategory,
    userProfile,
    updateAuthDraft,
    updateUserProfile,
    completeUserProfile,
  } = useApp();

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showAllRegions, setShowAllRegions] = useState(false);

  const buyer = getEndBuyerCategory(endBuyerCategory);
  const role = userRole ?? 'farmer';

  const title =
    role === 'manufacturer'
      ? 'Manufacturer details'
      : role === 'end_buyer'
        ? 'Buyer details'
        : 'Farm details';

  const subtitle =
    role === 'manufacturer'
      ? 'Farmers need this to call or WhatsApp your plant about husk supply.'
      : role === 'end_buyer'
        ? `Help sellers reach you${buyer ? ` (${buyer.title})` : ''} for feed or biochar.`
        : 'Manufacturers use this to contact you about your cocoa husks.';

  const show = (key: string) => touched[key] || submitAttempted;

  const nameError = show('fullName') ? validateFullName(authDraft.fullName) : null;
  const phoneError = show('phone') ? validateGhanaPhone(userProfile.phone) : null;
  const whatsappError = show('whatsapp')
    ? validateOptionalWhatsApp(userProfile.whatsapp)
    : null;
  const regionError = show('region') ? validateRegion(userProfile.region) : null;
  const townError = show('town')
    ? validateRequiredText(userProfile.town, 'Town / community')
    : null;
  const addressError = show('address')
    ? validateRequiredText(
        userProfile.address,
        role === 'manufacturer' ? 'Plant address' : 'Location detail',
        { min: 5 },
      )
    : null;
  const businessError =
    role !== 'farmer' && show('businessName')
      ? validateRequiredText(
          userProfile.businessName,
          role === 'manufacturer' ? 'Company name' : 'Farm / business name',
        )
      : null;
  // Farm name is optional for farmers - many smallholders don't operate under a formal name, so
  // this can't be a hard requirement the way company name is for manufacturers. Still worth
  // asking: it's what shows up to buyers browsing the marketplace instead of a bare full name.
  const farmNameError =
    role === 'farmer' && show('businessName') && userProfile.businessName.trim()
      ? validateRequiredText(userProfile.businessName, 'Farm name', { min: 2 })
      : null;
  const emailError =
    role === 'manufacturer' && show('email')
      ? validateEmail(authDraft.email)
      : null;
  const focusError =
    role === 'manufacturer' && show('productFocus') && !userProfile.productFocus
      ? 'Select what you produce'
      : null;
  const volumeError =
    role === 'farmer' && show('weeklyVolume')
      ? validatePositiveNumber(userProfile.weeklyVolume, 'Weekly bags', {
          optional: true,
        })
      : null;
  const demandError =
    role === 'manufacturer' && show('monthlyDemand')
      ? validatePositiveNumber(userProfile.monthlyDemand, 'Monthly demand', {
          optional: true,
        })
      : null;
  const cardError = show('ghanaCardNumber')
    ? validateGhanaCardNumber(userProfile.ghanaCardNumber)
    : null;
  const cardUploadError = show('ghanaCardUri')
    ? validateGhanaCardUpload(userProfile.ghanaCardUri)
    : null;

  const formValid = useMemo(() => {
    const base =
      !validateFullName(authDraft.fullName) &&
      !validateGhanaPhone(userProfile.phone) &&
      !validateOptionalWhatsApp(userProfile.whatsapp) &&
      !validateRegion(userProfile.region) &&
      !validateRequiredText(userProfile.town, 'Town') &&
      !validateRequiredText(userProfile.address, 'Address', { min: 5 }) &&
      !validateGhanaCardNumber(userProfile.ghanaCardNumber) &&
      !validateGhanaCardUpload(userProfile.ghanaCardUri);

    if (!base) return false;

    if (role === 'manufacturer') {
      return (
        !validateRequiredText(userProfile.businessName, 'Company') &&
        !validateEmail(authDraft.email) &&
        Boolean(userProfile.productFocus) &&
        !validatePositiveNumber(userProfile.monthlyDemand, 'Demand', {
          optional: true,
        })
      );
    }

    if (role === 'end_buyer') {
      return !validateRequiredText(userProfile.businessName, 'Name');
    }

    return !validatePositiveNumber(userProfile.weeklyVolume, 'Volume', {
      optional: true,
    });
  }, [authDraft.fullName, authDraft.email, userProfile, role]);

  const patch = (partial: Partial<UserProfile>, key?: string) => {
    updateUserProfile(partial);
    if (key) setTouched((prev) => ({ ...prev, [key]: true }));
  };

  const pickGhanaCard = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 10],
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const uri =
        asset.base64 != null
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;
      patch({ ghanaCardUri: uri }, 'ghanaCardUri');
    }
  };

  const onSubmit = () => {
    setSubmitAttempted(true);
    setTouched({
      fullName: true,
      phone: true,
      whatsapp: true,
      region: true,
      town: true,
      address: true,
      businessName: true,
      email: true,
      productFocus: true,
      weeklyVolume: true,
      monthlyDemand: true,
      ghanaCardNumber: true,
      ghanaCardUri: true,
    });
    if (!formValid) return;
    completeUserProfile();
  };

  const regions = showAllRegions ? GHANA_REGIONS : GHANA_REGIONS.slice(0, 8);

  return (
    <View style={[styles.root, { paddingTop: insets.top + verticalScale(6) }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + verticalScale(28) },
          ]}
        >
          <Text style={styles.eyebrow}>VERIFY & CONNECT</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <Text style={styles.section}>Contact</Text>
          <AuthTextField
            icon="person-outline"
            placeholder="Full name (as on Ghana Card)"
            value={authDraft.fullName}
            onChangeText={(fullName) => {
              updateAuthDraft({ fullName });
              setTouched((p) => ({ ...p, fullName: true }));
            }}
            autoCapitalize="words"
            error={nameError}
            isValid={!validateFullName(authDraft.fullName) && Boolean(touched.fullName)}
          />

          <AuthTextField
            icon="business-outline"
            placeholder={
              role === 'manufacturer'
                ? 'Company / plant name'
                : role === 'end_buyer'
                  ? 'Farm or business name'
                  : 'Farm name (optional)'
            }
            value={userProfile.businessName}
            onChangeText={(businessName) => patch({ businessName }, 'businessName')}
            autoCapitalize="words"
            error={role === 'farmer' ? farmNameError : businessError}
            isValid={
              role === 'farmer'
                ? Boolean(userProfile.businessName.trim()) && !farmNameError && Boolean(touched.businessName)
                : !validateRequiredText(userProfile.businessName, 'Name') &&
                  Boolean(touched.businessName)
            }
          />
          {role === 'farmer' ? (
            <Text style={styles.hint}>
              Shown to manufacturers browsing the marketplace instead of just your name - e.g.
              &quot;Adjei Family Farm&quot;. Leave blank to use your name instead.
            </Text>
          ) : null}

          {role === 'manufacturer' ? (
            <AuthTextField
              icon="mail-outline"
              placeholder="Business email"
              value={authDraft.email}
              onChangeText={(email) => {
                updateAuthDraft({ email });
                setTouched((p) => ({ ...p, email: true }));
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              error={emailError}
              isValid={!validateEmail(authDraft.email) && Boolean(touched.email)}
            />
          ) : null}

          <AuthTextField
            icon="call-outline"
            placeholder="Phone (0244…)"
            value={userProfile.phone}
            onChangeText={(phone) => patch({ phone }, 'phone')}
            keyboardType="phone-pad"
            error={phoneError}
            isValid={!validateGhanaPhone(userProfile.phone) && Boolean(touched.phone)}
          />

          <AuthTextField
            icon="logo-whatsapp"
            placeholder="WhatsApp (optional — same as phone OK)"
            value={userProfile.whatsapp}
            onChangeText={(whatsapp) => patch({ whatsapp }, 'whatsapp')}
            keyboardType="phone-pad"
            error={whatsappError}
            isValid={
              !validateOptionalWhatsApp(userProfile.whatsapp) &&
              Boolean(userProfile.whatsapp.trim()) &&
              Boolean(touched.whatsapp)
            }
          />

          <Text style={styles.section}>Location</Text>
          <Text style={styles.hint}>Region</Text>
          <View style={styles.chips}>
            {regions.map((region) => {
              const active = userProfile.region === region;
              return (
                <Pressable
                  key={region}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => patch({ region }, 'region')}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {region}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {regionError ? <Text style={styles.errorText}>{regionError}</Text> : null}
          <Pressable onPress={() => setShowAllRegions((v) => !v)}>
            <Text style={styles.linkText}>
              {showAllRegions ? 'Show fewer regions' : 'Show all regions'}
            </Text>
          </Pressable>

          <AuthTextField
            icon="home-outline"
            placeholder="Town / community"
            value={userProfile.town}
            onChangeText={(town) => patch({ town }, 'town')}
            error={townError}
            isValid={
              !validateRequiredText(userProfile.town, 'Town') && Boolean(touched.town)
            }
          />

          <AuthTextField
            icon="location-outline"
            placeholder={
              role === 'manufacturer'
                ? 'Plant / facility address'
                : 'Landmark or directions (for pickup)'
            }
            value={userProfile.address}
            onChangeText={(address) => patch({ address }, 'address')}
            error={addressError}
            isValid={
              !validateRequiredText(userProfile.address, 'Address', { min: 5 }) &&
              Boolean(touched.address)
            }
          />

          {role === 'manufacturer' ? (
            <>
              <Text style={styles.section}>Plant focus</Text>
              <View style={styles.chips}>
                {FOCUS_OPTIONS.map((opt) => {
                  const active = userProfile.productFocus === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => patch({ productFocus: opt.key }, 'productFocus')}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {focusError ? <Text style={styles.errorText}>{focusError}</Text> : null}

              <AuthTextField
                icon="cube-outline"
                placeholder="Monthly husk demand (bags, optional)"
                value={userProfile.monthlyDemand}
                onChangeText={(monthlyDemand) =>
                  patch({ monthlyDemand }, 'monthlyDemand')
                }
                keyboardType="number-pad"
                error={demandError}
                isValid={
                  !validatePositiveNumber(userProfile.monthlyDemand, 'Demand', {
                    optional: true,
                  }) &&
                  Boolean(userProfile.monthlyDemand.trim()) &&
                  Boolean(touched.monthlyDemand)
                }
              />
            </>
          ) : null}

          {role === 'farmer' ? (
            <>
              <Text style={styles.section}>Supply</Text>
              <AuthTextField
                icon="leaf-outline"
                placeholder="Weekly husk bags (optional)"
                value={userProfile.weeklyVolume}
                onChangeText={(weeklyVolume) =>
                  patch({ weeklyVolume }, 'weeklyVolume')
                }
                keyboardType="number-pad"
                error={volumeError}
                isValid={
                  !validatePositiveNumber(userProfile.weeklyVolume, 'Volume', {
                    optional: true,
                  }) &&
                  Boolean(userProfile.weeklyVolume.trim()) &&
                  Boolean(touched.weeklyVolume)
                }
              />
            </>
          ) : null}

          <Text style={styles.section}>Ghana Card verification</Text>
          <Text style={styles.hint}>
            We store your card photo to verify you before trades. NIA biometric
            checks can be connected later.
          </Text>
          <AuthTextField
            icon="card-outline"
            placeholder="GHA-XXXXXXXXX-X"
            value={userProfile.ghanaCardNumber}
            onChangeText={(raw) =>
              patch({ ghanaCardNumber: formatGhanaCardInput(raw) }, 'ghanaCardNumber')
            }
            autoCapitalize="characters"
            error={cardError}
            isValid={
              !validateGhanaCardNumber(userProfile.ghanaCardNumber) &&
              Boolean(touched.ghanaCardNumber)
            }
          />

          <Pressable
            style={[
              styles.uploadCard,
              userProfile.ghanaCardUri && styles.uploadCardDone,
              cardUploadError && styles.uploadCardError,
            ]}
            onPress={pickGhanaCard}
          >
            {userProfile.ghanaCardUri ? (
              <Image
                source={{ uri: userProfile.ghanaCardUri }}
                style={styles.cardPreview}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.uploadEmpty}>
                <View style={styles.uploadIcon}>
                  <Ionicons name="cloud-upload-outline" size={22} color={theme.ctaText} />
                </View>
                <Text style={styles.uploadTitle}>Upload Ghana Card</Text>
                <Text style={styles.uploadSub}>Clear front photo · JPG or PNG</Text>
              </View>
            )}
          </Pressable>
          {cardUploadError ? (
            <Text style={styles.errorText}>{cardUploadError}</Text>
          ) : null}
          {userProfile.ghanaCardUri ? (
            <Pressable onPress={pickGhanaCard}>
              <Text style={styles.linkText}>Replace card photo</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={styles.checkRow}
            onPress={() =>
              patch({ showContactOnMarket: !userProfile.showContactOnMarket })
            }
          >
            <View
              style={[
                styles.checkbox,
                userProfile.showContactOnMarket && styles.checkboxOn,
              ]}
            >
              {userProfile.showContactOnMarket ? (
                <Ionicons name="checkmark" size={14} color={theme.ctaText} />
              ) : null}
            </View>
            <Text style={styles.checkText}>
              Show my phone on the marketplace so others can contact me
            </Text>
          </Pressable>

          <PrimaryCtaButton
            label={userProfile.completed ? 'Save changes' : 'Save & continue'}
            onPress={onSubmit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    flex: { flex: 1 },
    scroll: {
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(8),
    },
    eyebrow: {
      color: theme.accent,
      fontSize: moderateScale(11),
      fontWeight: '800',
      letterSpacing: 1,
      marginBottom: verticalScale(6),
    },
    title: {
      color: theme.text,
      fontSize: moderateScale(26),
      fontWeight: '800',
    },
    subtitle: {
      marginTop: verticalScale(6),
      marginBottom: verticalScale(18),
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(20),
    },
    section: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
      marginTop: verticalScale(8),
      marginBottom: verticalScale(10),
    },
    hint: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      marginBottom: verticalScale(8),
      lineHeight: moderateScale(17),
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: scale(8),
      marginBottom: verticalScale(8),
    },
    chip: {
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(8),
      borderRadius: moderateScale(999),
      borderWidth: 1.5,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    chipActive: {
      borderColor: theme.accent,
      backgroundColor: theme.mode === 'dark' ? '#121A0E' : '#F3F8EF',
    },
    chipText: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '600',
    },
    chipTextActive: {
      color: theme.accent,
      fontWeight: '800',
    },
    linkText: {
      color: theme.accent,
      fontWeight: '700',
      fontSize: moderateScale(12),
      marginBottom: verticalScale(10),
    },
    errorText: {
      color: theme.danger,
      fontSize: moderateScale(12),
      marginBottom: verticalScale(8),
    },
    uploadCard: {
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: theme.border,
      borderRadius: moderateScale(16),
      overflow: 'hidden',
      backgroundColor: theme.bgMuted,
      marginBottom: verticalScale(8),
      minHeight: verticalScale(120),
    },
    uploadCardDone: {
      borderStyle: 'solid',
      borderColor: theme.accent,
    },
    uploadCardError: {
      borderColor: theme.danger,
    },
    uploadEmpty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: verticalScale(22),
      paddingHorizontal: scale(16),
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
      fontWeight: '800',
      fontSize: moderateScale(14),
    },
    uploadSub: {
      marginTop: 2,
      color: theme.textMuted,
      fontSize: moderateScale(12),
    },
    cardPreview: {
      width: '100%',
      height: verticalScale(140),
    },
    checkRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(10),
      marginTop: verticalScale(8),
      marginBottom: verticalScale(18),
    },
    checkbox: {
      width: moderateScale(20),
      height: moderateScale(20),
      borderRadius: moderateScale(6),
      borderWidth: 1.5,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
      backgroundColor: theme.bgElevated,
    },
    checkboxOn: {
      backgroundColor: theme.cta,
      borderColor: theme.cta,
    },
    checkText: {
      flex: 1,
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(18),
    },
  });
}
