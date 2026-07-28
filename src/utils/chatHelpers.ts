import { createAssistantReply as buildHuskReply } from './huskAssistantKnowledge';

export type ChatRole = 'assistant' | 'user';

export type MessageFeedback = 'up' | 'down' | null;

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  imageUri?: string | null;
  createdAt: string;
  feedback?: MessageFeedback;
  copied?: boolean;
};

export type ChatThread = {
  id: string;
  title: string;
  snippet: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export const QUICK_PROMPTS = [
  { id: 'scan', label: 'Scan Husk', icon: 'scan-outline' as const },
  { id: 'grade', label: 'Check Grade', icon: 'ribbon-outline' as const },
  { id: 'biochar', label: 'Make Biochar', icon: 'leaf-outline' as const },
  { id: 'feed', label: 'Animal Feed', icon: 'nutrition-outline' as const },
  { id: 'sell', label: 'Sell Husks', icon: 'storefront-outline' as const },
];

export const WELCOME_TEXT =
  'Akwaaba. I am HuskerAI, your cocoa pod husk helper. Ask how to sell husks to a company, dry and grade them, or what buyers use husks for.';

export function createThread(): ChatThread {
  const id = `t-${Date.now()}`;
  const createdAt = new Date().toISOString();
  return {
    id,
    title: 'New chat',
    snippet: '',
    updatedAt: createdAt,
    messages: [
      {
        id: `welcome-${id}`,
        role: 'assistant',
        text: WELCOME_TEXT,
        createdAt,
      },
    ],
  };
}

/** Start a chat that already includes the farmer's voice/text question + AI reply */
export function createThreadFromSeed(
  seed: string,
  assistantOverride?: string | null,
): ChatThread {
  const base = createThread();
  const askedAt = new Date().toISOString();
  const userMsg: ChatMessage = {
    id: `u-seed-${Date.now()}`,
    role: 'user',
    text: seed.trim(),
    createdAt: askedAt,
  };
  const replyText =
    assistantOverride?.trim() || createAssistantReply(seed.trim());
  const reply: ChatMessage = {
    id: `a-seed-${Date.now()}`,
    role: 'assistant',
    text: replyText,
    createdAt: new Date().toISOString(),
    feedback: null,
  };
  return {
    ...base,
    title: threadTitleFromMessage(seed),
    snippet: reply.text,
    updatedAt: reply.createdAt,
    messages: [...base.messages, userMsg, reply],
  };
}

export function threadHasUserChat(thread: ChatThread): boolean {
  return thread.messages.some((m) => m.role === 'user');
}

export function createAssistantReply(userText: string, hasImage?: boolean): string {
  return buildHuskReply(userText, hasImage);
}

export function threadTitleFromMessage(text: string): string {
  const clean = text.trim();
  if (!clean) return 'New chat';
  return clean.length > 36 ? `${clean.slice(0, 36)}…` : clean;
}

/** Real clock time from when the chat was last updated */
export function formatChatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';

  const now = new Date();
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return time;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`;

  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${time}`;
}
