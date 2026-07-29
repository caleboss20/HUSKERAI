import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { ApiError } from '../api';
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
  /** A grade the farmer picked before scanning, kept only to show a mismatch note once the
   * scanner verifies - never sent to the backend (the model always has final say on grade). */
  const [guessedGrade, setGuessedGrade] = useState<(typeof GRADES)[number] | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(
    existing?.imageUri ?? null,
  );
  const [imageError, setImageError] = useState(false);
  const [priceTouched, setPriceTouched] = useState(existing?.priceGhs != null);
  const [submitting, setSubmitting] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [createdListingId, setCreatedListingId] = useState<string | null>(
    existing?.id ?? null,
  );
  const [draftReady, setDraftReady] = useState(editing);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrated = useRef(false);

  // A verified scan always wins over a pre-scan guess, whenever it lands - not gated to mount,
  // since the farmer may leave this screen to scan and come back to the same instance.
  useEffect(() => {
    if (editing || !isRawHusk || !scanResult.id) return;
    if (scanResult.grade === 'A' || scanResult.grade === 'B' || scanResult.grade === 'C') {
      setGrade(scanResult.grade);
    }
  }, [editing, isRawHusk, scanResult.id, scanResult.grade]);

  useEffect(() => {
    if (editing || priceTouched || !isRawHusk) return;
    if (scanResult.pricePerBagGhs != null) {
      setPrice(String(Math.round(scanResult.pricePerBagGhs)));
    }
  }, [editing, priceTouched, isRawHusk, scanResult.pricePerBagGhs]);

  const gradeLocked = editing || Boolean(scanResult.id);
  const gradeMismatchNote =
    isRawHusk && scanResult.id && guessedGrade && scanResult.grade && guessedGrade !== scanResult.grade
      ? `You estimated Grade ${guessedGrade} — the scanner verified Grade ${scanResult.grade}. Using the verified grade.`
      : null;

  const unitPriceGhs = Number(price) || 0;
  const totalGhs = isRawHusk ? unitPriceGhs * bags : unitPriceGhs;

  useEffect(() => {
    if (editing || hydrated.current) return;
    hydrated.current = true;

    let cancelled = false;

    const applyFreshDefaultsFromScan = () => {
      if (kind !== 'raw_husk') return;
      if (scanResult.grade === 'A' || scanResult.grade === 'B' || scanResult.grade === 'C') {
        setGrade(scanResult.grade);
      }
      if (scanResult.imageUri) {
        setImageUri(scanResult.imageUri);
      }
      if (scanResult.estimatedBags && scanResult.estimatedBags > 0) {
        setBags(scanResult.estimatedBags);
      }
    };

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
        setBags(scanResult.estimatedBags && scanResult.estimatedBags > 0 ? scanResult.estimatedBags : 1);
        if (!cancelled) setDraftReady(true);
        return;
      }

      const draft = await loadListingDraft();
      if (cancelled) return;

      // An orphaned draft for a different listing kind isn't shown or reused - clear it rather
      // than leaving it to accumulate silently.
      if (draft && draft.kind !== kind) {
        void clearListingDraft();
      }

      if (draft && draft.kind === kind && (draft.title.trim() || draft.imageUri)) {
        Alert.alert(
          'Continue your draft?',
          'You have an unfinished listing draft. Continue where you left off, or start fresh?',
          [
            {
              text: 'Discard',
              style: 'destructive',
              onPress: () => {
                void clearListingDraft();
                applyFreshDefaultsFromScan();
                setDraftReady(true);
              },
            },
            {
              text: 'Continue',
              onPress: () => {
                setTitle(draft.title);
                setProductType(draft.productType);
                setPrice(draft.price);
                setPriceTouched(true);
                setBags(draft.bags);
                setGrade(draft.grade);
                setImageUri(draft.imageUri);
                setDraftReady(true);
              },
            },
          ],
          { cancelable: false },
        );
        return;
      }

      applyFreshDefaultsFromScan();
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
        price,
        bags,
        grade,
        imageUri,
        updatedAt: Date.now(),
      });
    }, 400);

    return () => {
      if (draftTimer.current) clearTimeout(draftTimer.current);
    };
  }, [editing, draftReady, kind, title, productType, price, bags, grade, imageUri]);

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

  // A raw-husk listing always needs a verified scan behind it - the model determines the grade,
  // never the farmer, even when they started by picking a guess grade above.
  const needsScan = isRawHusk && !editing && !scanResult.id;

  const canSubmit =
    title.trim().length > 0 &&
    productType.trim().length > 0 &&
    Number.isFinite(unitPriceGhs) &&
    unitPriceGhs > 0 &&
    (!isRawHusk || bags >= 1) &&
    !needsScan &&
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

  const handleSubmit = async () => {
    if (submitting) return;
    if (!imageUri) {
      setImageError(true);
      return;
    }
    if (!canSubmit || !userRole || !perms.canCreateListing) return;

    setSubmitting(true);
    try {
      let listingIdOut: string | null = listingId ?? null;

      if (editing && listingId) {
        await updateListing(listingId, {
          title: title.trim(),
          productType: productType.trim(),
          priceGhs: unitPriceGhs,
          quantityBags: kind === 'processed' ? bags : undefined,
        });
        listingIdOut = listingId;
      } else {
        // Grade always comes from the scan server-side (scanId), never this screen's grade
        // state. Bags is the farmer's declared count either way - the AI's own estimate is only
        // the default that seeded the stepper, since the buyer can verify the count themselves.
        const created = await createListing({
          kind,
          sellerRole: userRole,
          title: title.trim(),
          productType: productType.trim(),
          priceGhs: unitPriceGhs,
          quantityBags: bags,
          scanId: kind === 'raw_husk' ? (scanResult.id ?? undefined) : undefined,
        });
        listingIdOut = created.id;
        void clearListingDraft();
      }

      setCreatedListingId(listingIdOut);
      setSuccessOpen(true);
    } catch (err) {
      Alert.alert(
        'Could not publish listing',
        err instanceof ApiError ? err.message : 'Please check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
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
              {scanResult.id
                ? 'Verified by your husk scan. Rescan to update the grade and price.'
                : 'The scanner always determines the final grade — pick your best guess for now, then scan to verify before publishing.'}
            </Text>
            <View style={styles.gradeRow}>
              {GRADES.map((g) => {
                const active = grade === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => {
                      if (!gradeLocked) {
                        setGrade(g);
                        setGuessedGrade(g);
                      }
                    }}
                    style={[
                      styles.gradeChip,
                      active && styles.gradeChipActive,
                      gradeLocked && !active && styles.gradeChipLocked,
                    ]}
                  >
                    <Text style={[styles.gradeText, active && styles.gradeTextActive]}>
                      Grade {g}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {gradeMismatchNote ? (
              <View style={styles.mismatchNote}>
                <Ionicons name="information-circle-outline" size={moderateScale(14)} color={theme.textMuted} />
                <Text style={styles.mismatchNoteText}>{gradeMismatchNote}</Text>
              </View>
            ) : null}
            {!scanResult.id && !editing ? (
              <Pressable
                style={styles.scanHint}
                onPress={openScanForGrade}
                accessibilityRole="button"
                accessibilityLabel="Scan husks to verify grade"
              >
                <Ionicons name="scan-outline" size={moderateScale(16)} color={theme.accent} />
                <Text style={styles.scanHintText}>Scan husks to verify grade & get an AI price</Text>
                <Ionicons name="chevron-forward" size={moderateScale(14)} color={theme.accent} />
              </Pressable>
            ) : null}

            <Text style={styles.label}>Bags / sacs</Text>
            <Text style={styles.hint}>
              {scanResult.estimatedBags && scanResult.estimatedBags > 0
                ? `AI estimated ${scanResult.estimatedBags} sac${scanResult.estimatedBags === 1 ? '' : 's'} from scan weight${scanResult.estimatedWeightKg != null ? ` (~${scanResult.estimatedWeightKg} kg fresh)` : ''}. Adjust after counting — buyers can verify the count themselves.`
                : 'Set the number of bags. Buyers can verify the count themselves before finalizing.'}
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

            <Text style={styles.label}>Price per bag (GHS)</Text>
            <Text style={styles.hint}>
              {scanResult.pricePerBagGhs != null
                ? `AI suggested GHS ${Math.round(scanResult.pricePerBagGhs)}/bag from this scan's grade and weight — adjust if you want a different asking price.`
                : 'Scan your husks to get an AI-suggested price, or set your own asking price.'}
            </Text>
            <TextInput
              style={styles.input}
              value={price}
              onChangeText={(t) => {
                setPrice(t);
                setPriceTouched(true);
              }}
              onBlur={persistDraftNow}
              placeholder="e.g. 120"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
            />

            <View style={styles.aiPriceCard}>
              <View style={styles.aiPriceRow}>
                <Text style={styles.aiPriceKey}>Bags</Text>
                <Text style={styles.aiPriceVal}>{bags}</Text>
              </View>
              {scanResult.estimatedWeightKg != null ? (
                <View style={styles.aiPriceRow}>
                  <Text style={styles.aiPriceKey}>Est. fresh weight</Text>
                  <Text style={styles.aiPriceMuted}>~{scanResult.estimatedWeightKg} kg</Text>
                </View>
              ) : null}
              <View style={styles.aiDivider} />
              <View style={styles.aiPriceRow}>
                <Text style={styles.aiTotalKey}>Estimated total</Text>
                <Text style={styles.aiTotalVal}>GHS {totalGhs}</Text>
              </View>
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

        {needsScan ? (
          <Text style={styles.errorText}>Scan your husks to verify the grade before publishing.</Text>
        ) : null}

        {needsScan ? (
          <PrimaryCtaButton
            label="Scan husks to verify grade"
            onPress={openScanForGrade}
            style={styles.cta}
          />
        ) : (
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
        )}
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
    mismatchNote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(6),
      marginTop: verticalScale(2),
      marginBottom: verticalScale(8),
    },
    mismatchNoteText: {
      flex: 1,
      color: theme.textMuted,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(16),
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
      backgroundColor: 'rgba(0,0,0,0.45)',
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
