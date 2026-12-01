import { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';
import { api } from '../api.js';
import { getToken } from '../auth.js';
import { useUser } from '../App.jsx';

const ERROR_MAP = {
  access_denied: 'دسترسی به حساب Google لغو شد.',
  no_code: 'کد تأیید OAuth دریافت نشد.',
  token_exchange: 'تبدیل کد OAuth ناموفق بود.',
  bad_id_token: 'توکن Google نامعتبر است.',
  no_email: 'ایمیل Google قابل دسترسی نیست.',
};

export default function Landing({ initialError }) {
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && user && getToken()) {
      // already signed in
    }
  }, [loading, user]);

  if (!loading && user && getToken()) {
    return <Navigate to={user.username ? '/home' : '/complete-profile'} replace />;
  }

  const errMsg = initialError ? ERROR_MAP[initialError] || `خطای ورود: ${initialError}` : null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center">
      <div className="max-w-xl">
        <div className="mb-6 inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-brand/15 ring-1 ring-brand/40 shadow-glow">
          <Unicons.UilMegaphone size={40} className="text-brand" />
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight">
          تماشای تبلیغ، <span className="text-brand">کسب درآمد</span>
        </h1>
        <p className="mt-4 text-slate-300 text-lg leading-relaxed">
          با تماشای کامل ویدیوهای تبلیغاتی Tapsell، ۵۰٪ درآمد تبلیغ به کیف پول نمایشی شما
          اضافه می‌شود. از ۵۰٬۰۰۰ تومان می‌توانید برداشت کنید.
        </p>

        {errMsg && (
          <div className="mt-6 card !p-4 text-rose-300 ring-rose-500/40 bg-rose-950/40 text-sm">
            {errMsg}
          </div>
        )}

        <div className="mt-8">
          <a href={api.googleLoginUrl()} className="btn-primary !px-8 !py-4 text-lg w-full sm:w-auto">
            <Unicons.UilSignInAlt size={22} />
            ورود با Google
          </a>
        </div>

        <div className="mt-10 grid grid-cols-3 gap-3 text-sm">
          <div className="card !p-4">
            <Unicons.UilVideo size={22} className="text-brand mx-auto" />
            <div className="mt-2 text-slate-300">۵۰ تومان / ویدیو</div>
          </div>
          <div className="card !p-4">
            <Unicons.UilWallet size={22} className="text-brand mx-auto" />
            <div className="mt-2 text-slate-300">کیف پول آنی</div>
          </div>
          <div className="card !p-4">
            <Unicons.UilArrowUp size={22} className="text-brand mx-auto" />
            <div className="mt-2 text-slate-300">برداشت سریع</div>
          </div>
        </div>

        <p className="mt-8 text-xs text-slate-500">
          با ورود،{' '}
          <Link to="/terms" className="text-brand hover:underline">
            قوانین و شرایط
          </Link>{' '}
          را می‌پذیرید.
        </p>
      </div>
    </div>
  );
}
