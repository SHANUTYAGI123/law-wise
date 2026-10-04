import React, { createContext, useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import Home from './pages/Home';
import LoginRegister from './pages/LoginRegister';
import ClientDashboard from './pages/ClientDashboard';
import LawyerDashboard from './pages/LawyerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Navbar from './components/Navbar';

// ─── Authentication Context ────────────────────────────────────────────────────
export const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

// ─── API URL (stable, derived once from env at module level) ───────────────────
function buildApiUrl() {
  let url = import.meta.env.VITE_API_URL || 'http://localhost:5050';
  if (url.endsWith('/')) url = url.slice(0, -1);
  if (!url.endsWith('/api')) url = `${url}/api`;
  return url;
}
const API_URL = buildApiUrl();

// ─── Hash-based route parser helper ───────────────────────────────────────────
function parseHash(rawHash) {
  const hash = rawHash || '#/';
  const [path, query] = hash.split('?');
  const params = {};
  if (query) {
    new URLSearchParams(query).forEach((val, key) => { params[key] = val; });
  }
  return { path, params };
}

// ─── Main App Component ────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser]               = useState(null);
  const [token, setToken]             = useState(() => localStorage.getItem('token') || null);
  const [loading, setLoading]         = useState(true);
  const [currentHash, setCurrentHash] = useState(() => parseHash(window.location.hash).path);
  const [viewParams, setViewParams]   = useState({});

  // Prevent duplicate in-flight session-restore requests
  const restoringRef = useRef(false);

  // ── Hash Listener ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const handleHashChange = () => {
      const { path, params } = parseHash(window.location.hash);
      setCurrentHash(path);
      setViewParams(params);
    };
    window.addEventListener('hashchange', handleHashChange);
    handleHashChange(); // sync state on first paint
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // ── Session Restore ───────────────────────────────────────────────────────────
  // Depends ONLY on `token` — NOT on `user` — to prevent the infinite loop where
  // setting `user` would re-trigger this effect, fetch again, and repeat forever.
  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    // If user is already hydrated (e.g. right after login/register), skip the fetch
    if (user) {
      setLoading(false);
      return;
    }
    // Guard against duplicate concurrent fetches
    if (restoringRef.current) return;
    restoringRef.current = true;

    const restoreSession = async () => {
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          setUser(await res.json());
        } else {
          // Token expired or invalid — clear everything
          localStorage.removeItem('token');
          setToken(null);
          setUser(null);
        }
      } catch (err) {
        console.error('Failed to restore session:', err);
      } finally {
        setLoading(false);
        restoringRef.current = false;
      }
    };

    restoreSession();
  }, [token]); // ← intentionally omit `user` here

  // ── Route-guard redirects (must be side-effects, NOT inside render) ───────────
  useEffect(() => {
    if (loading) return;
    if (currentHash === '#/login' && user) {
      window.location.hash = '#/dashboard';
    } else if (currentHash === '#/dashboard' && !user) {
      window.location.hash = '#/login';
    }
  }, [currentHash, user, loading]);

  // ── Auth Operations (stable via useCallback) ──────────────────────────────────
  const login = useCallback(async (email, password) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Login failed');

    localStorage.setItem('token', data.token);
    setToken(data.token);

    // Fetch full profile immediately to prevent navigation race conditions
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${data.token}` }
      });
      setUser(meRes.ok ? await meRes.json() : data);
    } catch {
      setUser(data);
    }
    return data;
  }, []);

  const register = useCallback(async (userData) => {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Registration failed');

    localStorage.setItem('token', data.token);
    setToken(data.token);

    // Fetch full profile immediately
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${data.token}` }
      });
      setUser(meRes.ok ? await meRes.json() : data);
    } catch {
      setUser(data);
    }
    return data;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    window.location.hash = '#/';
  }, []);

  // ── View Renderer ─────────────────────────────────────────────────────────────
  const renderView = () => {
    if (loading) {
      return (
        <div className="session-loader">
          <div className="session-loader-spinner" />
          <p className="session-loader-text">Restoring secure session…</p>
        </div>
      );
    }

    switch (currentHash) {
      case '#/':
      case '#/home':
        return <Home API_URL={API_URL} />;

      case '#/login':
        if (user) return null; // redirect handled in useEffect above
        return <LoginRegister API_URL={API_URL} />;

      case '#/dashboard':
        if (!user) return null; // redirect handled in useEffect above
        if (user.role === 'client') return <ClientDashboard API_URL={API_URL} params={viewParams} />;
        if (user.role === 'lawyer') return <LawyerDashboard API_URL={API_URL} params={viewParams} />;
        if (user.role === 'admin')  return <AdminDashboard  API_URL={API_URL} params={viewParams} />;
        return <Home API_URL={API_URL} />;

      default:
        return <NotFound />;
    }
  };

  // ── Context value (memoized to prevent unnecessary consumer re-renders) ────────
  const contextValue = useMemo(
    () => ({ user, setUser, token, login, register, logout, API_URL }),
    [user, token, login, register, logout]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      <Navbar currentHash={currentHash} />
      <div className="app-container">
        {renderView()}
      </div>
    </AuthContext.Provider>
  );
}

// ─── 404 Not Found Component ───────────────────────────────────────────────────
function NotFound() {
  return (
    <div className="not-found-container animate-fade-in">
      <div className="not-found-code">404</div>
      <h2 className="not-found-title">Page Not Found</h2>
      <p className="not-found-desc">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <a href="#/" className="btn btn-primary" style={{ display: 'inline-flex', marginTop: '8px' }}>
        Back to Home
      </a>
    </div>
  );
}
