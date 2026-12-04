import {useCallback, useEffect, useState} from 'react';
import {
  Activity,
  Crown,
  History,
  Info,
  Play,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Square,
  User,
} from 'lucide-react';
import {AdminDashboardView} from './components/AdminDashboardView';
import {FlightTrajectoryChart} from './components/FlightTrajectoryChart';
import {IndicatorHistoryView} from './components/IndicatorHistoryView';
import {PremiumAccessView} from './components/PremiumAccessView';
import {TelegramUserSheet} from './components/TelegramUserSheet';
import {WatClock} from './components/WatClock';
import type {IndicatorRecord, NavTab, UserStateResponse} from './types/meridian';

const STORAGE_HANDLE_KEY = 'meridian_telegram_handle';

interface TelegramWebAppWindow extends Window {
  Telegram?: {
    WebApp?: {
      ready?: () => void;
      initDataUnsafe?: {
        user?: {
          id?: number;
          username?: string;
          first_name?: string;
        };
      };
    };
  };
}

function resolveInitialTelegramUser(): {
  handle: string;
  displayName?: string;
  telegramId?: string;
} {
  const tgWindow = window as TelegramWebAppWindow;
  const tgUser = tgWindow.Telegram?.WebApp?.initDataUnsafe?.user;
  tgWindow.Telegram?.WebApp?.ready?.();

  if (tgUser?.username) {
    return {
      handle: `@${tgUser.username.toLowerCase()}`,
      displayName: tgUser.first_name,
      telegramId: tgUser.id ? String(tgUser.id) : undefined,
    };
  }
  if (tgUser?.id) {
    return {
      handle: `@tg_${tgUser.id}`,
      displayName: tgUser.first_name,
      telegramId: String(tgUser.id),
    };
  }

  const saved = window.localStorage.getItem(STORAGE_HANDLE_KEY);
  if (saved && saved.trim()) {
    return {handle: saved.trim()};
  }

  return {handle: '@meridian_guest'};
}

function formatDuration(startedAtIso: string, endedAtIso?: string | null, nowMs?: number): string {
  const start = new Date(startedAtIso).getTime();
  const end = endedAtIso ? new Date(endedAtIso).getTime() : (nowMs ?? Date.now());
  const totalSec = Math.max(0, Math.floor((end - start) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [identity, setIdentity] = useState(() => resolveInitialTelegramUser());
  const [state, setState] = useState<UserStateResponse | null>(null);
  const [latestIndicator, setLatestIndicator] = useState<IndicatorRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchState = useCallback(
    async (target = identity) => {
      try {
        const params = new URLSearchParams({handle: target.handle});
        if (target.displayName) params.set('displayName', target.displayName);
        if (target.telegramId) params.set('telegramId', target.telegramId);
        const res = await fetch(`/api/state?${params.toString()}`);
        if (!res.ok) {
          throw new Error('Could not load dashboard state.');
        }
        const data = (await res.json()) as UserStateResponse;
        setState(data);
        setLatestIndicator((prev) => {
          if (prev && data.history.some((h) => h.id === prev.id)) return prev;
          return data.history[0] ?? null;
        });
        window.localStorage.setItem(STORAGE_HANDLE_KEY, data.user.handle);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to connect to server.');
      } finally {
        setLoading(false);
      }
    },
    [identity],
  );

  useEffect(() => {
    void fetchState(identity);
  }, [fetchState, identity]);

  // Live 1-second tick for active session elapsed timer
  useEffect(() => {
    if (!state?.activeSession) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [state?.activeSession]);

  const handleSelectHandle = async (newHandle: string) => {
    const res = await fetch('/api/users/select', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({handle: newHandle}),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not switch Telegram handle.');
    }
    const nextState = data as UserStateResponse;
    setIdentity({handle: nextState.user.handle});
    setState(nextState);
    setLatestIndicator(nextState.history[0] ?? null);
    window.localStorage.setItem(STORAGE_HANDLE_KEY, nextState.user.handle);
    setError(null);
  };

  const handleStartSession = async () => {
    if (!state) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/sessions/start', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({handle: state.user.handle}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start session.');
      setState(data as UserStateResponse);
      setNowMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleEndSession = async () => {
    if (!state) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/sessions/end', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({handle: state.user.handle}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not end session.');
      setState(data as UserStateResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end session.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleGenerateIndicator = async () => {
    if (!state) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/indicators/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({handle: state.user.handle}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate indicator.');
      }
      setLatestIndicator(data.indicator as IndicatorRecord);
      setState(data.state as UserStateResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate indicator.');
    } finally {
      setActionBusy(false);
    }
  };

  const quotaReached = Boolean(
    state && !state.user.isPremium && state.remainingToday !== null && state.remainingToday <= 0,
  );
  const hasActiveSession = Boolean(state?.activeSession);

  const navItems: Array<{id: NavTab; label: string; icon: typeof Activity}> = [
    {id: 'dashboard', label: 'Dashboard', icon: Activity},
    {id: 'history', label: 'History', icon: History},
    {id: 'premium', label: 'Premium', icon: Crown},
    {id: 'admin', label: 'Admin', icon: Shield},
  ];

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F5F2EB] flex flex-col">
      {/* Top Bar Contract: Brand Wordmark — Nav Links — Single Primary Action */}
      <header className="sticky top-0 z-30 h-14 pt-safe bg-[#08080A]/92 backdrop-blur-md border-b border-[#D4AF37]/15">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-lg"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 text-[#D4AF37] shrink-0"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M12 4.5L14.8 11.2L21.5 12L14.8 12.8L12 19.5L9.2 12.8L2.5 12L9.2 11.2L12 4.5Z"
                fill="currentColor"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-[#F5D061] whitespace-nowrap">
              Meridian Aviator
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-[#F5D061] border-[#D4AF37]'
                      : 'text-[#A1A1AA] border-transparent hover:text-[#F5F2EB]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#D4AF37]/30 bg-[#121216] hover:border-[#D4AF37]/60 text-xs font-mono text-[#F5D061] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
              <span className="max-w-[125px] truncate">
                {state?.user.handle ?? identity.handle}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {loading && !state ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 h-80 rounded-2xl bg-[#121216] border border-white/8 animate-pulse" />
            <div className="lg:col-span-5 h-80 rounded-2xl bg-[#121216] border border-white/8 animate-pulse" />
          </div>
        ) : activeTab === 'dashboard' && state ? (
          <div className="space-y-5">
            {/* Random Demonstration Disclosure */}
            <div className="bg-[#121216] border border-[#D4AF37]/25 rounded-2xl p-4 flex items-start gap-3">
              <Info className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                <span className="font-semibold text-[#F5F2EB]">Random Demonstration Only: </span>
                Simulated Aviator indicators below are randomly sampled for interface testing and
                demonstration. They do not predict real Aviator outcomes.
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="bg-red-950/40 border border-red-500/35 rounded-2xl px-4 py-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            {/* Main 12-Column Responsive Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Focal Anchor: Indicator Simulator & Session Controls */}
              <div className="lg:col-span-7 bg-[#121216] border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F5F2EB]">
                        Simulated Aviator Indicator
                      </h1>
                      <p className="mt-0.5 text-xs text-[#A1A1AA]">
                        Randomly sampled display · Not a prediction tool
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <span className={hasActiveSession ? 'text-[#F5D061]' : 'text-[#A1A1AA]'}>
                        {hasActiveSession
                          ? `Session ${state.activeSession?.id} · ${formatDuration(
                              state.activeSession!.startedAt,
                              null,
                              nowMs,
                            )}`
                          : 'No Active Session'}
                      </span>
                    </div>
                  </div>

                  {/* Multiplier Readout */}
                  <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
                    <div>
                      <div className="font-mono text-4xl sm:text-5xl font-bold tracking-tight text-[#F5D061] tabular-nums">
                        {latestIndicator ? `${latestIndicator.multiplier.toFixed(2)}x` : '--.--x'}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-[#A1A1AA]">
                        <span>
                          {latestIndicator
                            ? latestIndicator.band
                            : 'Start a session to generate a sample'}
                        </span>
                        {latestIndicator && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {latestIndicator.watTimeLabel}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {state.activeSession && (
                      <div className="text-left sm:text-right text-xs text-[#A1A1AA] font-mono tabular-nums">
                        <div>Session samples: {state.activeSession.indicatorCount}</div>
                        <div>
                          Peak sample:{' '}
                          {state.activeSession.peakMultiplier !== null
                            ? `${state.activeSession.peakMultiplier.toFixed(2)}x`
                            : '—'}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5">
                    <FlightTrajectoryChart
                      indicator={latestIndicator}
                      sessionActive={hasActiveSession}
                    />
                  </div>
                </div>

                {/* Ergonomic Thumb-Zone Controls */}
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={actionBusy || hasActiveSession}
                      onClick={() => void handleStartSession()}
                      className={`min-h-[48px] px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                        hasActiveSession
                          ? 'bg-[#18181E] border border-[#D4AF37]/30 text-[#D4AF37] cursor-default'
                          : 'bg-[#D4AF37] hover:bg-[#F5D061] text-[#08080A]'
                      }`}
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>{hasActiveSession ? 'Session Active' : 'Start Session'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={actionBusy || !hasActiveSession}
                      onClick={() => void handleEndSession()}
                      className="min-h-[48px] px-4 rounded-xl border border-white/15 bg-[#0B0B0E] hover:bg-white/5 disabled:opacity-40 text-sm font-semibold text-[#F5F2EB] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Square className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                      <span>End Session</span>
                    </button>
                  </div>

                  {quotaReached ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab('premium')}
                      className="w-full min-h-[50px] px-5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/45 hover:bg-[#D4AF37]/25 text-sm font-semibold text-[#F5D061] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Crown className="w-4 h-4" aria-hidden="true" />
                      <span>Daily Free Limit Reached (9/9) · View ₦5,000 Premium</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={actionBusy || !hasActiveSession}
                      onClick={() => void handleGenerateIndicator()}
                      className="w-full min-h-[50px] px-5 rounded-xl bg-[#D4AF37] hover:bg-[#F5D061] disabled:bg-[#1E1E24] disabled:text-[#71717A] text-[#08080A] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {hasActiveSession
                          ? 'Generate Random Indicator'
                          : 'Start Session to Generate Indicator'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Live WAT Clock, Telegram Quota & Recent Sessions */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                <WatClock />

                {/* Telegram User & Daily 9 Free Indicator Quota */}
                <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-xs text-[#A1A1AA]">Telegram User Quota</span>
                      <div className="mt-0.5 flex items-center gap-2 text-sm font-medium text-[#F5F2EB] truncate">
                        <span className="font-mono text-[#F5D061] truncate">
                          {state.user.handle}
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <span className="text-xs text-[#A1A1AA]">
                          {state.user.isPremium ? 'Premium' : 'Free Tier'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSheetOpen(true)}
                      className="min-h-[40px] px-3 rounded-xl border border-white/15 text-xs font-medium text-[#F5F2EB] hover:bg-white/5 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                      <span>Switch</span>
                    </button>
                  </div>

                  {state.user.isPremium ? (
                    <div className="rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/30 px-4 py-3 flex items-center justify-between text-xs">
                      <span className="text-[#F5D061] font-medium">
                        Premium Unlimited Access (₦5,000)
                      </span>
                      <span className="font-mono text-[#A1A1AA] tabular-nums">
                        {state.usedToday} today
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-[#F5F2EB]">
                          {state.remainingToday} of {state.dailyFreeLimit} free remaining
                        </span>
                        <span className="text-[#A1A1AA]">
                          {state.usedToday}/{state.dailyFreeLimit} used
                        </span>
                      </div>
                      <div
                        className="grid grid-cols-9 gap-1.5"
                        aria-label={`${state.usedToday} of ${state.dailyFreeLimit} daily indicators used`}
                      >
                        {Array.from({length: state.dailyFreeLimit}).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-2 rounded-sm ${
                              idx < state.usedToday ? 'bg-[#D4AF37]' : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Recent Sessions Summary */}
                <div className="flex-1 bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-semibold text-[#F5F2EB]">
                        Session Log
                      </h2>
                      <span className="text-xs text-[#A1A1AA] font-mono tabular-nums">
                        {state.watDate} WAT
                      </span>
                    </div>

                    {state.recentSessions.length === 0 ? (
                      <p className="mt-4 text-xs text-[#A1A1AA]">
                        No sessions recorded yet for {state.user.handle}. Tap Start Session to begin
                        tracking.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-white/8">
                        {state.recentSessions.slice(0, 4).map((ses) => (
                          <div
                            key={ses.id}
                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono text-[#F5F2EB] tabular-nums">
                                {ses.id} ·{' '}
                                <span
                                  className={
                                    ses.status === 'active' ? 'text-[#F5D061]' : 'text-[#A1A1AA]'
                                  }
                                >
                                  {ses.status === 'active' ? 'Active' : 'Ended'}
                                </span>
                              </div>
                              <div className="text-[#A1A1AA] font-mono tabular-nums mt-0.5">
                                {formatDuration(
                                  ses.startedAt,
                                  ses.endedAt,
                                  ses.status === 'active' ? nowMs : undefined,
                                )}
                              </div>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              <div className="text-[#F5F2EB]">{ses.indicatorCount} samples</div>
                              <div className="text-[#D4AF37]">
                                {ses.peakMultiplier !== null
                                  ? `Peak ${ses.peakMultiplier.toFixed(2)}x`
                                  : '—'}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Indicator Samples Preview */}
            <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold text-[#F5F2EB]">
                  Recent Random Indicators
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#F5D061] hover:bg-[#D4AF37]/10 transition-colors whitespace-nowrap"
                >
                  View Full History
                </button>
              </div>

              {state.history.length === 0 ? (
                <p className="mt-3 text-sm text-[#A1A1AA]">
                  Generated demonstration multipliers will appear here in chronological WAT order.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-white/8">
                  {state.history.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-[#F5F2EB] tabular-nums">
                            {item.sampleCode}
                          </span>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="text-xs text-[#A1A1AA]">{item.band}</span>
                        </div>
                        <div className="text-xs text-[#A1A1AA] font-mono tabular-nums mt-0.5">
                          {item.watTimeLabel} · {item.sessionId}
                        </div>
                      </div>
                      <span className="font-mono text-base font-semibold text-[#F5D061] tabular-nums shrink-0">
                        {item.multiplier.toFixed(2)}x
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'history' && state ? (
          <IndicatorHistoryView
            history={state.history}
            activeSessionId={state.activeSession?.id ?? null}
            userHandle={state.user.handle}
            onGoToDashboard={() => setActiveTab('dashboard')}
          />
        ) : activeTab === 'premium' && state ? (
          <PremiumAccessView
            userHandle={state.user.handle}
            isPremium={state.user.isPremium}
            usedToday={state.usedToday}
            dailyFreeLimit={state.dailyFreeLimit}
            priceNaira={state.premiumPriceNaira}
            onOpenAdmin={() => setActiveTab('admin')}
          />
        ) : state ? (
          <AdminDashboardView
            passcodeRequired={state.passcodeRequired}
            activeHandle={state.user.handle}
            onSelectActiveUser={async (handle) => {
              await handleSelectHandle(handle);
              setActiveTab('dashboard');
            }}
            onStateMutated={() => fetchState(identity)}
          />
        ) : null}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb-Zone Navigation for iPhone) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0B0E]/95 backdrop-blur-md border-t border-[#D4AF37]/15 pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  isActive ? 'text-[#F5D061]' : 'text-[#A1A1AA] hover:text-[#F5F2EB]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <TelegramUserSheet
        isOpen={sheetOpen}
        currentHandle={state?.user.handle ?? identity.handle}
        onClose={() => setSheetOpen(false)}
        onSelectHandle={handleSelectHandle}
      />
    </div>
  );
}
