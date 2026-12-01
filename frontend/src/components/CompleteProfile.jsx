import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';
import { api } from '../api.js';
import { useUser } from '../App.jsx';

const ERROR_MAP = {
  username_too_short: 'نام کاربری باید حداقل ۳ نویسه باشد.',
  username_too_long: 'نام کاربری حداکثر ۳۲ نویسه.',
  username_invalid: 'نام کاربری فقط شامل حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط.',
  username_taken: 'این نام کاربری قبلاً گرفته شده است.',
};

export default function CompleteProfile() {
  const { refresh } = useUser();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { ok, data } = await api.setProfile(username, fullName);
    setLoading(false);
    if (ok) {
      await refresh();
      navigate('/home', { replace: true });
    } else {
      setError(ERROR_MAP[data?.error] || data?.error || 'خطا در ذخیره پروفایل.');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={submit} className="card w-full max-w-md">
        <h1 className="text-2xl font-bold">تکمیل پروفایل</h1>
        <p className="mt-2 text-sm text-slate-400">
          برای ادامه، نام کاربری و نام کامل خود را وارد کنید.
        </p>

        <div className="mt-6 space-y-4">
          <div>
            <label className="label">نام کاربری</label>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              autoCapitalize="none"
              autoCorrect="off"
              required
              minLength={3}
              maxLength={32}
              pattern="[a-zA-Z0-9_.\-]+"
              dir="ltr"
            />
            <p className="mt-1 text-xs text-slate-500">
              فقط حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط.
            </p>
          </div>
          <div>
            <label className="label">نام کامل (اختیاری)</label>
            <input
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="نام و نام خانوادگی"
            />
          </div>

          {error && <div className="text-sm text-rose-300">{error}</div>}

          <button type="submit" disabled={loading || username.length < 3} className="btn-primary w-full">
            <Unicons.UilCheck size={20} />
            {loading ? 'در حال ذخیره…' : 'ذخیره و ادامه'}
          </button>
        </div>
      </form>
    </div>
  );
}
