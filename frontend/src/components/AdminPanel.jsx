import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';
import { api } from '../api.js';
import { getAdminPw, setAdminPw } from './AdminLogin.jsx';

const STATUS = {
  pending: { label: 'در انتظار', cls: 'bg-amber-500/15 text-amber-300 ring-amber-500/30' },
  completed: { label: 'تکمیل‌شده', cls: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30' },
  failed: { label: 'رد شده', cls: 'bg-rose-500/15 text-rose-300 ring-rose-500/30' },
};

function fmtDate(s) {
  if (!s) return '-';
  try {
    return new Date(s.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { hour12: false });
  } catch {
    return s;
  }
}
function maskCard(c) {
  return c ? c.replace(/(.{4})(.{4})(.{4})(.{4})/, '$1 $2 $3 $4') : '-';
}
function fmtToman(n) {
  return Number(n || 0).toLocaleString('en-US');
}

export default function AdminPanel() {
  const pw = getAdminPw();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');
  const [error, setError] = useState('');
  const [acting, setActing] = useState(null);

  const load = useCallback(async () => {
    if (!pw) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { ok, data, status } = await api.adminList(pw);
    setLoading(false);
    if (ok) {
      setRows(data.withdrawals || []);
      setError('');
    } else if (status === 403) {
      setError('گذرواژه اشتباه است.');
      setAdminPw('');
    } else {
      setError('خطا در دریافت درخواست‌ها.');
    }
  }, [pw]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(id, kind) {
    setActing(`${id}:${kind}`);
    const fn = kind === 'approve' ? api.adminApprove : api.adminReject;
    const { ok } = await fn(pw, id);
    setActing(null);
    if (ok) await load();
  }

  if (!pw) return <Navigate to="/admin" replace />;

  const visible = rows.filter((r) => (filter === 'all' ? true : r.status === filter));
  const counts = rows.reduce(
    (acc, r) => ((acc[r.status] = (acc[r.status] || 0) + 1), acc),
    {}
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 bg-ink-900/85 backdrop-blur ring-1 ring-white/10">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Unicons.UilShield size={20} className="text-brand" />
            <h1 className="font-bold">پنل مدیریت — درخواست‌های برداشت</h1>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="pill bg-white/5 text-slate-300 ring-1 ring-white/10">
              کل: {rows.length}
            </span>
            <Link to="/admin" className="btn-ghost !py-2 !px-3 text-xs" onClick={() => setAdminPw('')}>
              خروج
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {error && (
          <div className="card !py-3 mb-4 text-rose-300 ring-rose-500/40 bg-rose-950/40">{error}</div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            ['pending', `در انتظار (${counts.pending || 0})`],
            ['completed', `تکمیل‌شده (${counts.completed || 0})`],
            ['failed', `رد شده (${counts.failed || 0})`],
            ['all', `همه (${rows.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`btn !py-2 !px-3 text-sm ${
                filter === key ? 'bg-brand text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="card text-center text-slate-400">در حال بارگذاری…</div>
        ) : visible.length === 0 ? (
          <div className="card text-center text-slate-400">موردی یافت نشد.</div>
        ) : (
          <div className="overflow-x-auto card !p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 text-right bg-white/5">
                  <th className="px-3 py-3 font-medium">#</th>
                  <th className="px-3 py-3 font-medium">کاربر</th>
                  <th className="px-3 py-3 font-medium">ایمیل</th>
                  <th className="px-3 py-3 font-medium">مبلغ</th>
                  <th className="px-3 py-3 font-medium">کارت</th>
                  <th className="px-3 py-3 font-medium">وضعیت</th>
                  <th className="px-3 py-3 font-medium">تاریخ</th>
                  <th className="px-3 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((w) => {
                  const st = STATUS[w.status] || STATUS.pending;
                  return (
                    <tr key={w.id} className="border-t border-white/5">
                      <td className="px-3 py-3">{w.id}</td>
                      <td className="px-3 py-3">@{w.username || '-'}</td>
                      <td className="px-3 py-3 text-xs">{w.email}</td>
                      <td className="px-3 py-3">{fmtToman(w.amount)} ت</td>
                      <td className="px-3 py-3 tracking-wider">{maskCard(w.card_number)}</td>
                      <td className="px-3 py-3">
                        <span className={`pill ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-3 py-3 text-xs">{fmtDate(w.created_at)}</td>
                      <td className="px-3 py-3">
                        {w.status === 'pending' ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() => act(w.id, 'approve')}
                              disabled={acting === `${w.id}:approve`}
                              className="btn !py-1.5 !px-3 text-xs bg-emerald-600 text-white hover:bg-emerald-500"
                            >
                              تأیید
                            </button>
                            <button
                              onClick={() => act(w.id, 'reject')}
                              disabled={acting === `${w.id}:reject`}
                              className="btn-danger !py-1.5 !px-3 text-xs"
                            >
                              رد
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
