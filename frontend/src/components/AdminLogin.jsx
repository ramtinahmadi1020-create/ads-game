import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';

const ADMIN_PW_KEY = 'wae_admin_pw';

export function getAdminPw() {
  return sessionStorage.getItem(ADMIN_PW_KEY) || '';
}
export function setAdminPw(pw) {
  if (pw) sessionStorage.setItem(ADMIN_PW_KEY, pw);
  else sessionStorage.removeItem(ADMIN_PW_KEY);
}

export default function AdminLogin() {
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');

  function submit(e) {
    e.preventDefault();
    if (!pw) return;
    // Stash the password for the panel; the real auth happens on the API
    // call (X-Admin-Password header). If wrong, the panel will surface 403.
    setAdminPw(pw);
    navigate('/admin/panel');
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-brand/15 ring-1 ring-brand/40 flex items-center justify-center">
            <Unicons.UilPadlock size={22} className="text-brand" />
          </div>
          <div>
            <h1 className="text-xl font-bold">پنل مدیریت</h1>
            <p className="text-xs text-slate-400">ورود با گذرواژه</p>
          </div>
        </div>

        <div className="mt-5">
          <label className="label">گذرواژه</label>
          <input
            type="password"
            className="input"
            value={pw}
            onChange={(e) => {
              setPw(e.target.value);
              setError('');
            }}
            placeholder="••••••••"
            autoFocus
            required
          />
        </div>

        {error && <div className="mt-3 text-sm text-rose-300">{error}</div>}

        <button type="submit" className="btn-primary w-full mt-5">
          <Unicons.UilSignInAlt size={18} /> ورود
        </button>

        <div className="mt-4 text-center">
          <Link to="/" className="text-xs text-slate-500 hover:text-slate-300">
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </form>
    </div>
  );
}
