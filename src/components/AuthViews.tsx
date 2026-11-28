import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Mail, Sparkles } from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import { initSupabaseClient } from '../lib/supabase';
import { SARCASM_MODES } from '../shared/sarcasm';
import type {
  AvatarAccessory,
  AvatarArchetype,
  AvatarConfig,
  Community,
  Profile,
  SarcasmMode,
  UserSettings,
} from '../shared/types';
import { AvatarCanvas } from '../three/AvatarCanvas';

interface AuthSuccessPayload {
  token: string;
  profile: Profile;
  settings: UserSettings;
}

interface AuthViewProps {
  mode: 'login' | 'signup' | 'forgot' | 'verify';
  onNavigate: (path: string) => void;
  onAuthenticated: (data: AuthSuccessPayload) => void;
  currentProfile: Profile | null;
  onProfileUpdated: (profile: Profile) => void;
}

export function AuthViews({
  mode,
  onNavigate,
  onAuthenticated,
  currentProfile,
  onProfileUpdated,
}: AuthViewProps) {
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [supabaseReady, setSupabaseReady] = useState(false);
  const [useMagicLink, setUseMagicLink] = useState(false);

  useEffect(() => {
    let active = true;
    initSupabaseClient()
      .then((client) => {
        if (active && client) setSupabaseReady(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const supabase = await initSupabaseClient();

      if (mode === 'login') {
        if (supabase && useMagicLink) {
          const targetEmail = identifier.trim();
          if (!targetEmail.includes('@')) {
            throw new Error('Enter your email address to receive a magic sign-in link.');
          }
          const { error: otpErr } = await supabase.auth.signInWithOtp({
            email: targetEmail,
            options: {
              emailRedirectTo: `${window.location.origin}/login`,
            },
          });
          if (otpErr) throw new Error(otpErr.message);
          setNotice('Magic sign-in link sent. Open the link in your email to enter SASSVERSE.');
          return;
        }

        if (supabase && identifier.includes('@')) {
          try {
            const { data, error: signErr } = await supabase.auth.signInWithPassword({
              email: identifier.trim(),
              password,
            });
            if (!signErr && data.session?.access_token) {
              const synced = await api.syncSupabaseSession(data.session.access_token);
              if (synced.token) {
                setAuthToken(synced.token);
                onAuthenticated({
                  token: synced.token,
                  profile: synced.profile,
                  settings: synced.settings,
                });
                return;
              }
            }
          } catch {
            // Fall back to local login
          }
        }

        const res = await api.login({ identifier, password });
        if (!res.token) {
          throw new Error(res.message ?? 'Sign in did not return a session token.');
        }
        setAuthToken(res.token);
        onAuthenticated({ token: res.token, profile: res.profile, settings: res.settings });
      } else if (mode === 'signup') {
        let supabaseSuccess = false;
        if (supabase) {
          try {
            const { data, error: upErr } = await supabase.auth.signUp({
              email: email.trim(),
              password,
              options: {
                data: { username: username.trim().toLowerCase(), display_name: displayName.trim() },
                emailRedirectTo: `${window.location.origin}/login`,
              },
            });
            if (!upErr && data.user) {
              supabaseSuccess = true;
              if (data.session?.access_token) {
                const synced = await api.syncSupabaseSession(data.session.access_token);
                if (synced.token) {
                  setAuthToken(synced.token);
                  onAuthenticated({
                    token: synced.token,
                    profile: synced.profile,
                    settings: synced.settings,
                  });
                  return;
                }
              }
              setNotice(
                'Account created! Check your email inbox to confirm your address, then sign in.',
              );
              return;
            }
          } catch {
            // Fall back to local signup
          }
        }

        if (!supabaseSuccess) {
          const res = await api.signup({
            email,
            username,
            display_name: displayName,
            password,
          });
          if (res.confirmation_required || !res.token) {
            setNotice(
              res.message ??
                'Account created! Check your email inbox to confirm your address, then sign in.',
            );
            return;
          }
          setAuthToken(res.token);
          onAuthenticated({ token: res.token, profile: res.profile, settings: res.settings });
        }
      } else if (mode === 'forgot') {
        if (supabase) {
          const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
            redirectTo: `${window.location.origin}/login`,
          });
          if (resetErr) throw new Error(resetErr.message);
          setNotice('Password reset link sent to your email address.');
          return;
        }
        const res = await api.forgotPassword(email);
        setNotice(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.verifyEmail();
      onProfileUpdated(res.profile);
      setNotice('Email status verified for this session.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-[#05050a] px-4 py-8 text-[#f4f4f8] sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mb-4 inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-[#a1a1ba] hover:text-white sm:mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to SASSVERSE
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#0b0b14] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#8b5cf6] font-display text-sm font-bold text-white">
              S
            </span>
            <h1 className="font-display text-xl font-bold text-white">
              {mode === 'login' && 'Sign in to SASSVERSE'}
              {mode === 'signup' && 'Create your orbit'}
              {mode === 'forgot' && 'Reset password'}
              {mode === 'verify' && 'Verify your email'}
            </h1>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="mt-4 rounded-xl border border-[#22d3ee]/40 bg-[#0b2330] px-3.5 py-2.5 text-xs text-cyan-100">
              {notice}
            </div>
          )}

          {mode === 'verify' ? (
            <div className="mt-6 space-y-4">
              <p className="text-sm text-[#a1a1ba]">
                {currentProfile?.email_verified
                  ? 'Your account email is verified.'
                  : 'Confirm verification to unlock full community announcement privileges.'}
              </p>
              <button
                type="button"
                disabled={busy || Boolean(currentProfile?.email_verified)}
                onClick={handleVerify}
                className="w-full rounded-xl bg-[#8b5cf6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-50"
              >
                {currentProfile?.email_verified ? 'Verified' : 'Confirm Email Verification'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/app')}
                className="w-full rounded-xl border border-white/15 bg-[#11111e] px-4 py-2.5 text-sm font-medium text-white hover:bg-white/5"
              >
                Return to Workspace
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'login' && (
                <div>
                  <label className="block text-xs font-medium text-[#a1a1ba]">
                    Email or username
                  </label>
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="username or you@domain.com"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white placeholder-[#70708e] focus:border-[#8b5cf6] focus:outline-none sm:text-sm"
                  />
                </div>
              )}

              {(mode === 'signup' || mode === 'forgot') && (
                <div>
                  <label className="block text-xs font-medium text-[#a1a1ba]">Email</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white placeholder-[#70708e] focus:border-[#8b5cf6] focus:outline-none sm:text-sm"
                  />
                </div>
              )}

              {mode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#a1a1ba]">Username</label>
                    <input
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase())}
                      placeholder="starlight_wit"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white placeholder-[#70708e] focus:border-[#8b5cf6] focus:outline-none sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#a1a1ba]">Display Name</label>
                    <input
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Nova Vance"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white placeholder-[#70708e] focus:border-[#8b5cf6] focus:outline-none sm:text-sm"
                    />
                  </div>
                </>
              )}

              {(mode === 'signup' || (mode === 'login' && !useMagicLink)) && (
                <div>
                  <label className="block text-xs font-medium text-[#a1a1ba]">Password</label>
                  <input
                    required
                    type="password"
                    minLength={mode === 'signup' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white placeholder-[#70708e] focus:border-[#8b5cf6] focus:outline-none sm:text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="min-h-[46px] w-full rounded-xl bg-[#8b5cf6] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7c3aed] disabled:opacity-60"
              >
                {busy
                  ? 'Working...'
                  : mode === 'login'
                    ? useMagicLink
                      ? 'Send Magic Sign-In Link'
                      : 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </button>

              {mode === 'login' && supabaseReady && (
                <button
                  type="button"
                  onClick={() => {
                    setUseMagicLink((v) => !v);
                    setError(null);
                    setNotice(null);
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#11111e] px-4 py-2 text-xs font-medium text-[#c4c4dc] transition hover:border-white/25 hover:text-white"
                >
                  <Mail className="h-3.5 w-3.5 text-[#22d3ee]" />
                  {useMagicLink ? 'Use password instead' : 'Sign in with Email Magic Link'}
                </button>
              )}
            </form>
          )}

          {mode !== 'verify' && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-5 text-xs text-[#a1a1ba]">
                {mode === 'login' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('/signup')}
                      className="hover:text-white"
                    >
                      Need an account? Sign up
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('/forgot-password')}
                      className="hover:text-white"
                    >
                      Forgot password?
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="hover:text-white"
                  >
                    Already have an account? Sign in
                  </button>
                )}
              </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface OnboardingViewProps {
  profile: Profile;
  communities: Community[];
  onComplete: (profile: Profile) => void;
}

const ARCHETYPES: AvatarArchetype[] = ['orb', 'prism', 'saturn', 'crystal', 'monolith'];
const ACCESSORIES: AvatarAccessory[] = ['none', 'halo', 'wings', 'orbiters', 'crown'];
const SARCASM_CHOICES: SarcasmMode[] = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'];

export function OnboardingView({ profile, communities, onComplete }: OnboardingViewProps) {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio || 'New orbit explorer.');
  const [statusText, setStatusText] = useState(profile.status_text || 'Calibrating wit');
  const [sarcasmDefault, setSarcasmDefault] = useState<SarcasmMode>(profile.sarcasm_default);
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(profile.avatar_config);
  const [selectedComms, setSelectedComms] = useState<string[]>(
    communities.slice(0, 2).map((c) => c.id),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleComm = (id: string) => {
    setSelectedComms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleFinish = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.completeOnboarding({
        display_name: displayName,
        bio,
        status_text: statusText,
        sarcasm_default: sarcasmDefault,
        avatar_config: avatarConfig,
        community_ids: selectedComms,
      });
      onComplete(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save onboarding.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#05050a] px-4 py-8 text-[#f4f4f8] sm:py-12">
      <form
        onSubmit={handleFinish}
        className="mx-auto max-w-4xl rounded-2xl border border-white/10 bg-[#0b0b14] p-5 sm:p-8"
      >
        <div className="flex items-center gap-2 text-[#22d3ee]">
          <Sparkles className="h-4 w-4" />
          <span className="font-mono-num text-xs uppercase tracking-[0.2em]">
            ORBIT CALIBRATION
          </span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
          Set your identity, avatar, and initial orbits
        </h1>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-8 sm:mt-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#a1a1ba]">Display Name</label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#a1a1ba]">Status Line</label>
                <input
                  value={statusText}
                  onChange={(e) => setStatusText(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1ba]">Bio</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#11111e] px-3.5 py-2.5 text-base text-white sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1ba]">
                Default Sarcasm Mode
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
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

            <div>
              <label className="block text-xs font-medium text-[#a1a1ba]">
                Join Starting Communities
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {communities.map((comm) => {
                  const picked = selectedComms.includes(comm.id);
                  return (
                    <button
                      key={comm.id}
                      type="button"
                      onClick={() => toggleComm(comm.id)}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs ${
                        picked
                          ? 'border-[#8b5cf6] bg-[#8b5cf6]/15 text-white'
                          : 'border-white/10 bg-[#11111e] text-[#a1a1ba]'
                      }`}
                    >
                      <span className="font-semibold">{comm.name}</span>
                      {picked && <CheckCircle2 className="h-4 w-4 text-[#22d3ee]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#11111e] p-5 lg:col-span-5">
            <div className="flex justify-center">
              <AvatarCanvas config={avatarConfig} size={200} />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1ba]">Archetype</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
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
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1ba]">Accessory</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ACCESSORIES.map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => setAvatarConfig({ ...avatarConfig, accessory: acc })}
                    className={`rounded-md px-2.5 py-1 text-xs capitalize ${
                      avatarConfig.accessory === acc
                        ? 'bg-[#22d3ee] text-[#05050a] font-semibold'
                        : 'bg-[#0b0b14] text-[#a1a1ba]'
                    }`}
                  >
                    {acc}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-[#a1a1ba]">
                Core Color
                <input
                  type="color"
                  value={avatarConfig.primaryColor}
                  onChange={(e) =>
                    setAvatarConfig({ ...avatarConfig, primaryColor: e.target.value })
                  }
                  className="mt-1 block h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent"
                />
              </label>
              <label className="block text-xs text-[#a1a1ba]">
                Accent Color
                <input
                  type="color"
                  value={avatarConfig.accentColor}
                  onChange={(e) =>
                    setAvatarConfig({ ...avatarConfig, accentColor: e.target.value })
                  }
                  className="mt-1 block h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="min-h-[46px] w-full rounded-xl bg-[#8b5cf6] px-6 py-3 text-sm font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-50 sm:w-auto"
          >
            {busy ? 'Launching...' : 'Enter SASSVERSE'}
          </button>
        </div>
      </form>
    </div>
  );
}
