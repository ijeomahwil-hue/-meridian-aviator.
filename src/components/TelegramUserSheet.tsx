import {useState, type FormEvent} from 'react';
import {Send, X} from 'lucide-react';

interface TelegramUserSheetProps {
  isOpen: boolean;
  currentHandle: string;
  onClose: () => void;
  onSelectHandle: (handle: string) => Promise<void>;
}

export function TelegramUserSheet({
  isOpen,
  currentHandle,
  onClose,
  onSelectHandle,
}: TelegramUserSheetProps) {
  const [input, setInput] = useState(currentHandle);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = input.trim().replace(/^@+/, '');
    if (!/^[a-zA-Z0-9_]{2,32}$/.test(cleaned)) {
      setError('Enter 2-32 letters, numbers, or underscores for the Telegram username.');
      return;
    }
    setSubmitting(true);
    try {
      await onSelectHandle(`@${cleaned.toLowerCase()}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch Telegram user.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tg-sheet-title"
    >
      <div className="w-full sm:max-w-md bg-[#121216] border-t sm:border border-[#D4AF37]/25 rounded-t-3xl sm:rounded-2xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:p-6">
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-center justify-between gap-4">
          <h2 id="tg-sheet-title" className="font-display text-lg font-semibold text-[#F5F2EB]">
            Telegram User Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F5F2EB] hover:bg-white/5 transition-colors"
            aria-label="Close Telegram user switcher"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">
          Daily limits of 9 free indicators are tracked per Telegram handle using Nigerian time
          (WAT).
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="telegram-handle-input"
              className="block text-xs font-medium text-[#D4AF37] mb-1.5"
            >
              Telegram Username
            </label>
            <input
              id="telegram-handle-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="@lagos_pilot"
              autoComplete="username"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#08080A] border border-white/15 text-[#F5F2EB] placeholder:text-zinc-600 font-mono text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {error && (
            <p className="text-xs text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] px-4 rounded-xl border border-white/15 text-sm font-medium text-[#F5F2EB] hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#F5D061] text-[#08080A] text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Switching...' : 'Use Handle'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
