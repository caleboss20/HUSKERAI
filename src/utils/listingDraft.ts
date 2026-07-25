import AsyncStorage from '@react-native-async-storage/async-storage';

const DRAFT_KEY = '@husker/listingDraft';

export type ListingDraft = {
  kind: 'raw_husk' | 'processed';
  title: string;
  productType: string;
  /** Processed listings only — farmers use AI price */
  price: string;
  bags: number;
  grade: 'A' | 'B' | 'C';
  imageUri: string | null;
  updatedAt: number;
};

export async function saveListingDraft(draft: ListingDraft) {
  try {
    await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export async function loadListingDraft(): Promise<ListingDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ListingDraft>;
    return {
      kind: parsed.kind === 'processed' ? 'processed' : 'raw_husk',
      title: typeof parsed.title === 'string' ? parsed.title : '',
      productType:
        typeof parsed.productType === 'string' ? parsed.productType : '',
      price: typeof parsed.price === 'string' ? parsed.price : '',
      bags:
        typeof parsed.bags === 'number' && parsed.bags > 0
          ? Math.round(parsed.bags)
          : 1,
      grade:
        parsed.grade === 'A' || parsed.grade === 'B' || parsed.grade === 'C'
          ? parsed.grade
          : 'A',
      imageUri: parsed.imageUri ?? null,
      updatedAt:
        typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export async function clearListingDraft() {
  try {
    await AsyncStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}
