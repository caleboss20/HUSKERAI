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
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { getBuyerById } from '../data/marketplace';
import type { RootStackParamList } from '../navigation/types';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import { openPhone, openWhatsApp } from '../utils/contact';

type Props = NativeStackScreenProps<RootStackParamList, 'CompanyChat'>;

type LocalMsg = {
  id: string;
  text: string;
  at: number;
  fromMe: boolean;
};

export function CompanyChatScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const buyer = useMemo(
    () => getBuyerById(route.params.buyerId),
    [route.params.buyerId],
  );
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<LocalMsg[]>([
    {
      id: '1',
      text: 'Chat with this mill about husk supply. Use WhatsApp to reach them on their phone.',
      at: Date.now() - 1000,
      fromMe: false,
    },
  ]);

  if (!buyer) {
    return (
      <View style={[styles.root, styles.centered, { paddingTop: insets.top }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Text style={styles.missing}>Company not found</Text>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.link}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const phone = buyer.whatsapp || buyer.phone;

  const sendLocal = () => {
    const text = draft.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      { id: String(Date.now()), text, at: Date.now(), fromMe: true },
    ]);
    setDraft('');
  };

  const sendWhatsApp = () => {
    if (!phone) return;
    const text =
      draft.trim() ||
      `Hello ${buyer.name}, I am a cocoa farmer on HuskerAI. I want to discuss selling husks to you.`;
    openWhatsApp(phone, text);
    setMessages((prev) => [
      ...prev,
      { id: String(Date.now()), text, at: Date.now(), fromMe: true },
    ]);
    setDraft('');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <Image source={buyer.image} style={styles.avatar} />
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {buyer.name}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {buyer.location} · Manufacturer
          </Text>
        </View>
        {phone ? (
          <Pressable style={styles.iconBtn} onPress={() => openPhone(phone)}>
            <Ionicons name="call-outline" size={18} color={theme.text} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.thread}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Message this mill</Text>
          <Text style={styles.infoBody}>
            This is a direct company chat — not HuskerBot. Send on WhatsApp so{' '}
            {buyer.name} gets your note on their phone.
          </Text>
          {phone ? (
            <Text style={styles.infoPhone}>{phone}</Text>
          ) : (
            <Text style={styles.infoPhone}>No WhatsApp number on file</Text>
          )}
        </View>

        {messages.map((m) => (
          <View
            key={m.id}
            style={[styles.bubble, m.fromMe ? styles.bubbleMe : styles.bubbleThem]}
          >
            <Text style={[styles.bubbleText, m.fromMe && styles.bubbleTextMe]}>
              {m.text}
            </Text>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: insets.bottom + verticalScale(10) }]}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder={`Message ${buyer.name}…`}
          placeholderTextColor={theme.textMuted}
          multiline
        />
        <Pressable style={styles.sendLocal} onPress={sendLocal}>
          <Ionicons name="send" size={18} color={theme.accent} />
        </Pressable>
        <Pressable
          style={[styles.waBtn, !phone && styles.waBtnDisabled]}
          onPress={sendWhatsApp}
          disabled={!phone}
        >
          <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
          <Text style={styles.waText}>WhatsApp</Text>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    centered: { alignItems: 'center', justifyContent: 'center' },
    missing: { color: theme.text, fontWeight: '800', fontSize: moderateScale(16) },
    link: { marginTop: 12, color: theme.accent, fontWeight: '700' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
      paddingHorizontal: scale(12),
      paddingBottom: verticalScale(10),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    backBtn: {
      width: moderateScale(36),
      height: moderateScale(36),
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatar: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgMuted,
    },
    headerCopy: { flex: 1, minWidth: 0 },
    headerTitle: {
      color: theme.text,
      fontWeight: '800',
      fontSize: moderateScale(16),
    },
    headerSub: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      marginTop: 1,
    },
    iconBtn: {
      width: moderateScale(36),
      height: moderateScale(36),
      borderRadius: moderateScale(18),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    thread: {
      padding: scale(16),
      paddingBottom: verticalScale(20),
      gap: verticalScale(10),
    },
    infoCard: {
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(14),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      padding: scale(14),
      marginBottom: verticalScale(6),
    },
    infoTitle: {
      color: theme.text,
      fontWeight: '800',
      fontSize: moderateScale(14),
      marginBottom: 4,
    },
    infoBody: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(19),
    },
    infoPhone: {
      marginTop: verticalScale(8),
      color: theme.accent,
      fontWeight: '700',
      fontSize: moderateScale(13),
    },
    bubble: {
      maxWidth: '82%',
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(9),
      borderRadius: moderateScale(14),
    },
    bubbleMe: {
      alignSelf: 'flex-end',
      backgroundColor: theme.cta,
      borderBottomRightRadius: 4,
    },
    bubbleThem: {
      alignSelf: 'flex-start',
      backgroundColor: theme.bgElevated,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderBottomLeftRadius: 4,
    },
    bubbleText: {
      color: theme.text,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(20),
    },
    bubbleTextMe: {
      color: '#FFFFFF',
    },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: scale(8),
      paddingHorizontal: scale(12),
      paddingTop: verticalScale(8),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    input: {
      flex: 1,
      minHeight: verticalScale(42),
      maxHeight: verticalScale(100),
      borderWidth: 1.5,
      borderColor: theme.border,
      borderRadius: moderateScale(12),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(10),
      color: theme.text,
      backgroundColor: theme.inputBg,
      fontSize: moderateScale(14),
    },
    sendLocal: {
      width: moderateScale(42),
      height: moderateScale(42),
      borderRadius: moderateScale(21),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    waBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(6),
      height: moderateScale(42),
      paddingHorizontal: scale(12),
      borderRadius: moderateScale(21),
      backgroundColor: '#25D366',
    },
    waBtnDisabled: { opacity: 0.4 },
    waText: {
      color: '#FFFFFF',
      fontWeight: '800',
      fontSize: moderateScale(13),
    },
  });
}
