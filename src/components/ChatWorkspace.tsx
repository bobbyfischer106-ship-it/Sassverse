import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Flag,
  LogOut,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  MoreHorizontal,
  Palette,
  Paperclip,
  Phone,
  PhoneCall,
  Pin,
  Reply,
  Send,
  SlidersHorizontal,
  Smile,
  SmilePlus,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  UserX,
  Video,
  X,
} from 'lucide-react';
import { api, getAuthToken, type SassverseRealtimeClient } from '../lib/api';
import {
  CHAT_THEMES,
  SARCASM_MODES,
  canDeleteMessage,
  extractSafeLinks,
} from '../shared/sarcasm';
import { getStickerById, type StickerDef } from '../shared/stickers';
import type {
  ActiveCallState,
  CallMode,
  ChatThemeId,
  Conversation,
  FriendRecord,
  Message,
  Profile,
  SarcasmMode,
  UserSettings,
  WittyReplyOption,
} from '../shared/types';
import { AvatarBadge } from '../three/AvatarCanvas';
import { CallStage } from './CallStage';
import { EmojiStickerPicker } from './EmojiStickerPicker';
import { StickerGraphic } from './StickerGraphic';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface ChatWorkspaceProps {
  profile: Profile;
  settings: UserSettings;
  conversations: Conversation[];
  activeConversationId: string | null;
  realtime: SassverseRealtimeClient;
  onSelectConversation: (id: string) => void;
  onConversationsRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onStartDm?: (userId: string) => Promise<void>;
  composeRequest?: 'direct' | 'group' | null;
  onClearComposeRequest?: () => void;
}

const REACTION_CHOICES = ['🔥', '💀', '🚀', '💜', '😂'];
const SARCASM_LIST: SarcasmMode[] = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'];
const THEME_LIST = Object.values(CHAT_THEMES);

function getConversationTitle(conv: Conversation, myId: string): string {
  if (conv.title) return conv.title;
  const other = conv.members.find((m) => m.user_id !== myId);
  return other ? other.display_name : 'Direct Conversation';
}

function AuthenticatedAttachment({
  att,
}: {
  att: { id: string; file_name: string; mime_type: string; size_bytes: number; url: string };
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const isImage = att.mime_type.startsWith('image/');

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    const token = getAuthToken();
    fetch(att.url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [att.url]);

  if (isImage && blobUrl) {
    return (
      <a
        href={blobUrl}
        download={att.file_name}
        className="mt-2 block max-w-xs overflow-hidden rounded-xl border border-white/15"
      >
        <img src={blobUrl} alt={att.file_name} className="max-h-56 w-full object-cover" />
      </a>
    );
  }

  return (
    <a
      href={blobUrl ?? '#'}
      download={att.file_name}
      className="mt-2 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-black/25 px-3 py-1.5 text-xs text-white hover:bg-black/40"
    >
      <Paperclip className="h-3.5 w-3.5" />
      <span>{att.file_name}</span>
      <span className="font-mono-num opacity-70">
        ({Math.max(1, Math.round(att.size_bytes / 1024))} KB)
      </span>
    </a>
  );
}

export function ChatWorkspace({
  profile,
  settings,
  conversations,
  activeConversationId,
  realtime,
  onSelectConversation,
  onConversationsRefresh,
  onNavigate,
  onStartDm,
  composeRequest,
  onClearComposeRequest,
}: ChatWorkspaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [composerText, setComposerText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<
    Array<{ id: string; file_name: string; mime_type: string; size_bytes: number; url: string }>
  >([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showOptionsDrawer, setShowOptionsDrawer] = useState(false);
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<WittyReplyOption[]>([]);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [peers, setPeers] = useState<FriendRecord[]>([]);
  const [peerSearch, setPeerSearch] = useState('');
  const [newChatType, setNewChatType] = useState<'direct' | 'group'>('direct');
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [selectedPeers, setSelectedPeers] = useState<string[]>([]);
  const [reportTarget, setReportTarget] = useState<{
    target_type: 'message' | 'user';
    target_id: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('Harassment or unkind behavior');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [convSearch, setConvSearch] = useState('');
  const [convFilter, setConvFilter] = useState<'all' | 'direct' | 'group' | 'community_channel'>('all');
  const [activeMsgMenuId, setActiveMsgMenuId] = useState<string | null>(null);
  const [dmActionBusy, setDmActionBusy] = useState(false);

  // Emoji & Sticker Picker
  const [pickerMode, setPickerMode] = useState<'closed' | 'composer' | 'reaction'>('closed');
  const [reactionTargetMsgId, setReactionTargetMsgId] = useState<string | null>(null);
  const [recentEmojis, setRecentEmojis] = useState<string[]>([
    '🔥',
    '💀',
    '😂',
    '💜',
    '🚀',
    '😎',
    '🙌',
    '👀',
  ]);

  // Voice Note Recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [recordingBars, setRecordingBars] = useState<number[]>(Array(20).fill(0.15));
  const [sendingVoice, setSendingVoice] = useState(false);

  // Active Call State
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const waveformSamplesRef = useRef<number[]>([]);
  const recordStartRef = useRef<number>(0);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? conversations[0] ?? null,
    [conversations, activeConversationId],
  );
  const mobileShowThread = Boolean(activeConversationId && activeConv);

  const dmPeer = useMemo(
    () =>
      activeConv?.type === 'direct'
        ? activeConv.members.find((m) => m.user_id !== profile.id) ?? null
        : null,
    [activeConv, profile.id],
  );

  const dmPeerRelation = useMemo(() => {
    if (!dmPeer) return null;
    return peers.find((p) => p.user_id === dmPeer.user_id) ?? null;
  }, [dmPeer, peers]);

  const theme = CHAT_THEMES[activeConv?.chat_theme ?? 'obsidian'] ?? CHAT_THEMES.obsidian;
  const sarcasmCopy = SARCASM_MODES[activeConv?.sarcasm_mode ?? profile.sarcasm_default];

  const convCounts = useMemo(
    () => ({
      all: conversations.length,
      direct: conversations.filter((c) => c.type === 'direct').length,
      group: conversations.filter((c) => c.type === 'group').length,
      community_channel: conversations.filter((c) => c.type === 'community_channel').length,
    }),
    [conversations],
  );

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (convFilter !== 'all' && c.type !== convFilter) return false;
      if (!q) return true;
      if (getConversationTitle(c, profile.id).toLowerCase().includes(q)) return true;
      return c.members.some(
        (m) =>
          m.username.toLowerCase().includes(q) || m.display_name.toLowerCase().includes(q),
      );
    });
  }, [conversations, convFilter, convSearch, profile.id]);

  const filteredModalPeers = useMemo(() => {
    const q = peerSearch.trim().toLowerCase();
    if (!q) return peers;
    return peers.filter(
      (p) => p.display_name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q),
    );
  }, [peers, peerSearch]);

  // Fetch initial messages and active call when active conversation changes
  useEffect(() => {
    if (!activeConv) {
      setMessages([]);
      setActiveCall(null);
      return;
    }
    let mounted = true;
    setLoadingMessages(true);
    setAiSuggestions([]);
    setAiError(null);
    setReplyTo(null);
    setEditingId(null);
    setActiveMsgMenuId(null);
    setPickerMode('closed');
    setShowOptionsDrawer(false);
    setShowThemePicker(false);

    api
      .getMessages(activeConv.id)
      .then((res) => {
        if (!mounted) return;
        setMessages(res.messages);
        setHasMore(res.has_more);
        if (settings.read_receipts_enabled) {
          api.markRead(activeConv.id).catch(() => {});
        }
        window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 40);
      })
      .finally(() => {
        if (mounted) setLoadingMessages(false);
      });

    api
      .getActiveCall(activeConv.id)
      .then((res) => {
        if (mounted) setActiveCall(res.call);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [activeConv?.id, settings.read_receipts_enabled]);

  // Subscribe to real-time events
  useEffect(() => {
    const unsub = realtime.subscribe((event, payload) => {
      const convId = String(payload.conversation_id ?? '');
      if (!activeConv || convId !== activeConv.id) {
        if (event === 'message:new' || event === 'conversation:new' || event === 'conversation:updated') {
          onConversationsRefresh().catch(() => {});
        }
        return;
      }

      if (event === 'message:new') {
        const msg = payload.message as Message;
        setMessages((prev) => {
          const existsIdx = prev.findIndex(
            (m) => m.id === msg.id || (msg.client_nonce && m.client_nonce === msg.client_nonce),
          );
          if (existsIdx >= 0) {
            const copy = [...prev];
            copy[existsIdx] = msg;
            return copy;
          }
          return [...prev, msg];
        });
        if (msg.sender_id !== profile.id && settings.read_receipts_enabled) {
          api.markRead(activeConv.id).catch(() => {});
        }
        window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);
      } else if (event === 'message:updated') {
        const msg = payload.message as Message;
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      } else if (event === 'message:deleted') {
        const msgId = String(payload.message_id);
        const deletedAt = String(payload.deleted_at);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? { ...m, deleted_at: deletedAt, body: '[Message removed by author]', attachments: [] }
              : m,
          ),
        );
      } else if (event === 'reaction:updated') {
        const msgId = String(payload.message_id);
        const reactions = payload.reactions as Message['reactions'];
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  reactions: reactions.map((r) => ({
                    ...r,
                    reacted_by_me: r.user_ids.includes(profile.id),
                  })),
                }
              : m,
          ),
        );
      } else if (event === 'typing') {
        const uid = String(payload.user_id ?? '');
        const name = String(payload.display_name ?? 'Member');
        const isTyping = Boolean(payload.is_typing);
        if (uid && uid !== profile.id) {
          setTypingUsers((prev) => {
            const next = { ...prev };
            if (isTyping) next[uid] = name;
            else delete next[uid];
            return next;
          });
        }
      } else if (event === 'conversation:updated' || event === 'read_receipt') {
        onConversationsRefresh().catch(() => {});
      } else if (event === 'call:state') {
        const call = (payload.call as ActiveCallState | null) ?? null;
        setActiveCall(call);
      } else if (event === 'call:declined') {
        const decliner = String(payload.display_name ?? 'Member');
        setStatusNotice(`${decliner} declined the call.`);
      }
    });
    return unsub;
  }, [activeConv?.id, profile.id, realtime, onConversationsRefresh, settings.read_receipts_enabled]);

  const handleLoadOlder = async () => {
    if (!activeConv || messages.length === 0) return;
    const oldest = messages[0];
    const res = await api.getMessages(activeConv.id, oldest.created_at);
    setMessages((prev) => [...res.messages, ...prev]);
    setHasMore(res.has_more);
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    const text = composerText.trim();
    if (!text && pendingAttachments.length === 0) return;

    const nonce = `nonce-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: Message = {
      id: nonce,
      conversation_id: activeConv.id,
      sender_id: profile.id,
      sender_username: profile.username,
      sender_display_name: profile.display_name,
      sender_avatar_config: profile.avatar_config,
      body: text,
      message_type: 'text',
      metadata: null,
      reply_to_id: replyTo?.id ?? null,
      reply_preview: replyTo
        ? { id: replyTo.id, sender_display_name: replyTo.sender_display_name, body: replyTo.body }
        : null,
      client_nonce: nonce,
      edited_at: null,
      deleted_at: null,
      is_pinned: false,
      created_at: new Date().toISOString(),
      reactions: [],
      attachments: pendingAttachments.map((a) => ({ ...a, message_id: nonce })),
      pending: true,
    };

    setMessages((prev) => [...prev, optimistic]);
    setComposerText('');
    setPickerMode('closed');
    const attIds = pendingAttachments.map((a) => a.id);
    const replyId = replyTo?.id ?? null;
    setPendingAttachments([]);
    setReplyTo(null);
    realtime.sendTyping(activeConv.id, false);
    window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 20);

    try {
      const res = await api.sendMessage(activeConv.id, {
        body: text,
        message_type: 'text',
        reply_to_id: replyId,
        client_nonce: nonce,
        attachment_ids: attIds,
      });
      setMessages((prev) => prev.map((m) => (m.client_nonce === nonce ? res.message : m)));
      onConversationsRefresh().catch(() => {});
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.client_nonce !== nonce));
      setStatusNotice(err instanceof Error ? err.message : 'Message failed to send.');
    }
  };

  const recordRecentEmoji = (emoji: string) => {
    setRecentEmojis((prev) => [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 12));
  };

  const handleSendSticker = async (sticker: StickerDef) => {
    if (!activeConv) return;
    setPickerMode('closed');
    const nonce = `nonce-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: Message = {
      id: nonce,
      conversation_id: activeConv.id,
      sender_id: profile.id,
      sender_username: profile.username,
      sender_display_name: profile.display_name,
      sender_avatar_config: profile.avatar_config,
      body: sticker.label,
      message_type: 'sticker',
      metadata: { sticker_id: sticker.id },
      reply_to_id: replyTo?.id ?? null,
      reply_preview: replyTo
        ? { id: replyTo.id, sender_display_name: replyTo.sender_display_name, body: replyTo.body }
        : null,
      client_nonce: nonce,
      edited_at: null,
      deleted_at: null,
      is_pinned: false,
      created_at: new Date().toISOString(),
      reactions: [],
      attachments: [],
      pending: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    const replyId = replyTo?.id ?? null;
    setReplyTo(null);
    window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 20);

    try {
      const res = await api.sendMessage(activeConv.id, {
        body: sticker.label,
        message_type: 'sticker',
        metadata: { sticker_id: sticker.id },
        reply_to_id: replyId,
        client_nonce: nonce,
      });
      setMessages((prev) => prev.map((m) => (m.client_nonce === nonce ? res.message : m)));
      onConversationsRefresh().catch(() => {});
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.client_nonce !== nonce));
      setStatusNotice(err instanceof Error ? err.message : 'Could not send sticker.');
    }
  };

  const cleanupVoiceRecorder = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    recordStreamRef.current?.getTracks().forEach((t) => t.stop());
    recordStreamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => cleanupVoiceRecorder();
  }, []);

  const startVoiceRecording = async () => {
    if (!activeConv || isRecording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusNotice('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      recordChunksRef.current = [];
      waveformSamplesRef.current = [];
      recordStartRef.current = Date.now();
      setRecordingMs(0);
      setRecordingBars(Array(20).fill(0.15));
      setPickerMode('closed');

      const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(
        (m) => MediaRecorder.isTypeSupported(m),
      );
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (evt) => {
        if (evt.data.size > 0) recordChunksRef.current.push(evt.data);
      };
      recorder.start(150);
      setIsRecording(true);

      // Live audio amplitude metering
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      let analyser: AnalyserNode | null = null;
      let freqData: Uint8Array<ArrayBuffer> | null = null;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }

      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - recordStartRef.current;
        setRecordingMs(elapsed);
        let level = 0.25;
        if (analyser && freqData) {
          analyser.getByteFrequencyData(freqData);
          let sum = 0;
          for (let i = 0; i < freqData.length; i++) sum += freqData[i];
          level = Math.max(0.14, Math.min(1, sum / (freqData.length * 140)));
        }
        waveformSamplesRef.current.push(Number(level.toFixed(2)));
        setRecordingBars((prev) => [...prev.slice(1), level]);
        if (elapsed >= 120_000) {
          void finishAndSendVoiceNote();
        }
      }, 90);
    } catch {
      cleanupVoiceRecorder();
      setIsRecording(false);
      setStatusNotice('Microphone access denied. Allow microphone permission to send voice notes.');
    }
  };

  const cancelVoiceRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = null;
      rec.stop();
    }
    cleanupVoiceRecorder();
    setIsRecording(false);
    setRecordingMs(0);
  };

  const finishAndSendVoiceNote = async () => {
    const rec = mediaRecorderRef.current;
    if (!rec || !activeConv) {
      cleanupVoiceRecorder();
      setIsRecording(false);
      return;
    }

    const durationMs = Math.max(500, Date.now() - recordStartRef.current);
    const rawSamples = [...waveformSamplesRef.current];
    setIsRecording(false);
    setSendingVoice(true);

    const blob: Blob = await new Promise((resolve) => {
      rec.onstop = () => {
        resolve(new Blob(recordChunksRef.current, { type: rec.mimeType || 'audio/webm' }));
      };
      if (rec.state !== 'inactive') {
        rec.stop();
      } else {
        resolve(new Blob(recordChunksRef.current, { type: rec.mimeType || 'audio/webm' }));
      }
    });

    cleanupVoiceRecorder();

    if (blob.size === 0) {
      setSendingVoice(false);
      setStatusNotice('Voice note was empty.');
      return;
    }

    // Downsample waveform to 24 clean normalized bars
    const targetBars = 24;
    const waveform: number[] = [];
    for (let i = 0; i < targetBars; i++) {
      if (rawSamples.length === 0) {
        waveform.push(0.35);
      } else {
        const idx = Math.min(rawSamples.length - 1, Math.floor((i / targetBars) * rawSamples.length));
        waveform.push(rawSamples[idx]);
      }
    }

    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Could not read audio recording.'));
        reader.readAsDataURL(blob);
      });

      const ext = (blob.type.split('/')[1] || 'webm').split(';')[0];
      const uploaded = await api.uploadAttachment(activeConv.id, {
        file_name: `voice-note-${Math.max(1, Math.round(durationMs / 1000))}s.${ext}`,
        mime_type: blob.type || 'audio/webm',
        data_base64: dataUrl,
      });

      const nonce = `nonce-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.sendMessage(activeConv.id, {
        body: `Voice note (${Math.max(1, Math.round(durationMs / 1000))}s)`,
        message_type: 'voice',
        metadata: { duration_ms: durationMs, waveform },
        reply_to_id: replyTo?.id ?? null,
        client_nonce: nonce,
        attachment_ids: [uploaded.attachment.id],
      });
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
      setReplyTo(null);
      onConversationsRefresh().catch(() => {});
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Failed to send voice note.');
    } finally {
      setSendingVoice(false);
    }
  };

  const handleStartCall = (mode: CallMode) => {
    if (!activeConv) return;
    realtime.sendCallStart(activeConv.id, mode);
  };

  const handleJoinCall = () => {
    if (!activeConv || !activeCall) return;
    realtime.sendCallJoin(activeConv.id, {
      muted: false,
      video_enabled: activeCall.mode === 'video',
    });
  };

  const handleLeaveCall = () => {
    if (!activeConv) return;
    realtime.sendCallLeave(activeConv.id);
  };

  const handleComposerChange = (val: string) => {
    setComposerText(val);
    if (!activeConv) return;
    realtime.sendTyping(activeConv.id, val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      realtime.sendTyping(activeConv.id, false);
    }, 2200);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    if (file.size > 5 * 1024 * 1024) {
      setStatusNotice('Attachment exceeds 5 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.uploadAttachment(activeConv.id, {
          file_name: file.name,
          mime_type: file.type || 'application/octet-stream',
          data_base64: String(reader.result ?? ''),
        });
        setPendingAttachments((prev) => [...prev, res.attachment]);
      } catch (err) {
        setStatusNotice(err instanceof Error ? err.message : 'Attachment upload failed.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleFetchAiReplies = async () => {
    if (!activeConv) return;
    setShowAiDrawer(true);
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.getWittyReplies({
        conversation_id: activeConv.id,
        sarcasm_mode: activeConv.sarcasm_mode,
        draft_hint: composerText.trim() || undefined,
      });
      setAiSuggestions(res.suggestions);
      setAiProvider(res.provider);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not fetch suggestions.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleUpdateConversationSetting = async (patch: {
    sarcasm_mode?: SarcasmMode;
    chat_theme?: ChatThemeId;
    pinned_message_id?: string | null;
  }) => {
    if (!activeConv) return;
    await api.updateConversation(activeConv.id, patch);
    await onConversationsRefresh();
  };

  const openNewChat = async (mode: 'direct' | 'group' = 'direct') => {
    setNewChatType(mode);
    setSelectedPeers([]);
    setPeerSearch('');
    setShowNewChatModal(true);
    const res = await api.getFriends();
    setPeers(res.friends);
  };

  useEffect(() => {
    if (!composeRequest) return;
    void openNewChat(composeRequest);
    onClearComposeRequest?.();
  }, [composeRequest, onClearComposeRequest]);

  useEffect(() => {
    if (!showOptionsDrawer || peers.length > 0) return;
    api
      .getFriends()
      .then((res) => setPeers(res.friends))
      .catch(() => {});
  }, [showOptionsDrawer, peers.length]);

  const handleQuickStartDm = async (userId: string) => {
    if (onStartDm) {
      await onStartDm(userId);
      return;
    }
    const res = await api.createConversation({
      type: 'direct',
      member_ids: [userId],
      sarcasm_mode: profile.sarcasm_default,
    });
    await onConversationsRefresh();
    onSelectConversation(res.conversation.id);
  };

  const handleLeaveOrRemoveConversation = async () => {
    if (!activeConv || dmActionBusy) return;
    setDmActionBusy(true);
    try {
      await api.leaveConversation(activeConv.id);
      setShowOptionsDrawer(false);
      await onConversationsRefresh();
      onNavigate('/app/chats');
      setStatusNotice(
        activeConv.type === 'direct'
          ? 'Direct message removed from your inbox.'
          : 'Left group orbit.',
      );
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Could not update conversation.');
    } finally {
      setDmActionBusy(false);
    }
  };

  const handleBlockDmPeer = async () => {
    if (!dmPeer || dmActionBusy) return;
    setDmActionBusy(true);
    try {
      await api.blockUser(dmPeer.user_id);
      setShowOptionsDrawer(false);
      await onConversationsRefresh();
      onNavigate('/app/chats');
      setStatusNotice(`Blocked @${dmPeer.username}.`);
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Failed to block user.');
    } finally {
      setDmActionBusy(false);
    }
  };

  const handleCreateChat = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedPeers.length === 0) return;
    const res = await api.createConversation({
      type: newChatType,
      title: newChatType === 'group' ? newGroupTitle || 'Orbit Crew' : null,
      member_ids: selectedPeers,
      sarcasm_mode: profile.sarcasm_default,
    });
    await onConversationsRefresh();
    onSelectConversation(res.conversation.id);
    setShowNewChatModal(false);
    setSelectedPeers([]);
    setPeerSearch('');
    setNewGroupTitle('');
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    await api.submitReport({
      target_type: reportTarget.target_type,
      target_id: reportTarget.target_id,
      reason: reportReason,
      details:
        reportTarget.target_type === 'message'
          ? `Reported from conversation ${activeConv?.id ?? ''}`
          : `Reported user ${reportTarget.label} from DM`,
    });
    setReportTarget(null);
    setStatusNotice('Report submitted to moderation queue.');
  };

  const pinnedMsg = useMemo(
    () => messages.find((m) => m.id === activeConv?.pinned_message_id && !m.deleted_at) ?? null,
    [messages, activeConv?.pinned_message_id],
  );

  const typingList = Object.values(typingUsers);

  return (
    <div
      className={`grid min-h-[420px] grid-cols-1 overflow-hidden bg-[#0b0b14] lg:grid-cols-12 ${
        mobileShowThread
          ? 'h-[calc(100dvh-3rem)] rounded-none border-0 md:h-[calc(100dvh-3rem)] md:rounded-2xl md:border md:border-white/10'
          : 'h-[calc(100dvh-7.75rem)] rounded-2xl border border-white/10 md:h-[calc(100dvh-3rem)]'
      }`}
    >
      {/* Conversation Rail */}
      <aside
        className={`min-w-0 min-h-0 flex-col border-r border-white/10 lg:col-span-4 xl:col-span-3 ${
          mobileShowThread ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 p-3.5 sm:p-4">
          <h2 className="font-display text-base font-bold text-white">Messages</h2>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => openNewChat('direct')}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#22d3ee] px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-[#05050a] hover:bg-[#38bdf8]"
              title="Start a direct message"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              New DM
            </button>
            <button
              type="button"
              onClick={() => openNewChat('group')}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#8b5cf6] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white hover:bg-[#7c3aed]"
              title="Create a group chat"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Group
            </button>
          </div>
        </div>

        <div className="space-y-2.5 p-3 pb-2">
          <input
            value={convSearch}
            onChange={(e) => setConvSearch(e.target.value)}
            placeholder="Search DMs, @handles, orbits..."
            className="min-h-[38px] w-full rounded-xl border border-white/10 bg-[#11111e] px-3 py-1.5 text-base text-white placeholder-[#70708e] sm:min-h-0 sm:text-xs"
          />

          <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-[#10101c] p-1">
            {(
              [
                { id: 'all', label: 'All', count: convCounts.all },
                { id: 'direct', label: 'DMs', count: convCounts.direct },
                { id: 'group', label: 'Groups', count: convCounts.group },
                { id: 'community_channel', label: 'Orbits', count: convCounts.community_channel },
              ] as const
            ).map((tab) => {
              const active = convFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setConvFilter(tab.id)}
                  className={`min-h-[32px] rounded-lg px-1.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-[#8b5cf6] text-white shadow-sm'
                      : 'text-[#a1a1ba] hover:text-white'
                  }`}
                >
                  {tab.label} {tab.count > 0 ? tab.count : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
          {filteredConversations.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-xs text-[#a1a1ba]">
                {convFilter === 'direct'
                  ? 'No direct messages match yet.'
                  : 'No conversations match your filter.'}
              </p>
              <button
                type="button"
                onClick={() => openNewChat(convFilter === 'group' ? 'group' : 'direct')}
                className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#22d3ee] px-3.5 py-1.5 text-xs font-bold text-[#05050a]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {convFilter === 'group' ? 'New Group' : 'Start a DM'}
              </button>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const selected = activeConv?.id === conv.id;
              const title = getConversationTitle(conv, profile.id);
              const other = conv.members.find((m) => m.user_id !== profile.id);
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`flex min-h-[56px] w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    selected ? 'border border-[#8b5cf6]/40 bg-[#8b5cf6]/18' : 'hover:bg-white/5'
                  }`}
                >
                  <AvatarBadge
                    config={other?.avatar_config ?? profile.avatar_config}
                    size={38}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-display text-sm font-semibold text-white">
                        {title}
                      </p>
                      {conv.unread_count > 0 && (
                        <span className="font-mono-num rounded-md bg-[#22d3ee] px-1.5 py-0.5 text-[10px] font-bold text-[#05050a]">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#a1a1ba]">
                      {conv.last_message
                        ? conv.last_message.message_type === 'voice'
                          ? '🎤 Voice note'
                          : conv.last_message.message_type === 'sticker'
                            ? `✨ Sticker · ${conv.last_message.body}`
                            : conv.last_message.body
                        : 'No messages yet'}
                    </p>
                    <p className="mt-1 font-mono-num text-[10px] text-[#70708e]">
                      {conv.type === 'direct'
                        ? `DM${other ? ` · @${other.username}` : ''}`
                        : conv.type === 'community_channel'
                          ? 'Orbit'
                          : 'Group'}{' '}
                      · {SARCASM_MODES[conv.sarcasm_mode].label}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Message Thread */}
      <section
        className={`min-w-0 min-h-0 flex-col lg:col-span-8 xl:col-span-9 ${theme.surfaceBg} ${
          mobileShowThread ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <p className="font-display text-lg font-semibold text-white">No conversation selected</p>
            <p className="mt-1 text-sm text-[#a1a1ba]">
              Start a DM, launch a group orbit, or join a community channel.
            </p>
            <button
              type="button"
              onClick={() => openNewChat('direct')}
              className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#22d3ee] px-4 py-2 text-xs font-bold text-[#05050a]"
            >
              <MessageSquare className="h-4 w-4" />
              New Direct Message
            </button>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <header
              className={`flex items-center justify-between gap-1.5 border-b ${theme.borderClass} px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/app/chats')}
                  aria-label="Back to conversations"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#11111e] text-white hover:bg-white/10 lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowOptionsDrawer((v) => !v)}
                  className="min-w-0 flex-1 text-left"
                  title="Open conversation & DM options"
                >
                  <h2
                    className={`truncate font-display text-[15px] leading-tight font-bold sm:text-base ${
                      theme.id === 'daylight' ? 'text-[#111322]' : 'text-white'
                    }`}
                  >
                    {getConversationTitle(activeConv, profile.id)}
                  </h2>
                  <p
                    className={`mt-0.5 truncate font-mono-num text-[11px] leading-tight ${
                      theme.id === 'daylight' ? 'text-slate-600' : 'text-[#8a8aa8]'
                    }`}
                  >
                    {dmPeer
                      ? `@${dmPeer.username} · ${dmPeer.presence}`
                      : `${activeConv.members.length} members`}{' '}
                    · {SARCASM_MODES[activeConv.sarcasm_mode].label}
                  </p>
                </button>
              </div>

              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <button
                  type="button"
                  onClick={() => handleStartCall('audio')}
                  aria-label="Start voice call"
                  title="Voice call"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#11111e] text-[#22d3ee] hover:border-[#22d3ee]/50 hover:bg-[#161a30]"
                >
                  <Phone className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCall('video')}
                  aria-label="Start video call"
                  title="Video call"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#11111e] text-[#a78bfa] hover:border-[#8b5cf6]/50 hover:bg-[#1a1630]"
                >
                  <Video className="h-4 w-4" />
                </button>

                <select
                  aria-label="Conversation Sarcasm Mode"
                  value={activeConv.sarcasm_mode}
                  onChange={(e) =>
                    handleUpdateConversationSetting({
                      sarcasm_mode: e.target.value as SarcasmMode,
                    })
                  }
                  className="hidden h-9 rounded-lg border border-white/15 bg-[#11111e] px-2.5 text-xs font-medium text-white sm:block"
                >
                  {SARCASM_LIST.map((mode) => (
                    <option key={mode} value={mode}>
                      {SARCASM_MODES[mode].label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setShowThemePicker((v) => !v)}
                  aria-label="Chat theme"
                  className="hidden h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#11111e] px-2.5 text-xs font-medium text-white hover:border-white/30 sm:inline-flex"
                >
                  <Palette className="h-3.5 w-3.5 text-[#22d3ee]" />
                  <span>Theme</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowOptionsDrawer((v) => !v)}
                  aria-label="DM and conversation options"
                  aria-expanded={showOptionsDrawer}
                  title="DM & thread options"
                  className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                    showOptionsDrawer
                      ? 'border-[#22d3ee] bg-[#22d3ee]/20 text-white'
                      : 'border-white/15 bg-[#11111e] text-white hover:border-white/30'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#22d3ee]" />
                  <span className="hidden md:inline">
                    {activeConv.type === 'direct' ? 'DM Options' : 'Options'}
                  </span>
                </button>
              </div>
            </header>

            {/* Active Call Stage or Join Banner */}
            {activeCall &&
              (activeCall.participants.some((p) => p.user_id === profile.id) ? (
                <CallStage
                  call={activeCall}
                  profile={profile}
                  realtime={realtime}
                  onHangUp={handleLeaveCall}
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-400/30 bg-[#0d1f1d] px-3.5 py-2.5 text-xs text-white sm:px-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <PhoneCall className="h-4 w-4 shrink-0 text-emerald-400 animate-pulse" />
                    <span className="truncate font-semibold">
                      {activeCall.mode === 'video' ? 'Video' : 'Voice'} call active ·{' '}
                      {activeCall.participants.map((p) => p.display_name).join(', ')}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={handleJoinCall}
                      className="min-h-[34px] rounded-lg bg-emerald-500 px-3 py-1 font-semibold text-[#05050a] hover:bg-emerald-400"
                    >
                      Join Call
                    </button>
                    <button
                      type="button"
                      onClick={() => realtime.sendCallDecline(activeConv.id, activeCall.call_id)}
                      className="min-h-[34px] rounded-lg border border-white/15 px-2.5 py-1 text-[#a1a1ba] hover:text-white"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}

            {pinnedMsg && (
              <div
                className={`flex items-center justify-between gap-2 border-b ${theme.borderClass} bg-[#121124]/90 px-3.5 py-1.5 text-xs text-[#22d3ee] sm:px-4`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <Pin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    <strong className="font-semibold">Pinned:</strong> {pinnedMsg.body}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUpdateConversationSetting({ pinned_message_id: null })}
                  aria-label="Unpin message"
                  className="shrink-0 rounded p-1 text-[#a1a1ba] hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {showThemePicker && (
              <div className="border-b border-white/10 bg-[#0b0b14] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {THEME_LIST.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        handleUpdateConversationSetting({ chat_theme: t.id });
                        setShowThemePicker(false);
                      }}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        activeConv.chat_theme === t.id
                          ? 'border-[#8b5cf6] bg-[#8b5cf6]/20 text-white'
                          : 'border-white/10 bg-[#11111e] text-[#a1a1ba]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: t.accentHex }}
                      />
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showOptionsDrawer && (
              <div className="max-h-[55vh] overflow-y-auto border-b border-white/12 bg-[#0d0d1a] px-4 py-3.5 text-white">
                <div className="flex items-center justify-between gap-2 pb-2.5">
                  <p className="font-mono-num text-[11px] uppercase tracking-wider text-[#22d3ee]">
                    {activeConv.type === 'direct'
                      ? 'Direct Message Options'
                      : activeConv.type === 'group'
                        ? 'Group Orbit Options'
                        : 'Channel Members & Options'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowOptionsDrawer(false)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#a1a1ba] hover:bg-white/10 hover:text-white"
                    aria-label="Close options"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {activeConv.type === 'direct' && dmPeer ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#121224] p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <AvatarBadge config={dmPeer.avatar_config} size={42} />
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-white">
                            {dmPeer.display_name}
                          </p>
                          <p className="truncate font-mono-num text-xs text-[#a1a1ba]">
                            @{dmPeer.username} · {dmPeer.presence}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/u/${dmPeer.username}`)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b0b14] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#22d3ee]"
                        >
                          <User className="h-3.5 w-3.5 text-[#22d3ee]" />
                          Profile
                        </button>
                        {dmPeerRelation?.relation === 'friend' ? (
                          <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                            <UserCheck className="h-3.5 w-3.5" />
                            Friends
                          </span>
                        ) : dmPeerRelation?.relation === 'outgoing' ? (
                          <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#0b0b14] px-3 py-1.5 text-xs text-[#22d3ee]">
                            <UserCheck className="h-3.5 w-3.5" />
                            Request Sent
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.requestFriend(dmPeer.user_id);
                                const res = await api.getFriends();
                                setPeers(res.friends);
                                setStatusNotice(`Friend request sent to ${dmPeer.display_name}.`);
                              } catch (err) {
                                setStatusNotice(
                                  err instanceof Error ? err.message : 'Could not send request.',
                                );
                              }
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#8b5cf6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7c3aed]"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Add Friend
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <button
                        type="button"
                        onClick={() => {
                          setShowOptionsDrawer(false);
                          handleStartCall('audio');
                        }}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#121224] px-3 text-xs font-semibold text-[#22d3ee] hover:border-[#22d3ee]/50"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Voice Call
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowOptionsDrawer(false);
                          handleStartCall('video');
                        }}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#121224] px-3 text-xs font-semibold text-[#a78bfa] hover:border-[#8b5cf6]/50"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Video Call
                      </button>
                      <button
                        type="button"
                        disabled={dmActionBusy}
                        onClick={handleBlockDmPeer}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Block User
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReportTarget({
                            target_type: 'user',
                            target_id: dmPeer.user_id,
                            label: `@${dmPeer.username}`,
                          });
                          setShowOptionsDrawer(false);
                        }}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        Report User
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-[#a1a1ba]">
                      Tap DM next to any orbit member to start a private 1:1 thread.
                    </p>
                    <div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
                      {activeConv.members
                        .filter((m) => m.user_id !== profile.id)
                        .map((m) => (
                          <div
                            key={m.user_id}
                            className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121224] px-2.5 py-2"
                          >
                            <button
                              type="button"
                              onClick={() => onNavigate(`/u/${m.username}`)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            >
                              <AvatarBadge config={m.avatar_config} size={28} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-white">
                                  {m.display_name}
                                </p>
                                <p className="truncate text-[10px] text-[#a1a1ba]">
                                  @{m.username}
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowOptionsDrawer(false);
                                void handleQuickStartDm(m.user_id);
                              }}
                              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg bg-[#8b5cf6] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#7c3aed]"
                            >
                              <MessageSquare className="h-3 w-3" />
                              DM
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Mobile Sarcasm Mode"
                      value={activeConv.sarcasm_mode}
                      onChange={(e) =>
                        handleUpdateConversationSetting({
                          sarcasm_mode: e.target.value as SarcasmMode,
                        })
                      }
                      className="h-9 rounded-lg border border-white/15 bg-[#121224] px-2.5 text-xs font-medium text-white sm:hidden"
                    >
                      {SARCASM_LIST.map((mode) => (
                        <option key={mode} value={mode}>
                          {SARCASM_MODES[mode].label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setShowThemePicker((v) => !v);
                        setShowOptionsDrawer(false);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#121224] px-3 text-xs font-medium text-white sm:hidden"
                    >
                      <Palette className="h-3.5 w-3.5 text-[#22d3ee]" />
                      Theme
                    </button>
                    {activeConv.community_id && (
                      <button
                        type="button"
                        onClick={() => onNavigate(`/app/communities/${activeConv.community_id}`)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#121224] px-3 text-xs font-semibold text-[#22d3ee]"
                      >
                        Open Community Hub
                      </button>
                    )}
                  </div>

                  {activeConv.type !== 'community_channel' && (
                    <button
                      type="button"
                      disabled={dmActionBusy}
                      onClick={handleLeaveOrRemoveConversation}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#121224] px-3 text-xs font-semibold text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/15 disabled:opacity-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {activeConv.type === 'direct' ? 'Remove DM' : 'Leave Group'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {statusNotice && (
              <div className="flex items-center justify-between bg-[#8b5cf6]/20 px-4 py-2 text-xs text-white">
                <span>{statusNotice}</span>
                <button type="button" onClick={() => setStatusNotice(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Messages Scroll Area */}
            <div className="flex-1 space-y-3.5 overflow-y-auto px-3 py-3.5 sm:px-4 sm:py-4">
              {hasMore && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleLoadOlder}
                    className="rounded-lg border border-white/15 bg-[#11111e] px-3 py-1 text-xs text-[#a1a1ba] hover:text-white"
                  >
                    Load earlier messages
                  </button>
                </div>
              )}

              {loadingMessages ? (
                <p className="text-center text-xs text-[#a1a1ba]">Syncing conversation...</p>
              ) : messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#a1a1ba]">{sarcasmCopy.emptyInbox}</p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender_id === profile.id;
                  const safeLinks = msg.deleted_at ? [] : extractSafeLinks(msg.body);
                  const canDelete = canDeleteMessage({
                    actorId: profile.id,
                    senderId: msg.sender_id,
                    actorPlatformRole: profile.platform_role,
                  });
                  const menuOpen = activeMsgMenuId === msg.id;
                  const stickerDef =
                    !msg.deleted_at && msg.message_type === 'sticker'
                      ? getStickerById(msg.metadata?.sticker_id)
                      : null;
                  const voiceAttachment =
                    !msg.deleted_at && msg.message_type === 'voice'
                      ? msg.attachments.find((a) => a.mime_type.startsWith('audio/')) ??
                        msg.attachments[0]
                      : null;

                  if (msg.message_type === 'call' && !msg.deleted_at) {
                    const isVideoCall = msg.metadata?.call_mode === 'video';
                    return (
                      <div key={msg.id} className="flex justify-center py-1">
                        <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-[#121222] px-3.5 py-1.5 text-xs text-[#c4c4dc]">
                          {isVideoCall ? (
                            <Video className="h-3.5 w-3.5 text-[#a78bfa]" />
                          ) : (
                            <Phone className="h-3.5 w-3.5 text-[#22d3ee]" />
                          )}
                          <span>{msg.body}</span>
                          <span className="font-mono-num text-[10px] text-[#70708e]">
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStartCall(isVideoCall ? 'video' : 'audio')}
                            className="font-semibold text-[#22d3ee] hover:underline"
                          >
                            Call back
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`group flex items-start gap-2.5 ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && <AvatarBadge config={msg.sender_avatar_config} size={32} />}

                      <div
                        className={`flex max-w-[84%] flex-col sm:max-w-[68%] ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-2 text-[11px] text-[#a1a1ba]">
                          <span className="font-semibold">{msg.sender_display_name}</span>
                          <span className="font-mono-num">
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {msg.edited_at && !msg.deleted_at && <span>· edited</span>}
                          {msg.pending && <span>· sending</span>}
                          {!msg.deleted_at && (
                            <button
                              type="button"
                              aria-label="Message actions"
                              aria-expanded={menuOpen}
                              onClick={() =>
                                setActiveMsgMenuId((cur) => (cur === msg.id ? null : msg.id))
                              }
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
                                menuOpen
                                  ? 'bg-white/10 text-white opacity-100'
                                  : 'text-[#8a8aa8] opacity-75 hover:bg-white/10 hover:text-white sm:opacity-0 sm:group-hover:opacity-100'
                              }`}
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {stickerDef ? (
                          <div
                            onClick={() =>
                              setActiveMsgMenuId((cur) => (cur === msg.id ? null : msg.id))
                            }
                            className="cursor-pointer"
                          >
                            {msg.reply_preview && (
                              <div className="mb-1.5 rounded-lg border-l-2 border-[#22d3ee] bg-black/30 px-2.5 py-1 text-xs text-white/90">
                                <span className="font-semibold">
                                  {msg.reply_preview.sender_display_name}:{' '}
                                </span>
                                <span className="line-clamp-1">{msg.reply_preview.body}</span>
                              </div>
                            )}
                            <StickerGraphic sticker={stickerDef} size="chat" />
                          </div>
                        ) : (
                          <div
                            onClick={(e) => {
                              if (msg.deleted_at || editingId === msg.id) return;
                              if ((e.target as HTMLElement).closest('a,button,input,form,audio')) return;
                              setActiveMsgMenuId((cur) => (cur === msg.id ? null : msg.id));
                            }}
                            className={`rounded-2xl px-3.5 py-2 text-sm shadow-sm sm:px-4 sm:py-2.5 ${
                              msg.deleted_at
                                ? 'border border-white/10 bg-white/[0.04] text-[#8a8aa8]'
                                : isMine
                                  ? `${theme.bubbleSelfBg} ${theme.bubbleSelfText}`
                                  : `${theme.bubbleOtherBg} ${theme.bubbleOtherText} border ${theme.borderClass}`
                            }`}
                          >
                            {msg.reply_preview && !msg.deleted_at && (
                              <div className="mb-2 rounded-lg border-l-2 border-[#22d3ee] bg-black/20 px-2.5 py-1 text-xs opacity-90">
                                <span className="font-semibold">
                                  {msg.reply_preview.sender_display_name}:{' '}
                                </span>
                                <span className="line-clamp-1">{msg.reply_preview.body}</span>
                              </div>
                            )}

                            {editingId === msg.id ? (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  if (!editingText.trim()) return;
                                  await api.editMessage(msg.id, editingText.trim());
                                  setEditingId(null);
                                }}
                                className="flex flex-wrap items-center gap-2"
                              >
                                <input
                                  value={editingText}
                                  onChange={(e) => setEditingText(e.target.value)}
                                  className="min-h-[38px] flex-1 rounded-md bg-black/30 px-2.5 py-1 text-base text-white sm:min-h-0 sm:text-sm"
                                />
                                <button
                                  type="submit"
                                  className="min-h-[36px] px-2 text-xs font-semibold text-[#22d3ee]"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="min-h-[36px] px-2 text-xs opacity-75"
                                >
                                  Cancel
                                </button>
                              </form>
                            ) : voiceAttachment ? (
                              <VoiceNotePlayer
                                attachmentUrl={voiceAttachment.url}
                                durationMs={msg.metadata?.duration_ms}
                                waveform={msg.metadata?.waveform}
                                isMine={isMine}
                              />
                            ) : (
                              <p
                                className={`whitespace-pre-wrap break-words leading-relaxed ${
                                  msg.deleted_at ? 'text-xs italic' : ''
                                }`}
                              >
                                {msg.body}
                              </p>
                            )}

                            {safeLinks.length > 0 && (
                              <div className="mt-2 space-y-1">
                                {safeLinks.map((href) => (
                                  <a
                                    key={href}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block truncate rounded-lg border border-white/15 bg-black/20 px-2.5 py-1 text-xs underline hover:bg-black/35"
                                  >
                                    {href}
                                  </a>
                                ))}
                              </div>
                            )}

                            {!voiceAttachment &&
                              msg.attachments.map((att) => (
                                <AuthenticatedAttachment key={att.id} att={att} />
                              ))}
                          </div>
                        )}

                        {/* Existing Reaction Chips Only (clean at rest) */}
                        {!msg.deleted_at && msg.reactions.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {msg.reactions.map((r) => (
                              <button
                                key={r.emoji}
                                type="button"
                                onClick={() => api.toggleReaction(msg.id, r.emoji)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs transition ${
                                  r.reacted_by_me
                                    ? 'border-[#8b5cf6] bg-[#8b5cf6]/25 text-white'
                                    : 'border-white/10 bg-[#11111e] text-[#a1a1ba] hover:border-white/25'
                                }`}
                              >
                                <span>{r.emoji}</span>
                                <span className="font-mono-num text-[11px]">{r.count}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* On-Demand Compact Message Action Bar */}
                        {!msg.deleted_at && menuOpen && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-0.5 rounded-xl border border-white/12 bg-[#141426] p-1 shadow-lg">
                            {REACTION_CHOICES.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => {
                                  api.toggleReaction(msg.id, em);
                                  recordRecentEmoji(em);
                                  setActiveMsgMenuId(null);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm hover:bg-white/10"
                                title={`React ${em}`}
                              >
                                {em}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setReactionTargetMsgId(msg.id);
                                setPickerMode('reaction');
                                setActiveMsgMenuId(null);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#22d3ee] hover:bg-white/10"
                              title="More emoji reactions"
                            >
                              <SmilePlus className="h-4 w-4" />
                            </button>
                            <span className="mx-1 h-4 w-px bg-white/10" />
                            <button
                              type="button"
                              onClick={() => {
                                setReplyTo(msg);
                                setActiveMsgMenuId(null);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#c4c4dc] hover:bg-white/10 hover:text-white"
                              title="Reply"
                            >
                              <Reply className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdateConversationSetting({
                                  pinned_message_id:
                                    activeConv.pinned_message_id === msg.id ? null : msg.id,
                                });
                                setActiveMsgMenuId(null);
                              }}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10 ${
                                activeConv.pinned_message_id === msg.id
                                  ? 'text-[#22d3ee]'
                                  : 'text-[#c4c4dc] hover:text-white'
                              }`}
                              title={activeConv.pinned_message_id === msg.id ? 'Unpin' : 'Pin message'}
                            >
                              <Pin className="h-3.5 w-3.5" />
                            </button>
                            {isMine && msg.message_type === 'text' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(msg.id);
                                  setEditingText(msg.body);
                                  setActiveMsgMenuId(null);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#c4c4dc] hover:bg-white/10 hover:text-white"
                                title="Edit"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => {
                                  api.deleteMessage(msg.id);
                                  setActiveMsgMenuId(null);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#c4c4dc] hover:bg-white/10 hover:text-red-400"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {!isMine && activeConv.type !== 'direct' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMsgMenuId(null);
                                  void handleQuickStartDm(msg.sender_id);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#22d3ee] hover:bg-white/10"
                                title={`DM ${msg.sender_display_name}`}
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTarget({
                                    target_type: 'message',
                                    target_id: msg.id,
                                    label: msg.sender_display_name,
                                  });
                                  setActiveMsgMenuId(null);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#c4c4dc] hover:bg-white/10 hover:text-amber-300"
                                title="Report"
                              >
                                <Flag className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Typing Indicator */}
            {typingList.length > 0 && (
              <div className="px-4 py-1 text-xs text-[#22d3ee]">
                {typingList.join(', ')} {sarcasmCopy.typingSuffix}...
              </div>
            )}

            {/* Opt-In Witty AI Drawer (Never auto-sends) */}
            {showAiDrawer && (
              <div className="max-h-56 overflow-y-auto border-t border-white/10 bg-[#0d0c1c] px-3 py-3 sm:max-h-none sm:px-4">
                <div className="flex items-center justify-between">
                  <p className="font-mono-num text-[11px] uppercase tracking-wider text-[#a78bfa]">
                    Witty AI Drafts · {SARCASM_MODES[activeConv.sarcasm_mode].label}
                    {aiProvider ? ` (${aiProvider})` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAiDrawer(false)}
                    className="min-h-[32px] px-2 text-xs text-[#a1a1ba] hover:text-white"
                  >
                    Close
                  </button>
                </div>
                {aiLoading ? (
                  <p className="mt-2 text-xs text-[#a1a1ba]">Generating three crisp options...</p>
                ) : aiError ? (
                  <p className="mt-2 text-xs text-red-300">{aiError}</p>
                ) : (
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {aiSuggestions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setComposerText(opt.text);
                          setShowAiDrawer(false);
                        }}
                        className="rounded-xl border border-white/10 bg-[#11111e] p-2.5 text-left transition hover:border-[#8b5cf6]"
                      >
                        <p className="text-xs text-white">{opt.text}</p>
                        <p className="mt-1 text-[10px] text-[#a1a1ba]">{opt.rationale}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Emoji & Sticker Drawer */}
            {pickerMode !== 'closed' && (
              <EmojiStickerPicker
                mode={pickerMode === 'reaction' ? 'reaction' : 'composer'}
                recentEmojis={recentEmojis}
                onPickEmoji={(em) => {
                  recordRecentEmoji(em);
                  if (pickerMode === 'reaction' && reactionTargetMsgId) {
                    void api.toggleReaction(reactionTargetMsgId, em);
                    setPickerMode('closed');
                    setReactionTargetMsgId(null);
                  } else {
                    handleComposerChange(`${composerText}${em}`);
                  }
                }}
                onPickSticker={handleSendSticker}
                onClose={() => {
                  setPickerMode('closed');
                  setReactionTargetMsgId(null);
                }}
              />
            )}

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className={`border-t ${theme.borderClass} bg-[#0b0b14] px-2.5 py-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-3`}
            >
              {replyTo && (
                <div className="mb-2 flex items-center justify-between rounded-lg bg-[#11111e] px-3 py-1.5 text-xs text-[#a1a1ba]">
                  <span className="truncate">
                    Replying to <strong className="text-white">{replyTo.sender_display_name}</strong>:{' '}
                    {replyTo.message_type === 'voice'
                      ? 'Voice note'
                      : replyTo.message_type === 'sticker'
                        ? `Sticker · ${replyTo.body}`
                        : replyTo.body}
                  </span>
                  <button type="button" onClick={() => setReplyTo(null)} className="p-1">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {pendingAttachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {pendingAttachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#11111e] px-2.5 py-1 text-xs text-white"
                    >
                      {att.file_name}
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAttachments((prev) => prev.filter((x) => x.id !== att.id))
                        }
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {isRecording ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={cancelVoiceRecording}
                    aria-label="Discard voice note"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                  <div className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[#8b5cf6]/45 bg-[#121024] px-3">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500 animate-pulse" />
                    <span className="font-mono-num shrink-0 text-xs font-semibold text-white">
                      {Math.floor(recordingMs / 60000)}:
                      {String(Math.floor((recordingMs % 60000) / 1000)).padStart(2, '0')}
                    </span>
                    <div className="flex h-6 min-w-0 flex-1 items-center gap-[2px]">
                      {recordingBars.map((lvl, idx) => (
                        <span
                          key={idx}
                          className="flex-1 rounded-full bg-[#22d3ee]"
                          style={{ height: `${Math.max(4, Math.round(lvl * 22))}px` }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={finishAndSendVoiceNote}
                    aria-label="Send voice note"
                    className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#8b5cf6] px-4 text-xs font-semibold text-white hover:bg-[#7c3aed]"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,text/plain,application/pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#11111e] text-[#a1a1ba] hover:text-white sm:h-11 sm:w-11"
                    title="Attach image or file (max 5 MB)"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>

                  {settings.ai_replies_enabled && (
                    <button
                      type="button"
                      onClick={handleFetchAiReplies}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#8b5cf6]/40 bg-[#17122b] text-xs font-semibold text-[#c4b5fd] hover:bg-[#8b5cf6]/25 sm:h-11 sm:w-auto sm:px-3"
                      title="Generate opt-in witty AI reply drafts"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span className="hidden sm:inline">Witty AI</span>
                    </button>
                  )}

                  <input
                    value={composerText}
                    onChange={(e) => handleComposerChange(e.target.value)}
                    placeholder={
                      sendingVoice ? 'Sending voice note...' : sarcasmCopy.composerPlaceholder
                    }
                    disabled={sendingVoice}
                    className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white placeholder-[#70708e] focus:border-[#8b5cf6] focus:outline-none sm:min-h-[44px] sm:px-3.5 sm:text-sm"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setReactionTargetMsgId(null);
                      setPickerMode((prev) => (prev === 'composer' ? 'closed' : 'composer'));
                    }}
                    aria-label="Open emojis and stickers"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:h-11 sm:w-11 ${
                      pickerMode === 'composer'
                        ? 'border-[#8b5cf6] bg-[#8b5cf6]/25 text-white'
                        : 'border-white/12 bg-[#11111e] text-[#a1a1ba] hover:text-white'
                    }`}
                    title="Emojis & Stickers"
                  >
                    <Smile className="h-4 w-4" />
                  </button>

                  {composerText.trim().length === 0 && pendingAttachments.length === 0 ? (
                    <button
                      type="button"
                      onClick={startVoiceRecording}
                      disabled={sendingVoice}
                      aria-label="Record voice note"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#22d3ee]/35 bg-[#101c28] text-[#22d3ee] hover:bg-[#22d3ee]/20 disabled:opacity-50 sm:h-11 sm:w-11"
                      title="Record voice note"
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      aria-label="Send message"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#8b5cf6] text-sm font-semibold text-white hover:bg-[#7c3aed] sm:h-11 sm:w-auto sm:px-4"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </form>
          </>
        )}
      </section>

      {/* New Chat / DM Modal */}
      {showNewChatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateChat}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0b14] p-5 text-white sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {newChatType === 'direct' ? 'New Direct Message' : 'New Group Orbit'}
              </h3>
              <button
                type="button"
                onClick={() => setShowNewChatModal(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#a1a1ba]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              {(['direct', 'group'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setNewChatType(t);
                    setSelectedPeers([]);
                  }}
                  className={`min-h-[42px] flex-1 rounded-lg border py-2 text-xs font-semibold capitalize ${
                    newChatType === t
                      ? 'border-[#8b5cf6] bg-[#8b5cf6] text-white'
                      : 'border-white/12 bg-[#11111e] text-[#a1a1ba]'
                  }`}
                >
                  {t === 'direct' ? 'Direct Message' : 'Group Orbit'}
                </button>
              ))}
            </div>

            {newChatType === 'group' && (
              <input
                value={newGroupTitle}
                onChange={(e) => setNewGroupTitle(e.target.value)}
                placeholder="Group orbit name"
                className="mt-3 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white sm:text-sm"
              />
            )}

            <input
              value={peerSearch}
              onChange={(e) => setPeerSearch(e.target.value)}
              placeholder="Search people by name or @username..."
              className="mt-3 min-h-[40px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white placeholder-[#70708e] sm:text-xs"
            />

            <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto">
              {filteredModalPeers.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#a1a1ba]">No matching people found.</p>
              ) : (
                filteredModalPeers.map((peer) => {
                  const picked = selectedPeers.includes(peer.user_id);
                  return (
                    <button
                      key={peer.user_id}
                      type="button"
                      onClick={() =>
                        setSelectedPeers((prev) =>
                          newChatType === 'direct'
                            ? [peer.user_id]
                            : prev.includes(peer.user_id)
                              ? prev.filter((id) => id !== peer.user_id)
                              : [...prev, peer.user_id],
                        )
                      }
                      className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
                        picked
                          ? 'border-[#8b5cf6] bg-[#8b5cf6]/20'
                          : 'border-white/10 bg-[#11111e] hover:border-white/20'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <AvatarBadge config={peer.avatar_config} size={30} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-white">
                            {peer.display_name}
                          </span>
                          <span className="block truncate text-[11px] text-[#a1a1ba]">
                            @{peer.username}
                            {peer.relation === 'friend' ? ' · Friend' : ''}
                          </span>
                        </span>
                      </span>
                      {picked && <Check className="h-4 w-4 shrink-0 text-[#22d3ee]" />}
                    </button>
                  );
                })
              )}
            </div>

            <button
              type="submit"
              disabled={selectedPeers.length === 0}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#8b5cf6] py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {newChatType === 'direct' ? 'Open Direct Message' : 'Launch Group Orbit'}
            </button>
          </form>
        </div>
      )}

      {/* Report Message / User Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleReportSubmit}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0b14] p-5 text-white sm:p-6"
          >
            <h3 className="font-display text-lg font-bold">
              {reportTarget.target_type === 'user'
                ? `Report ${reportTarget.label}`
                : 'Report Message'}
            </h3>
            <p className="mt-1 text-xs text-[#a1a1ba]">
              Send this report to the SASSVERSE moderation queue for review.
            </p>
            <input
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="mt-4 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white sm:text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="min-h-[42px] rounded-lg border border-white/12 px-3 py-2 text-xs text-[#a1a1ba]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
