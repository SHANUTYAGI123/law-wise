import React, { useState } from 'react';
import { useAuth } from '../App';
import { Eye, EyeOff, KeyRound, Mail, User as UserIcon, ShieldCheck } from 'lucide-react';

export default function LoginRegister() {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState('client'); // client, lawyer, admin
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Lawyer Fields
  const [practiceArea, setPracticeArea] = useState('General Practice');
  const [barNumber, setBarNumber] = useState('');
  const [experience, setExperience] = useState('');
  const [consultationFee, setConsultationFee] = useState('');

  // Admin Security Field
  const [adminSecretKey, setAdminSecretKey] = useState('');
  
  // Available Legal Practice Areas
  const specialties = [
    'General Practice',
    'Corporate & Commercial Law',
    'Criminal Defense',
    'Family & Matrimonial Law',
    'Intellectual Property',
    'Real Estate & Property Law',
    'Civil Litigation',
    'Labor & Employment',
    'Tax & Financial Law'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
        window.location.hash = '#/dashboard';
      } else {
        const userData = {
          name,
          email,
          password,
          role
        };

        if (role === 'lawyer') {
          userData.practiceArea = practiceArea;
          userData.barNumber = barNumber;
          userData.experience = experience;
          userData.consultationFee = consultationFee;
        }

        if (role === 'admin') {
          userData.adminSecretKey = adminSecretKey;
        }

        await register(userData);
        window.location.hash = '#/dashboard';
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-container animate-fade-in">
      {/* Illustration Column */}
      <div className="login-illustration-wrapper">
        <img 
          src="/login_hero.png" 
          alt="Secure Legal Consultation Portal Login" 
          className="login-illustration"
        />
      </div>

      {/* Form Card Column */}
      <div className="glass-panel" style={{ padding: '36px' }}>
        
        {/* Header Tabs (Login / Register) */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', marginBottom: '24px' }}>
          <button 
            type="button" 
            onClick={() => { setIsLogin(true); setError(''); }}
            style={{ 
              flex: 1, 
              padding: '12px', 
              background: 'none', 
              border: 'none', 
              color: isLogin ? 'var(--primary)' : 'var(--text-muted)', 
              fontFamily: 'inherit',
              fontWeight: 700, 
              cursor: 'pointer',
              borderBottom: isLogin ? '2px solid var(--primary)' : 'none'
            }}
          >
            Sign In
          </button>
          <button 
            type="button" 
            onClick={() => { setIsLogin(false); setError(''); }}
            style={{ 
              flex: 1, 
              padding: '12px', 
              background: 'none', 
              border: 'none', 
              color: !isLogin ? 'var(--primary)' : 'var(--text-muted)', 
              fontFamily: 'inherit',
              fontWeight: 700, 
              cursor: 'pointer',
              borderBottom: !isLogin ? '2px solid var(--primary)' : 'none'
            }}
          >
            Create Account
          </button>
        </div>

        <h2 style={{ fontSize: '1.75rem', marginBottom: '8px', textAlign: 'center' }}>
          {isLogin ? 'Welcome Back' : 'Join LawWise'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', textAlign: 'center', marginBottom: '24px' }}>
          {isLogin ? 'Access your legal consultation portal' : 'Register to consult top legal experts, manage practice, or supervise the platform'}
        </p>

        {error && (
          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', padding: '12px', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '20px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Role selector for registration */}
          {!isLogin && (
            <div className="form-group">
              <label className="form-label">Register As</label>
              <div style={{ display: 'flex', gap: '10px' }}>
                {['client', 'lawyer', 'admin'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`btn ${role === r ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1, padding: '8px 12px', textTransform: 'capitalize', fontSize: '0.85rem' }}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Full Name (Sign Up only) */}
          {!isLogin && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <div style={{ position: 'relative' }}>
                <UserIcon size={18} style={{ position: 'absolute', left: '14px', top: '14px', color: '#64748b' }} />
                <input 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  required 
                  className="form-input" 
                  placeholder="John Doe" 
                  style={{ width: '100%', paddingLeft: '44px' }}
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', left: '14px', top: '14px', color: '#64748b' }} />
              <input 
                type="email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                required 
                className="form-input" 
                placeholder="you@example.com" 
                style={{ width: '100%', paddingLeft: '44px' }}
              />
            </div>
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <KeyRound size={18} style={{ position: 'absolute', left: '14px', top: '14px', color: '#64748b' }} />
              <input 
                type={showPassword ? 'text' : 'password'} 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                required 
                className="form-input" 
                placeholder="••••••••" 
                style={{ width: '100%', paddingLeft: '44px', paddingRight: '44px' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{ position: 'absolute', right: '14px', top: '14px', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Lawyer specific fields */}
          {!isLogin && role === 'lawyer' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', borderLeft: '2px solid var(--primary)', paddingLeft: '16px', margin: '8px 0' }}>
              <h4 style={{ fontSize: '0.9rem', color: 'var(--text-main)', marginBottom: '-8px' }}>Bar Verification Details</h4>
              
              <div className="form-group">
                <label className="form-label">Practice Area</label>
                <select 
                  value={practiceArea} 
                  onChange={(e) => setPracticeArea(e.target.value)}
                  className="form-select"
                  style={{ width: '100%' }}
                >
                  {specialties.map(spec => (
                    <option key={spec} value={spec}>{spec}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">License Number</label>
                <input 
                  type="text" 
                  value={barNumber} 
                  onChange={(e) => setBarNumber(e.target.value)} 
                  required 
                  className="form-input" 
                  placeholder="BAR-12345" 
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Experience (Years)</label>
                  <input 
                    type="number" 
                    value={experience} 
                    onChange={(e) => setExperience(e.target.value)} 
                    required 
                    min="1"
                    className="form-input" 
                    placeholder="5" 
                    style={{ width: '100%' }}
                  />
                </div>

                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Fee (INR)</label>
                  <input 
                    type="number" 
                    value={consultationFee} 
                    onChange={(e) => setConsultationFee(e.target.value)} 
                    required 
                    min="100"
                    className="form-input" 
                    placeholder="500" 
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Admin Security Clearance */}
          {!isLogin && role === 'admin' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderLeft: '2px solid #b45309', padding: '16px', margin: '8px 0', background: 'rgba(180, 83, 9, 0.05)', borderRadius: '0 8px 8px 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={18} style={{ color: '#b45309' }} />
                <h4 style={{ fontSize: '0.9rem', color: 'var(--text-main)', margin: 0 }}>Administrator Security Clearance</h4>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                A valid platform security passcode is required to create an administrative account.
              </p>
              
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Admin Security Passcode</label>
                <div style={{ position: 'relative' }}>
                  <KeyRound size={18} style={{ position: 'absolute', left: '14px', top: '14px', color: '#b45309' }} />
                  <input 
                    type="password" 
                    value={adminSecretKey} 
                    onChange={(e) => setAdminSecretKey(e.target.value)} 
                    required 
                    className="form-input" 
                    placeholder="Enter platform admin passcode" 
                    style={{ width: '100%', paddingLeft: '44px' }}
                  />
                </div>
              </div>
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', padding: '12px', marginTop: '10px' }}
            disabled={loading}
          >
            {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.85rem', color: 'var(--text-dim)' }}>
          By continuing, you agree to LawWise's terms of service and privacy policies.
        </div>
      </div>
    </div>
  );
}
