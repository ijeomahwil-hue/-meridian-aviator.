import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {
  Crown,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Square,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {AdminOverviewResponse} from '../types/meridian';

interface AdminDashboardViewProps {
  passcodeRequired: boolean;
  activeHandle: string;
  onSelectActiveUser: (handle: string) => Promise<void>;
  onStateMutated: () => Promise<void>;
}

export function AdminDashboardView({
  passcodeRequired,
  activeHandle,
  onSelectActiveUser,
  onStateMutated,
}: AdminDashboardViewProps) {
  const [passcode, setPasscode] = useState('');
  const [unlocked, setUnlocked] = useState(!passcodeRequired);
  const [authError, setAuthError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [newHandle, setNewHandle] = useState('');
  const [newIsPremium, setNewIsPremium] = useState(false);
  const [busyHandle, setBusyHandle] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const authHeaders = useMemo(() => {
    const headers: Record<string, string> = {'Content-Type': 'application/json'};
    if (passcodeRequired && passcode) {
      headers['x-admin-passcode'] = passcode;
    }
    return headers;
  }, [passcodeRequired, passcode]);

  const loadOverview = useCallback(async () => {
    if (!unlocked) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview', {headers: authHeaders});
      if (res.status === 401) {
        setUnlocked(false);
        setAuthError('Admin passcode required.');
        return;
      }
      if (!res.ok) {
        throw new Error('Failed to load admin overview.');
      }
      const data = (await res.json()) as AdminOverviewResponse;
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }, [unlocked, authHeaders]);

  useEffect(() => {
    if (unlocked) {
      void loadOverview();
    }
  }, [unlocked, loadOverview]);

  const handleVerifyPasscode = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({passcode}),
      });
      if (!res.ok) {
        setAuthError('Incorrect admin passcode.');
        return;
      }
      setUnlocked(true);
    } catch {
      setAuthError('Unable to verify passcode.');
    }
  };

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = newHandle.trim().replace(/^@+/, '');
    if (!/^[a-zA-Z0-9_]{2,32}$/.test(cleaned)) {
      setError('Telegram handle must be 2-32 letters, numbers, or underscores.');
      return;
    }
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({handle: `@${cleaned}`, isPremium: newIsPremium}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not add user.');
      setOverview(data as AdminOverviewResponse);
      setNewHandle('');
      setNewIsPremium(false);
      await onStateMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add user.');
    }
  };

  const runUserAction = async (handle: string, endpoint: string, body?: object) => {
    setBusyHandle(handle);
    setError(null);
    try {
      const encoded = encodeURIComponent(handle);
      const res = await fetch(`/api/admin/users/${encoded}/${endpoint}`, {
        method: 'POST',
        headers: authHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      setOverview(data as AdminOverviewResponse);
      await onStateMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyHandle(null);
    }
  };

  const handleClearHistory = async () => {
    setError(null);
    try {
      const res = await fetch('/api/admin/history', {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not clear history.');
      setOverview(data as AdminOverviewResponse);
      setConfirmClearHistory(false);
      await onStateMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear history.');
    }
  };

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    if (!q) return overview.users;
    return overview.users.filter(
      (u) =>
        u.handle.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q),
    );
  }, [overview, search]);

  if (!unlocked) {
    return (
      <section aria-labelledby="admin-lock-heading" className="max-w-md mx-auto py-8">
        <div className="bg-[#121216] border border-[#D4AF37]/25 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
            <h2 id="admin-lock-heading" className="font-display text-xl font-semibold text-[#F5F2EB]">
              Admin Console Locked
            </h2>
          </div>
          <p className="text-sm text-[#A1A1AA]">
            Enter the configured server admin passcode to manage Telegram users, daily WAT quotas,
            and ₦5,000 Premium memberships.
          </p>
          <form onSubmit={handleVerifyPasscode} className="space-y-4">
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Admin passcode"
              aria-label="Admin passcode"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#08080A] border border-white/15 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
            {authError && (
              <p className="text-xs text-red-400" role="alert">
                {authError}
              </p>
            )}
            <button
              type="submit"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#F5D061] text-[#08080A] text-sm font-semibold transition-colors"
            >
              Unlock Admin Dashboard
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="admin-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 id="admin-heading" className="font-display text-2xl font-semibold text-[#F5F2EB]">
            Admin Dashboard
          </h2>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Manage Telegram user quotas (9/day WAT), active sessions, and ₦5,000 Premium access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl border border-white/15 text-sm font-medium text-[#F5F2EB] hover:bg-white/5 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-950/40 border border-red-500/35 rounded-xl px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {/* Summary KPI Grid */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-4">
            <span className="text-xs text-[#A1A1AA]">Telegram Users</span>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#F5F2EB] tabular-nums">
              {overview.stats.totalUsers}
            </div>
          </div>
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-4">
            <span className="text-xs text-[#A1A1AA]">Premium (₦5,000)</span>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#F5D061] tabular-nums">
              {overview.stats.premiumUsers}
            </div>
          </div>
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-4">
            <span className="text-xs text-[#A1A1AA]">Active Sessions</span>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#F5F2EB] tabular-nums">
              {overview.stats.activeSessions}
            </div>
          </div>
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-4">
            <span className="text-xs text-[#A1A1AA]">Samples Today (WAT)</span>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#F5D061] tabular-nums">
              {overview.stats.indicatorsToday}
            </div>
          </div>
        </div>
      )}

      {/* Register Telegram User */}
      <form
        onSubmit={handleAddUser}
        className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <div className="flex-1">
          <label htmlFor="admin-add-handle" className="sr-only">
            Register Telegram username
          </label>
          <input
            id="admin-add-handle"
            type="text"
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            placeholder="Add Telegram handle (e.g. @abuja_flyer)"
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#08080A] border border-white/12 text-sm font-mono text-[#F5F2EB] placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
        <label className="min-h-[44px] px-3 flex items-center gap-2 text-sm text-[#F5F2EB] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={newIsPremium}
            onChange={(e) => setNewIsPremium(e.target.checked)}
            className="w-4 h-4 accent-[#D4AF37]"
          />
          <span>Grant Premium</span>
        </label>
        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-xl bg-[#D4AF37] hover:bg-[#F5D061] text-[#08080A] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>Add User</span>
        </button>
      </form>

      {/* User Directory */}
      <div className="bg-[#121216] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-[#F5F2EB]">
            Telegram User Directory
          </h3>
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter handles..."
              aria-label="Filter Telegram users"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#08080A] border border-white/12 text-xs text-[#F5F2EB] placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A1A1AA]">
            No Telegram users found matching that filter.
          </div>
        ) : (
          <div className="divide-y divide-white/8">
            {filteredUsers.map((user) => {
              const isBusy = busyHandle === user.handle;
              const isCurrent = user.handle === activeHandle;
              return (
                <div
                  key={user.handle}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-[#F5F2EB]">
                        {user.handle}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          user.isPremium ? 'text-[#F5D061]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {user.isPremium ? 'Premium (₦5,000)' : 'Free Tier'}
                      </span>
                      {user.hasActiveSession && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="text-xs font-medium text-[#D4AF37]">
                            Active Session
                          </span>
                        </>
                      )}
                      {isCurrent && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="text-xs text-[#A1A1AA]">Selected</span>
                        </>
                      )}
                    </div>

                    <div className="text-xs text-[#A1A1AA] font-mono tabular-nums">
                      Today (WAT):{' '}
                      {user.isPremium
                        ? `${user.usedToday} generated · Unlimited`
                        : `${user.usedToday} / ${overview?.dailyFreeLimit ?? 9} used`}{' '}
                      · Lifetime: {user.totalGenerated}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void runUserAction(user.handle, 'premium', {
                          isPremium: !user.isPremium,
                        })
                      }
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        user.isPremium
                          ? 'border border-white/15 text-[#F5F2EB] hover:bg-white/5'
                          : 'bg-[#D4AF37] hover:bg-[#F5D061] text-[#08080A]'
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{user.isPremium ? 'Revoke Premium' : 'Grant Premium'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || user.usedToday === 0}
                      onClick={() => void runUserAction(user.handle, 'reset-quota')}
                      className="min-h-[44px] px-3.5 rounded-xl border border-white/15 text-xs font-medium text-[#F5F2EB] hover:bg-white/5 disabled:opacity-40 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Daily 9</span>
                    </button>

                    {user.hasActiveSession && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runUserAction(user.handle, 'end-session')}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[#D4AF37]/30 text-xs font-medium text-[#F5D061] hover:bg-[#D4AF37]/10 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Square className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>End Session</span>
                      </button>
                    )}

                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => void onSelectActiveUser(user.handle)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-white/10 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F2EB] hover:bg-white/5 transition-colors whitespace-nowrap"
                      >
                        Switch View
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Maintenance Zone */}
      <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#F5F2EB]">History Maintenance</h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Clears archived random demonstration indicators and ended sessions across all users.
          </p>
        </div>

        {confirmClearHistory ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClearHistory(false)}
              className="min-h-[44px] px-4 rounded-xl border border-white/15 text-xs font-medium text-[#F5F2EB] hover:bg-white/5 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleClearHistory()}
              className="min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              Confirm Clear History
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClearHistory(true)}
            className="min-h-[44px] px-4 rounded-xl border border-red-500/35 text-xs font-medium text-red-300 hover:bg-red-950/40 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Clear Indicator History</span>
          </button>
        )}
      </div>
    </section>
  );
}
