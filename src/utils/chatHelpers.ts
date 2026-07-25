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
];

export const WELCOME_TEXT =
  "Hello, I'm HuskerAI Assistant 👋 How can I help you with your cocoa husks today?";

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
export function createThreadFromSeed(seed: string): ChatThread {
  const base = createThread();
  const askedAt = new Date().toISOString();
  const userMsg: ChatMessage = {
    id: `u-seed-${Date.now()}`,
    role: 'user',
    text: seed.trim(),
    createdAt: askedAt,
  };
  const reply: ChatMessage = {
    id: `a-seed-${Date.now()}`,
    role: 'assistant',
    text: createAssistantReply(seed.trim()),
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
  const q = userText.toLowerCase();

  if (hasImage) {
    return 'I can see your cocoa husk photo. Based on color and fiber, this looks close to Grade B (about 82%). Best uses: animal feed and compost. Want a full scan breakdown?';
  }
  if (q.includes('scan') || q.includes('grade') || q.includes('check')) {
    return 'To grade husks, tap the camera and photograph a pile in good light. I will estimate Grade A–C and suggest biochar, feed, or compost uses.';
  }
  if (q.includes('biochar') || q.includes('charcoal')) {
    return 'Grade A husks with lower moisture are best for biochar. Dry them well, then burn slowly in a controlled way for cleaner charcoal.';
  }
  if (q.includes('feed') || q.includes('animal')) {
    return 'Grade B husks can support animal feed mixes after proper drying and grinding. Do not use moldy or very wet piles.';
  }
  if (q.includes('compost') || q.includes('sell') || q.includes('money')) {
    return 'Grade C husks are still valuable for compost. Grade A/B can sell better as biochar or feed material. Tell me your grade and I will guide you.';
  }
  if (q.includes('hello') || q.includes('hi')) {
    return 'Hello 👋 I am HuskerAI. Ask me about husk grades, scan a pile, or learn what your husks can become.';
  }

  return 'I can help with husk scanning, Grade A–C tips, and ideas like biochar, feed, or compost. Send a photo or ask a question in simple words.';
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
