import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import {
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { HuskerBotAvatar } from '../components/HuskerBotAvatar';
import { useApp } from '../context/AppContext';
import { useKhayaVoiceTurn } from '../hooks/useKhayaVoiceTurn';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import {
  ChatMessage,
  ChatThread,
  createAssistantReply,
  createThread,
  createThreadFromSeed,
  formatChatTimestamp,
  QUICK_PROMPTS,
  threadHasUserChat,
  threadTitleFromMessage,
} from '../utils/chatHelpers';
import { clearPendingGateSeed, getPendingGateSeed } from '../utils/chatSeed';
import type { VoiceTurnResult } from '../api/voice';

const { width: SCREEN_W } = Dimensions.get('window');
const SIDEBAR_W = Math.min(SCREEN_W * 0.86, scale(340));

function nowLabel() {
  const d = new Date();
  const hours = d.getHours();
  const minutes = `${d.getMinutes()}`.padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return `Today ${h12}:${minutes} ${ampm}`;
}

export function ChatScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { leaveChat } = useApp();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const handleBack = () => {
    leaveChat();
    // Pop Chat (and ChatGate if stacked) back to Main
    navigation.navigate('Main');
  };

  const initialThread = useMemo(() => {
    const seed = getPendingGateSeed();
    clearPendingGateSeed();
    if (!seed) return createThread();
    return createThreadFromSeed(seed.userText, seed.assistantText);
  }, []);
  const [threads, setThreads] = useState<ChatThread[]>([initialThread]);
  const [activeThreadId, setActiveThreadId] = useState(initialThread.id);
  const [draft, setDraft] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [messageQuery, setMessageQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const micPulse = useRef(new Animated.Value(1)).current;

  const showToast = useCallback((text: string) => {
    setToast(text);
    toastOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.delay(1400),
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => setToast(null));
  }, [toastOpacity]);

  const appendVoiceTurn = useCallback(
    (result: VoiceTurnResult) => {
      const userText = result.transcript.trim();
      if (!userText) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: userText,
        createdAt: new Date().toISOString(),
      };
      const reply: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: result.replyTextLocal || result.replyText,
        createdAt: new Date().toISOString(),
        feedback: null,
      };

      setThreads((prev) =>
        prev.map((thread) => {
          if (thread.id !== activeThreadId) return thread;
          return {
            ...thread,
            title:
              thread.title === 'New chat'
                ? threadTitleFromMessage(userMsg.text)
                : thread.title,
            messages: [...thread.messages, userMsg, reply],
            snippet: reply.text,
            updatedAt: new Date().toISOString(),
          };
        }),
      );
    },
    [activeThreadId],
  );

  const {
    isListening,
    isProcessing,
    toggle: toggleVoice,
    stop: stopVoice,
  } = useKhayaVoiceTurn({
    language: 'tw',
    onTurnComplete: appendVoiceTurn,
    onError: (message) => showToast(message),
    autoPlayReply: true,
  });

  const voiceBusy = isListening || isProcessing;

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId],
  );

  const messages = activeThread?.messages ?? [];

  const filteredMessages = useMemo(() => {
    const q = messageQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, messageQuery]);

  // Only real chats (user has sent something) — no mock history
  const historyThreads = useMemo(() => {
    const real = threads.filter(threadHasUserChat);
    const q = historyQuery.trim().toLowerCase();
    if (!q) return real;
    return real.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.snippet.toLowerCase().includes(q),
    );
  }, [threads, historyQuery]);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length, activeThreadId]);

  useEffect(() => {
    if (!isListening) {
      micPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(micPulse, {
          toValue: 1.18,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(micPulse, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, micPulse]);

  const updateActiveMessages = (
    updater: (prev: ChatMessage[]) => ChatMessage[],
  ) => {
    setThreads((prev) =>
      prev.map((thread) => {
        if (thread.id !== activeThreadId) return thread;
        const nextMessages = updater(thread.messages);
        const last = nextMessages[nextMessages.length - 1];
        return {
          ...thread,
          messages: nextMessages,
          snippet: last?.text ?? thread.snippet,
          updatedAt: new Date().toISOString(),
        };
      }),
    );
  };

  const sendMessage = (text: string, imageUri?: string | null) => {
    const trimmed = text.trim();
    if (!trimmed && !imageUri) return;

    if (voiceBusy) void stopVoice();

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed || 'Please check this husk photo.',
      imageUri: imageUri ?? null,
      createdAt: new Date().toISOString(),
    };

    setDraft('');
    setPendingImage(null);

    setThreads((prev) =>
      prev.map((thread) => {
        if (thread.id !== activeThreadId) return thread;
        const nextMessages = [...thread.messages, userMsg];
        const lastUser = userMsg;
        return {
          ...thread,
          title:
            thread.title === 'New chat'
              ? threadTitleFromMessage(userMsg.text)
              : thread.title,
          messages: nextMessages,
          snippet: lastUser.text,
          updatedAt: new Date().toISOString(),
        };
      }),
    );

    setTimeout(() => {
      const reply: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: createAssistantReply(userMsg.text, Boolean(imageUri)),
        createdAt: new Date().toISOString(),
        feedback: null,
      };
      updateActiveMessages((prev) => [...prev, reply]);
    }, 650);
  };

  const pickImage = async (fromCamera: boolean) => {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      showToast('Please allow camera / photos');
      return;
    }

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
    if (id === 'sell') {
      sendMessage('How do I get a company to buy my cocoa pod husks?');
      return;
    }
    sendMessage(label);
  };

  const onFeedback = (messageId: string, value: 'up' | 'down') => {
    updateActiveMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, feedback: m.feedback === value ? null : value }
          : m,
      ),
    );
    showToast(value === 'up' ? 'Thanks — marked helpful' : 'Thanks — we will improve');
  };

  const onCopy = async (message: ChatMessage) => {
    await Clipboard.setStringAsync(message.text);
    updateActiveMessages((prev) =>
      prev.map((m) =>
        m.id === message.id ? { ...m, copied: true } : { ...m, copied: false },
      ),
    );
    showToast('Copied answer');
  };

  const onRegenerate = (messageId: string) => {
    const index = messages.findIndex((m) => m.id === messageId);
    if (index < 0) return;

    // Find nearest previous user message for context
    let userText = 'Tell me again in simpler words';
    let hasImage = false;
    for (let i = index - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        userText = messages[i].text;
        hasImage = Boolean(messages[i].imageUri);
        break;
      }
    }

    const fresh: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: createAssistantReply(`${userText} (explain simpler)`, hasImage),
      createdAt: new Date().toISOString(),
      feedback: null,
    };

    updateActiveMessages((prev) => {
      const copy = [...prev];
      const idx = copy.findIndex((m) => m.id === messageId);
      if (idx >= 0) copy[idx] = fresh;
      return copy;
    });
    showToast('New answer ready');
  };

  const startNewChat = () => {
    const current = threads.find((t) => t.id === activeThreadId);
    // Reuse blank chat if user hasn't sent anything yet
    if (current && !threadHasUserChat(current)) {
      setHistoryOpen(false);
      setMessageQuery('');
      setSearchOpen(false);
      return;
    }

    const thread = createThread();
    setThreads((prev) => [
      thread,
      ...prev.filter(threadHasUserChat), // drop other empty drafts
    ]);
    setActiveThreadId(thread.id);
    setHistoryOpen(false);
    setMessageQuery('');
    setSearchOpen(false);
  };

  const deleteThread = (id: string) => {
    Alert.alert(
      'Delete this chat?',
      'It will be removed from your history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setThreads((prev) => {
              const remaining = prev.filter((t) => t.id !== id);
              const real = remaining.filter(threadHasUserChat);

              if (id === activeThreadId) {
                if (real.length > 0) {
                  setActiveThreadId(real[0].id);
                  return remaining;
                }
                const fresh = createThread();
                setActiveThreadId(fresh.id);
                return [fresh];
              }

              return remaining.length > 0 ? remaining : [createThread()];
            });
            showToast('Chat deleted');
          },
        },
      ],
    );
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
            <Pressable
              hitSlop={8}
              onPress={() => onFeedback(item.id, 'up')}
              accessibilityLabel="Helpful"
            >
              <Ionicons
                name={item.feedback === 'up' ? 'thumbs-up' : 'thumbs-up-outline'}
                size={16}
                color={item.feedback === 'up' ? theme.accent : theme.textMuted}
              />
            </Pressable>
            <Pressable
              hitSlop={8}
              onPress={() => onFeedback(item.id, 'down')}
              accessibilityLabel="Not helpful"
            >
              <Ionicons
                name={
                  item.feedback === 'down'
                    ? 'thumbs-down'
                    : 'thumbs-down-outline'
                }
                size={16}
                color={item.feedback === 'down' ? theme.danger : theme.textMuted}
              />
            </Pressable>
            <Pressable
              hitSlop={8}
              onPress={() => void onCopy(item)}
              accessibilityLabel="Copy answer"
            >
              <Ionicons
                name={item.copied ? 'checkmark-outline' : 'copy-outline'}
                size={16}
                color={item.copied ? theme.accent : theme.textMuted}
              />
            </Pressable>
            <Pressable
              hitSlop={8}
              onPress={() => onRegenerate(item.id)}
              accessibilityLabel="Try another answer"
            >
              <Ionicons name="refresh-outline" size={16} color={theme.textMuted} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? "light" : "dark"} />

      <View style={styles.header}>
        <Pressable
          style={styles.headerBtn}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>

        <View style={styles.headerBrand}>
          <HuskerBotAvatar size={28} />
          <Text style={styles.headerTitle}>HuskerAI</Text>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            style={styles.headerBtn}
            onPress={() => setSearchOpen((v) => !v)}
            accessibilityLabel="Search in chat"
          >
            <Ionicons
              name={searchOpen ? 'close-outline' : 'search-outline'}
              size={20}
              color={theme.text}
            />
          </Pressable>
          <Pressable
            style={styles.headerBtn}
            onPress={() => setHistoryOpen(true)}
            accessibilityLabel="Open chat history"
          >
            <Ionicons name="menu-outline" size={22} color={theme.text} />
          </Pressable>
        </View>
      </View>

      {searchOpen ? (
        <View style={styles.searchBarWrap}>
          <Ionicons name="search-outline" size={16} color={theme.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Find words in this chat..."
            placeholderTextColor={theme.textMuted}
            value={messageQuery}
            onChangeText={setMessageQuery}
            autoFocus
          />
          {messageQuery ? (
            <Pressable onPress={() => setMessageQuery('')}>
              <Ionicons name="close-circle" size={16} color={theme.textMuted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <FlatList
          ref={listRef}
          data={filteredMessages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Text style={styles.timestamp}>{nowLabel()}</Text>
          }
          ListEmptyComponent={
            <Text style={styles.emptySearch}>
              No messages match “{messageQuery}”
            </Text>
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
                  color={theme.accent}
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

          {voiceBusy ? (
            <View style={styles.listeningBanner}>
              <Animated.View
                style={[
                  styles.listeningDot,
                  { transform: [{ scale: micPulse }] },
                ]}
              />
              <Text style={styles.listeningText}>
                {isProcessing
                  ? 'Understanding your Twi…'
                  : 'Listening… tap mic when done'}
              </Text>
              <Pressable onPress={() => void toggleVoice()} hitSlop={8}>
                <Text style={styles.listeningStop}>
                  {isProcessing ? 'Wait' : 'Stop'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View style={[styles.inputBar, voiceBusy && styles.inputBarListening]}>
            <Pressable
              style={styles.sideIcon}
              onPress={() => void pickImage(false)}
              accessibilityLabel="Upload husk image"
            >
              <Ionicons name="add" size={22} color={theme.text} />
            </Pressable>

            <Pressable
              style={styles.sideIcon}
              onPress={() => void pickImage(true)}
              accessibilityLabel="Scan husk with camera"
            >
              <Ionicons name="camera-outline" size={20} color={theme.text} />
            </Pressable>

            <TextInput
              style={styles.input}
              placeholder={
                isListening
                  ? 'Listening in Twi…'
                  : isProcessing
                    ? 'Thinking…'
                    : 'Ask about husks or speak Twi…'
              }
              placeholderTextColor={theme.textMuted}
              value={draft}
              onChangeText={setDraft}
              multiline
            />

            <Pressable
              style={styles.sideIcon}
              onPress={() => void toggleVoice()}
              disabled={isProcessing}
              accessibilityLabel={
                isListening ? 'Stop voice input' : 'Speak your question in Twi'
              }
            >
              <Animated.View
                style={
                  isListening ? { transform: [{ scale: micPulse }] } : undefined
                }
              >
                <Ionicons
                  name={
                    isProcessing
                      ? 'hourglass-outline'
                      : isListening
                        ? 'stop-circle'
                        : 'mic-outline'
                  }
                  size={22}
                  color={isListening ? theme.danger : theme.text}
                />
              </Animated.View>
            </Pressable>

            <Pressable
              style={[
                styles.sendBtn,
                voiceBusy && styles.sendBtnListening,
              ]}
              onPress={() => {
                if (voiceBusy) void stopVoice();
                sendMessage(draft, pendingImage);
              }}
              accessibilityLabel="Send message"
            >
              <Ionicons name="arrow-up" size={18} color={theme.ctaText} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Right history sidebar */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.sidebarRoot}>
          <Pressable
            style={styles.sidebarBackdrop}
            onPress={() => setHistoryOpen(false)}
          />
          <View style={styles.sidebar}>
            <View style={styles.sidebarHeader}>
              <Text style={styles.sidebarTitle}>History</Text>
              <Pressable onPress={() => setHistoryOpen(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>

            <View style={styles.sidebarSearch}>
              <Ionicons name="search-outline" size={16} color={theme.textMuted} />
              <TextInput
                style={styles.sidebarSearchInput}
                placeholder="Search"
                placeholderTextColor={theme.textMuted}
                value={historyQuery}
                onChangeText={setHistoryQuery}
              />
            </View>

            <Pressable style={styles.newChatBtn} onPress={startNewChat}>
              <Text style={styles.newChatText}>New chat</Text>
            </Pressable>

            <FlatList
              data={historyThreads}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.historyList}
              renderItem={({ item }) => {
                const active = item.id === activeThreadId;
                return (
                  <Pressable
                    style={[styles.historyItem, active && styles.historyItemActive]}
                    onPress={() => {
                      setActiveThreadId(item.id);
                      setHistoryOpen(false);
                      setMessageQuery('');
                      setSearchOpen(false);
                    }}
                  >
                    <View style={styles.historyCopy}>
                      <View style={styles.historyTopRow}>
                        <Text
                          style={[
                            styles.historyTitle,
                            active && styles.historyTitleActive,
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.historyTime}>
                          {formatChatTimestamp(item.updatedAt)}
                        </Text>
                      </View>
                      {item.snippet ? (
                        <Text style={styles.historySnippet} numberOfLines={1}>
                          {item.snippet}
                        </Text>
                      ) : null}
                    </View>
                    <Pressable
                      style={styles.deleteBtn}
                      hitSlop={10}
                      onPress={() => deleteThread(item.id)}
                      accessibilityLabel="Delete chat"
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={theme.textMuted}
                      />
                    </Pressable>
                  </Pressable>
                );
              }}
              ListEmptyComponent={null}
            />
          </View>
        </View>
      </Modal>

      {toast ? (
        <Animated.View style={[styles.toast, { opacity: toastOpacity }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    flex: {
      flex: 1,
    },
    header: {
      paddingTop: verticalScale(48),
      paddingHorizontal: scale(14),
      paddingBottom: verticalScale(10),
      backgroundColor: theme.bgElevated,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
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
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '700',
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    searchBarWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      marginHorizontal: scale(14),
      marginTop: verticalScale(8),
      marginBottom: verticalScale(4),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(14),
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(8),
    },
    searchInput: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(14),
      paddingVertical: 0,
    },
    listContent: {
      paddingHorizontal: scale(16),
      paddingTop: verticalScale(12),
      paddingBottom: verticalScale(18),
    },
    timestamp: {
      alignSelf: 'center',
      color: theme.textMuted,
      fontSize: moderateScale(12),
      marginBottom: verticalScale(16),
    },
    emptySearch: {
      textAlign: 'center',
      color: theme.textMuted,
      marginTop: verticalScale(40),
      fontSize: moderateScale(13),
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
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(16),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(12),
      borderWidth: 1,
      borderColor: theme.border,
    },
    assistantText: {
      color: theme.text,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(21),
    },
    actionsRow: {
      flexDirection: 'row',
      gap: scale(16),
      marginTop: verticalScale(8),
      marginLeft: scale(4),
    },
    userRow: {
      alignItems: 'flex-end',
      marginBottom: verticalScale(16),
    },
    userBubble: {
      maxWidth: '82%',
      backgroundColor: theme.mode === 'dark' ? '#1F3A0A' : theme.splash,
      borderRadius: moderateScale(16),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(12),
    },
    userText: {
      color: theme.splashText,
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
      backgroundColor: theme.bgElevated,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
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
      backgroundColor: theme.bgMuted,
      borderRadius: moderateScale(16),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(7),
      borderWidth: 1,
      borderColor: theme.border,
    },
    chipText: {
      color: theme.text,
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
      backgroundColor: theme.text,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inputBar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      backgroundColor: theme.bgMuted,
      borderRadius: moderateScale(24),
      paddingHorizontal: scale(6),
      paddingVertical: verticalScale(6),
      borderWidth: 1,
      borderColor: theme.border,
      gap: scale(2),
    },
    inputBarListening: {
      borderColor: theme.danger,
      backgroundColor: theme.mode === 'dark' ? '#2A1212' : '#FEF2F2',
    },
    listeningBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      marginBottom: verticalScale(8),
      paddingHorizontal: scale(4),
    },
    listeningDot: {
      width: moderateScale(10),
      height: moderateScale(10),
      borderRadius: moderateScale(5),
      backgroundColor: theme.danger,
    },
    listeningText: {
      flex: 1,
      color: theme.textSecondary,
      fontSize: moderateScale(12),
    },
    listeningStop: {
      color: theme.danger,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    sendBtnListening: {
      backgroundColor: theme.splash,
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
      color: theme.text,
      fontSize: moderateScale(14),
      paddingVertical: verticalScale(8),
    },
    sendBtn: {
      width: moderateScale(36),
      height: moderateScale(36),
      borderRadius: moderateScale(18),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sidebarRoot: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'flex-end',
    },
    sidebarBackdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: theme.overlay,
    },
    sidebar: {
      width: SIDEBAR_W,
      height: '100%',
      backgroundColor: theme.bgElevated,
      paddingTop: verticalScale(50),
      paddingHorizontal: scale(16),
      paddingBottom: verticalScale(20),
      borderTopLeftRadius: moderateScale(18),
      borderBottomLeftRadius: moderateScale(18),
    },
    sidebarHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: verticalScale(12),
    },
    sidebarTitle: {
      color: theme.text,
      fontSize: moderateScale(20),
      fontWeight: '700',
    },
    sidebarSearch: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      backgroundColor: theme.bgMuted,
      borderRadius: moderateScale(14),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(10),
      marginBottom: verticalScale(12),
    },
    sidebarSearchInput: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(14),
      paddingVertical: 0,
    },
    newChatBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.cta,
      borderRadius: moderateScale(14),
      paddingVertical: verticalScale(12),
      marginBottom: verticalScale(14),
    },
    newChatText: {
      color: theme.ctaText,
      fontSize: moderateScale(14),
      fontWeight: '700',
    },
    historyList: {
      paddingBottom: verticalScale(24),
    },
    historyItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      paddingVertical: verticalScale(12),
      paddingHorizontal: scale(12),
      borderRadius: moderateScale(12),
      marginBottom: verticalScale(6),
    },
    historyItemActive: {
      backgroundColor: theme.bgMuted,
    },
    historyCopy: {
      flex: 1,
    },
    historyTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: scale(10),
    },
    historyTitle: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '600',
    },
    historyTitleActive: {
      color: theme.accent,
    },
    historyTime: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      flexShrink: 0,
    },
    historySnippet: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      marginTop: verticalScale(4),
    },
    deleteBtn: {
      width: moderateScale(32),
      height: moderateScale(32),
      alignItems: 'center',
      justifyContent: 'center',
    },
    toast: {
      position: 'absolute',
      bottom: verticalScale(110),
      alignSelf: 'center',
      backgroundColor: theme.mode === 'dark' ? '#262626' : '#111827',
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(10),
      borderRadius: moderateScale(12),
    },
    toastText: {
      color: '#FFFFFF',
      fontSize: moderateScale(12),
      fontWeight: '600',
    },
  });
}

