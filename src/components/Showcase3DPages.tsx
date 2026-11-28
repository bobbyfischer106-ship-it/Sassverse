import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  SARCASM_MODES,
  buildLocalWittyReplies,
  sanitizeExternalUrl,
} from '../shared/sarcasm';
import type { Community, SarcasmMode } from '../shared/types';
import {
  CommunitiesGalaxyCanvas,
} from '../three/CommunitiesGalaxyCanvas';
import {
  SAFETY_PILLARS,
  SafetyShieldCanvas,
  type SafetyPillarId,
} from '../three/SafetyShieldCanvas';
import { SarcasmCoreCanvas } from '../three/SarcasmCoreCanvas';
import { UniverseCanvas } from '../three/UniverseCanvas';

interface PublicHeaderProps {
  currentPath: string;
  isAuthenticated: boolean;
  onNavigate: (path: string) => void;
}

export function PublicHeader({
  currentPath,
  isAuthenticated,
  onNavigate,
}: PublicHeaderProps) {
  const navLinks = [
    { path: '/universe', label: 'Universe' },
    { path: '/sarcasm-mode', label: 'Sarcasm Mode' },
    { path: '/communities', label: 'Communities' },
    { path: '/safety', label: 'Safety' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05050a]/95">
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="font-display text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 sm:text-lg"
        >
          SASSVERSE
        </button>

        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          {navLinks.map((link) => {
            const active = currentPath === link.path;
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => onNavigate(link.path)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-white underline decoration-[#8b5cf6] decoration-2 underline-offset-8'
                    : 'text-[#a1a1ba] hover:text-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => onNavigate(isAuthenticated ? '/app' : '/login')}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#8b5cf6] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition hover:bg-[#7c3aed] sm:min-h-[40px] sm:gap-2 sm:px-4 sm:py-2"
        >
          {isAuthenticated ? 'Open App' : 'Enter Universe'}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Compact single-line secondary nav strip for mobile screens (total sticky height ~84px <= 13% on 667px SE) */}
      <nav className="flex items-center gap-4 overflow-x-auto border-t border-white/8 px-4 py-1 text-xs font-medium md:hidden no-scrollbar">
        {navLinks.map((link) => {
          const active = currentPath === link.path;
          return (
            <button
              key={link.path}
              type="button"
              onClick={() => onNavigate(link.path)}
              className={`inline-flex min-h-[34px] items-center whitespace-nowrap shrink-0 ${
                active ? 'text-[#22d3ee] font-semibold' : 'text-[#a1a1ba]'
              }`}
            >
              {link.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

interface PageCommonProps {
  communities: Community[];
  isAuthenticated: boolean;
  onNavigate: (path: string) => void;
}

export function Universe3DPage({
  communities,
  isAuthenticated,
  onNavigate,
}: PageCommonProps) {
  const [selected, setSelected] = useState<Community | null>(communities[0] ?? null);
  const activePlanet = communities.find((c) => c.id === selected?.id) ?? communities[0] ?? null;

  return (
    <div className="min-h-dvh bg-[#05050a] text-[#f4f4f8]">
      <PublicHeader
        currentPath="/universe"
        isAuthenticated={isAuthenticated}
        onNavigate={onNavigate}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
              3D Spatial Universe
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:mt-2 sm:text-4xl">
              Explore live community orbits in 3D space
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1ba]">
              Drag to orbit around the central SASSVERSE Core, pinch or scroll to zoom, and tap
              any planet to inspect its active members and jump into real-time chat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? '/app/discover' : '/login')}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#8b5cf6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7c3aed] sm:w-auto"
          >
            <Compass className="h-4 w-4" />
            {isAuthenticated ? 'Open Workspace Explorer' : 'Sign In to Explore'}
          </button>
        </div>

        <div className="mt-5 sm:mt-6">
          <UniverseCanvas
            communities={communities}
            selectedCommunityId={activePlanet?.id}
            onSelectCommunity={(c) => setSelected(c)}
            className="h-[350px] sm:h-[500px] lg:h-[580px]"
          />
        </div>

        {activePlanet && (
          <div className="mt-5 grid gap-5 sm:mt-6 sm:gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-white/10 bg-[#0b0b14] p-5 sm:p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className="h-6 w-6 shrink-0 rounded-full"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${activePlanet.accent_color}, ${activePlanet.planet_color})`,
                    }}
                  />
                  <div>
                    <p className="font-mono-num text-xs text-[#22d3ee]">
                      {activePlanet.category} · {activePlanet.member_count} members ·{' '}
                      {activePlanet.online_count} online
                    </p>
                    <h2 className="font-display text-xl font-bold text-white">
                      {activePlanet.name}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      isAuthenticated ? `/app/communities/${activePlanet.id}` : '/login',
                    )
                  }
                  className="min-h-[44px] w-full rounded-xl bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7c3aed] sm:min-h-0 sm:w-auto"
                >
                  {isAuthenticated ? 'Open Planet Hub' : 'Sign In to Join'}
                </button>
              </div>
              <p className="mt-3 text-sm text-[#a1a1ba]">{activePlanet.description}</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b0b14] p-5 sm:p-6 lg:col-span-4">
              <p className="font-mono-num text-xs text-[#a1a1ba]">QUICK ORBIT SELECTOR</p>
              <div className="mt-3 space-y-2 sm:space-y-1.5">
                {communities.slice(0, 5).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelected(c)}
                    className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs sm:min-h-0 ${
                      activePlanet.id === c.id
                        ? 'bg-[#8b5cf6]/20 text-white border border-[#8b5cf6]/40'
                        : 'bg-[#11111e] text-[#a1a1ba] hover:text-white'
                    }`}
                  >
                    <span className="truncate font-semibold">{c.name}</span>
                    <span className="font-mono-num text-[11px]">{c.member_count}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

const SARCASM_ORDER: SarcasmMode[] = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'];

export function SarcasmMode3DPage({
  isAuthenticated,
  onNavigate,
}: Omit<PageCommonProps, 'communities'>) {
  const [mode, setMode] = useState<SarcasmMode>('sarcastic');
  const [promptIdx, setPromptIdx] = useState(0);

  const prompts = [
    'We pushed a Friday afternoon refactor right before leaving.',
    'Quick 15-minute sync just hit the 90-minute mark.',
    'Someone brought decaf espresso to launch week.',
  ];

  const activePrompt = prompts[promptIdx % prompts.length];
  const suggestions = useMemo(
    () => buildLocalWittyReplies(activePrompt, mode),
    [activePrompt, mode],
  );

  return (
    <div className="min-h-dvh bg-[#05050a] text-[#f4f4f8]">
      <PublicHeader
        currentPath="/sarcasm-mode"
        isAuthenticated={isAuthenticated}
        onNavigate={onNavigate}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#8b5cf6]">
              3D Resonance Reactor
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:mt-2 sm:text-4xl">
              Calibrate Sarcasm Mode in three dimensions
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1ba]">
              Tap any of the five orbital beacons around the 3D gyroscope reactor to shift your
              room’s wit from Earnest to Chaotic Good, and inspect live Witty AI drafts below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? '/app/chats' : '/login')}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#8b5cf6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7c3aed] sm:w-auto"
          >
            <Sparkles className="h-4 w-4" />
            {isAuthenticated ? 'Test in Live Chat' : 'Sign In to Chat'}
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:mt-6 sm:gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SarcasmCoreCanvas
              activeMode={mode}
              onSelectMode={setMode}
              className="h-[340px] sm:h-[480px] lg:h-[520px]"
            />
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b14] p-5 sm:p-6 lg:col-span-5">
            <div>
              <p className="font-mono-num text-xs text-[#22d3ee]">TONE CONTROLS</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SARCASM_ORDER.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition sm:min-h-0 ${
                      mode === m
                        ? 'border-[#8b5cf6] bg-[#8b5cf6] text-white'
                        : 'border-white/12 bg-[#11111e] text-[#a1a1ba] hover:text-white'
                    }`}
                  >
                    {SARCASM_MODES[m].label}
                  </button>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-white/10 bg-[#11111e] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] text-[#60a5fa]">
                    INCOMING MESSAGE
                  </span>
                  <button
                    type="button"
                    onClick={() => setPromptIdx((i) => i + 1)}
                    className="min-h-[36px] px-1 text-xs font-semibold text-[#22d3ee] hover:underline sm:min-h-0 sm:text-[11px]"
                  >
                    Next Prompt
                  </button>
                </div>
                <p className="mt-1.5 text-sm text-white">{activePrompt}</p>
              </div>

              <div className="mt-4 space-y-2">
                <p className="font-mono-num text-[11px] uppercase tracking-wider text-[#a78bfa]">
                  Drafted Comebacks ({SARCASM_MODES[mode].label})
                </p>
                {suggestions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-white/8 bg-[#11111e] px-3.5 py-2.5"
                  >
                    <p className="text-sm text-white">{s.text}</p>
                    <p className="mt-1 text-[11px] text-[#a1a1ba]">{s.rationale}</p>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-5 text-xs text-[#70708e]">
              Witty AI never auto-sends—suggestions drop into your composer for your final edit.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export function Communities3DPage({
  communities,
  isAuthenticated,
  onNavigate,
}: PageCommonProps) {
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(communities.map((c) => c.category)))],
    [communities],
  );
  const [activeCategory, setActiveCategory] = useState('All');
  const [selected, setSelected] = useState<Community | null>(communities[0] ?? null);
  const activeComm = communities.find((c) => c.id === selected?.id) ?? communities[0] ?? null;

  return (
    <div className="min-h-dvh bg-[#05050a] text-[#f4f4f8]">
      <PublicHeader
        currentPath="/communities"
        isAuthenticated={isAuthenticated}
        onNavigate={onNavigate}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
              3D Community Constellation
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:mt-2 sm:text-4xl">
              Spaces shaped around humor, craft, and late-night orbits
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1ba]">
              Filter by category to resize and focus matching community planets in the 3D galaxy,
              or tap any planet to inspect its orbit and channel.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onNavigate(isAuthenticated ? '/app/communities' : '/signup')
            }
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#8b5cf6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7c3aed] sm:w-auto"
          >
            <Users className="h-4 w-4" />
            {isAuthenticated ? 'Manage Communities' : 'Join a Community'}
          </button>
        </div>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`min-h-[40px] shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition sm:min-h-0 ${
                activeCategory === cat
                  ? 'border-[#22d3ee] bg-[#22d3ee] text-[#05050a]'
                  : 'border-white/12 bg-[#0b0b14] text-[#a1a1ba] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-5 sm:mt-5 sm:gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <CommunitiesGalaxyCanvas
              communities={communities}
              activeCategory={activeCategory}
              selectedCommunityId={activeComm?.id}
              onSelectCommunity={(c) => setSelected(c)}
              className="h-[340px] sm:h-[480px] lg:h-[520px]"
            />
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b14] p-5 sm:p-6 lg:col-span-4">
            {activeComm ? (
              <>
                <div>
                  <div className="flex items-center gap-3">
                    <span
                      className="h-7 w-7 shrink-0 rounded-full"
                      style={{
                        background: `radial-gradient(circle at 30% 30%, ${activeComm.accent_color}, ${activeComm.planet_color})`,
                      }}
                    />
                    <div>
                      <p className="font-mono-num text-[11px] uppercase text-[#22d3ee]">
                        {activeComm.category}
                      </p>
                      <h2 className="font-display text-lg font-bold text-white">
                        {activeComm.name}
                      </h2>
                    </div>
                  </div>
                  <p className="mt-3 text-sm font-medium text-white">{activeComm.tagline}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#a1a1ba]">
                    {activeComm.description}
                  </p>
                  <p className="mt-4 font-mono-num text-xs text-[#a1a1ba]">
                    {activeComm.member_count} members · {activeComm.online_count} online
                  </p>
                </div>

                <div className="mt-6 space-y-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        isAuthenticated ? `/app/communities/${activeComm.id}` : '/login',
                      )
                    }
                    className="min-h-[44px] w-full rounded-xl bg-[#8b5cf6] py-2.5 text-xs font-semibold text-white hover:bg-[#7c3aed]"
                  >
                    {isAuthenticated ? 'Open Community Hub' : 'Sign In to Join'}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#a1a1ba]">Select any planet in the constellation.</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export function Safety3DPage({
  isAuthenticated,
  onNavigate,
}: Omit<PageCommonProps, 'communities'>) {
  const [activePillar, setActivePillar] = useState<SafetyPillarId>('sessions');
  const [testUrl, setTestUrl] = useState('https://sassverse.app/orbits');

  const sanitizedResult = sanitizeExternalUrl(testUrl);
  const selectedSpec =
    SAFETY_PILLARS.find((p) => p.id === activePillar) ?? SAFETY_PILLARS[0];

  return (
    <div className="min-h-dvh bg-[#05050a] text-[#f4f4f8]">
      <PublicHeader
        currentPath="/safety"
        isAuthenticated={isAuthenticated}
        onNavigate={onNavigate}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
              3D Trust & Defense Vault
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:mt-2 sm:text-4xl">
              Playful wit guarded by strict server boundaries
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1ba]">
              Inspect each security pillar around the 3D Trust Vault. Tap any guardrail node in
              the viewport to review how sessions, blocks, sanitization, and moderation operate.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onNavigate(isAuthenticated ? '/app/settings' : '/login')
            }
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#8b5cf6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7c3aed] sm:w-auto"
          >
            <ShieldCheck className="h-4 w-4" />
            {isAuthenticated ? 'Privacy & Data Export' : 'Sign In for Privacy'}
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:mt-6 sm:gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SafetyShieldCanvas
              activePillar={activePillar}
              onSelectPillar={setActivePillar}
              className="h-[340px] sm:h-[480px] lg:h-[520px]"
            />
          </div>

          <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-white/10 bg-[#0b0b14] p-5 sm:p-6 lg:col-span-5">
            <div>
              <p className="font-mono-num text-xs text-[#22d3ee]">GUARDRAIL PILLARS</p>
              <div className="mt-3 space-y-2">
                {SAFETY_PILLARS.map((pillar) => {
                  const active = pillar.id === activePillar;
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      onClick={() => setActivePillar(pillar.id)}
                      className={`min-h-[44px] w-full rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#22d3ee] bg-[#22d3ee]/10'
                          : 'border-white/10 bg-[#11111e] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white">
                          {pillar.title}
                        </span>
                        {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22d3ee]" />}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#a1a1ba]">
                        {pillar.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live interactive URL sanitizer demo */}
            <div className="rounded-xl border border-white/10 bg-[#11111e] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Lock className="h-3.5 w-3.5 text-[#22d3ee]" />
                Live Link Sanitizer ({selectedSpec.id})
              </div>
              <input
                value={testUrl}
                onChange={(e) => setTestUrl(e.target.value)}
                placeholder="Test https://... or javascript:alert(1)"
                className="mt-2.5 min-h-[44px] w-full rounded-lg border border-white/12 bg-[#0b0b14] px-3 py-2 font-mono-num text-base text-white sm:min-h-0 sm:text-xs"
              />
              <p className="mt-2 break-all font-mono-num text-[11px]">
                {sanitizedResult ? (
                  <span className="text-[#34d399]">ALLOWED · {sanitizedResult}</span>
                ) : (
                  <span className="text-red-300">
                    BLOCKED · Unsafe or non-HTTP(S) scheme rejected
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
