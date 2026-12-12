import React from 'react';
import { useAuth } from '../App';
import { LogOut, LayoutDashboard, Scale, Eye, Briefcase } from 'lucide-react';

export default function Navbar({ currentHash }) {
  const { user, logout } = useAuth();
  const cleanHash = currentHash.split('?')[0];

  // Fix double Adv. prefix printing
  const getDisplayName = () => {
    if (!user) return '';
    if (user.role === 'lawyer') {
      const nameLower = user.name.toLowerCase();
      if (nameLower.startsWith('adv.') || nameLower.startsWith('adv ')) {
        return user.name;
      }
      return `Adv. ${user.name}`;
    }
    return user.name;
  };

  // Get name initials for avatar fallback
  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.split(' ').filter(p => p.trim() !== '');
    const cleanParts = parts.filter(p => !p.toLowerCase().startsWith('adv.')); // avoid Adv. in initials
    if (cleanParts.length === 0) return 'U';
    if (cleanParts.length === 1) return cleanParts[0][0].toUpperCase();
    return (cleanParts[0][0] + cleanParts[cleanParts.length - 1][0]).toUpperCase();
  };

  return (
    <nav className="navbar animate-fade-in">
      <a href={user?.role === 'admin' ? '#/dashboard' : '#/home'} className="nav-logo">
        <Scale size={22} style={{ color: 'var(--primary)' }} />
        <span>LawWise</span>
      </a>

      <div className="nav-links">
        {/* Navigation items strictly separated by persona */}
        {user?.role === 'admin' ? (
          <a href="#/dashboard" className={`nav-link ${cleanHash === '#/dashboard' || cleanHash.startsWith('#/dashboard/') || cleanHash === '#/' || cleanHash === '#/home' ? 'active' : ''}`}>
            <LayoutDashboard size={16} />
            <span>Admin Portal</span>
          </a>
        ) : user?.role === 'lawyer' ? (
          <>
            <a href="#/home" className={`nav-link ${(cleanHash === '#/' || cleanHash === '#/home') ? 'active' : ''}`}>
              Practice Home
            </a>
            <a href="#/dashboard" className={`nav-link ${cleanHash === '#/dashboard' || cleanHash.startsWith('#/dashboard/') ? 'active' : ''}`}>
              <LayoutDashboard size={16} />
              <span>Dashboard</span>
            </a>
          </>
        ) : user?.role === 'client' ? (
          <>
            <a href="#/home" className={`nav-link ${(cleanHash === '#/' || cleanHash === '#/home') ? 'active' : ''}`}>
              Find a Lawyer
            </a>
            <a href="#/dashboard" className={`nav-link ${cleanHash === '#/dashboard' || cleanHash.startsWith('#/dashboard/') ? 'active' : ''}`}>
              <LayoutDashboard size={16} />
              <span>My Consultations</span>
            </a>
          </>
        ) : (
          <>
            <a href="#/home" className={`nav-link ${(cleanHash === '#/' || cleanHash === '#/home') ? 'active' : ''}`}>
              Find a Lawyer
            </a>
            <a href="#/for-lawyers" className={`nav-link ${cleanHash === '#/for-lawyers' ? 'active' : ''}`}>
              <Briefcase size={15} />
              <span>For Advocates</span>
            </a>
          </>
        )}
        
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginLeft: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-main)', fontWeight: 600 }}>
              {user.profilePic ? (
                <img src={user.profilePic} alt={user.name} className="user-avatar-nav" />
              ) : (
                <div className="user-avatar-initials">{getInitials(user.name)}</div>
              )}
              <span className="user-name-span">{getDisplayName()}</span>
            </div>
            
            <button onClick={logout} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              <LogOut size={14} />
              <span className="btn-text">Sign Out</span>
            </button>
          </div>
        ) : (
          <a href="#/login" className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.9rem' }}>
            Get Started
          </a>
        )}
      </div>
    </nav>
  );
}
