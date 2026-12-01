import { useState } from 'react';
import * as Unicons from '@iconscout/react-unicons';
import { useUser } from '../App.jsx';
import { api } from '../api.js';
import { showRewardedAd, isSimulation } from '../tapsell.js';
import { formatToman } from './Layout.jsx';

const REWARD_PER_VIEW = 50;
const MIN_WITHDRAWAL = 50000;

const CREDIT_ERRORS = {
  cooldown: 'فعلاً نمی‌توانید ویدیوی دیگری ببینید؛ کمی صبر کنید.',
  daily_cap: 'سقف روزانه تماشای ویدیو به پایان رسیده است.',
  profile_incomplete: 'ابتدا پروفایل خود را تکمیل کنید.',
};

export default function Home() {
  const { user, refresh } = useUser();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null); // { type: 'ok'|'err', text }

  function flashToast(type, text) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  async function handleWatch() {
    if (busy) return;
    setBusy(true);
    setToast(null);

    // CRITICAL: credit only after onRewarded fires (video fully watched).
    let rewardFired = false;
    try {
      const result = await showRewardedAd(undefined, {
        onShown: () => {},
        onRewarded: async () => {
          rewardFired = true;
          // Server validates (cooldown + daily cap) and credits the balance.
          const { ok, data } = await api.credit();
          if (ok) {
            await refresh(); // update balance in UI immediately
            flashToast('ok', `۵۰ تومان به کیف پول شما اضافه شد. موجودی: ${formatToman(data.balance)} تومان`);
          } else {
            const msg = CREDIT_ERRORS[data?.error] || data?.error || 'افزایش موجودی ناموفق بود.';
            flashToast('err', msg);
          }
        },
        onClose: () => {},
        onError: () => {
          // non-fatal: simulation fallback already handles this internally
        },
      });

      if (result && !rewardFired && !result.rewarded) {
        flashToast('err', 'برای دریافت پاداش باید ویدیو را تا انتها تماشا کنید.');
      }
    } catch (e) {
      flashToast('err', 'خطا در پخش ویدیو.');
    } finally {
      setBusy(false);
    }
  }

  const balance = Number(user?.balance || 0);
  const progress = Math.min(100, Math.round((balance / MIN_WITHDRAWAL) * 100));

  return (
    <div className="space-y-8">
      {/* Hero: Watch Video Ad */}
      <section className="card text-center">
        <h2 className="text-2xl font-bold">دریافت پاداش تماشای ویدیو</h2>
        <p className="mt-2 text-slate-300">
          هر ویدیوی تبلیغاتی را تا انتها تماشا کنید تا <b className="text-brand">{REWARD_PER_VIEW} تومان</b> به
          کیف پول شما اضافه شود.
        </p>

        {isSimulation() && (
          <div className="mt-3 inline-flex pill bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30">
            <Unicons.UilInfoCircle size={14} />
            حالت نمایشی (Tapsell شبیه‌سازی‌شده)
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <button
            onClick={handleWatch}
            disabled={busy}
            className="btn-primary text-xl !px-10 !py-6 rounded-2xl animate-pulse-slow"
          >
            {busy ? (
              <>
                <Unicons.UilSpinner size={28} className="animate-spin" />
                در حال پخش…
              </>
            ) : (
              <>
                <Unicons.UilPlayCircle size={28} />
                تماشای ویدیو تبلیغ
              </>
            )}
          </button>
        </div>

        <div className="mt-4 text-sm text-slate-400">
          موجودی فعلی: <span className="text-slate-100 font-semibold">💰 {formatToman(balance)} تومان</span>
        </div>
      </section>

      {/* Progress toward withdrawal */}
      <section className="card">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold">پیشرفت تا برداشت</h3>
          <span className="text-sm text-slate-400">
            {formatToman(balance)} / {formatToman(MIN_WITHDRAWAL)} تومان
          </span>
        </div>
        <div className="h-3 rounded-full bg-ink-900 ring-1 ring-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-l from-brand to-brand-600 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          حداقل مبلغ برداشت {formatToman(MIN_WITHDRAWAL)} تومان است.
        </p>
      </section>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[90%] card !py-3 !px-4 text-sm ${
            toast.type === 'ok' ? 'ring-emerald-500/40 text-emerald-200' : 'ring-rose-500/40 text-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
