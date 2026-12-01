import { Link } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';
import { useUser } from '../App.jsx';
import { formatToman } from './Layout.jsx';

const STATUS = {
  pending: { label: 'در انتظار', cls: 'bg-amber-500/15 text-amber-300 ring-amber-500/30' },
  completed: { label: 'تکمیل‌شده', cls: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30' },
  failed: { label: 'رد شده', cls: 'bg-rose-500/15 text-rose-300 ring-rose-500/30' },
};

function fmtDate(s) {
  if (!s) return '-';
  try {
    const d = new Date(s.replace(' ', 'T') + 'Z');
    return d.toLocaleString('en-GB', { hour12: false });
  } catch {
    return s;
  }
}

function maskCard(c) {
  if (!c) return '-';
  return c.replace(/(.{4})(.{4})(.{4})(.{4})/, '$1 $2 $3 $4');
}

export default function Profile() {
  const { user, logout } = useUser();
  const withdrawals = user?.withdrawals || [];

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-brand/15 ring-1 ring-brand/40 flex items-center justify-center">
            <Unicons.UilUser size={28} className="text-brand" />
          </div>
          <div>
            <h1 className="text-xl font-bold">{user?.full_name || user?.username}</h1>
            <div className="text-sm text-slate-400">
              @{user?.username} • {user?.email}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="card !p-4">
            <div className="text-xs text-slate-400">موجودی کیف پول</div>
            <div className="mt-1 text-2xl font-bold text-brand">
              💰 {formatToman(user?.balance)} تومان
            </div>
          </div>
          <div className="card !p-4">
            <div className="text-xs text-slate-400">تاریخ عضویت</div>
            <div className="mt-1 text-sm">{fmtDate(user?.created_at)}</div>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <Link to="/home" className="btn-ghost">
            <Unicons.UilPlayCircle size={18} /> تماشای ویدیو
          </Link>
          <button onClick={logout} className="btn-ghost text-rose-300 hover:bg-rose-950/40">
            <Unicons.UilSignOutAlt size={18} /> خروج
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="text-lg font-bold mb-4">تاریخچه برداشت‌ها</h2>
        {withdrawals.length === 0 ? (
          <p className="text-sm text-slate-400">هنوز درخواست برداشتی ثبت نکرده‌اید.</p>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 text-right">
                  <th className="px-3 py-2 font-medium">شناسه</th>
                  <th className="px-3 py-2 font-medium">مبلغ</th>
                  <th className="px-3 py-2 font-medium">کارت</th>
                  <th className="px-3 py-2 font-medium">وضعیت</th>
                  <th className="px-3 py-2 font-medium">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => {
                  const st = STATUS[w.status] || STATUS.pending;
                  return (
                    <tr key={w.id} className="border-t border-white/5">
                      <td className="px-3 py-3">#{w.id}</td>
                      <td className="px-3 py-3">{formatToman(w.amount)} ت</td>
                      <td className="px-3 py-3 tracking-wider">{maskCard(w.card_number)}</td>
                      <td className="px-3 py-3">
                        <span className={`pill ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-3 py-3 text-xs">{fmtDate(w.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
