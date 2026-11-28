import type {
  ChatThemeId,
  CommunityRole,
  PlatformRole,
  SarcasmMode,
  WittyReplyOption,
} from './types.ts';

export interface SarcasmCopySet {
  label: string;
  tagline: string;
  composerPlaceholder: string;
  emptyInbox: string;
  typingSuffix: string;
  aiPromptHint: string;
}

export const SARCASM_MODES: Record<SarcasmMode, SarcasmCopySet> = {
  off: {
    label: 'Earnest',
    tagline: 'Direct, warm, zero edge.',
    composerPlaceholder: 'Write a message...',
    emptyInbox: 'No messages yet. Start the conversation.',
    typingSuffix: 'is typing',
    aiPromptHint: 'Keep suggestions clear, helpful, and genuine.',
  },
  playful: {
    label: 'Playful',
    tagline: 'Light teasing with good intentions.',
    composerPlaceholder: 'Drop something clever...',
    emptyInbox: 'Quiet orbit. Break the ice.',
    typingSuffix: 'is cooking up a reply',
    aiPromptHint: 'Friendly, light banter with a wink.',
  },
  dry: {
    label: 'Dry Wit',
    tagline: 'Deadpan precision, zero exclamation marks.',
    composerPlaceholder: 'Deliver deadpan brilliance...',
    emptyInbox: 'Silence. Truly riveting.',
    typingSuffix: 'is composing a restrained response',
    aiPromptHint: 'Understated, dry, observant, calm delivery.',
  },
  sarcastic: {
    label: 'Sarcastic',
    tagline: 'Sharp comebacks, calibrated for friends.',
    composerPlaceholder: 'Try not to sound too enthusiastic...',
    emptyInbox: 'Everyone is speechless, apparently.',
    typingSuffix: 'is sharpening a comeback',
    aiPromptHint: 'Cleverly sarcastic, playful roast, never cruel or abusive.',
  },
  chaotic: {
    label: 'Chaotic Good',
    tagline: 'Dramatic plot twists and cosmic hyperbole.',
    composerPlaceholder: 'Launch an unhinged masterpiece...',
    emptyInbox: 'This void needs dramatic intervention.',
    typingSuffix: 'is summoning pure chaos',
    aiPromptHint: 'Theatrical, unexpected, witty internet energy, harmless fun.',
  },
};

export interface ChatThemePalette {
  id: ChatThemeId;
  name: string;
  description: string;
  surfaceBg: string;
  bubbleSelfBg: string;
  bubbleSelfText: string;
  bubbleOtherBg: string;
  bubbleOtherText: string;
  accentHex: string;
  borderClass: string;
}

export const CHAT_THEMES: Record<ChatThemeId, ChatThemePalette> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Void',
    description: 'Deep space slate with electric violet self bubbles.',
    surfaceBg: 'bg-[#080811]',
    bubbleSelfBg: 'bg-[#6d28d9]',
    bubbleSelfText: 'text-white',
    bubbleOtherBg: 'bg-[#151525]',
    bubbleOtherText: 'text-[#f4f4f8]',
    accentHex: '#8b5cf6',
    borderClass: 'border-white/10',
  },
  nebula: {
    id: 'nebula',
    name: 'Violet Nebula',
    description: 'Indigo wash with high-contrast ultraviolet bubbles.',
    surfaceBg: 'bg-[#0d0a1a]',
    bubbleSelfBg: 'bg-[#7c3aed]',
    bubbleSelfText: 'text-white',
    bubbleOtherBg: 'bg-[#1c1630]',
    bubbleOtherText: 'text-[#f4f4f8]',
    accentHex: '#a78bfa',
    borderClass: 'border-[#8b5cf6]/20',
  },
  cyber_cyan: {
    id: 'cyber_cyan',
    name: 'Signal Cyan',
    description: 'Precision telemetry dark blue with crisp cyan accents.',
    surfaceBg: 'bg-[#061018]',
    bubbleSelfBg: 'bg-[#0e7490]',
    bubbleSelfText: 'text-white',
    bubbleOtherBg: 'bg-[#112230]',
    bubbleOtherText: 'text-[#ecfeff]',
    accentHex: '#22d3ee',
    borderClass: 'border-[#22d3ee]/20',
  },
  velvet_rose: {
    id: 'velvet_rose',
    name: 'Velvet Supernova',
    description: 'Warm nocturnal plum with crimson-magenta highlights.',
    surfaceBg: 'bg-[#130812]',
    bubbleSelfBg: 'bg-[#be185d]',
    bubbleSelfText: 'text-white',
    bubbleOtherBg: 'bg-[#261224]',
    bubbleOtherText: 'text-[#fdf2f8]',
    accentHex: '#f472b6',
    borderClass: 'border-[#f472b6]/20',
  },
  solar_amber: {
    id: 'solar_amber',
    name: 'Solar Eclipse',
    description: 'Charcoal bronze with high-contrast amber-gold accents.',
    surfaceBg: 'bg-[#120e07]',
    bubbleSelfBg: 'bg-[#b45309]',
    bubbleSelfText: 'text-white',
    bubbleOtherBg: 'bg-[#241c10]',
    bubbleOtherText: 'text-[#fef3c7]',
    accentHex: '#f59e0b',
    borderClass: 'border-[#f59e0b]/20',
  },
  daylight: {
    id: 'daylight',
    name: 'Daylight Crisp',
    description: 'Clean high-contrast studio paper palette.',
    surfaceBg: 'bg-[#f4f5fa]',
    bubbleSelfBg: 'bg-[#5b21b6]',
    bubbleSelfText: 'text-white',
    bubbleOtherBg: 'bg-[#ffffff]',
    bubbleOtherText: 'text-[#111322]',
    accentHex: '#6d28d9',
    borderClass: 'border-slate-900/10',
  },
};

export function sanitizeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractSafeLinks(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>()]+/gi) ?? [];
  const unique = new Set<string>();
  for (const candidate of matches) {
    const clean = sanitizeExternalUrl(candidate.replace(/[.,!?;:]+$/, ''));
    if (clean) unique.add(clean);
  }
  return Array.from(unique).slice(0, 3);
}

export function isPlatformModerator(role: PlatformRole | undefined | null): boolean {
  return role === 'moderator' || role === 'admin';
}

export function canModerateCommunity(
  communityRole: CommunityRole | null | undefined,
  platformRole: PlatformRole | null | undefined,
): boolean {
  if (isPlatformModerator(platformRole)) return true;
  return communityRole === 'owner' || communityRole === 'admin' || communityRole === 'moderator';
}

export function canDeleteMessage(params: {
  actorId: string;
  senderId: string;
  actorPlatformRole?: PlatformRole | null;
  communityRole?: CommunityRole | null;
}): boolean {
  if (params.actorId === params.senderId) return true;
  if (isPlatformModerator(params.actorPlatformRole)) return true;
  return (
    params.communityRole === 'owner' ||
    params.communityRole === 'admin' ||
    params.communityRole === 'moderator'
  );
}

export function buildLocalWittyReplies(
  lastMessageBody: string,
  sarcasmMode: SarcasmMode,
  draftHint?: string,
): WittyReplyOption[] {
  const topic = lastMessageBody.trim().slice(0, 48) || 'that';
  const hintSuffix = draftHint?.trim() ? ` (${draftHint.trim()})` : '';

  const bank: Record<SarcasmMode, WittyReplyOption[]> = {
    off: [
      {
        id: 'off-1',
        text: `Makes total sense — let me follow up on that right away.${hintSuffix}`,
        tone: 'off',
        rationale: 'Clear and supportive.',
      },
      {
        id: 'off-2',
        text: `Appreciate the heads-up! Want to lock in next steps?`,
        tone: 'off',
        rationale: 'Constructive momentum.',
      },
      {
        id: 'off-3',
        text: `Love where this is going. Count me in.`,
        tone: 'off',
        rationale: 'Direct agreement.',
      },
    ],
    playful: [
      {
        id: 'play-1',
        text: `Bold strategy bringing "${topic}" up at this hour, and honestly I respect it.`,
        tone: 'playful',
        rationale: 'Warm teasing.',
      },
      {
        id: 'play-2',
        text: `Wait, you actually planned this out? Who are you and what did you do with my friend?`,
        tone: 'playful',
        rationale: 'Lighthearted surprise.',
      },
      {
        id: 'play-3',
        text: `I could argue, but watching you cook is way more entertaining.${hintSuffix}`,
        tone: 'playful',
        rationale: 'Playful co-sign.',
      },
    ],
    dry: [
      {
        id: 'dry-1',
        text: `Fascinating. Truly a turning point for modern civilization.${hintSuffix}`,
        tone: 'dry',
        rationale: 'Measured deadpan.',
      },
      {
        id: 'dry-2',
        text: `Noted. I will alert the committee immediately.`,
        tone: 'dry',
        rationale: 'Understated poise.',
      },
      {
        id: 'dry-3',
        text: `On a scale of one to thrilling, that is definitely a Thursday.`,
        tone: 'dry',
        rationale: 'Minimalist wit.',
      },
    ],
    sarcastic: [
      {
        id: 'sas-1',
        text: `Oh good, I was worried today might pass without a hot take on "${topic}".${hintSuffix}`,
        tone: 'sarcastic',
        rationale: 'Classic sharp timing.',
      },
      {
        id: 'sas-2',
        text: `Incredible logic. Zero notes, except maybe several notes.`,
        tone: 'sarcastic',
        rationale: 'Snappy counterpoint.',
      },
      {
        id: 'sas-3',
        text: `I am shocked — shocked! — that this turned chaotic within thirty seconds.`,
        tone: 'sarcastic',
        rationale: 'Self-aware exaggeration.',
      },
    ],
    chaotic: [
      {
        id: 'cha-1',
        text: `Cancel my calendar, cancel gravity, we are dedicating the entire quarter to "${topic}".${hintSuffix}`,
        tone: 'chaotic',
        rationale: 'Cosmic escalation.',
      },
      {
        id: 'cha-2',
        text: `Plot twist: the group chat was actually a high-stakes heist briefing the whole time.`,
        tone: 'chaotic',
        rationale: 'Cinematic detour.',
      },
      {
        id: 'cha-3',
        text: `Say no more, I already built a slide deck and named three moons after it.`,
        tone: 'chaotic',
        rationale: 'Absurdist commitment.',
      },
    ],
  };

  return bank[sarcasmMode];
}
