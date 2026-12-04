import {useState} from 'react';
import {Check, Copy, Crown, Info, ShieldCheck} from 'lucide-react';

interface PremiumAccessViewProps {
  userHandle: string;
  isPremium: boolean;
  usedToday: number;
  dailyFreeLimit: number;
  priceNaira: number;
  onOpenAdmin: () => void;
}

export function PremiumAccessView({
  userHandle,
  isPremium,
  usedToday,
  dailyFreeLimit,
  priceNaira,
  onOpenAdmin,
}: PremiumAccessViewProps) {
  const [copied, setCopied] = useState(false);

  const formattedPrice = `₦${priceNaira.toLocaleString('en-NG')}`;
  const requestText = `Meridian Premium Access Request | Telegram: ${userHandle} | Plan: Unlimited Daily Indicators (${formattedPrice}/month)`;

  const handleCopyRequest = async () => {
    try {
      await navigator.clipboard.writeText(requestText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-labelledby="premium-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 id="premium-heading" className="font-display text-2xl font-semibold text-[#F5F2EB]">
            Meridian Premium Access
          </h2>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Transparent tier limits for{' '}
            <span className="font-mono text-[#F5D061]">{userHandle}</span>.
          </p>
        </div>

        <div className="text-sm font-medium text-[#F5D061] tabular-nums">
          {isPremium
            ? 'Current Status: Premium Active (Unlimited)'
            : `Current Status: Free Tier (${usedToday} / ${dailyFreeLimit} used today)`}
        </div>
      </div>

      {/* Honest Simulation & No-Fake-Payment Notice */}
      <div className="bg-[#121216] border border-[#D4AF37]/25 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-[#D4AF37]/90 leading-relaxed">
          <p className="font-medium text-[#F5F2EB]">
            Random Simulation Scope & Manual Activation
          </p>
          <p className="mt-1 text-[#A1A1AA]">
            Premium access lifts the 9-per-day simulation limit for convenience during testing. It
            does not unlock real Aviator predictions—every indicator remains randomly generated.
            Automated card or bank payment verification is intentionally omitted; an administrator
            activates Premium directly via the Admin Dashboard.
          </p>
        </div>
      </div>

      {/* Two-Column Plan Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        {/* Free Tier */}
        <div className="bg-[#121216] border border-white/10 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-[#F5F2EB]">
                Standard Telegram Access
              </h3>
              <span className="text-xs font-medium text-[#A1A1AA]">Default</span>
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-[#F5F2EB] tabular-nums">₦0</span>
              <span className="text-xs text-[#A1A1AA]">per month</span>
            </div>

            <dl className="mt-6 divide-y divide-white/8 text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#A1A1AA]">Daily Indicator Quota</dt>
                <dd className="font-mono text-[#F5F2EB] tabular-nums">9 / day (WAT)</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#A1A1AA]">Session Controls</dt>
                <dd className="text-[#F5F2EB]">Start & End tracking</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#A1A1AA]">History & CSV Export</dt>
                <dd className="text-[#F5F2EB]">Included</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 pt-4 border-t border-white/8 text-xs text-[#A1A1AA]">
            {isPremium
              ? 'This Telegram user is currently upgraded beyond Standard Access.'
              : `Active on ${userHandle} · Resets daily at 00:00 WAT.`}
          </div>
        </div>

        {/* Premium Tier */}
        <div className="bg-[#121216] border border-[#D4AF37]/45 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-[#F5D061] flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
                <span>Meridian Premium</span>
              </h3>
              <span className="text-xs font-medium text-[#D4AF37]">Admin Activated</span>
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-[#F5D061] tabular-nums">
                {formattedPrice}
              </span>
              <span className="text-xs text-[#A1A1AA]">per month</span>
            </div>

            <dl className="mt-6 divide-y divide-white/8 text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#A1A1AA]">Daily Indicator Quota</dt>
                <dd className="font-mono font-semibold text-[#F5D061]">Unlimited</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#A1A1AA]">Session Controls</dt>
                <dd className="text-[#F5F2EB]">Unlimited sessions</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#A1A1AA]">History & CSV Export</dt>
                <dd className="text-[#F5F2EB]">Full session export</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 space-y-3">
            {isPremium ? (
              <div className="min-h-[48px] px-4 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-sm font-medium text-[#F5D061] flex items-center justify-center gap-2">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Premium Enabled on {userHandle}</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCopyRequest}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#F5D061] text-[#08080A] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Copied Request Details</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Copy Upgrade Request ({formattedPrice})</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="w-full min-h-[44px] px-4 rounded-xl border border-white/15 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F2EB] hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  Administrator? Manage Access in Admin Dashboard
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
