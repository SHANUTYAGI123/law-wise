import React, { createContext, useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import Home from './pages/Home';
import LoginRegister from './pages/LoginRegister';
import ClientDashboard from './pages/ClientDashboard';
import LawyerDashboard from './pages/LawyerDashboard';
import LawyerHome from './pages/LawyerHome';
import AdminDashboard from './pages/AdminDashboard';
import { PrivacyPolicy, TermsAndConditions, RefundPolicy, ContactPage, FAQPage } from './pages/LegalPages';
import Navbar from './components/Navbar';
import { safeParseResponse } from './utils/curatedErrors';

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
  const [viewParams, setViewParams]   = useState(() => parseHash(window.location.hash).params);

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
        const { ok, data } = await safeParseResponse(res);
        if (ok) {
          setUser(data);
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
  const isDashboardRoute = currentHash === '#/dashboard' || currentHash.startsWith('#/dashboard/');
  useEffect(() => {
    if (loading) return;
    if (currentHash === '#/login' && user) {
      window.location.hash = '#/dashboard';
    } else if (isDashboardRoute && !user) {
      window.location.hash = '#/login';
    } else if (user?.role === 'admin' && ['#/','#/home','#/for-lawyers','#/lawyers','#/lawyer-home'].includes(currentHash)) {
      window.location.hash = '#/dashboard';
    }
  }, [currentHash, isDashboardRoute, user, loading]);

  // ── Auth Operations (stable via useCallback) ──────────────────────────────────
  const login = useCallback(async (email, password) => {
    let res;
    try {
      res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
    } catch {
      throw new Error('Unable to connect to the LawWise server. Please verify your backend server is running and check your connection.');
    }

    const { ok, data } = await safeParseResponse(res);
    if (!ok) throw new Error(data?.message || data?.error || 'Login failed');

    localStorage.setItem('token', data.token);
    setToken(data.token);

    // Fetch full profile immediately to prevent navigation race conditions
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${data.token}` }
      });
      const meParsed = await safeParseResponse(meRes);
      setUser(meParsed.ok ? meParsed.data : data);
    } catch {
      setUser(data);
    }
    return data;
  }, []);

  const register = useCallback(async (userData) => {
    let res;
    try {
      res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
    } catch {
      throw new Error('Unable to connect to the LawWise server. Please verify your backend server is running and check your connection.');
    }

    const { ok, data } = await safeParseResponse(res);
    if (!ok) throw new Error(data?.message || data?.error || 'Registration failed');

    localStorage.setItem('token', data.token);
    setToken(data.token);

    // Fetch full profile immediately
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${data.token}` }
      });
      const meParsed = await safeParseResponse(meRes);
      setUser(meParsed.ok ? meParsed.data : data);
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
        if (user?.role === 'admin') {
          return <AdminDashboard API_URL={API_URL} params={viewParams} />;
        }
        if (user?.role === 'lawyer') {
          return <LawyerHome API_URL={API_URL} />;
        }
        return <Home API_URL={API_URL} params={viewParams} />;

      case '#/for-lawyers':
      case '#/lawyers':
      case '#/lawyer-home':
        if (user?.role === 'admin') {
          return <AdminDashboard API_URL={API_URL} params={viewParams} />;
        }
        if (user?.role === 'client') {
          return <Home API_URL={API_URL} params={viewParams} />;
        }
        return <LawyerHome API_URL={API_URL} isPublicLanding={!user || user.role !== 'lawyer'} />;

      case '#/login':
        if (user) return null; // redirect handled in useEffect above
        return <LoginRegister API_URL={API_URL} />;

      case '#/privacy-policy':
        return <PrivacyPolicy />;

      case '#/terms':
        return <TermsAndConditions />;

      case '#/refund-policy':
        return <RefundPolicy />;

      case '#/contact':
        return <ContactPage />;

      case '#/faq':
        return <FAQPage />;

      default:
        if (currentHash === '#/dashboard' || currentHash.startsWith('#/dashboard/')) {
          if (!user) return null; // redirect handled in useEffect above
          const subRoute = currentHash.split('/')[2] || '';
          if (user.role === 'client') return <ClientDashboard API_URL={API_URL} params={viewParams} subRoute={subRoute} />;
          if (user.role === 'lawyer') return <LawyerDashboard API_URL={API_URL} params={viewParams} subRoute={subRoute} />;
          if (user.role === 'admin')  return <AdminDashboard  API_URL={API_URL} params={viewParams} subRoute={subRoute} />;
          return <Home API_URL={API_URL} params={viewParams} />;
        }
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
      <SiteFooter />
    </AuthContext.Provider>
  );
}

// ─── Site Footer ───────────────────────────────────────────────────────────────
function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        {/* Brand */}
        <div className="footer-brand">
          <div className="footer-logo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
            </svg>
            LawWise
          </div>
          <p className="footer-tagline">Digital legal consultations, simplified.</p>
          <p className="footer-disclaimer">
            LawWise is a technology platform. We are not a law firm and do not provide legal advice directly.
          </p>
        </div>

        {/* Links */}
        <div className="footer-links-group">
          <div className="footer-col">
            <div className="footer-col-title">Platform</div>
            <a href="#/" className="footer-link">Home</a>
            <a href="#/for-lawyers" className="footer-link">For Advocates</a>
            <a href="#/login" className="footer-link">Sign In</a>
            <a href="#/login" className="footer-link">Register</a>
            <a href="#/dashboard" className="footer-link">Dashboard</a>
          </div>
          <div className="footer-col">
            <div className="footer-col-title">Legal</div>
            <a href="#/privacy-policy" className="footer-link">Privacy Policy</a>
            <a href="#/terms" className="footer-link">Terms & Conditions</a>
            <a href="#/refund-policy" className="footer-link">Refund Policy</a>
          </div>
          <div className="footer-col">
            <div className="footer-col-title">Support</div>
            <a href="#/faq" className="footer-link">FAQ</a>
            <a href="#/contact" className="footer-link">Contact Us</a>
            <a href="mailto:support@lawwise.in" className="footer-link">support@lawwise.in</a>
            <a href="mailto:disputes@lawwise.in" className="footer-link">disputes@lawwise.in</a>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="footer-bottom">
        <span>© {year} LawWise Technologies Pvt. Ltd. All rights reserved.</span>
        <span className="footer-bottom-links">
          <a href="#/privacy-policy" className="footer-bottom-link">Privacy</a>
          <span>·</span>
          <a href="#/terms" className="footer-bottom-link">Terms</a>
          <span>·</span>
          <a href="#/refund-policy" className="footer-bottom-link">Refunds</a>
          <span>·</span>
          <a href="#/contact" className="footer-bottom-link">Contact</a>
        </span>
      </div>
    </footer>
  );
}


function NotFound() {
  const { user } = useAuth();

  return (
    <div className="nf-root">
      {/* Floating background orbs */}
      <div className="nf-orb nf-orb-1" />
      <div className="nf-orb nf-orb-2" />
      <div className="nf-orb nf-orb-3" />

      {/* Animated scales of justice */}
      <div className="nf-scales-wrap">
        <svg className="nf-scales" viewBox="0 0 120 110" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Central pillar */}
          <rect x="58.5" y="18" width="3" height="72" rx="1.5" fill="url(#pillar)" />
          {/* Top crossbar */}
          <rect x="20" y="16" width="80" height="4" rx="2" fill="url(#pillar)" />
          {/* Center orb */}
          <circle cx="60" cy="16" r="5" fill="url(#gold)" />
          {/* Left chain */}
          <line x1="30" y1="20" x2="26" y2="52" stroke="url(#chainL)" strokeWidth="1.5" strokeDasharray="3 2"/>
          {/* Right chain */}
          <line x1="90" y1="20" x2="94" y2="48" stroke="url(#chainR)" strokeWidth="1.5" strokeDasharray="3 2"/>
          {/* Left pan — tilted down */}
          <ellipse className="nf-pan-left" cx="22" cy="58" rx="14" ry="5" fill="url(#pan)" stroke="url(#gold)" strokeWidth="1"/>
          {/* Right pan — tilted up */}
          <ellipse className="nf-pan-right" cx="98" cy="52" rx="14" ry="5" fill="url(#pan)" stroke="url(#gold)" strokeWidth="1"/>
          {/* Base */}
          <rect x="45" y="88" width="30" height="5" rx="2.5" fill="url(#gold)" />
          <rect x="50" y="93" width="20" height="3" rx="1.5" fill="url(#gold)" opacity="0.6" />
          <defs>
            <linearGradient id="pillar" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
              <stop offset="0%" stopColor="#2563eb"/>
              <stop offset="100%" stopColor="#1e3a8a"/>
            </linearGradient>
            <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
              <stop offset="0%" stopColor="#f59e0b"/>
              <stop offset="100%" stopColor="#b45309"/>
            </linearGradient>
            <linearGradient id="pan" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
              <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.9"/>
              <stop offset="100%" stopColor="#bfdbfe" stopOpacity="0.7"/>
            </linearGradient>
            <linearGradient id="chainL" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
              <stop offset="0%" stopColor="#2563eb"/>
              <stop offset="100%" stopColor="#f59e0b"/>
            </linearGradient>
            <linearGradient id="chainR" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
              <stop offset="0%" stopColor="#2563eb"/>
              <stop offset="100%" stopColor="#f59e0b"/>
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* 404 number */}
      <div className="nf-code">404</div>

      {/* Message */}
      <h1 className="nf-title">Case Not Found</h1>
      <p className="nf-desc">
        The page you're looking for has been dismissed, relocated, or never existed.<br/>
        Let's get you back to court.
      </p>

      {/* Action links */}
      <div className="nf-actions">
        <a href="#/" className="nf-btn nf-btn-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          Back to Home
        </a>
        {user ? (
          <a href="#/dashboard" className="nf-btn nf-btn-secondary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            My Dashboard
          </a>
        ) : (
          <a href="#/login" className="nf-btn nf-btn-secondary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
            Sign In
          </a>
        )}
      </div>

      {/* Error code badge */}
      <div className="nf-badge">Error 404 · Page Not Found</div>
    </div>
  );
}

