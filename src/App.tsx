import { Phone, PhoneOff, Video } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthViews, OnboardingView } from './components/AuthViews';
import { ChatWorkspace } from './components/ChatWorkspace';
import { LandingPage } from './components/LandingPage';
import {
  Communities3DPage,
  Safety3DPage,
  SarcasmMode3DPage,
  Universe3DPage,
} from './components/Showcase3DPages';
import {
  CommunityDetailPage,
  DashboardOverview,
  DiscoverCommunitiesPage,
  FriendsPage,
  ModerationPortalPage,
  NotificationsPage,
  ProfileViewPage,
  SearchPage,
  SettingsPage,
} from './components/UniversePages';
import { SassverseRealtimeClient, api, setAuthToken } from './lib/api';
import { initSupabaseClient, signOutSupabase } from './lib/supabase';
import type {
  ActiveCallState,
  CallParticipant,
  Community,
  Conversation,
  NotificationItem,
  Profile,
  UserSettings,
} from './shared/types';
import { AvatarBadge } from './three/AvatarCanvas';

function readBrowserPath(): string {
  if (typeof window === 'undefined') return '/';
  if (window.location.hash && window.location.hash.startsWith('#/')) {
    return window.location.hash.slice(1) || '/';
  }
  return window.location.pathname || '/';
}

export default function App() {
  const [path, setPath] = useState<string>(readBrowserPath);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [incomingCall, setIncomingCall] = useState<{
    call: ActiveCallState;
    caller: CallParticipant;
  } | null>(null);
  const [composeRequest, setComposeRequest] = useState<'direct' | 'group' | null>(null);

  const realtime = useMemo(() => new SassverseRealtimeClient(), []);

  const navigate = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(readBrowserPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load public communities initially for Landing Page 3D Universe
  useEffect(() => {
    api
      .getCommunities()
      .then((res) => setCommunities(res.communities))
      .catch(() => {});
  }, []);

  // Sync dark/light class with settings
  useEffect(() => {
    const mode = settings?.theme_mode ?? 'dark';
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }, [settings?.theme_mode]);

  const refreshAuthedWorkspace = useCallback(async () => {
    const [commsRes, convsRes, notifsRes] = await Promise.all([
      api.getCommunities(),
      api.getConversations(),
      api.getNotifications(),
    ]);
    setCommunities(commsRes.communities);
    setConversations(convsRes.conversations);
    setNotifications(notifsRes.notifications);
  }, []);

  const handleAuthenticated = useCallback(
    async (data: { token: string; profile: Profile; settings: UserSettings }) => {
      setAuthToken(data.token);
      setProfile(data.profile);
      setSettings(data.settings);
      realtime.connect();
      await refreshAuthedWorkspace();
      navigate(data.profile.onboarding_completed ? '/app' : '/onboarding');
    },
    [navigate, realtime, refreshAuthedWorkspace],
  );

  const handleLogout = useCallback(() => {
    void signOutSupabase();
    realtime.disconnect();
    setAuthToken(null);
    setProfile(null);
    setSettings(null);
    setConversations([]);
    setNotifications([]);
    navigate('/');
  }, [navigate, realtime]);

  // Hydrate and refresh Supabase Auth session automatically when Supabase is configured
  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | null = null;

    initSupabaseClient()
      .then(async (supabase) => {
        if (!active || !supabase) return;

        const syncSession = async (accessToken: string) => {
          const synced = await api.syncSupabaseSession(accessToken);
          if (!active || !synced.token) return;
          setAuthToken(synced.token);
          setProfile(synced.profile);
          setSettings(synced.settings);
          realtime.connect();
          await refreshAuthedWorkspace();
          const current = readBrowserPath();
          if (current === '/login' || current === '/signup' || current === '/verify') {
            navigate(synced.profile.onboarding_completed ? '/app' : '/onboarding');
          }
        };

        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) {
          await syncSession(data.session.access_token).catch(() => {});
        }

        const listener = supabase.auth.onAuthStateChange((event, session) => {
          if (!active) return;
          if (event === 'TOKEN_REFRESHED' && session?.access_token) {
            setAuthToken(session.access_token);
          } else if (event === 'SIGNED_IN' && session?.access_token) {
            void syncSession(session.access_token).catch(() => {});
          } else if (event === 'SIGNED_OUT') {
            setAuthToken(null);
          }
        });
        subscription = listener.data.subscription;
      })
      .catch(() => {});

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [navigate, realtime, refreshAuthedWorkspace]);

  useEffect(() => {
    if (!profile) return;
    const unsub = realtime.subscribe((event, payload) => {
      if (event === 'notification:new') {
        api
          .getNotifications()
          .then((res) => setNotifications(res.notifications))
          .catch(() => {});
      } else if (event === 'call:incoming') {
        const call = payload.call as ActiveCallState | undefined;
        const caller = payload.caller as CallParticipant | undefined;
        if (call && caller && caller.user_id !== profile.id) {
          setIncomingCall({ call, caller });
        }
      } else if (event === 'call:state') {
        const call = payload.call as ActiveCallState | null;
        const convId = String(payload.conversation_id ?? '');
        setIncomingCall((cur) => {
          if (!cur || cur.call.conversation_id !== convId) return cur;
          if (!call || call.participants.some((p) => p.user_id === profile.id)) {
            return null;
          }
          return cur;
        });
      }
    });
    return unsub;
  }, [profile, realtime]);

  const handleStartDm = async (userId: string) => {
    const res = await api.createConversation({
      type: 'direct',
      member_ids: [userId],
    });
    await refreshAuthedWorkspace();
    navigate(`/app/chats/${res.conversation.id}`);
  };

  // Public / 3D Showcase / Auth routes
  if (path === '/') {
    return (
      <LandingPage
        communities={communities}
        isAuthenticated={Boolean(profile)}
        onNavigate={navigate}
      />
    );
  }

  if (path === '/universe') {
    return (
      <Universe3DPage
        communities={communities}
        isAuthenticated={Boolean(profile)}
        onNavigate={navigate}
      />
    );
  }

  if (path === '/sarcasm-mode') {
    return (
      <SarcasmMode3DPage
        isAuthenticated={Boolean(profile)}
        onNavigate={navigate}
      />
    );
  }

  if (path === '/communities') {
    return (
      <Communities3DPage
        communities={communities}
        isAuthenticated={Boolean(profile)}
        onNavigate={navigate}
      />
    );
  }

  if (path === '/safety') {
    return (
      <Safety3DPage
        isAuthenticated={Boolean(profile)}
        onNavigate={navigate}
      />
    );
  }

  if (path === '/login' || path === '/signup' || path === '/forgot-password' || path === '/verify') {
    const mode =
      path === '/signup'
        ? 'signup'
        : path === '/forgot-password'
          ? 'forgot'
          : path === '/verify'
            ? 'verify'
            : 'login';
    return (
      <AuthViews
        mode={mode}
        onNavigate={navigate}
        onAuthenticated={handleAuthenticated}
        currentProfile={profile}
        onProfileUpdated={setProfile}
      />
    );
  }

  // Protected routes redirect cleanly to /login if unauthenticated
  if (!profile || !settings) {
    return (
      <AuthViews
        mode="login"
        onNavigate={navigate}
        onAuthenticated={handleAuthenticated}
        currentProfile={null}
        onProfileUpdated={setProfile}
      />
    );
  }

  if (path === '/onboarding') {
    return (
      <OnboardingView
        profile={profile}
        communities={communities}
        onComplete={async (updated) => {
          setProfile(updated);
          await refreshAuthedWorkspace();
          navigate('/app');
        }}
      />
    );
  }

  const unreadChats = conversations.reduce((sum, c) => sum + c.unread_count, 0);

  let viewContent = (
    <DashboardOverview
      profile={profile}
      conversations={conversations}
      communities={communities}
      notifications={notifications}
      onNavigate={navigate}
      onOpenNewDm={() => {
        setComposeRequest('direct');
        navigate('/app/chats');
      }}
    />
  );

  if (path === '/app/chats' || path.startsWith('/app/chats/')) {
    const activeId = path.startsWith('/app/chats/') ? path.slice('/app/chats/'.length) : null;
    viewContent = (
      <ChatWorkspace
        profile={profile}
        settings={settings}
        conversations={conversations}
        activeConversationId={activeId}
        realtime={realtime}
        onSelectConversation={(id) => navigate(`/app/chats/${id}`)}
        onConversationsRefresh={async () => {
          const res = await api.getConversations();
          setConversations(res.conversations);
        }}
        onNavigate={navigate}
        onStartDm={handleStartDm}
        composeRequest={composeRequest}
        onClearComposeRequest={() => setComposeRequest(null)}
      />
    );
  } else if (path === '/app/discover' || path === '/app/communities') {
    viewContent = (
      <DiscoverCommunitiesPage
        communities={communities}
        settings={settings}
        onRefreshCommunities={async () => {
          const res = await api.getCommunities();
          setCommunities(res.communities);
          const convs = await api.getConversations();
          setConversations(convs.conversations);
        }}
        onNavigate={navigate}
      />
    );
  } else if (path.startsWith('/app/communities/')) {
    const commId = path.slice('/app/communities/'.length);
    viewContent = (
      <CommunityDetailPage
        communityId={commId}
        profile={profile}
        onRefreshCommunities={refreshAuthedWorkspace}
        onNavigate={navigate}
        onStartDm={handleStartDm}
      />
    );
  } else if (path === '/app/friends') {
    viewContent = <FriendsPage onNavigate={navigate} onStartDm={handleStartDm} />;
  } else if (path.startsWith('/u/')) {
    const username = path.slice('/u/'.length);
    viewContent = (
      <ProfileViewPage username={username} myProfile={profile} onStartDm={handleStartDm} />
    );
  } else if (path === '/app/search') {
    viewContent = <SearchPage onNavigate={navigate} onStartDm={handleStartDm} />;
  } else if (path === '/app/notifications') {
    viewContent = (
      <NotificationsPage
        notifications={notifications}
        onRefresh={async () => {
          const res = await api.getNotifications();
          setNotifications(res.notifications);
        }}
        onNavigate={navigate}
      />
    );
  } else if (path === '/app/settings') {
    viewContent = (
      <SettingsPage
        profile={profile}
        settings={settings}
        onProfileUpdated={setProfile}
        onSettingsUpdated={setSettings}
        onAccountDeleted={handleLogout}
      />
    );
  } else if (path === '/app/moderation') {
    viewContent = <ModerationPortalPage />;
  }

  return (
    <>
      {incomingCall && (
        <div className="fixed top-4 right-4 left-4 z-50 mx-auto max-w-md rounded-2xl border border-emerald-400/40 bg-[#0d1424]/95 p-4 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <AvatarBadge config={incomingCall.caller.avatar_config} size={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold">
                {incomingCall.caller.display_name}
              </p>
              <p className="truncate text-xs text-emerald-300">
                Incoming {incomingCall.call.mode === 'video' ? 'video' : 'voice'} call ·{' '}
                {incomingCall.call.conversation_title}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                realtime.sendCallDecline(
                  incomingCall.call.conversation_id,
                  incomingCall.call.call_id,
                );
                setIncomingCall(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/20 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              Decline
            </button>
            <button
              type="button"
              onClick={() => {
                const convId = incomingCall.call.conversation_id;
                const isVideo = incomingCall.call.mode === 'video';
                setIncomingCall(null);
                navigate(`/app/chats/${convId}`);
                window.setTimeout(() => {
                  realtime.sendCallJoin(convId, { muted: false, video_enabled: isVideo });
                }, 80);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-semibold text-[#05050a] hover:bg-emerald-400"
            >
              {incomingCall.call.mode === 'video' ? (
                <Video className="h-3.5 w-3.5" />
              ) : (
                <Phone className="h-3.5 w-3.5" />
              )}
              Accept
            </button>
          </div>
        </div>
      )}
      <AppShell
        profile={profile}
        settings={settings}
        currentPath={path}
        unreadChats={unreadChats}
        notifications={notifications}
        onNavigate={navigate}
        onLogout={handleLogout}
      >
        {viewContent}
      </AppShell>
    </>
  );
}
