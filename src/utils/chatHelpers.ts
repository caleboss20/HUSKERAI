export type ChatRole = 'assistant' | 'user';

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  imageUri?: string | null;
  createdAt: string;
};

export const QUICK_PROMPTS = [
  { id: 'scan', label: 'Scan Husk', icon: 'scan-outline' as const },
  { id: 'grade', label: 'Grade Quality', icon: 'ribbon-outline' as const },
  { id: 'biochar', label: 'Biochar Tips', icon: 'leaf-outline' as const },
  { id: 'feed', label: 'Feed Uses', icon: 'nutrition-outline' as const },
];

export function createAssistantReply(userText: string, hasImage?: boolean): string {
  const q = userText.toLowerCase();

  if (hasImage) {
    return 'I can see your cocoa husk photo. Based on color and fiber, this looks close to Grade B (≈82% confidence). Best uses: animal feed and compost. Want a full scan breakdown?';
  }
  if (q.includes('scan') || q.includes('grade')) {
    return 'To grade husks, tap the camera and photograph a pile in good light. I’ll estimate Grade A–C and suggest biochar, feed, or compost uses.';
  }
  if (q.includes('biochar')) {
    return 'Grade A husks with lower moisture are best for biochar. Dry them well, then carbonize at controlled heat for cleaner charcoal yield.';
  }
  if (q.includes('feed')) {
    return 'Grade B husks can support animal feed mixes after proper drying and grinding. Avoid moldy or highly fermented piles.';
  }
  if (q.includes('hello') || q.includes('hi')) {
    return 'Hello 👋 I’m HuskerAI. Ask me about husk grades, scan a pile, or learn what your husks can become.';
  }

  return 'I can help with husk scanning, Grade A–C tips, and valorization ideas (biochar, feed, compost). Send a photo or ask a question.';
}
