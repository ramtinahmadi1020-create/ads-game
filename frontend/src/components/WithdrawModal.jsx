import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';
import { api } from '../api.js';
import { useUser } from '../App.jsx';
import { formatToman } from './Layout.jsx';

const MIN_WITHDRAWAL = 50000;

const ERRORS = {
  min_amount: `حداقل مبلغ برداشت ${formatToman(MIN_WITHDRAWAL)} تومان است.`,
  bad_card: 'شماره کارت باید ۱۶ رقم باشد.',
  insufficient: 'موجودی کافی نیست.',
  profile_incomplete: 'ابتدا پروفایل خود را تکمیل کنید.',
};

export default function WithdrawModal({ onClose, onDone }) {
  const { user } = useUser();
  const balance = Number(user?.balance || 0);

  const [amount, setAmount] = useState('');
  const [card, setCard] = useState('');
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const cardDigits = card.replace(/\D/g, '');
  const cardDisplay = cardDigits.replace(/(.{4})/g, '$1 ').trim();

  async function submit(e) {
    e.preventDefault();
    setError('');
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt < MIN_WITHDRAWAL) {
      setError(ERRORS.min_amount);
      return;
    }
    if (cardDigits.length !== 16) {
      setError(ERRORS.bad_card);
      return;
    }
    if (!agree) {
      setError('پذیرش قوانین الزامی است.');
      return;
    }
    if (amt > balance) {
      setError(ERRORS.insufficient);
      return;
    }

    setLoading(true);
    const { ok, data } = await api.withdraw(amt, cardDigits);
    setLoading(false);
    if (ok) {
      onDone && onDone();
    } else {
      setError(ERRORS[data?.error] || data?.error || 'خطا در ثبت درخواست.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="card w-full max-w-md"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">درخواست برداشت</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-100">
            <Unicons.UilTimes size={20} />
          </button>
        </div>

        <div className="mt-2 text-sm text-slate-400">
          موجودی قابل برداشت: <span className="text-slate-100 font-semibold">{formatToman(balance)} تومان</span>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="label">مبلغ (تومان)</label>
            <input
              type="number"
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={String(MIN_WITHDRAWAL)}
              min={MIN_WITHDRAWAL}
              max={balance}
              required
            />
            <p className="mt-1 text-xs text-slate-500">
              حداقل {formatToman(MIN_WITHDRAWAL)} تومان.
            </p>
          </div>

          <div>
            <label className="label">شماره کارت</label>
            <input
              type="tel"
              inputMode="numeric"
              className="input tracking-widest"
              value={cardDisplay}
              onChange={(e) => setCard(e.target.value.replace(/\D/g, '').slice(0, 16))}
              placeholder="0000 0000 0000 0000"
              maxLength={19}
              required
            />
          </div>

          <label className="flex items-start gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
              className="mt-1 h-4 w-4 rounded accent-brand"
            />
            <span>
              <Link to="/terms" target="_blank" className="text-brand hover:underline">
                قوانین و شرایط برداشت
              </Link>{' '}
              را می‌پذیرم. مبلغ پس از تأیید مدیریت به کارت واریز می‌شود.
            </span>
          </label>

          {error && <div className="text-sm text-rose-300">{error}</div>}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'در حال ثبت…' : 'ثبت درخواست برداشت'}
          </button>
        </div>
      </form>
    </div>
  );
}
