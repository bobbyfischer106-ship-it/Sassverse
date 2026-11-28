import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Compass,
  Download,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { api } from '../lib/api';
import { SARCASM_MODES, canModerateCommunity } from '../shared/sarcasm';
import type {
  AuditLogEntry,
  AvatarAccessory,
  AvatarArchetype,
  AvatarConfig,
  Community,
  CommunityAnnouncement,
  CommunityRole,
  ContentReport,
  Conversation,
  FriendRecord,
  NotificationItem,
  PresenceStatus,
  Profile,
  SarcasmMode,
  SearchResults,
  UserSettings,
} from '../shared/types';
import { AvatarBadge, AvatarCanvas } from '../three/AvatarCanvas';
import { UniverseCanvas } from '../three/UniverseCanvas';

export function DashboardOverview({
  profile,
  conversations,
  communities,
  notifications,
  onNavigate,
  onOpenNewDm,
}: {
  profile: Profile;
  conversations: Conversation[];
  communities: Community[];
  notifications: NotificationItem[];
  onNavigate: (path: string) => void;
  onOpenNewDm?: () => void;
}) {
  const unreadNotifs = notifications.filter((n) => !n.is_read).length;
  const joinedComms = communities.filter((c) => c.is_member);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <AvatarBadge config={profile.avatar_config} size={52} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#22d3ee] sm:text-xs sm:tracking-[0.2em]">
                WELCOME BACK · @{profile.username}
              </p>
              <h1 className="mt-0.5 truncate font-display text-xl font-bold text-white sm:mt-1 sm:text-2xl">
                {profile.display_name}
              </h1>
              <p className="truncate text-xs text-[#a1a1ba] sm:text-sm">
                {profile.status_text || profile.bio}
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:shrink-0">
            {onOpenNewDm && (
              <button
                type="button"
                onClick={onOpenNewDm}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#22d3ee] px-4 py-2 text-xs font-bold text-[#05050a] hover:bg-[#38bdf8] lg:flex-none"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                New DM
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/app/chats')}
              className="min-h-[40px] flex-1 rounded-xl bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7c3aed] lg:flex-none"
            >
              Open Messages
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/app/discover')}
              className="min-h-[40px] flex-1 rounded-xl border border-white/15 bg-[#11111e] px-4 py-2 text-xs font-semibold text-white hover:border-white/30 lg:flex-none"
            >
              Explore 3D Orbits
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-3.5 sm:p-5">
          <p className="truncate font-mono-num text-[10px] text-[#a1a1ba] sm:text-xs">
            <span className="sm:hidden">CHATS</span>
            <span className="hidden sm:inline">ACTIVE CONVERSATIONS</span>
          </p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-white sm:mt-2 sm:text-3xl">
            {conversations.length}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-3.5 sm:p-5">
          <p className="truncate font-mono-num text-[10px] text-[#a1a1ba] sm:text-xs">
            <span className="sm:hidden">ORBITS</span>
            <span className="hidden sm:inline">JOINED COMMUNITIES</span>
          </p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-white sm:mt-2 sm:text-3xl">
            {joinedComms.length}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-3.5 sm:p-5">
          <p className="truncate font-mono-num text-[10px] text-[#a1a1ba] sm:text-xs">
            <span className="sm:hidden">ALERTS</span>
            <span className="hidden sm:inline">UNREAD NOTIFICATIONS</span>
          </p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#22d3ee] sm:mt-2 sm:text-3xl">
            {unreadNotifs}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-base font-bold text-white">Recent Orbits</h2>
            <button
              type="button"
              onClick={() => onNavigate('/app/chats')}
              className="text-xs font-medium text-[#8b5cf6] hover:underline"
            >
              All chats
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {conversations.slice(0, 4).map((c) => {
              const title =
                c.title ||
                c.members.find((m) => m.user_id !== profile.id)?.display_name ||
                'Direct Chat';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigate(`/app/chats/${c.id}`)}
                  className="flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-xl border border-white/8 bg-[#11111e] px-3.5 py-2.5 text-left hover:border-white/20"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{title}</p>
                    <p className="truncate text-xs text-[#a1a1ba]">
                      {c.last_message?.body ?? 'Ready for your opener'}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono-num text-[11px] text-[#22d3ee]">
                    {SARCASM_MODES[c.sarcasm_mode].label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-base font-bold text-white">Live 3D Communities</h2>
            <button
              type="button"
              onClick={() => onNavigate('/app/discover')}
              className="text-xs font-medium text-[#22d3ee] hover:underline"
            >
              3D Explorer
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {communities.slice(0, 4).map((comm) => (
              <button
                key={comm.id}
                type="button"
                onClick={() => onNavigate(`/app/communities/${comm.id}`)}
                className="flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-xl border border-white/8 bg-[#11111e] px-3.5 py-2.5 text-left hover:border-white/20"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full"
                    style={{ backgroundColor: comm.planet_color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{comm.name}</p>
                    <p className="truncate text-xs text-[#a1a1ba]">{comm.tagline}</p>
                  </div>
                </div>
                <span className="shrink-0 font-mono-num text-xs text-[#a1a1ba]">
                  {comm.member_count} <span className="hidden sm:inline">members</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DiscoverCommunitiesPage({
  communities,
  settings,
  onRefreshCommunities,
  onNavigate,
}: {
  communities: Community[];
  settings: UserSettings;
  onRefreshCommunities: () => Promise<void>;
  onNavigate: (path: string) => void;
}) {
  const [selected, setSelected] = useState<Community | null>(communities[0] ?? null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Humor');
  const [planetColor, setPlanetColor] = useState('#8b5cf6');
  const [accentColor, setAccentColor] = useState('#22d3ee');
  const [error, setError] = useState<string | null>(null);

  const handleJoinToggle = async (comm: Community) => {
    if (comm.is_member) {
      await api.leaveCommunity(comm.id);
    } else {
      await api.joinCommunity(comm.id);
    }
    await onRefreshCommunities();
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.createCommunity({
        name,
        tagline,
        description,
        category,
        visibility: 'public',
        planet_color: planetColor,
        accent_color: accentColor,
      });
      await onRefreshCommunities();
      setSelected(res.community);
      setShowCreate(false);
      setName('');
      setTagline('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create community.');
    }
  };

  const activeSelected = communities.find((c) => c.id === selected?.id) ?? selected;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
            3D SOCIAL UNIVERSE
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Discover Community Planets
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7c3aed]"
        >
          <Plus className="h-4 w-4" />
          Launch New Planet
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <UniverseCanvas
            communities={communities}
            selectedCommunityId={activeSelected?.id}
            onSelectCommunity={(c) => setSelected(c)}
            reducedMotion={settings.reduced_motion}
            lowPower3d={settings.low_power_3d}
            className="h-[320px] sm:h-[460px]"
          />
        </div>

        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-5 lg:col-span-4">
          {activeSelected ? (
            <div className="flex h-full flex-col justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <span
                    className="h-6 w-6 rounded-full"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${activeSelected.accent_color}, ${activeSelected.planet_color})`,
                    }}
                  />
                  <div>
                    <p className="font-mono-num text-[11px] uppercase text-[#22d3ee]">
                      {activeSelected.category}
                    </p>
                    <h2 className="font-display text-lg font-bold text-white">
                      {activeSelected.name}
                    </h2>
                  </div>
                </div>
                <p className="mt-3 text-sm font-medium text-[#f4f4f8]">{activeSelected.tagline}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#a1a1ba]">
                  {activeSelected.description}
                </p>
                <p className="mt-4 font-mono-num text-xs text-[#a1a1ba]">
                  {activeSelected.member_count} members · {activeSelected.online_count} active now
                </p>
              </div>

              <div className="mt-6 space-y-2">
                <button
                  type="button"
                  onClick={() => handleJoinToggle(activeSelected)}
                  className={`w-full rounded-xl py-2.5 text-xs font-semibold ${
                    activeSelected.is_member
                      ? 'border border-white/15 bg-[#11111e] text-white'
                      : 'bg-[#8b5cf6] text-white hover:bg-[#7c3aed]'
                  }`}
                >
                  {activeSelected.is_member ? 'Leave Orbit' : 'Join Orbit'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(`/app/communities/${activeSelected.id}`)}
                  className="w-full rounded-xl border border-white/15 bg-[#11111e] py-2.5 text-xs font-semibold text-white hover:border-white/30"
                >
                  Open Community Hub
                </button>
                {activeSelected.is_member && activeSelected.default_conversation_id && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(`/app/chats/${activeSelected.default_conversation_id}`)
                    }
                    className="w-full rounded-xl bg-[#22d3ee] py-2.5 text-xs font-bold text-[#05050a]"
                  >
                    Jump to Main Channel
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#a1a1ba]">Click any planet in orbit to inspect it.</p>
          )}
        </div>
      </div>

      {/* Community Directory Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {communities.map((comm) => (
          <div
            key={comm.id}
            className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b14] p-5"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] uppercase text-[#22d3ee]">
                  {comm.category}
                </span>
                <span className="font-mono-num text-xs text-[#a1a1ba]">
                  {comm.member_count} members
                </span>
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-white">{comm.name}</h3>
              <p className="mt-1 text-xs text-[#a1a1ba]">{comm.tagline}</p>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate(`/app/communities/${comm.id}`)}
                className="flex-1 rounded-lg border border-white/12 bg-[#11111e] py-2 text-xs font-semibold text-white"
              >
                Inspect
              </button>
              <button
                type="button"
                onClick={() => handleJoinToggle(comm)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  comm.is_member ? 'bg-white/10 text-white' : 'bg-[#8b5cf6] text-white'
                }`}
              >
                {comm.is_member ? 'Joined' : 'Join'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreate}
            className="max-h-[90dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0b14] p-5 text-white sm:p-6"
          >
            <h3 className="font-display text-lg font-bold">Launch a Community Planet</h3>
            {error && <p className="text-xs text-red-300">{error}</p>}
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Community Name"
              className="min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base sm:text-sm"
            />
            <input
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Short tagline"
              className="min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base sm:text-sm"
            />
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the community vibe and rules..."
              className="w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base sm:text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className="min-h-[44px] rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base sm:text-xs"
              />
              <input
                type="color"
                value={planetColor}
                onChange={(e) => setPlanetColor(e.target.value)}
                className="h-11 w-full rounded-lg border border-white/10 bg-transparent"
              />
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-11 w-full rounded-lg border border-white/10 bg-transparent"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[42px] rounded-lg border border-white/12 px-3 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-lg bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white"
              >
                Create Orbit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function CommunityDetailPage({
  communityId,
  profile,
  onRefreshCommunities,
  onNavigate,
  onStartDm,
}: {
  communityId: string;
  profile: Profile;
  onRefreshCommunities: () => Promise<void>;
  onNavigate: (path: string) => void;
  onStartDm?: (userId: string) => Promise<void>;
}) {
  const [community, setCommunity] = useState<Community | null>(null);
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);
  const [members, setMembers] = useState<Array<{ profile: Profile; role: CommunityRole }>>([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const load = async () => {
    const res = await api.getCommunity(communityId);
    setCommunity(res.community);
    setAnnouncements(res.announcements);
    setMembers(res.members);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [communityId]);

  if (!community) {
    return <p className="text-sm text-[#a1a1ba]">Loading community orbit...</p>;
  }

  const canMod = canModerateCommunity(community.my_role, profile.platform_role);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
            <span
              className="h-11 w-11 shrink-0 rounded-2xl border border-white/20 sm:h-12 sm:w-12"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${community.accent_color}, ${community.planet_color})`,
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#22d3ee] sm:text-xs">
                {community.category} · {community.member_count} members
              </p>
              <h1 className="mt-1 font-display text-xl leading-tight font-bold text-white sm:text-2xl">
                {community.name}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#a1a1ba]">
                {community.description}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap gap-2.5 lg:w-auto lg:shrink-0">
            {community.is_member && community.default_conversation_id && (
              <button
                type="button"
                onClick={() => onNavigate(`/app/chats/${community.default_conversation_id}`)}
                className="min-h-[42px] flex-1 rounded-xl bg-[#22d3ee] px-4 py-2 text-xs font-bold text-[#05050a] lg:flex-none"
              >
                Open Channel Chat
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                if (community.is_member) await api.leaveCommunity(community.id);
                else await api.joinCommunity(community.id);
                await onRefreshCommunities();
                await load();
              }}
              className="min-h-[42px] flex-1 rounded-xl bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white lg:flex-none"
            >
              {community.is_member ? 'Leave Orbit' : 'Join Orbit'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Megaphone className="h-4 w-4 text-[#8b5cf6]" />
              Announcements
            </h2>

            {canMod && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await api.createAnnouncement(community.id, {
                    title: annTitle,
                    body: annBody,
                    pinned: true,
                  });
                  setAnnouncements(res.announcements);
                  setAnnTitle('');
                  setAnnBody('');
                }}
                className="mt-4 space-y-2 rounded-xl border border-white/10 bg-[#11111e] p-3.5"
              >
                <input
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement headline"
                  className="w-full rounded-lg border border-white/10 bg-[#0b0b14] px-3 py-2 text-xs text-white"
                />
                <textarea
                  required
                  rows={2}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Broadcast to orbit members..."
                  className="w-full rounded-lg border border-white/10 bg-[#0b0b14] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#8b5cf6] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Post Announcement
                </button>
              </form>
            )}

            <div className="mt-4 space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl border border-white/8 bg-[#11111e] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-white">{a.title}</h3>
                    <span className="font-mono-num text-[11px] text-[#22d3ee]">
                      {a.pinned ? 'PINNED' : 'UPDATE'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1ba]">{a.body}</p>
                  <p className="mt-2 font-mono-num text-[11px] text-[#70708e]">
                    By {a.author_display_name} · {new Date(a.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-white">Orbit Members</h2>
          <div className="mt-4 space-y-2">
            {members.map((m) => (
              <div
                key={m.profile.id}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#11111e] px-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/u/${m.profile.username}`)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <AvatarBadge config={m.profile.avatar_config} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">
                      {m.profile.display_name}
                    </p>
                    <p className="truncate text-[11px] text-[#a1a1ba]">@{m.profile.username}</p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono-num text-[11px] uppercase text-[#22d3ee]">
                    {m.role}
                  </span>
                  {onStartDm && m.profile.id !== profile.id && (
                    <button
                      type="button"
                      onClick={() => onStartDm(m.profile.id)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/12 bg-[#0b0b14] px-2.5 py-1 text-xs font-semibold text-white hover:border-[#8b5cf6] hover:text-[#c4b5fd]"
                      title={`Direct message ${m.profile.display_name}`}
                    >
                      <MessageSquare className="h-3 w-3" />
                      DM
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FriendsPage({
  onNavigate,
  onStartDm,
}: {
  onNavigate: (path: string) => void;
  onStartDm: (userId: string) => Promise<void>;
}) {
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [blocked, setBlocked] = useState<Profile[]>([]);

  const load = async () => {
    const [fRes, bRes] = await Promise.all([api.getFriends(), api.getBlocks()]);
    setFriends(fRes.friends);
    setBlocked(bRes.blocked_users);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const incoming = friends.filter((f) => f.relation === 'incoming');
  const linked = friends.filter((f) => f.relation === 'friend');
  const others = friends.filter((f) => f.relation === 'none' || f.relation === 'outgoing');

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
          SOCIAL GRAPH
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">Friends & Orbit Peers</h1>
      </div>

      {incoming.length > 0 && (
        <div className="min-w-0 rounded-2xl border border-[#22d3ee]/30 bg-[#0b0b14] p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-white">Incoming Requests</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {incoming.map((f) => (
              <div
                key={f.user_id}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#11111e] p-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <AvatarBadge config={f.avatar_config} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{f.display_name}</p>
                    <p className="truncate text-xs text-[#a1a1ba]">@{f.username}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      if (f.request_id) await api.respondFriend(f.request_id, 'accept');
                      await load();
                    }}
                    className="min-h-[36px] rounded-lg bg-[#8b5cf6] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (f.request_id) await api.respondFriend(f.request_id, 'decline');
                      await load();
                    }}
                    className="min-h-[36px] rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-[#a1a1ba]"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-white">
            Linked Friends ({linked.length})
          </h2>
          <div className="mt-3 space-y-2.5">
            {linked.map((f) => (
              <div
                key={f.user_id}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#11111e] p-3"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/u/${f.username}`)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <AvatarBadge config={f.avatar_config} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{f.display_name}</p>
                    <p className="truncate text-xs text-[#a1a1ba]">
                      {f.status_text || `@${f.username}`}
                    </p>
                  </div>
                </button>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onStartDm(f.user_id)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#8b5cf6] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Message</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.blockUser(f.user_id);
                      await load();
                    }}
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-white/12 p-1.5 text-[#a1a1ba] hover:text-red-400"
                    title="Block user"
                  >
                    <UserX className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-white">Discover Peers</h2>
          <div className="mt-3 space-y-2.5">
            {others.map((f) => (
              <div
                key={f.user_id}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#11111e] p-3"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/u/${f.username}`)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <AvatarBadge config={f.avatar_config} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{f.display_name}</p>
                    <p className="truncate text-xs text-[#a1a1ba]">@{f.username}</p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  {f.relation === 'outgoing' ? (
                    <span className="inline-flex items-center gap-1 font-mono-num text-xs text-[#22d3ee]">
                      <UserCheck className="h-3.5 w-3.5" />
                      Pending
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.requestFriend(f.user_id);
                        await load();
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartDm(f.user_id)}
                    className="min-h-[36px] rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-[#a1a1ba] hover:text-white"
                  >
                    DM
                  </button>
                </div>
              </div>
            ))}
          </div>

          {blocked.length > 0 && (
            <div className="mt-6 border-t border-white/10 pt-4">
              <h3 className="font-mono-num text-xs uppercase text-[#a1a1ba]">
                Blocked Users ({blocked.length})
              </h3>
              <div className="mt-2 space-y-2">
                {blocked.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-white/8 bg-[#11111e] px-3 py-2 text-xs"
                  >
                    <span>
                      {b.display_name} (@{b.username})
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.unblockUser(b.id);
                        await load();
                      }}
                      className="text-[#22d3ee] hover:underline"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProfileViewPage({
  username,
  myProfile,
  onStartDm,
}: {
  username: string;
  myProfile: Profile;
  onStartDm: (userId: string) => Promise<void>;
}) {
  const [target, setTarget] = useState<Profile | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    api
      .getUserByUsername(username)
      .then((res) => {
        setTarget(res.profile);
        setBlocked(res.is_blocked);
      })
      .catch(() => setTarget(null));
  }, [username]);

  if (!target) {
    return <p className="text-sm text-[#a1a1ba]">Profile not found.</p>;
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b0b14] p-6">
      <div className="grid items-center gap-6 md:grid-cols-12">
        <div className="flex justify-center md:col-span-4">
          <AvatarCanvas config={target.avatar_config} size={220} />
        </div>
        <div className="md:col-span-8">
          <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
            @{target.username} · {target.presence.toUpperCase()}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">{target.display_name}</h1>
          <p className="mt-2 text-sm text-[#f4f4f8]">{target.bio || 'No bio set yet.'}</p>
          <p className="mt-2 font-mono-num text-xs text-[#a1a1ba]">
            Default Sarcasm Mode: {SARCASM_MODES[target.sarcasm_default].label}
          </p>

          {target.id === myProfile.id ? (
            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href="/app/settings"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState({}, '', '/app/settings');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7c3aed]"
              >
                Customize Profile & Avatar
              </a>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap gap-2">
              {!blocked && (
                <button
                  type="button"
                  onClick={() => onStartDm(target.id)}
                  className="rounded-xl bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white"
                >
                  Send Direct Message
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  if (blocked) {
                    await api.unblockUser(target.id);
                    setBlocked(false);
                  } else {
                    await api.blockUser(target.id);
                    setBlocked(true);
                  }
                }}
                className="rounded-xl border border-white/15 bg-[#11111e] px-4 py-2 text-xs font-semibold text-white"
              >
                {blocked ? 'Unblock User' : 'Block User'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SearchPage({
  onNavigate,
  onStartDm,
}: {
  onNavigate: (path: string) => void;
  onStartDm?: (userId: string) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const res = await api.searchAll(query.trim());
    setResults(res);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-3.5 left-3.5 h-4 w-4 text-[#70708e]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, communities, or messages..."
            className="min-h-[44px] w-full rounded-xl border border-white/12 bg-[#0b0b14] py-2.5 pr-4 pl-10 text-base text-white placeholder-[#70708e] sm:text-sm"
          />
        </div>
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-[#8b5cf6] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Search
        </button>
      </form>

      {results && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4">
            <h2 className="font-display text-sm font-bold text-white">
              People ({results.users.length})
            </h2>
            <div className="mt-3 space-y-2">
              {results.users.map((u) => (
                <div
                  key={u.id}
                  className="flex w-full min-w-0 items-center justify-between gap-2 rounded-xl bg-[#11111e] p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(`/u/${u.username}`)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <AvatarBadge config={u.avatar_config} size={30} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{u.display_name}</p>
                      <p className="truncate text-[11px] text-[#a1a1ba]">@{u.username}</p>
                    </div>
                  </button>
                  {onStartDm && (
                    <button
                      type="button"
                      onClick={() => onStartDm(u.id)}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[#8b5cf6] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#7c3aed]"
                      title={`Direct message ${u.display_name}`}
                    >
                      <MessageSquare className="h-3 w-3" />
                      DM
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4">
            <h2 className="font-display text-sm font-bold text-white">
              Communities ({results.communities.length})
            </h2>
            <div className="mt-3 space-y-2">
              {results.communities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigate(`/app/communities/${c.id}`)}
                  className="w-full min-w-0 rounded-xl bg-[#11111e] p-2.5 text-left"
                >
                  <p className="truncate text-xs font-semibold text-white">{c.name}</p>
                  <p className="truncate text-[11px] text-[#a1a1ba]">{c.tagline}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0b0b14] p-4">
            <h2 className="font-display text-sm font-bold text-white">
              Messages ({results.messages.length})
            </h2>
            <div className="mt-3 space-y-2">
              {results.messages.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onNavigate(`/app/chats/${m.conversation_id}`)}
                  className="w-full min-w-0 rounded-xl bg-[#11111e] p-2.5 text-left"
                >
                  <p className="truncate font-mono-num text-[11px] text-[#22d3ee]">
                    {m.conversation_title} · {m.sender_display_name}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-white">{m.body}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function NotificationsPage({
  notifications,
  onRefresh,
  onNavigate,
}: {
  notifications: NotificationItem[];
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-white">Notifications</h1>
        <button
          type="button"
          onClick={async () => {
            await api.markAllNotificationsRead();
            await onRefresh();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#11111e] px-3 py-1.5 text-xs font-semibold text-white"
        >
          <Check className="h-3.5 w-3.5 text-[#22d3ee]" />
          Mark all read
        </button>
      </div>

      <div className="space-y-2">
        {notifications.length === 0 ? (
          <p className="text-sm text-[#a1a1ba]">Quiet orbit. Zero notifications.</p>
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onNavigate(n.link_path)}
              className={`flex w-full min-w-0 items-start justify-between gap-3 rounded-xl border p-4 text-left ${
                n.is_read
                  ? 'border-white/8 bg-[#0b0b14]'
                  : 'border-[#8b5cf6]/40 bg-[#131126]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{n.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-[#a1a1ba]">{n.body}</p>
              </div>
              <span className="shrink-0 font-mono-num text-[11px] text-[#70708e]">
                {new Date(n.created_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

const ARCHETYPES: AvatarArchetype[] = ['orb', 'prism', 'saturn', 'crystal', 'monolith'];
const ACCESSORIES: AvatarAccessory[] = ['none', 'halo', 'wings', 'orbiters', 'crown'];
const SARCASM_CHOICES: SarcasmMode[] = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'];

export function SettingsPage({
  profile,
  settings,
  onProfileUpdated,
  onSettingsUpdated,
  onAccountDeleted,
}: {
  profile: Profile;
  settings: UserSettings;
  onProfileUpdated: (p: Profile) => void;
  onSettingsUpdated: (s: UserSettings) => void;
  onAccountDeleted: () => void;
}) {
  const [username, setUsername] = useState(profile.username);
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio);
  const [statusText, setStatusText] = useState(profile.status_text);
  const [presence, setPresence] = useState<PresenceStatus>(profile.presence);
  const [sarcasmDefault, setSarcasmDefault] = useState<SarcasmMode>(profile.sarcasm_default);
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(profile.avatar_config);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      const cleanUsername = username.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
        throw new Error('Username must be 3-24 characters containing lowercase letters, numbers, or underscores.');
      }
      const res = await api.updateMe({
        username: cleanUsername,
        display_name: displayName.trim(),
        bio,
        status_text: statusText,
        presence,
        sarcasm_default: sarcasmDefault,
        avatar_config: avatarConfig,
      });
      onProfileUpdated(res.profile);
      setSavedMsg('Profile identity, username & 3D Avatar updated.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  };

  const toggleSetting = async (key: keyof Omit<UserSettings, 'user_id' | 'theme_mode'>) => {
    const res = await api.updateSettings({ [key]: !settings[key] });
    onSettingsUpdated(res.settings);
  };

  const handleExport = async () => {
    const data = await api.exportAccountData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sassverse-export-${profile.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
          PREFERENCES & AVATAR STUDIO
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">Settings</h1>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-[#22d3ee]/40 bg-[#0b2330] px-4 py-2.5 text-xs text-cyan-100">
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSaveProfile}
        className="grid gap-6 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-6 lg:grid-cols-12"
      >
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-white">Identity & Tone</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#a1a1ba]">Display Name</label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Custom Display Name"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#a1a1ba]">Username (@handle)</label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 font-mono-num text-sm text-[#70708e]">
                  @
                </span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="custom_handle"
                  maxLength={24}
                  className="min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] pl-8 pr-3 py-2 text-base text-white sm:text-sm font-mono-num"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#a1a1ba]">Status Line</label>
              <input
                value={statusText}
                onChange={(e) => setStatusText(e.target.value)}
                placeholder="e.g. Navigating asteroid belt"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#a1a1ba]">Presence</label>
              <select
                value={presence}
                onChange={(e) => setPresence(e.target.value as PresenceStatus)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white sm:text-sm"
              >
                <option value="online">Online</option>
                <option value="idle">Idle</option>
                <option value="dnd">Do Not Disturb</option>
                <option value="offline">Appear Offline</option>
              </select>
            </div>
          </div>



          <div>
            <label className="block text-xs text-[#a1a1ba]">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/12 bg-[#11111e] px-3 py-2 text-base text-white sm:text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-[#a1a1ba]">Default Sarcasm Mode</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {SARCASM_CHOICES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSarcasmDefault(mode)}
                  className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-semibold sm:min-h-0 ${
                    sarcasmDefault === mode
                      ? 'border-[#8b5cf6] bg-[#8b5cf6] text-white'
                      : 'border-white/12 bg-[#11111e] text-[#a1a1ba]'
                  }`}
                >
                  {SARCASM_MODES[mode].label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[44px] w-full rounded-xl bg-[#8b5cf6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7c3aed] sm:w-auto"
          >
            Save Profile & Avatar
          </button>
        </div>

        <div className="min-w-0 space-y-3 rounded-2xl border border-white/10 bg-[#11111e] p-4 lg:col-span-5">
          <div className="flex justify-center">
            <AvatarCanvas config={avatarConfig} size={190} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ARCHETYPES.map((arch) => (
              <button
                key={arch}
                type="button"
                onClick={() => setAvatarConfig({ ...avatarConfig, archetype: arch })}
                className={`rounded-md px-2.5 py-1 text-xs capitalize ${
                  avatarConfig.archetype === arch
                    ? 'bg-[#8b5cf6] text-white'
                    : 'bg-[#0b0b14] text-[#a1a1ba]'
                }`}
              >
                {arch}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ACCESSORIES.map((acc) => (
              <button
                key={acc}
                type="button"
                onClick={() => setAvatarConfig({ ...avatarConfig, accessory: acc })}
                className={`rounded-md px-2.5 py-1 text-xs capitalize ${
                  avatarConfig.accessory === acc
                    ? 'bg-[#22d3ee] font-semibold text-[#05050a]'
                    : 'bg-[#0b0b14] text-[#a1a1ba]'
                }`}
              >
                {acc}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-[#a1a1ba]">
              Primary
              <input
                type="color"
                value={avatarConfig.primaryColor}
                onChange={(e) =>
                  setAvatarConfig({ ...avatarConfig, primaryColor: e.target.value })
                }
                className="mt-1 block h-8 w-full rounded bg-transparent"
              />
            </label>
            <label className="text-xs text-[#a1a1ba]">
              Accent
              <input
                type="color"
                value={avatarConfig.accentColor}
                onChange={(e) =>
                  setAvatarConfig({ ...avatarConfig, accentColor: e.target.value })
                }
                className="mt-1 block h-8 w-full rounded bg-transparent"
              />
            </label>
          </div>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-3 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-white">
            Appearance, 3D & Privacy Controls
          </h2>

          <div className="flex items-center justify-between rounded-xl border border-white/8 bg-[#11111e] px-4 py-3">
            <span className="text-sm text-white">Workspace Theme</span>
            <button
              type="button"
              onClick={async () => {
                const next = settings.theme_mode === 'dark' ? 'light' : 'dark';
                const res = await api.updateSettings({ theme_mode: next });
                onSettingsUpdated(res.settings);
              }}
              className="rounded-lg bg-[#8b5cf6] px-3 py-1.5 text-xs font-semibold text-white capitalize"
            >
              {settings.theme_mode} Mode
            </button>
          </div>

          {(
            [
              ['reduced_motion', 'Reduced Motion (uses 2D Orbital Map)'],
              ['low_power_3d', 'Low-Power 3D Mode'],
              ['read_receipts_enabled', 'Send Read Receipts'],
              ['ai_replies_enabled', 'Enable Opt-In Witty AI Drafts'],
              ['push_enabled', 'Desktop & Mobile Push Alerts'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleSetting(key)}
              className="flex w-full items-center justify-between rounded-xl border border-white/8 bg-[#11111e] px-4 py-3 text-left"
            >
              <span className="text-sm text-white">{label}</span>
              <span
                className={`font-mono-num text-xs font-semibold ${
                  settings[key] ? 'text-[#22d3ee]' : 'text-[#70708e]'
                }`}
              >
                {settings[key] ? 'ON' : 'OFF'}
              </span>
            </button>
          ))}
        </div>

        <div className="min-w-0 space-y-4 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-white">Account Data & Safety</h2>
          <p className="text-xs leading-relaxed text-[#a1a1ba]">
            Export a full JSON archive of your profile, settings, communities, and authored
            messages, or permanently delete your account.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#11111e] px-4 py-2.5 text-xs font-semibold text-white"
            >
              <Download className="h-4 w-4 text-[#22d3ee]" />
              Export My Data (JSON)
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-2.5 text-xs font-semibold text-red-200"
              >
                <Trash2 className="h-4 w-4" />
                Delete Account
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await api.deleteAccount();
                  onAccountDeleted();
                }}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white"
              >
                Confirm Permanent Deletion
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ModerationPortalPage() {
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getModerationOverview()
      .then((res) => {
        setReports(res.reports);
        setLogs(res.audit_logs);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Access denied.'));
  }, []);

  const handleResolve = async (
    id: string,
    status: 'resolved' | 'dismissed',
    deleteMsg: boolean,
  ) => {
    const res = await api.resolveReport(id, {
      status,
      resolution_note:
        deleteMsg ? 'Removed content per orbit guidelines.' : 'Reviewed by platform moderator.',
      delete_target_message: deleteMsg,
    });
    setReports(res.reports);
    setLogs(res.audit_logs);
  };

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-amber-300">
          TRUST & SAFETY PORTAL
        </p>
        <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-white">
          <ShieldAlert className="h-6 w-6 text-amber-300" />
          Moderation & Audit Log
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-3 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-white">Content Reports</h2>
          {reports.map((r) => (
            <div key={r.id} className="rounded-xl border border-white/10 bg-[#11111e] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">
                  {r.target_type.toUpperCase()} · {r.reason}
                </span>
                <span className="font-mono-num uppercase text-[#22d3ee]">{r.status}</span>
              </div>
              <p className="mt-1 text-xs text-[#a1a1ba]">{r.details}</p>
              <p className="mt-1 truncate font-mono-num text-[11px] text-[#70708e]">
                Reported by @{r.reporter_username} · target: {r.target_id}
              </p>
              {r.status === 'open' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleResolve(r.id, 'resolved', true)}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Remove Content & Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResolve(r.id, 'dismissed', false)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#a1a1ba]"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="min-w-0 space-y-3 rounded-2xl border border-white/10 bg-[#0b0b14] p-4 sm:p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-white">Audit Trail</h2>
          {logs.length === 0 ? (
            <p className="text-xs text-[#a1a1ba]">No moderation actions logged yet.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="rounded-xl border border-white/8 bg-[#11111e] p-3 text-xs">
                <p className="font-mono-num text-[#22d3ee]">
                  {l.action} · @{l.actor_username}
                </p>
                <p className="mt-1 text-[#a1a1ba]">Target: {l.target_id}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
