import { useState } from 'react';
import {
  ArrowRight,
  Compass,
  Lock,
  MessageSquare,
  Palette,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { SARCASM_MODES, buildLocalWittyReplies } from '../shared/sarcasm';
import type { Community, SarcasmMode } from '../shared/types';
import { AvatarCanvas } from '../three/AvatarCanvas';
import { UniverseCanvas } from '../three/UniverseCanvas';
import { PublicHeader } from './Showcase3DPages';

interface LandingPageProps {
  communities: Community[];
  isAuthenticated: boolean;
  onNavigate: (path: string) => void;
}

const SARCASM_ORDER: SarcasmMode[] = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'];

export function LandingPage({
  communities,
  isAuthenticated,
  onNavigate,
}: LandingPageProps) {
  const [selectedPlanet, setSelectedPlanet] = useState<Community | null>(
    communities[0] ?? null,
  );
  const [previewMode, setPreviewMode] = useState<SarcasmMode>('sarcastic');

  const samplePrompt = 'We pushed a Friday afternoon refactor right before leaving.';
  const sampleReplies = buildLocalWittyReplies(samplePrompt, previewMode);

  return (
    <div className="min-h-dvh bg-[#05050a] text-[#f4f4f8]">
      <PublicHeader currentPath="/" isAuthenticated={isAuthenticated} onNavigate={onNavigate} />

      {/* Hero + Live Interactive 3D Universe */}
      <section className="mx-auto max-w-7xl px-4 pt-8 pb-12 sm:px-6 sm:pt-14 sm:pb-20 lg:pt-20">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <p className="font-mono-num text-xs uppercase tracking-[0.22em] text-[#22d3ee]">
              3D SOCIAL CHATTING UNIVERSE
            </p>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:mt-4 sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
              Normal conversations are overrated.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#a1a1ba] sm:mt-5 sm:text-lg">
              Step into real-time direct chats, custom-themed group orbits, and interactive 3D
              communities—with calibrated Sarcasm Mode and opt-in AI comebacks that never steal the
              send button.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? '/app' : '/signup')}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#8b5cf6] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7c3aed] sm:w-auto"
              >
                {isAuthenticated ? 'Launch Workspace' : 'Create Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/universe')}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#11111e] px-5 py-3 text-sm font-semibold text-white transition hover:border-white/30 sm:w-auto"
              >
                Open Full 3D Universe
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/10 pt-4 font-mono-num text-xs text-[#a1a1ba] sm:mt-8 sm:gap-x-5 sm:pt-5">
              <span>4 Dedicated 3D Worlds</span>
              <span>·</span>
              <span>WebSocket Real-Time</span>
              <span>·</span>
              <span>WebGL + 2D Fallback</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative">
              <UniverseCanvas
                communities={communities}
                selectedCommunityId={selectedPlanet?.id}
                onSelectCommunity={(comm) => setSelectedPlanet(comm)}
                className="h-[340px] sm:h-[460px] lg:h-[500px]"
              />
              {selectedPlanet && (
                <div className="mt-3 flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0b0b14] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full"
                      style={{ backgroundColor: selectedPlanet.planet_color }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold text-white">
                        {selectedPlanet.name}
                      </p>
                      <p className="truncate text-xs text-[#a1a1ba]">{selectedPlanet.tagline}</p>
                    </div>
                  </div>
                  <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:shrink-0 sm:justify-end">
                    <span className="font-mono-num text-xs text-[#22d3ee]">
                      {selectedPlanet.member_count} members · {selectedPlanet.online_count} online
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          isAuthenticated
                            ? `/app/communities/${selectedPlanet.id}`
                            : '/login',
                        )
                      }
                      className="min-h-[40px] rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 sm:min-h-0"
                    >
                      Visit Orbit
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Four Dedicated 3D Worlds Directory */}
      <section className="border-y border-white/8 bg-[#0b0b14] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
                INTERACTIVE 3D EXPERIENCES
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Four dedicated 3D spaces built to explore
              </h2>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                path: '/universe',
                title: '3D Universe',
                desc: 'Solar-system view of live orbiting community planets.',
              },
              {
                path: '/sarcasm-mode',
                title: '3D Sarcasm Mode',
                desc: 'Kinetic gyroscope reactor with 5 clickable tone beacons.',
              },
              {
                path: '/communities',
                title: '3D Communities',
                desc: 'Category-filtered constellation of planet archipelagos.',
              },
              {
                path: '/safety',
                title: '3D Safety Vault',
                desc: 'Interactive defense dome & live URL sanitizer.',
              },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#11111e] p-5 text-left transition hover:border-[#8b5cf6]"
              >
                <div>
                  <h3 className="font-display text-base font-bold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1ba]">{item.desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 font-mono-num text-xs text-[#22d3ee]">
                  Launch 3D Page <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Sarcasm Mode + Witty AI Preview */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="lg:col-span-5">
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#8b5cf6]">
              SIGNATURE CALIBRATION
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:mt-3 sm:text-3xl">
              Dial your room’s wit from Earnest to Chaotic Good.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#a1a1ba] sm:mt-4">
              Every conversation chooses its own Sarcasm Mode and high-contrast visual theme. Need a
              comeback? Open the opt-in Witty AI drawer to inspect 3 suggestions—you always decide
              what hits send.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 sm:mt-6">
              {SARCASM_ORDER.map((mode) => {
                const active = previewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPreviewMode(mode)}
                    className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-semibold transition sm:min-h-0 ${
                      active
                        ? 'border-[#8b5cf6] bg-[#8b5cf6] text-white'
                        : 'border-white/12 bg-[#11111e] text-[#a1a1ba] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {SARCASM_MODES[mode].label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/sarcasm-mode')}
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#22d3ee] hover:underline sm:min-h-0"
            >
              Open 3D Sarcasm Reactor <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/10 bg-[#0b0b14] p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="font-display text-sm font-semibold text-white">Late Night Orbit</p>
                  <p className="font-mono-num text-xs text-[#a1a1ba]">
                    Tone: {SARCASM_MODES[previewMode].label} · Theme: Violet Nebula
                  </p>
                </div>
                <Sparkles className="h-4 w-4 text-[#22d3ee]" />
              </div>

              <div className="mt-4 space-y-3">
                <div className="max-w-md rounded-xl border border-white/10 bg-[#151525] px-4 py-3">
                  <p className="font-mono-num text-[11px] text-[#60a5fa]">Stellar Explorer</p>
                  <p className="mt-1 text-sm text-[#f4f4f8]">{samplePrompt}</p>
                </div>

                <div className="rounded-xl border border-[#8b5cf6]/30 bg-[#131126] p-4">
                  <p className="font-mono-num text-[11px] uppercase tracking-wider text-[#a78bfa]">
                    Witty AI Suggestions (Insert to Composer)
                  </p>
                  <div className="mt-3 space-y-2">
                    {sampleReplies.map((opt) => (
                      <div
                        key={opt.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-white/8 bg-[#0b0b14] px-3.5 py-2.5"
                      >
                        <div>
                          <p className="text-sm text-white">{opt.text}</p>
                          <p className="mt-0.5 text-[11px] text-[#a1a1ba]">{opt.rationale}</p>
                        </div>
                        <span className="shrink-0 font-mono-num text-[11px] text-[#22d3ee]">
                          Insert
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Bento */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: MessageSquare,
              title: 'Real-Time Messaging',
              body: 'WebSocket delivery with cursor pagination, optimistic nonces, threaded replies, edits, reactions, pinning, and validated attachments.',
            },
            {
              icon: Compass,
              title: '3D Community Planets',
              body: 'Interactive Three.js orbital discovery with layer-1 raycasting, studio PBR lighting, and one-click 2D fallback for reduced motion.',
            },
            {
              icon: Sparkles,
              title: 'Sarcasm & Witty AI',
              body: 'Five room personality modes paired with server-side Gemini suggestions that help draft comebacks without auto-sending.',
            },
            {
              icon: Palette,
              title: '3D Avatars & Themes',
              body: 'Customize five sculptural 3D avatar archetypes with glowing orbital accessories and six WCAG-AA per-chat themes.',
            },
            {
              icon: Smartphone,
              title: 'Native Expo Mobile App',
              body: 'Dedicated React Native + Expo Router mobile workspace sharing core TypeScript schemas, themes, and Sarcasm Mode copy.',
            },
            {
              icon: ShieldCheck,
              title: 'Safety & Audit Portal',
              body: 'Bidirectional user blocks, membership-scoped search, report workflows, and server-enforced moderator audit logs.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-[#0b0b14] p-6 transition hover:border-white/20"
              >
                <Icon className="h-5 w-5 text-[#8b5cf6]" />
                <h3 className="mt-4 font-display text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#a1a1ba]">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Avatar Studio Preview + Safety */}
      <section className="border-t border-white/8 bg-[#0b0b14] py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex justify-center lg:col-span-4">
            <AvatarCanvas
              size={250}
              config={{
                archetype: 'saturn',
                primaryColor: '#8b5cf6',
                accentColor: '#22d3ee',
                accessory: 'halo',
                glowIntensity: 1.0,
              }}
            />
          </div>
          <div className="lg:col-span-8">
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#60a5fa]">
              PRIVACY, CONTROL & ACCESSIBILITY
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white">
              Playful wit with strict server boundaries.
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#11111e] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Lock className="h-4 w-4 text-[#22d3ee]" />
                  In-Memory Session & Membership Checks
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1ba]">
                  Every message, attachment, search result, and WebSocket room is checked server-side
                  against active memberships and bidirectional block lists.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#11111e] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Users className="h-4 w-4 text-[#8b5cf6]" />
                  Exportable Data & Instant Account Deletion
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1ba]">
                  Download your profile and message archive as JSON anytime, or delete your account
                  with cascading cleanup across conversations.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? '/app' : '/signup')}
                className="min-h-[46px] w-full rounded-xl bg-[#8b5cf6] px-5 py-3 text-sm font-semibold text-white hover:bg-[#7c3aed] sm:w-auto"
              >
                {isAuthenticated ? 'Open Workspace' : 'Create Free Account'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/safety')}
                className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#11111e] px-5 py-3 text-sm font-semibold text-white hover:border-white/30 sm:w-auto"
              >
                Open 3D Safety Vault
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/8 bg-[#05050a] py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#70708e] sm:px-6">
          <span className="font-display font-semibold text-[#a1a1ba]">SASSVERSE</span>
          <span>3D Social Chatting Universe · Real-Time Messaging · Expo Mobile Companion</span>
        </div>
      </footer>
    </div>
  );
}
