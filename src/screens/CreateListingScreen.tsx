import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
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
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { PrimaryCtaButton } from '../components/PrimaryCtaButton';
import { useApp } from '../context/AppContext';
import {
  createListing,
  getListingById,
  updateListing,
  type ListingKind,
} from '../data/marketplace';
import { getRolePermissions } from '../data/rolePermissions';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { RootStackParamList } from '../navigation/types';
import {
  clearListingDraft,
  loadListingDraft,
  saveListingDraft,
} from '../utils/listingDraft';
import { estimateListingPrice } from '../utils/aiPriceEstimate';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateListing'>;

const GRADES = ['A', 'B', 'C'] as const;

export function CreateListingScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { userRole, endBuyerCategory, authDraft, userProfile, scanResult } =
    useApp();
  const perms = getRolePermissions(userRole, endBuyerCategory);

  const listingId = route.params?.listingId;
  const fromScan = Boolean(route.params?.fromScan);
  const editing = Boolean(listingId);
  const existing = listingId ? getListingById(listingId) : undefined;

  const defaultKind: ListingKind =
    existing?.kind ??
    (perms.canSellProcessed && !perms.canSellHusks ? 'processed' : 'raw_husk');

  const [kind] = useState<ListingKind>(defaultKind);
  const isRawHusk = kind === 'raw_husk';
  const [title, setTitle] = useState(existing?.title ?? '');
  const [productType, setProductType] = useState(
    existing?.productType ?? (kind === 'raw_husk' ? 'Raw husk' : 'Poultry feed'),
  );
  const [price, setPrice] = useState(
    existing?.priceGhs != null ? String(existing.priceGhs) : '',
  );
  const [bags, setBags] = useState(
    existing?.quantityBags && existing.quantityBags > 0
      ? existing.quantityBags
      : 1,
  );
  const [grade, setGrade] = useState<(typeof GRADES)[number]>(
    existing?.grade === 'A' || existing?.grade === 'B' || existing?.grade === 'C'
      ? existing.grade
      : 'A',
  );
  const [imageUri, setImageUri] = useState<string | null>(
    existing?.imageUri ?? null,
  );
  const [imageError, setImageError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [createdListingId, setCreatedListingId] = useState<string | null>(
    existing?.id ?? null,
  );
  const [draftReady, setDraftReady] = useState(editing);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrated = useRef(false);

  const aiEstimate = useMemo(() => {
    if (!isRawHusk) return null;
    return estimateListingPrice({
      grade,
      moisture: scanResult.moisture,
      estimatedWeightKg: scanResult.estimatedWeightKg,
      confidence: scanResult.confidence,
    });
  }, [
    isRawHusk,
    grade,
    scanResult.moisture,
    scanResult.estimatedWeightKg,
    scanResult.confidence,
  ]);

  const unitPriceGhs = isRawHusk
    ? (aiEstimate?.pricePerBagGhs ?? 0)
    : Number(price);
  const totalGhs = isRawHusk ? unitPriceGhs * bags : unitPriceGhs;

  useEffect(() => {
    if (editing || hydrated.current) return;
    hydrated.current = true;

    let cancelled = false;

    (async () => {
      if (fromScan && kind === 'raw_husk') {
        if (
          scanResult.grade === 'A' ||
          scanResult.grade === 'B' ||
          scanResult.grade === 'C'
        ) {
          setGrade(scanResult.grade);
        }
        if (scanResult.imageUri) {
          setImageUri(scanResult.imageUri);
        }
        if (!title.trim() && scanResult.grade) {
          setTitle(`Grade ${scanResult.grade} cocoa husks`);
        }
        const suggested =
          scanResult.estimatedBags && scanResult.estimatedBags > 0
            ? scanResult.estimatedBags
            : estimateListingPrice({
                grade:
                  scanResult.grade === 'B' || scanResult.grade === 'C'
                    ? scanResult.grade
                    : 'A',
                moisture: scanResult.moisture,
                estimatedWeightKg: scanResult.estimatedWeightKg,
                confidence: scanResult.confidence,
              }).suggestedBags;
        setBags(suggested);
        if (!cancelled) setDraftReady(true);
        return;
      }

      const draft = await loadListingDraft();
      if (cancelled) return;

      if (draft && draft.kind === kind) {
        setTitle(draft.title);
        setProductType(draft.productType);
        setPrice(draft.price);
        setBags(draft.bags);
        setGrade(draft.grade);
        setImageUri(draft.imageUri);
      } else if (kind === 'raw_husk') {
        if (
          scanResult.grade === 'A' ||
          scanResult.grade === 'B' ||
          scanResult.grade === 'C'
        ) {
          setGrade(scanResult.grade);
        }
        if (scanResult.imageUri) {
          setImageUri(scanResult.imageUri);
        }
        if (scanResult.estimatedBags && scanResult.estimatedBags > 0) {
          setBags(scanResult.estimatedBags);
        }
      }

      setDraftReady(true);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, fromScan, kind]);

  useEffect(() => {
    if (editing || !draftReady) return;

    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      void saveListingDraft({
        kind,
        title,
        productType,
        price: isRawHusk ? String(unitPriceGhs) : price,
        bags,
        grade,
        imageUri,
        updatedAt: Date.now(),
      });
    }, 400);

    return () => {
      if (draftTimer.current) clearTimeout(draftTimer.current);
    };
  }, [
    editing,
    draftReady,
    kind,
    title,
    productType,
    price,
    bags,
    grade,
    imageUri,
    isRawHusk,
    unitPriceGhs,
  ]);

  const sellerName = useMemo(() => {
    const name = authDraft.fullName?.trim();
    if (name) return name;
    if (userRole === 'manufacturer') {
      return userProfile.businessName.trim() || 'My mill';
    }
    return 'My farm';
  }, [authDraft.fullName, userRole, userProfile.businessName]);

  const location = useMemo(() => {
    const parts = [userProfile.town, userProfile.region].filter(Boolean);
    return parts.length ? parts.join(', ') : 'Ghana';
  }, [userProfile.town, userProfile.region]);

  const canSubmit =
    title.trim().length > 0 &&
    productType.trim().length > 0 &&
    Number.isFinite(unitPriceGhs) &&
    unitPriceGhs > 0 &&
    (!isRawHusk || bags >= 1) &&
    Boolean(imageUri);

  const changeBags = (delta: number) => {
    setBags((prev) => Math.min(99, Math.max(1, prev + delta)));
  };

  const applyPickedAsset = (asset: ImagePicker.ImagePickerAsset) => {
    const uri =
      asset.base64 != null
        ? `data:image/jpeg;base64,${asset.base64}`
        : asset.uri;
    setImageUri(uri);
    setImageError(false);
  };

  const pickFromLibrary = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      applyPickedAsset(result.assets[0]);
    }
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      applyPickedAsset(result.assets[0]);
    }
  };

  const persistDraftNow = () => {
    if (editing) return;
    void saveListingDraft({
      kind,
      title,
      productType,
      price: isRawHusk ? String(unitPriceGhs) : price,
      bags,
      grade,
      imageUri,
      updatedAt: Date.now(),
    });
  };

  const handleSubmit = () => {
    if (submitting) return;
    if (!imageUri) {
      setImageError(true);
      return;
    }
    if (!canSubmit || !userRole || !perms.canCreateListing) return;

    const gradeNote =
      kind === 'raw_husk' && grade === 'A'
        ? `Fresh Grade A husks for feed · ${bags} bag${bags === 1 ? '' : 's'} · AI-priced.`
        : kind === 'raw_husk' && grade === 'B'
          ? `Grade B husks for mixed feed · ${bags} bag${bags === 1 ? '' : 's'} · AI-priced.`
          : kind === 'raw_husk'
            ? `Grade C husks for biochar/compost · ${bags} bag${bags === 1 ? '' : 's'} · AI-priced.`
            : title.trim();

    setSubmitting(true);

    // Simulate backend create/update latency
    setTimeout(() => {
      let listingIdOut: string | null = listingId ?? null;

      if (editing && listingId) {
        updateListing(listingId, {
          title: title.trim(),
          productType: productType.trim(),
          ...(kind === 'raw_husk'
            ? { grade, quantityBags: bags, aiPriced: true }
            : {}),
          priceGhs: unitPriceGhs,
          imageUri,
          about: gradeNote,
          phone: userProfile.showContactOnMarket ? userProfile.phone : undefined,
          whatsapp: userProfile.showContactOnMarket
            ? userProfile.whatsapp || userProfile.phone
            : undefined,
        });
        listingIdOut = listingId;
      } else if (userRole) {
        const created = createListing({
          kind,
          sellerRole: userRole,
          sellerName,
          title: title.trim(),
          productType: productType.trim(),
          grade: kind === 'raw_husk' ? grade : undefined,
          priceGhs: unitPriceGhs,
          quantityBags: kind === 'raw_husk' ? bags : undefined,
          aiPriced: kind === 'raw_husk',
          location,
          phone: userProfile.showContactOnMarket ? userProfile.phone : undefined,
          whatsapp: userProfile.showContactOnMarket
            ? userProfile.whatsapp || userProfile.phone
            : undefined,
          imageUri,
          about: gradeNote,
        });
        listingIdOut = created.id;
        void clearListingDraft();
      }

      setCreatedListingId(listingIdOut);
      setSubmitting(false);
      setSuccessOpen(true);
    }, 1400);
  };

  const openScanForGrade = () => {
    navigation.navigate('Main', { screen: 'Scan' });
  };

  const goToMarket = () => {
    setSuccessOpen(false);
    navigation.navigate('Main', {
      screen: 'Marketplace',
      params: { tab: 'mine' },
    });
  };

  const viewListing = () => {
    setSuccessOpen(false);
    if (createdListingId) {
      navigation.replace('ListingDetail', { listingId: createdListingId });
      return;
    }
    goToMarket();
  };

  if (!perms.canCreateListing) {
    return (
      <View style={[styles.root, styles.centered, { paddingTop: insets.top }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Text style={styles.successTitle}>Listing not available</Text>
        <Text style={styles.successBody}>
          Your role buys products — it does not sell husks or list goods.
        </Text>
        <PrimaryCtaButton
          label="Back"
          onPress={() => navigation.goBack()}
          style={styles.successCta}
        />
      </View>
    );
  }

  if (editing && !existing) {
    return (
      <View style={[styles.root, styles.centered, { paddingTop: insets.top }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Text style={styles.successTitle}>Listing not found</Text>
        <Text style={styles.successBody}>
          This listing may have been deleted.
        </Text>
        <PrimaryCtaButton
          label="Back"
          onPress={() => navigation.goBack()}
          style={styles.successCta}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { paddingTop: insets.top + verticalScale(8) }]}>
        <Pressable
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {editing
            ? 'Edit listing'
            : kind === 'raw_husk'
              ? 'List husks'
              : 'List product'}
        </Text>
        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + verticalScale(24) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.label}>
          {kind === 'raw_husk' ? 'Husk photo' : 'Product photo'}
        </Text>
        <Pressable
          style={[
            styles.photoCard,
            imageUri && styles.photoCardDone,
            imageError && !imageUri && styles.photoCardError,
          ]}
          onPress={pickFromLibrary}
          accessibilityLabel="Upload listing photo"
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.photoPreview} resizeMode="cover" />
          ) : (
            <View style={styles.photoEmpty}>
              <View style={styles.photoIcon}>
                <Ionicons name="camera-outline" size={22} color={theme.ctaText} />
              </View>
              <Text style={styles.photoTitle}>
                {kind === 'raw_husk' ? 'Add husk photo' : 'Add product photo'}
              </Text>
              <Text style={styles.photoSub}>Required · clear daylight photo</Text>
            </View>
          )}
        </Pressable>

        <View style={styles.photoActions}>
          <Pressable
            style={styles.photoActionBtn}
            onPress={takePhoto}
            accessibilityLabel="Take photo with camera"
          >
            <Ionicons name="camera-outline" size={moderateScale(16)} color={theme.text} />
            <Text style={styles.photoActionText}>Camera</Text>
          </Pressable>
          <Pressable
            style={styles.photoActionBtn}
            onPress={pickFromLibrary}
            accessibilityLabel="Choose photo from library"
          >
            <Ionicons name="images-outline" size={moderateScale(16)} color={theme.text} />
            <Text style={styles.photoActionText}>
              {imageUri ? 'Replace' : 'Library'}
            </Text>
          </Pressable>
        </View>

        {imageError && !imageUri ? (
          <Text style={styles.errorText}>Add a photo before publishing</Text>
        ) : null}

        <Text style={styles.label}>Title</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          onBlur={persistDraftNow}
          placeholder={
            kind === 'raw_husk'
              ? 'e.g. Grade A fresh husks'
              : 'e.g. Poultry feed mix'
          }
          placeholderTextColor={theme.textMuted}
        />

        <Text style={styles.label}>Product type</Text>
        <TextInput
          style={styles.input}
          value={productType}
          onChangeText={setProductType}
          onBlur={persistDraftNow}
          placeholder={kind === 'raw_husk' ? 'Raw husk' : 'Poultry feed'}
          placeholderTextColor={theme.textMuted}
        />

        {kind === 'raw_husk' ? (
          <>
            <Text style={styles.label}>Grade</Text>
            <Text style={styles.hint}>
              {fromScan || scanResult.grade
                ? 'Locked from your husk scan. Rescan to update grade and AI price.'
                : 'Grade A = fresh for feed. Scan husks so AI can set price from weight & moisture.'}
            </Text>
            <View style={styles.gradeRow}>
              {GRADES.map((g) => {
                const active = grade === g;
                const locked = fromScan || Boolean(scanResult.grade);
                return (
                  <Pressable
                    key={g}
                    onPress={() => {
                      if (!locked) setGrade(g);
                    }}
                    style={[
                      styles.gradeChip,
                      active && styles.gradeChipActive,
                      locked && !active && styles.gradeChipLocked,
                    ]}
                  >
                    <Text style={[styles.gradeText, active && styles.gradeTextActive]}>
                      Grade {g}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {!fromScan ? (
              <Pressable
                style={styles.scanHint}
                onPress={openScanForGrade}
                accessibilityRole="button"
                accessibilityLabel="Don't know grade? Scan husks"
              >
                <Ionicons name="scan-outline" size={moderateScale(16)} color={theme.accent} />
                <Text style={styles.scanHintText}>Scan husks for AI grade & price</Text>
                <Ionicons name="chevron-forward" size={moderateScale(14)} color={theme.accent} />
              </Pressable>
            ) : null}

            <Text style={styles.label}>Bags / sacs</Text>
            <Text style={styles.hint}>
              AI estimated{' '}
              {aiEstimate?.suggestedBags ?? scanResult.estimatedBags ?? 1} sac
              {(aiEstimate?.suggestedBags ?? scanResult.estimatedBags ?? 1) === 1
                ? ''
                : 's'}{' '}
              from scan weight
              {aiEstimate ? ` (~${aiEstimate.estimatedWeightKg} kg)` : ''}. Adjust if you
              have more or fewer.
            </Text>
            <View style={styles.stepper}>
              <Pressable
                style={styles.stepBtn}
                onPress={() => changeBags(-1)}
                accessibilityLabel="Fewer bags"
              >
                <Ionicons name="remove" size={22} color={theme.text} />
              </Pressable>
              <Text style={styles.bagsValue}>{bags}</Text>
              <Pressable
                style={styles.stepBtn}
                onPress={() => changeBags(1)}
                accessibilityLabel="More bags"
              >
                <Ionicons name="add" size={22} color={theme.text} />
              </Pressable>
            </View>

            <Text style={styles.label}>AI price estimate</Text>
            <View style={styles.aiPriceCard}>
              <View style={styles.aiPriceRow}>
                <Text style={styles.aiPriceKey}>Per bag</Text>
                <Text style={styles.aiPriceVal}>GHS {unitPriceGhs}</Text>
              </View>
              <View style={styles.aiPriceRow}>
                <Text style={styles.aiPriceKey}>Bags</Text>
                <Text style={styles.aiPriceVal}>{bags}</Text>
              </View>
              {aiEstimate?.marketHintGhs ? (
                <View style={styles.aiPriceRow}>
                  <Text style={styles.aiPriceKey}>Market hint</Text>
                  <Text style={styles.aiPriceMuted}>
                    ~GHS {aiEstimate.marketHintGhs} / bag
                  </Text>
                </View>
              ) : null}
              <View style={styles.aiDivider} />
              <View style={styles.aiPriceRow}>
                <Text style={styles.aiTotalKey}>Estimated total</Text>
                <Text style={styles.aiTotalVal}>GHS {totalGhs}</Text>
              </View>
              <Text style={styles.aiNote}>
                {aiEstimate?.note ??
                  'Price set by AI from grade, moisture, and weight — not editable.'}
              </Text>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.label}>Price (GHS per bag)</Text>
            <TextInput
              style={styles.input}
              value={price}
              onChangeText={setPrice}
              onBlur={persistDraftNow}
              placeholder="e.g. 120"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
            />
          </>
        )}

        <Text style={styles.metaLine}>
          Shows in market as {sellerName} · {location}
          {isRawHusk ? ` · ${bags} bag${bags === 1 ? '' : 's'}` : ''}
        </Text>

        <PrimaryCtaButton
          label={
            submitting
              ? editing
                ? 'Saving…'
                : 'Publishing…'
              : editing
                ? 'Save changes'
                : 'Publish listing'
          }
          onPress={handleSubmit}
          style={[
            styles.cta,
            (!canSubmit || submitting) && styles.ctaDisabled,
          ]}
        />
      </ScrollView>

      <Modal visible={submitting} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.overlayCard}>
            <ActivityIndicator size="large" color={theme.cta} />
            <Text style={styles.overlayTitle}>
              {editing ? 'Updating listing…' : 'Publishing listing…'}
            </Text>
            <Text style={styles.overlaySub}>
              Connecting to market — this only takes a moment
            </Text>
          </View>
        </View>
      </Modal>

      <Modal
        visible={successOpen}
        transparent
        animationType="fade"
        onRequestClose={goToMarket}
      >
        <View style={styles.overlay}>
          <View style={styles.successCard}>
            <View style={styles.successIcon}>
              <Ionicons
                name="checkmark"
                size={moderateScale(36)}
                color={theme.ctaText}
              />
            </View>
            <Text style={styles.successTitle}>
              {editing ? 'Listing updated' : 'Successfully created'}
            </Text>
            <Text style={styles.successBody}>
              {kind === 'raw_husk'
                ? 'Your husks are live. Manufacturers can see them in the marketplace now.'
                : 'Your product is live. Buyers can see it in the marketplace now.'}
            </Text>
            <PrimaryCtaButton
              label="View in marketplace"
              onPress={goToMarket}
              style={styles.successCta}
            />
            {createdListingId ? (
              <Pressable style={styles.secondaryLink} onPress={viewListing}>
                <Text style={styles.secondaryLinkText}>Open listing</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    centered: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: scale(28),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: scale(12),
      paddingBottom: verticalScale(10),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    backBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      alignItems: 'center',
      justifyContent: 'center',
    },
    backBtnPlaceholder: {
      width: moderateScale(40),
    },
    headerTitle: {
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '800',
    },
    content: {
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(16),
    },
    label: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '700',
      marginBottom: verticalScale(8),
      marginTop: verticalScale(10),
    },
    hint: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(17),
      marginBottom: verticalScale(10),
      marginTop: -verticalScale(4),
    },
    photoCard: {
      borderWidth: StyleSheet.hairlineWidth,
      borderStyle: 'dashed',
      borderColor: theme.border,
      borderRadius: moderateScale(16),
      overflow: 'hidden',
      backgroundColor: theme.bgMuted,
      minHeight: verticalScale(160),
      marginBottom: verticalScale(6),
    },
    photoCardDone: {
      borderStyle: 'solid',
      borderColor: theme.accent,
    },
    photoCardError: {
      borderColor: theme.danger,
    },
    photoEmpty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: verticalScale(28),
      paddingHorizontal: scale(16),
    },
    photoIcon: {
      width: moderateScale(48),
      height: moderateScale(48),
      borderRadius: moderateScale(24),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: verticalScale(10),
    },
    photoTitle: {
      color: theme.text,
      fontWeight: '800',
      fontSize: moderateScale(15),
    },
    photoSub: {
      marginTop: 4,
      color: theme.textMuted,
      fontSize: moderateScale(12),
    },
    photoPreview: {
      width: '100%',
      height: verticalScale(180),
    },
    photoActions: {
      flexDirection: 'row',
      gap: scale(8),
      marginBottom: verticalScale(4),
    },
    photoActionBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: scale(6),
      height: verticalScale(40),
      borderRadius: moderateScale(12),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    photoActionText: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    errorText: {
      color: theme.danger,
      fontSize: moderateScale(12),
      marginBottom: verticalScale(4),
    },
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: moderateScale(12),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(12),
      fontSize: moderateScale(14),
      color: theme.text,
      backgroundColor: theme.inputBg,
    },
    gradeRow: {
      flexDirection: 'row',
      gap: scale(8),
      marginBottom: verticalScale(8),
    },
    gradeChip: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: verticalScale(10),
      borderRadius: moderateScale(12),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    gradeChipActive: {
      borderColor: theme.accent,
      backgroundColor: theme.mode === 'dark' ? '#121A0E' : '#F3F8EF',
    },
    gradeChipLocked: {
      opacity: 0.45,
    },
    gradeText: {
      color: theme.textSecondary,
      fontWeight: '700',
      fontSize: moderateScale(13),
    },
    gradeTextActive: {
      color: theme.accent,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: scale(18),
      marginBottom: verticalScale(12),
      marginTop: verticalScale(4),
    },
    stepBtn: {
      width: moderateScale(44),
      height: moderateScale(44),
      borderRadius: moderateScale(22),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bagsValue: {
      minWidth: scale(40),
      textAlign: 'center',
      color: theme.text,
      fontSize: moderateScale(28),
      fontWeight: '800',
    },
    aiPriceCard: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: moderateScale(14),
      backgroundColor: theme.bgElevated,
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(12),
      gap: verticalScale(8),
      marginBottom: verticalScale(4),
    },
    aiPriceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    aiPriceKey: {
      color: theme.textMuted,
      fontSize: moderateScale(13),
      fontWeight: '600',
    },
    aiPriceVal: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    aiPriceMuted: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      fontWeight: '600',
    },
    aiDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.border,
      marginVertical: verticalScale(2),
    },
    aiTotalKey: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '800',
    },
    aiTotalVal: {
      color: theme.accent,
      fontSize: moderateScale(18),
      fontWeight: '800',
    },
    aiNote: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      lineHeight: moderateScale(15),
      marginTop: verticalScale(2),
    },
    scanHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      paddingVertical: verticalScale(10),
      marginBottom: verticalScale(4),
    },
    scanHintText: {
      flex: 1,
      color: theme.accent,
      fontWeight: '700',
      fontSize: moderateScale(13),
    },
    metaLine: {
      marginTop: verticalScale(14),
      marginBottom: verticalScale(8),
      color: theme.textMuted,
      fontSize: moderateScale(12),
    },
    cta: {
      marginTop: verticalScale(10),
      width: '100%',
    },
    ctaDisabled: {
      opacity: 0.45,
    },
    successIcon: {
      width: moderateScale(72),
      height: moderateScale(72),
      borderRadius: moderateScale(36),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: verticalScale(16),
    },
    successTitle: {
      color: theme.text,
      fontSize: moderateScale(22),
      fontWeight: '800',
      textAlign: 'center',
      marginBottom: verticalScale(8),
    },
    successBody: {
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(20),
      textAlign: 'center',
      marginBottom: verticalScale(20),
    },
    successCta: {
      width: '100%',
    },
    overlay: {
      flex: 1,
      backgroundColor: theme.overlay,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: scale(28),
    },
    overlayCard: {
      width: '100%',
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(18),
      paddingHorizontal: scale(20),
      paddingVertical: verticalScale(28),
      alignItems: 'center',
      gap: verticalScale(10),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    overlayTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
      marginTop: verticalScale(6),
    },
    overlaySub: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      textAlign: 'center',
      lineHeight: moderateScale(17),
    },
    successCard: {
      width: '100%',
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(18),
      paddingHorizontal: scale(20),
      paddingVertical: verticalScale(24),
      alignItems: 'center',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    secondaryLink: {
      marginTop: verticalScale(14),
      paddingVertical: verticalScale(8),
    },
    secondaryLinkText: {
      color: theme.accent,
      fontWeight: '700',
      fontSize: moderateScale(14),
    },
  });
}
