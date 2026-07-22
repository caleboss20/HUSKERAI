import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { HuskerBotAvatar } from '../components/HuskerBotAvatar';
import { useApp } from '../context/AppContext';
import { colors } from '../theme/colors';
import {
  ChatMessage,
  createAssistantReply,
  QUICK_PROMPTS,
} from '../utils/chatHelpers';

function nowLabel() {
  const d = new Date();
  const hours = d.getHours();
  const minutes = `${d.getMinutes()}`.padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return `Today ${h12}:${minutes} ${ampm}`;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'assistant',
    text: "Hello, I'm HuskerAI Assistant 👋 How can I help you with your cocoa husks today?",
    createdAt: new Date().toISOString(),
  },
];

export function ChatScreen() {
  const { goToAuthWelcome, logout } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length]);

  const sendMessage = (text: string, imageUri?: string | null) => {
    const trimmed = text.trim();
    if (!trimmed && !imageUri) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed || 'Please analyze this husk photo.',
      imageUri: imageUri ?? null,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setDraft('');
    setPendingImage(null);

    setTimeout(() => {
      const reply: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: createAssistantReply(userMsg.text, Boolean(imageUri)),
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, reply]);
    }, 650);
  };

  const pickImage = async (fromCamera: boolean) => {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) return;

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({
          quality: 0.7,
          allowsEditing: true,
          aspect: [1, 1],
        })
      : await ImagePicker.launchImageLibraryAsync({
          quality: 0.7,
          allowsEditing: true,
          aspect: [1, 1],
        });

    if (!result.canceled && result.assets[0]?.uri) {
      setPendingImage(result.assets[0].uri);
    }
  };

  const onQuickPrompt = (id: string, label: string) => {
    if (id === 'scan') {
      void pickImage(true);
      return;
    }
    sendMessage(label);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';

    if (isUser) {
      return (
        <View style={styles.userRow}>
          <View style={styles.userBubble}>
            {item.imageUri ? (
              <Image source={{ uri: item.imageUri }} style={styles.msgImage} />
            ) : null}
            <Text style={styles.userText}>{item.text}</Text>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.assistantRow}>
        <HuskerBotAvatar size={34} />
        <View style={styles.assistantCol}>
          <View style={styles.assistantBubble}>
            <Text style={styles.assistantText}>{item.text}</Text>
          </View>
          <View style={styles.actionsRow}>
            <Ionicons name="thumbs-up-outline" size={16} color="#9CA3AF" />
            <Ionicons name="thumbs-down-outline" size={16} color="#9CA3AF" />
            <Ionicons name="copy-outline" size={16} color="#9CA3AF" />
            <Ionicons name="refresh-outline" size={16} color="#9CA3AF" />
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <Pressable
          style={styles.headerBtn}
          onPress={goToAuthWelcome}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color="#111827" />
        </Pressable>

        <View style={styles.headerBrand}>
          <HuskerBotAvatar size={28} />
          <Text style={styles.headerTitle}>HuskerAI</Text>
        </View>

        <View style={styles.headerRight}>
          <Pressable style={styles.headerBtn}>
            <Ionicons name="search-outline" size={20} color="#111827" />
          </Pressable>
          <Pressable style={styles.upgradeBtn} onPress={logout}>
            <Ionicons name="sparkles" size={12} color={colors.cta} />
            <Text style={styles.upgradeText}>Pro</Text>
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Text style={styles.timestamp}>{nowLabel()}</Text>
          }
          showsVerticalScrollIndicator={false}
        />

        <View style={styles.composerWrap}>
          <View style={styles.chipsRow}>
            {QUICK_PROMPTS.map((prompt) => (
              <Pressable
                key={prompt.id}
                style={styles.chip}
                onPress={() => onQuickPrompt(prompt.id, prompt.label)}
              >
                <Ionicons
                  name={prompt.icon}
                  size={14}
                  color={colors.cocoaDeep}
                />
                <Text style={styles.chipText}>{prompt.label}</Text>
              </Pressable>
            ))}
          </View>

          {pendingImage ? (
            <View style={styles.pendingWrap}>
              <Image source={{ uri: pendingImage }} style={styles.pendingImage} />
              <Pressable
                style={styles.pendingClear}
                onPress={() => setPendingImage(null)}
              >
                <Ionicons name="close" size={14} color="#fff" />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.inputBar}>
            <Pressable
              style={styles.sideIcon}
              onPress={() => void pickImage(false)}
              accessibilityLabel="Upload husk image"
            >
              <Ionicons name="add" size={22} color="#111827" />
            </Pressable>

            <Pressable
              style={styles.sideIcon}
              onPress={() => void pickImage(true)}
              accessibilityLabel="Scan husk with camera"
            >
              <Ionicons name="camera-outline" size={20} color="#111827" />
            </Pressable>

            <TextInput
              style={styles.input}
              placeholder="Ask about husks or grades..."
              placeholderTextColor="#9CA3AF"
              value={draft}
              onChangeText={setDraft}
              multiline
            />

            <Pressable style={styles.sideIcon} accessibilityLabel="Voice note">
              <Ionicons name="mic-outline" size={20} color="#111827" />
            </Pressable>

            <Pressable
              style={styles.sendBtn}
              onPress={() => sendMessage(draft, pendingImage)}
              accessibilityLabel="Send message"
            >
              <Ionicons name="arrow-up" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F7F7F8',
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingTop: verticalScale(48),
    paddingHorizontal: scale(14),
    paddingBottom: verticalScale(10),
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    width: moderateScale(34),
    height: moderateScale(34),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  headerTitle: {
    color: '#111827',
    fontSize: moderateScale(17),
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
  },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    backgroundColor: '#111827',
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(14),
  },
  upgradeText: {
    color: '#FFFFFF',
    fontSize: moderateScale(11),
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(12),
    paddingBottom: verticalScale(18),
  },
  timestamp: {
    alignSelf: 'center',
    color: '#9CA3AF',
    fontSize: moderateScale(12),
    marginBottom: verticalScale(16),
  },
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(10),
    marginBottom: verticalScale(16),
    maxWidth: '92%',
  },
  assistantCol: {
    flex: 1,
  },
  assistantBubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: moderateScale(16),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(12),
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  assistantText: {
    color: '#111827',
    fontSize: moderateScale(14),
    lineHeight: moderateScale(21),
  },
  actionsRow: {
    flexDirection: 'row',
    gap: scale(14),
    marginTop: verticalScale(8),
    marginLeft: scale(4),
  },
  userRow: {
    alignItems: 'flex-end',
    marginBottom: verticalScale(16),
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: colors.cocoaDeep,
    borderRadius: moderateScale(16),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(12),
  },
  userText: {
    color: '#FFFFFF',
    fontSize: moderateScale(14),
    lineHeight: moderateScale(20),
  },
  msgImage: {
    width: scale(160),
    height: scale(160),
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(8),
  },
  composerWrap: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
    paddingTop: verticalScale(10),
    paddingBottom: verticalScale(18),
    paddingHorizontal: scale(12),
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(8),
    marginBottom: verticalScale(10),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    backgroundColor: '#F3F4F6',
    borderRadius: moderateScale(16),
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(7),
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipText: {
    color: '#111827',
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  pendingWrap: {
    alignSelf: 'flex-start',
    marginBottom: verticalScale(8),
  },
  pendingImage: {
    width: scale(64),
    height: scale(64),
    borderRadius: moderateScale(10),
  },
  pendingClear: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#F3F4F6',
    borderRadius: moderateScale(24),
    paddingHorizontal: scale(6),
    paddingVertical: verticalScale(6),
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: scale(2),
  },
  sideIcon: {
    width: moderateScale(36),
    height: moderateScale(36),
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    maxHeight: verticalScale(100),
    color: '#111827',
    fontSize: moderateScale(14),
    paddingVertical: verticalScale(8),
  },
  sendBtn: {
    width: moderateScale(36),
    height: moderateScale(36),
    borderRadius: moderateScale(18),
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
