import Constants from 'expo-constants';

/**
 * Backend base URL for the Husker AI API.
 * Set EXPO_PUBLIC_API_URL (e.g. http://192.168.1.10:8080) for a physical device.
 */
export function getApiBaseUrl(): string {
  const fromEnv =
    process.env.EXPO_PUBLIC_API_URL ||
    (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
  if (fromEnv && fromEnv.trim()) {
    return fromEnv.trim().replace(/\/$/, '');
  }
  // Android emulator → host machine; iOS simulator / web → localhost
  // Physical devices must set EXPO_PUBLIC_API_URL to your LAN IP.
  return 'http://127.0.0.1:8080';
}

export type KhayaLanguage = {
  code: string;
  name: string;
};

export type VoiceTurnResult = {
  language: string;
  transcript: string;
  englishText: string;
  replyText: string;
  replyTextLocal: string;
  replyAudioBase64: string | null;
  replyAudioContentType: string;
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string | null;
};

async function parseError(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as {
      message?: string;
      error?: string;
      data?: unknown;
    };
    return json.message || json.error || `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export async function fetchVoiceLanguages(): Promise<KhayaLanguage[]> {
  const res = await fetch(`${getApiBaseUrl()}/api/v1/voice/languages`);
  if (!res.ok) {
    throw new Error(await parseError(res));
  }
  const body = (await res.json()) as ApiEnvelope<{ languages: KhayaLanguage[] }>;
  return body.data?.languages ?? [];
}

export async function postVoiceTurn(
  audioUri: string,
  language: string,
): Promise<VoiceTurnResult> {
  const form = new FormData();
  const filename = audioUri.split('/').pop() || 'speech.m4a';
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : 'm4a';
  const mime =
    ext === 'wav'
      ? 'audio/wav'
      : ext === 'mp3'
        ? 'audio/mpeg'
        : ext === 'caf'
          ? 'audio/x-caf'
          : 'audio/m4a';

  form.append('audio', {
    uri: audioUri,
    name: filename,
    type: mime,
  } as unknown as Blob);
  form.append('language', language);

  const res = await fetch(`${getApiBaseUrl()}/api/v1/voice/turn`, {
    method: 'POST',
    body: form,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(await parseError(res));
  }

  const body = (await res.json()) as ApiEnvelope<VoiceTurnResult>;
  if (!body.data) {
    throw new Error('Empty voice response from server');
  }
  return body.data;
}
