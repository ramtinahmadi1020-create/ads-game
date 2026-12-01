import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as Unicons from '@iconscout/react-unicons';
import { useUser } from '../App.jsx';
import WithdrawModal from './WithdrawModal.jsx';

export function formatToman(n) {
  return Number(n || 0).toLocaleString('en-US');
}

export default function Layout({ children }) {
  const { user, refresh } = useUser();
  const [showWithdraw, setShowWithdraw] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar: balance (top-left), profile (top-right) */}
      <header className="sticky top-0 z-40 bg-ink-900/80 backdrop-blur ring-1 ring-white/10">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          {/* Top-left: balance */}
          <Link
            to="/home"
            className="pill bg-brand/15 text-brand-100 ring-1 ring-brand/30 hover:bg-brand/25"
          >
            <Unicons.UilWallet size={16} />
            <span>💰 {formatToman(user?.balance)} تومان</span>
          </Link>

          {/* Top-right: profile */}
          <Link
            to="/profile"
            className="btn-ghost !px-3 !py-2 text-sm"
            title="پروفایل"
          >
            <Unicons.UilUser size={18} />
            <span className="hidden sm:inline">{user?.username || 'پروفایل'}</span>
          </Link>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 pb-28">{children}</main>

      {/* Bottom-left: Withdraw floating button */}
      <button
        onClick={() => setShowWithdraw(true)}
        disabled={Number(user?.balance || 0) < 50000}
        className="fixed bottom-5 left-5 z-40 btn-primary rounded-full !px-5 !py-4 shadow-glow"
        title={
          Number(user?.balance || 0) < 50000
            ? 'حداقل برداشت ۵۰٬۰۰۰ تومان است'
            : 'برداشت'
        }
      >
        <Unicons.UilArrowUp size={20} />
        <span>برداشت</span>
      </button>

      {showWithdraw && (
        <WithdrawModal
          onClose={() => setShowWithdraw(false)}
          onDone={() => {
            setShowWithdraw(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}
