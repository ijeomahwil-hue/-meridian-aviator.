import {useEffect, useState} from 'react';
import {Clock} from 'lucide-react';

interface WatSnapshot {
  timeString: string;
  dateString: string;
  countdownString: string;
}

function computeWatSnapshot(): WatSnapshot {
  const now = new Date();

  const timeString = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const dateString = new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);

  // Extract current WAT hour/min/sec to calculate time remaining until 00:00 WAT
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const second = Number(parts.find((p) => p.type === 'second')?.value ?? '0');

  const elapsedSecToday = hour * 3600 + minute * 60 + second;
  const remainingSec = Math.max(0, 86400 - elapsedSecToday);
  const remH = Math.floor(remainingSec / 3600);
  const remM = Math.floor((remainingSec % 3600) / 60);

  return {
    timeString,
    dateString,
    countdownString: `Quota resets in ${String(remH).padStart(2, '0')}h ${String(remM).padStart(2, '0')}m`,
  };
}

export function WatClock({compact = false}: {compact?: boolean}) {
  const [wat, setWat] = useState<WatSnapshot>(() => computeWatSnapshot());

  useEffect(() => {
    const id = window.setInterval(() => {
      setWat(computeWatSnapshot());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (compact) {
    return (
      <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#F5D061] whitespace-nowrap shrink-0">
        <Clock className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
        <span>{wat.timeString} WAT</span>
      </div>
    );
  }

  return (
    <div className="bg-[#121216] border border-[#D4AF37]/20 rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-medium text-[#A1A1AA] tracking-wide">
          Nigerian Time (Africa/Lagos)
        </span>
        <Clock className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
      </div>
      <div className="mt-2 flex items-baseline gap-2.5">
        <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight text-[#F5D061]">
          {wat.timeString}
        </span>
        <span className="font-mono text-xs font-semibold text-[#D4AF37]">WAT</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A1A1AA] tabular-nums">
        <span>{wat.dateString}</span>
        <span aria-hidden="true">·</span>
        <span>{wat.countdownString}</span>
      </div>
    </div>
  );
}
