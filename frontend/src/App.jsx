import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './api.js';
import { captureTokenFromUrl, clearToken, getToken, getLoginError } from './auth.js';

import Landing from './components/Landing.jsx';
import CompleteProfile from './components/CompleteProfile.jsx';
import Layout from './components/Layout.jsx';
import Home from './components/Home.jsx';
import Profile from './components/Profile.jsx';
import Terms from './components/Terms.jsx';
import AdminLogin from './components/AdminLogin.jsx';
import AdminPanel from './components/AdminPanel.jsx';

// ---- User context ----------------------------------------------------------
const UserCtx = createContext(null);

export function useUser() {
  return useContext(UserCtx);
}

function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    const { ok, data } = await api.getUser();
    if (ok) {
      setUser(data);
      setLoading(false);
      return data;
    }
    setUser(null);
    setLoading(false);
    return null;
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    window.location.assign('/');
  }, []);

  return (
    <UserCtx.Provider value={{ user, loading, refresh, logout }}>{children}</UserCtx.Provider>
  );
}

// ---- Route guards ----------------------------------------------------------
function RequireAuth({ children }) {
  const { loading, user } = useUser();
  const loc = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse-slow text-brand">در حال بارگذاری…</div>
      </div>
    );
  }
  if (!getToken()) return <Navigate to="/" replace state={{ from: loc }} />;
  if (user && !user.username && loc.pathname !== '/complete-profile') {
    return <Navigate to="/complete-profile" replace />;
  }
  return children;
}

// ---- App -------------------------------------------------------------------
export default function App() {
  useEffect(() => {
    captureTokenFromUrl();
  }, []);

  const loginError = getLoginError();

  return (
    <UserProvider>
      <Routes>
        <Route path="/" element={<Landing initialError={loginError} />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/panel" element={<AdminPanel />} />

        <Route
          path="/complete-profile"
          element={
            <RequireAuth>
              <CompleteProfile />
            </RequireAuth>
          }
        />
        <Route
          path="/home"
          element={
            <RequireAuth>
              <Layout>
                <Home />
              </Layout>
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <Layout>
                <Profile />
              </Layout>
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </UserProvider>
  );
}
