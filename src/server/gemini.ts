import { GoogleGenAI, Type } from '@google/genai';
import { buildLocalWittyReplies, SARCASM_MODES } from '../shared/sarcasm.ts';
import type { SarcasmMode, WittyReplyOption, WittyReplyResponse } from '../shared/types.ts';

export interface WittyContextMessage {
  sender: string;
  body: string;
}

export async function generateWittyReplies(params: {
  sarcasmMode: SarcasmMode;
  recentMessages: WittyContextMessage[];
  draftHint?: string;
}): Promise<WittyReplyResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const isConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');

  const lastBody = params.recentMessages[params.recentMessages.length - 1]?.body ?? '';

  if (!isConfigured) {
    return {
      suggestions: buildLocalWittyReplies(lastBody, params.sarcasmMode, params.draftHint),
      provider: 'local-fallback',
      sarcasm_mode: params.sarcasmMode,
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const modeSpec = SARCASM_MODES[params.sarcasmMode];
  const transcript = params.recentMessages
    .slice(-8)
    .map((m) => `${m.sender}: ${m.body.slice(0, 240)}`)
    .join('\n');

  const prompt = [
    `You are generating 3 reply suggestions for a user in a social chat app called SASSVERSE.`,
    `Tone setting: "${params.sarcasmMode}" (${modeSpec.label} — ${modeSpec.aiPromptHint}).`,
    `Safety rule: Keep wit playful, clever, and PG-13. Never generate slurs, harassment, threats, or personal insults.`,
    `Keep each reply concise (under 24 words) so it reads naturally in chat.`,
    params.draftHint ? `User draft intent: ${params.draftHint}` : '',
    `Recent conversation context:\n${transcript || 'No prior messages yet — suggest a clever conversation opener.'}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['text', 'rationale'],
            },
          },
        },
        required: ['suggestions'],
      },
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Empty response returned from Gemini API.');
  }

  const parsed = JSON.parse(rawText) as {
    suggestions?: Array<{ text: string; rationale: string }>;
  };

  if (!parsed.suggestions || parsed.suggestions.length === 0) {
    throw new Error('Gemini returned zero reply suggestions.');
  }

  const options: WittyReplyOption[] = parsed.suggestions.slice(0, 3).map((item, idx) => ({
    id: `ai-${Date.now()}-${idx}`,
    text: String(item.text).trim(),
    tone: params.sarcasmMode,
    rationale: String(item.rationale).trim(),
  }));

  return {
    suggestions: options,
    provider: 'gemini-4-hydrogen',
    sarcasm_mode: params.sarcasmMode,
  };
}
