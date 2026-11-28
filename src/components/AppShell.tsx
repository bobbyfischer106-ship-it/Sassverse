import {
  Bell,
  Compass,
  Home,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { isPlatformModerator } from '../shared/sarcasm';
import type { NotificationItem, Profile, UserSettings } from '../shared/types';
import { AvatarBadge } from '../three/AvatarCanvas';

interface AppShellProps {
  profile: Profile;
  settings: UserSettings;
  currentPath: string;
  unreadChats: number;
  notifications: NotificationItem[];
  onNavigate: (path: string) => void;
  onLogout: () => void;
  children: ReactNode;
}

export function AppShell({
  profile,
  settings,
  currentPath,
  unreadChats,
  notifications,
  onNavigate,
  onLogout,
  children,
}: AppShellProps) {
  const unreadNotifs = notifications.filter((n) => !n.is_read).length;
  const isMod = isPlatformModerator(profile.platform_role);
  const isMobileChatThread =
    currentPath.startsWith('/app/chats/') && currentPath.length > '/app/chats/'.length;

  const navItems = [
    { path: '/app', label: 'Home', icon: Home, badge: 0 },
    { path: '/app/chats', label: 'Chats', icon: MessageSquare, badge: unreadChats },
    { path: '/app/discover', label: '3D Discover', icon: Compass, badge: 0 },
    { path: '/app/friends', label: 'Friends', icon: Users, badge: 0 },
    { path: '/app/search', label: 'Search', icon: Search, badge: 0 },
    { path: '/app/notifications', label: 'Alerts', icon: Bell, badge: unreadNotifs },
    { path: '/app/settings', label: 'Settings', icon: Settings, badge: 0 },
    ...(isMod
      ? [{ path: '/app/moderation', label: 'Moderation', icon: ShieldAlert, badge: 0 }]
      : []),
  ];

  const isActive = (itemPath: string) =>
    itemPath === '/app'
      ? currentPath === '/app'
      : currentPath === itemPath || currentPath.startsWith(`${itemPath}/`);

  return (
    <div
      className={`min-h-dvh ${
        settings.theme_mode === 'light'
          ? 'bg-[#f4f5fa] text-[#111322]'
          : 'bg-[#05050a] text-[#f4f4f8]'
      }`}
    >
      <div className="mx-auto flex min-h-dvh max-w-[1600px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-white/10 bg-[#0b0b14] p-4 text-[#f4f4f8] md:flex">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-white/5"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#8b5cf6] font-display text-sm font-extrabold text-white">
                S
              </span>
              <span className="font-display text-base font-bold tracking-tight text-white">
                SASSVERSE
              </span>
            </button>

            <nav className="mt-6 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      active
                        ? 'bg-[#8b5cf6] text-white'
                        : 'text-[#a1a1ba] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge > 0 && (
                      <span className="font-mono-num rounded-md bg-[#22d3ee] px-1.5 py-0.5 text-[10px] font-bold text-[#05050a]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => onNavigate(`/u/${profile.username}`)}
              className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white/5"
            >
              <AvatarBadge config={profile.avatar_config} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{profile.display_name}</p>
                <p className="truncate font-mono-num text-[11px] text-[#a1a1ba]">
                  @{profile.username}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#a1a1ba] hover:bg-white/5 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Top Header */}
          <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-white/10 bg-[#0b0b14] px-3 text-white md:hidden">
            <button
              type="button"
              onClick={() => onNavigate('/app')}
              className="flex min-h-[40px] items-center gap-2 px-1"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8b5cf6] font-display text-xs font-extrabold text-white">
                S
              </span>
              <span className="font-display text-sm font-bold">SASSVERSE</span>
            </button>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onNavigate('/app/search')}
                aria-label="Search"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#a1a1ba] hover:text-white"
              >
                <Search className="h-4 w-4" />
              </button>
              {isMod && (
                <button
                  type="button"
                  onClick={() => onNavigate('/app/moderation')}
                  aria-label="Moderation"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-amber-300"
                >
                  <ShieldAlert className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('/app/notifications')}
                aria-label="Notifications"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#a1a1ba] hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#22d3ee]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/app/settings')}
                aria-label="Settings"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#a1a1ba] hover:text-white"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign Out"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#a1a1ba] hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </header>

          <main
            className={`min-w-0 w-full flex-1 overflow-x-clip ${
              isMobileChatThread
                ? 'p-0 md:p-6'
                : 'p-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:p-6 md:pb-6'
            }`}
          >
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      {!isMobileChatThread && (
        <nav className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-around border-t border-white/10 bg-[#0b0b14] px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-white md:hidden">
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`relative flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium ${
                  active ? 'text-[#22d3ee]' : 'text-[#a1a1ba]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">
                  {item.label === '3D Discover' ? '3D Orbit' : item.label}
                </span>
                {item.badge > 0 && (
                  <span className="font-mono-num absolute top-1 right-2.5 rounded-full bg-[#22d3ee] px-1 text-[9px] font-bold text-[#05050a]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
