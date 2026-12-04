import {useMemo, useState} from 'react';
import {Download, History, Search} from 'lucide-react';
import type {IndicatorRecord, RiskBand} from '../types/meridian';

interface IndicatorHistoryViewProps {
  history: IndicatorRecord[];
  activeSessionId: string | null;
  userHandle: string;
  onGoToDashboard: () => void;
}

type HistoryFilter = 'all' | 'session' | RiskBand;

function bandTextColor(band: RiskBand): string {
  if (band === 'High Volatility') return 'text-[#F5D061]';
  if (band === 'Moderate Range') return 'text-[#F5F2EB]';
  return 'text-[#A1A1AA]';
}

export function IndicatorHistoryView({
  history,
  activeSessionId,
  userHandle,
  onGoToDashboard,
}: IndicatorHistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (filter === 'session' && item.sessionId !== activeSessionId) {
        return false;
      }
      if (
        (filter === 'Low Range' ||
          filter === 'Moderate Range' ||
          filter === 'High Volatility') &&
        item.band !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.sampleCode.toLowerCase().includes(q) ||
        item.sessionId.toLowerCase().includes(q) ||
        item.multiplier.toFixed(2).includes(q) ||
        item.watTimeLabel.toLowerCase().includes(q)
      );
    });
  }, [history, filter, query, activeSessionId]);

  const handleExportCsv = () => {
    const header = [
      'Sample Code',
      'Telegram User',
      'Session ID',
      'Simulated Multiplier',
      'Range Label',
      'WAT Date',
      'WAT Time',
      'Note',
    ];
    const rows = filtered.map((item) => [
      item.sampleCode,
      item.userHandle,
      item.sessionId,
      `${item.multiplier.toFixed(2)}x`,
      item.band,
      item.watDate,
      item.watTimeLabel,
      'Random demonstration only',
    ]);
    const csvContent = [header, ...rows]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `meridian-indicators-${userHandle.replace('@', '')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby="history-heading" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 id="history-heading" className="font-display text-2xl font-semibold text-[#F5F2EB]">
            Generated Indicator History
          </h2>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Recorded random demonstration samples for{' '}
            <span className="font-mono text-[#F5D061]">{userHandle}</span> in WAT.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="min-h-[44px] px-4 rounded-xl border border-[#D4AF37]/30 text-sm font-medium text-[#F5D061] hover:bg-[#D4AF37]/10 disabled:opacity-40 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Search & Segmented Filters */}
      <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by sample code, multiplier, or session ID..."
            aria-label="Search indicator history"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#08080A] border border-white/12 text-sm text-[#F5F2EB] placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              {id: 'all', label: 'All Samples'},
              ...(activeSessionId ? [{id: 'session' as const, label: 'Current Session'}] : []),
              {id: 'Low Range', label: 'Low (<2x)'},
              {id: 'Moderate Range', label: 'Moderate (2x-5x)'},
              {id: 'High Volatility', label: 'High (5x+)'},
            ] as Array<{id: HistoryFilter; label: string}>
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#D4AF37] text-[#08080A] font-semibold'
                    : 'bg-[#08080A] text-[#A1A1AA] border border-white/10 hover:text-[#F5F2EB]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#121216] border border-white/10 rounded-2xl p-8 text-center">
          <History className="w-8 h-8 text-[#D4AF37]/70 mx-auto" aria-hidden="true" />
          <h3 className="mt-3 font-display text-lg font-medium text-[#F5F2EB]">
            No Indicator Samples Recorded
          </h3>
          <p className="mt-1.5 text-sm text-[#A1A1AA] max-w-md mx-auto">
            {history.length === 0
              ? 'Start a session on the Dashboard to generate random demonstration indicators.'
              : 'No samples match your current search or range filter.'}
          </p>
          {history.length === 0 && (
            <button
              type="button"
              onClick={onGoToDashboard}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#D4AF37] hover:bg-[#F5D061] text-[#08080A] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Go to Dashboard
            </button>
          )}
        </div>
      ) : (
        <div className="bg-[#121216] border border-white/10 rounded-2xl overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A1A1AA]">
                  <th className="py-3.5 px-5 font-medium">Sample ID</th>
                  <th className="py-3.5 px-5 font-medium">Session</th>
                  <th className="py-3.5 px-5 font-medium">Range Classification</th>
                  <th className="py-3.5 px-5 font-medium">WAT Timestamp</th>
                  <th className="py-3.5 px-5 font-medium text-right">Random Multiplier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs text-[#F5F2EB] tabular-nums">
                      {item.sampleCode}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-[#A1A1AA] tabular-nums">
                      {item.sessionId}
                    </td>
                    <td className={`py-3.5 px-5 text-xs font-medium ${bandTextColor(item.band)}`}>
                      {item.band}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-[#A1A1AA] tabular-nums">
                      {item.watDate} · {item.watTimeLabel}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-base font-semibold text-[#F5D061] text-right tabular-nums">
                      {item.multiplier.toFixed(2)}x
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Touch List */}
          <div className="md:hidden divide-y divide-white/8">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[60px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#F5F2EB]">
                    <span className="font-mono tabular-nums">{item.sampleCode}</span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span className={bandTextColor(item.band)}>{item.band}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#A1A1AA] font-mono tabular-nums truncate">
                    <span>{item.watTimeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.sessionId}</span>
                  </div>
                </div>
                <div className="font-mono text-lg font-semibold text-[#F5D061] tabular-nums shrink-0">
                  {item.multiplier.toFixed(2)}x
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
