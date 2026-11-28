import * as SecureStore from 'expo-secure-store';
import type {
  Community,
  Conversation,
  FriendRecord,
  Message,
  Profile,
  SarcasmMode,
  WittyReplyResponse,
} from '../../../src/shared/types';

const TOKEN_KEY = 'sassverse_session_token';
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

let cachedToken: string | null = null;

export async function loadMobileToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    cachedToken = await SecureStore.getItemAsync(TOKEN_KEY);
    return cachedToken;
  } catch {
    return null;
  }
}

export async function saveMobileToken(token: string | null): Promise<void> {
  cachedToken = token;
  try {
    if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Fallback to in-memory only when SecureStore is unavailable
  }
}

async function mobileFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await loadMobileToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.error ?? `Request failed (${res.status})`));
  }
  return data as T;
}

export const mobileApi = {
  demoLogin(persona: 'nova' | 'vex' = 'nova') {
    return mobileFetch<{ token: string; profile: Profile }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ persona }),
    });
  },
  getConversations() {
    return mobileFetch<{ conversations: Conversation[] }>('/api/conversations');
  },
  getMessages(conversationId: string) {
    return mobileFetch<{ messages: Message[] }>(`/api/conversations/${conversationId}/messages`);
  },
  sendMessage(conversationId: string, body: string, clientNonce: string) {
    return mobileFetch<{ message: Message }>(`/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body, client_nonce: clientNonce }),
    });
  },
  getCommunities() {
    return mobileFetch<{ communities: Community[] }>('/api/communities');
  },
  getFriends() {
    return mobileFetch<{ friends: FriendRecord[] }>('/api/friends');
  },
  getWittyReplies(conversationId: string, sarcasmMode: SarcasmMode) {
    return mobileFetch<WittyReplyResponse>('/api/ai/witty-reply', {
      method: 'POST',
      body: JSON.stringify({ conversation_id: conversationId, sarcasm_mode: sarcasmMode }),
    });
  },
};
