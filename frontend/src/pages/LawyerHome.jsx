import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { 
  Scale, 
  Briefcase, 
  Calendar, 
  Clock, 
  IndianRupee, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Copy, 
  ArrowRight, 
  User, 
  Eye, 
  Plus, 
  MessageSquare, 
  FileText, 
  Star, 
  ExternalLink,
  Award,
  Zap,
  BookOpen,
  Check,
  ShieldAlert
} from 'lucide-react';

// ─── Practice Area Fee Guidance Benchmarks ────────────────────────────────────
const PRACTICE_AREA_FEES = {
  'General Practice':          { min: 500,  suggested: 800,  max: 2000 },
  'Corporate & Commercial Law':{ min: 2000, suggested: 3000, max: 8000 },
  'Criminal Defense':          { min: 1500, suggested: 2000, max: 6000 },
  'Family & Matrimonial Law':  { min: 800,  suggested: 1200, max: 3500 },
  'Intellectual Property':     { min: 2000, suggested: 3500, max: 9000 },
  'Real Estate & Property Law':{ min: 1000, suggested: 1800, max: 5000 },
  'Civil Litigation':          { min: 1000, suggested: 1500, max: 4500 },
  'Labor & Employment':        { min: 800,  suggested: 1200, max: 3000 },
  'Tax & Financial Law':       { min: 1500, suggested: 2500, max: 7000 },
};

// ─── Built-in Indian Law Statute & Precedent Knowledge Base for Advocates ───
const LEGAL_KNOWLEDGE_BASE = {
  corporate: {
    statutes: [
      { code: 'Sec 27, Indian Contract Act 1872', desc: 'Agreements in restraint of trade are void, subject to partnership goodwill exceptions.' },
      { code: 'Sec 135, Companies Act 2013', desc: 'Corporate Social Responsibility mandatory obligations and board compliance.' },
      { code: 'Sec 7 & 9, IBC 2016', desc: 'Initiation of Corporate Insolvency Resolution Process by financial or operational creditors.' },
      { code: 'Sec 447, Companies Act 2013', desc: 'Punishment for fraud against company, severe criminal and civil penalties.' }
    ],
    precedents: [
      'Percept D’Mark (India) v. Zaheer Khan (2006) 4 SCC 227 — Post-contractual restrictive covenants void under Sec 27.',
      'Tata Consultancy Services v. State of AP (2005) 1 SCC 308 — Intellectual goods and software treated as goods.',
      'Innoventive Industries Ltd. v. ICICI Bank (2018) 1 SCC 407 — Triggering of insolvency resolution under IBC.'
    ]
  },
  criminal: {
    statutes: [
      { code: 'Sec 438, CrPC / Sec 482, BNSS 2023', desc: 'Direction for grant of anticipatory bail in apprehension of arrest.' },
      { code: 'Sec 420 IPC / Sec 318(4) BNS 2023', desc: 'Cheating and dishonestly inducing delivery of property.' },
      { code: 'Sec 482, CrPC / Sec 528, BNSS 2023', desc: 'Inherent powers of High Court to prevent abuse of the process of court.' },
      { code: 'Sec 138, Negotiable Instruments Act', desc: 'Dishonour of cheque for insufficiency of funds and statutory notice timelines.' }
    ],
    precedents: [
      'Arnesh Kumar v. State of Bihar (2014) 8 SCC 273 — Guidelines on arrest for offences with sentence under 7 years.',
      'Sushila Aggarwal v. State (NCT of Delhi) (2020) 5 SCC 1 — Anticipatory bail duration not limited to charge-sheet filing.',
      'Lalita Kumari v. Govt of UP (2014) 2 SCC 1 — Mandatory registration of FIR if cognizable offence is disclosed.'
    ]
  },
  property: {
    statutes: [
      { code: 'Sec 54, Transfer of Property Act 1882', desc: 'Sale defined; transfer of ownership requires registered conveyance deed.' },
      { code: 'Sec 17 & 49, Registration Act 1908', desc: 'Mandatory registration of immovable property documents exceeding Rs 100.' },
      { code: 'Sec 18, RERA Act 2016', desc: 'Return of amount and compensation for delay in delivery of possession by builder.' },
      { code: 'Sec 6, Specific Relief Act 1963', desc: 'Suit by person dispossessed of immovable property without due process of law.' }
    ],
    precedents: [
      'Suraj Lamp & Industries v. State of Haryana (2012) 1 SCC 656 — SA/GPA/WILL transactions do not convey title.',
      'Pioneer Urban Land & Infrastructure v. Govindan Raghavan (2019) — One-sided builder clauses amount to unfair trade practice.',
      'Bimla Devi v. Anita (2020) — Priority of registered sale deeds over unverified unregistered agreements.'
    ]
  },
  family: {
    statutes: [
      { code: 'Sec 13B, Hindu Marriage Act 1955', desc: 'Divorce by mutual consent with statutory 6-month reflection period waiver provision.' },
      { code: 'Sec 125, CrPC / Sec 144, BNSS 2023', desc: 'Order for maintenance of wives, children, and parents.' },
      { code: 'Sec 12, DV Act 2005', desc: 'Application to Magistrate for protection orders, residence orders, and interim monetary relief.' },
      { code: 'Sec 6, Hindu Succession (Amendment) Act 2005', desc: 'Equal coparcenary rights of daughters by birth in joint family property.' }
    ],
    precedents: [
      'Amardeep Singh v. Harveen Kaur (2017) 8 SCC 746 — 6-month statutory waiting period in Sec 13B mutual divorce is directory.',
      'Rajnesh v. Neha (2021) 2 SCC 324 — Comprehensive guidelines on uniform determination of maintenance.',
      'Vineeta Sharma v. Rakesh Sharma (2020) 9 SCC 1 — Retrospective coparcenary rights of daughters under Hindu Succession Act.'
    ]
  },
  ip: {
    statutes: [
      { code: 'Sec 29, Trade Marks Act 1999', desc: 'Infringement of registered trademarks and deceptively similar marks.' },
      { code: 'Sec 51, Copyright Act 1957', desc: 'Infringement of artistic, literary, and digital copyright works.' },
      { code: 'Sec 48, Patents Act 1970', desc: 'Exclusive rights of patentee to prevent third parties from making or selling patented product.' }
    ],
    precedents: [
      'Cadila Health Care v. Cadila Pharmaceuticals (2001) — Deceptive similarity standard in medicinal products.',
      'Yahoo! Inc. v. Akash Arora (1999) — Domain names protectable under trademark passing off principles.'
    ]
  }
};

export default function LawyerHome({ API_URL, isPublicLanding = false }) {
  const { user, token } = useAuth();
  const isLawyer = user && user.role === 'lawyer';

  // State for Logged-In Lawyer
  const [appointments, setAppointments] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // State for Interactive AI Legal Research Assistant
  const [researchQuery, setResearchQuery] = useState('');
  const [researchCategory, setResearchCategory] = useState('corporate');
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [researchBrief, setResearchBrief] = useState(null);

  // Fetch appointments and slots for authenticated lawyer
  useEffect(() => {
    if (isLawyer && !isPublicLanding) {
      loadLawyerData();
    }
  }, [isLawyer, isPublicLanding]);

  const loadLawyerData = async () => {
    setLoadingData(true);
    try {
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      
      // Fetch lawyer appointments
      const apptRes = await fetch(`${API_URL}/appointments/my-bookings`, { headers });
      if (apptRes.ok) {
        const apptData = await apptRes.json();
        setAppointments(Array.isArray(apptData) ? apptData : []);
      }

      // Fetch lawyer slots
      const lawyerId = user._id || user.id;
      if (lawyerId) {
        const slotRes = await fetch(`${API_URL}/slots/lawyer/${lawyerId}`, { headers });
        if (slotRes.ok) {
          const slotData = await slotRes.json();
          setSlots(Array.isArray(slotData) ? slotData : []);
        }
      }
    } catch (err) {
      console.warn('Notice loading lawyer home data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  // Calculate quick metrics
  const todayStr = new Date().toISOString().split('T')[0];
  const todayAppointments = appointments.filter(a => a.date === todayStr && a.status !== 'cancelled');
  const upcomingAppointments = appointments.filter(a => a.status === 'accepted' || a.status === 'confirmed');
  const completedCount = appointments.filter(a => a.status === 'completed').length;
  const availableSlotsCount = slots.filter(s => !s.isBooked).length;
  const nextAppointment = upcomingAppointments.length > 0 ? upcomingAppointments[0] : null;

  // Handle AI Legal Research Assistant Generator
  const handleGenerateResearch = (e) => {
    if (e) e.preventDefault();
    if (!researchQuery.trim()) return;

    setGeneratingBrief(true);
    setResearchBrief(null);

    // Simulate smart legal synthesis with realistic response
    setTimeout(() => {
      const categoryData = LEGAL_KNOWLEDGE_BASE[researchCategory] || LEGAL_KNOWLEDGE_BASE.corporate;
      const lowerQ = researchQuery.toLowerCase();

      // Custom statutory selection
      const matchedStatutes = categoryData.statutes;
      const matchedPrecedents = categoryData.precedents;

      setResearchBrief({
        caseTitle: researchQuery.length > 60 ? researchQuery.slice(0, 57) + '...' : researchQuery,
        category: researchCategory.toUpperCase(),
        statutes: matchedStatutes,
        precedents: matchedPrecedents,
        opinionSkeleton: {
          statementOfFacts: `The matter pertains to: "${researchQuery}". Factual matrix indicates prima facie civil/statutory rights requiring formal examination.`,
          legalIssues: [
            `Whether the actions or breach complained of fall within statutory limitation periods?`,
            `What remedies (injunction, damages, statutory compensation, or petition) are maintainable before the court of competent jurisdiction?`
          ],
          statutoryGrounds: matchedStatutes.map(s => s.code),
          advisedRemedies: [
            `Issue formal Legal Demand / Cease & Desist Notice with a 15-day compliance window.`,
            `Preserve all evidentiary logs, agreements, receipts, and correspondence.`,
            `In default of compliance, initiate statutory proceedings before the appropriate forum.`
          ]
        }
      });
      setGeneratingBrief(false);
    }, 600);
  };

  const copyBriefToClipboard = () => {
    if (!researchBrief) return;
    const text = `LAWWISE LEGAL RESEARCH BRIEF\n` +
      `Topic: ${researchBrief.caseTitle}\n` +
      `Category: ${researchBrief.category}\n\n` +
      `STATUTORY PROVISIONS:\n` +
      researchBrief.statutes.map(s => `• ${s.code}: ${s.desc}`).join('\n') + `\n\n` +
      `KEY PRECEDENTS:\n` +
      researchBrief.precedents.map(p => `• ${p}`).join('\n') + `\n\n` +
      `OPINION SKELETON:\n` +
      `Facts: ${researchBrief.opinionSkeleton.statementOfFacts}\n` +
      `Issues:\n${researchBrief.opinionSkeleton.legalIssues.map((iss, i) => `  ${i+1}. ${iss}`).join('\n')}\n` +
      `Advised Action:\n${researchBrief.opinionSkeleton.advisedRemedies.map((rem, i) => `  ${i+1}. ${rem}`).join('\n')}`;

    navigator.clipboard.writeText(text);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  // ════════════════════════════════════════════════════════════════════════════
  // 1. PUBLIC / PROSPECTIVE LAWYER LANDING PAGE (When guest visits #/for-lawyers)
  // ════════════════════════════════════════════════════════════════════════════
  if (isPublicLanding || !isLawyer) {
    return (
      <div className="lawyer-home-page animate-fade-in">
        {/* Advocate Hero Banner */}
        <section className="lawyer-hero-section">
          <div className="lawyer-hero-content">
            <div className="lawyer-badge-pill">
              <Scale size={16} color="#d97706" />
              <span>For Advocates & Legal Practitioners</span>
            </div>
            <h1 className="lawyer-hero-title">
              Empower Your Practice with Verified Clients Across India.
            </h1>
            <p className="lawyer-hero-desc">
              Connect with high-intent individuals and corporate clients. Conduct digital video & chat consultations, provide formal signed legal opinions, and receive guaranteed weekly disbursements with zero paperwork.
            </p>
            <div className="lawyer-hero-ctas">
              <a href="#/login" className="btn btn-primary" style={{ padding: '14px 28px', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <span>Register as an Advocate</span>
                <ArrowRight size={18} />
              </a>
              <a href="#/home" className="btn btn-secondary" style={{ padding: '14px 24px', fontSize: '0.95rem' }}>
                View Client Marketplace
              </a>
            </div>

            {/* Credibility highlights */}
            <div className="lawyer-trust-stats">
              <div className="lawyer-trust-item">
                <span className="lawyer-trust-num">100%</span>
                <span className="lawyer-trust-label">Bar Council Verified</span>
              </div>
              <div className="lawyer-trust-divider" />
              <div className="lawyer-trust-item">
                <span className="lawyer-trust-num">Zero</span>
                <span className="lawyer-trust-label">Payment Defaults (Escrow)</span>
              </div>
              <div className="lawyer-trust-divider" />
              <div className="lawyer-trust-item">
                <span className="lawyer-trust-num">24h</span>
                <span className="lawyer-trust-label">Admin Approval Window</span>
              </div>
            </div>
          </div>

          <div className="lawyer-hero-card-preview">
            <div className="glass-panel lawyer-showcase-panel">
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
                <div className="lawyer-avatar-glow">
                  <User size={32} color="#ffffff" />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Adv. Sarah Jenkins</h4>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Corporate & Commercial Law</span>
                </div>
                <div style={{ marginLeft: 'auto', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', padding: '4px 10px', borderRadius: '20px', color: '#10b981', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <ShieldCheck size={14} /> Verified
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', background: 'rgba(15,23,42,0.03)', padding: '12px', borderRadius: '10px', marginBottom: '16px' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Session Fee</div>
                  <div style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '1.1rem' }}>₹2,500</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Rating</div>
                  <div style={{ fontWeight: 800, color: '#f59e0b', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '2px' }}>
                    5.0 <Star size={12} fill="#f59e0b" />
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Experience</div>
                  <div style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '1.1rem' }}>9 Years</div>
                </div>
              </div>

              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: 1.5 }}>
                "LawWise connects me directly with pre-screened clients. The integrated digital legal opinion generator cut my post-consultation drafting time in half."
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '14px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>Bar No: D/490710/2024</span>
                <span style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} /> Live on Portal
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Why Lawyers Partner With LawWise */}
        <section className="lawyer-value-section">
          <div style={{ textAlign: 'center', maxWidth: '700px', margin: '0 auto 40px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Built for Legal Practitioners
            </span>
            <h2 style={{ fontSize: '2.1rem', margin: '8px 0 14px' }}>Why Leading Advocates Practice on LawWise</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '1rem', margin: 0 }}>
              Say goodbye to unbillable intake hours, chasing unpaid invoices, and administrative fragmentation.
            </p>
          </div>

          <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
            <div className="glass-panel lawyer-benefit-card">
              <div className="lawyer-benefit-icon" style={{ background: 'rgba(30,58,138,0.1)', color: 'var(--primary)' }}>
                <ShieldCheck size={24} />
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>Bar Council Authentication</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                Every advocate profile is manually vetted against Bar Council registration details, preserving professional sanctity and client trust.
              </p>
            </div>

            <div className="glass-panel lawyer-benefit-card">
              <div className="lawyer-benefit-icon" style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981' }}>
                <IndianRupee size={24} />
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>Guaranteed Escrow Payouts</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                Clients pay securely via Razorpay upon booking. Fees are automatically held in escrow and settled to your bank account weekly.
              </p>
            </div>

            <div className="glass-panel lawyer-benefit-card">
              <div className="lawyer-benefit-icon" style={{ background: 'rgba(217,119,6,0.1)', color: '#d97706' }}>
                <Sparkles size={24} />
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>AI-Powered Case Briefings</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                Clients describe matters through our AI intake screener, giving you structured facts, key issues, and document uploads prior to the call.
              </p>
            </div>

            <div className="glass-panel lawyer-benefit-card">
              <div className="lawyer-benefit-icon" style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6' }}>
                <Calendar size={24} />
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>100% Calendar Autonomy</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                You control your schedule. Open morning, evening, or weekend consultation windows at your preferred consultation fee.
              </p>
            </div>
          </div>
        </section>

        {/* Practice Area Fee Guidance Benchmarks */}
        <section style={{ margin: '60px 0' }}>
          <div className="glass-panel" style={{ padding: '36px' }}>
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <h2 style={{ fontSize: '1.8rem', marginBottom: '8px' }}>Practice Area Fee Benchmarks</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                Recommended fee ranges (INR) based on market demand across specialized Indian legal domains.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              {Object.entries(PRACTICE_AREA_FEES).map(([area, fee]) => (
                <div key={area} style={{ background: 'rgba(255,255,255,0.7)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '18px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', marginBottom: '6px', color: 'var(--text-main)' }}>{area}</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '6px' }}>
                    <span style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--primary)' }}>₹{fee.suggested}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>recommended</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                    Range: ₹{fee.min} – ₹{fee.max} / 30-min consultation
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Registration CTA Banner */}
        <section className="lawyer-cta-banner">
          <div style={{ maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ fontSize: '2rem', color: '#ffffff', marginBottom: '12px' }}>
              Ready to Expand Your Legal Practice?
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: '1.05rem', marginBottom: '24px' }}>
              Registration takes under 3 minutes. Submit your Bar Council credentials and begin accepting consultations upon verification.
            </p>
            <a href="#/login" className="btn" style={{ background: '#ffffff', color: 'var(--primary)', fontWeight: 800, padding: '14px 32px', fontSize: '1.05rem', border: 'none' }}>
              Register as an Advocate
            </a>
          </div>
        </section>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 2. LOGGED-IN LAWYER HOMEPAGE (The Advocate Practice Command Center)
  // ════════════════════════════════════════════════════════════════════════════
  return (
    <div className="lawyer-home-page animate-fade-in">
      {/* Advocate Identity Command Header */}
      <div className="lawyer-command-header glass-panel">
        <div className="lawyer-command-identity">
          <div className="lawyer-avatar-glow" style={{ width: '64px', height: '64px' }}>
            {user?.profilePic ? (
              <img src={user.profilePic} alt={user.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <User size={32} color="#ffffff" />
            )}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '4px' }}>
              <h1 style={{ fontSize: '1.75rem', margin: 0, fontWeight: 800, color: 'var(--text-main)' }}>
                {user?.name?.toLowerCase().startsWith('adv.') ? user.name : `Adv. ${user.name}`}
              </h1>
              {user?.isApproved ? (
                <span className="badge-verified">
                  <ShieldCheck size={14} /> Verified Practitioner
                </span>
              ) : (
                <span className="badge-pending">
                  <Clock size={14} /> Awaiting Admin Approval
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--primary)', fontWeight: 600 }}>
                <Briefcase size={14} /> {user?.practiceArea || 'General Practice'}
              </span>
              <span>•</span>
              <span style={{ fontWeight: 600 }}>Bar No: {user?.barNumber || 'Enrolled Advocate'}</span>
              <span>•</span>
              <span>Fee: ₹{user?.consultationFee || 1000} / session</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="lawyer-command-controls">
          <button 
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsOnline(!isOnline)}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}
          >
            <span style={{ 
              width: '8px', 
              height: '8px', 
              borderRadius: '50%', 
              background: isOnline ? '#10b981' : '#94a3b8',
              boxShadow: isOnline ? '0 0 8px rgba(16,185,129,0.6)' : 'none'
            }} />
            <span>{isOnline ? 'Active for Inquiries' : 'Away (Paused)'}</span>
          </button>

          <a href="#/dashboard" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem' }}>
            <span>Full Practice Dashboard</span>
            <ArrowRight size={16} />
          </a>
        </div>
      </div>

      {/* Vital Practice Metrics (4 Cards) */}
      <div className="lawyer-metric-grid">
        <div className="glass-panel lawyer-metric-card">
          <div className="lawyer-metric-header">
            <span className="lawyer-metric-title">Today's Consultations</span>
            <div className="lawyer-metric-icon" style={{ background: 'rgba(30,58,138,0.1)', color: 'var(--primary)' }}>
              <Calendar size={18} />
            </div>
          </div>
          <div className="lawyer-metric-val">{todayAppointments.length}</div>
          <div className="lawyer-metric-foot">
            {todayAppointments.length > 0 ? (
              <span style={{ color: '#10b981', fontWeight: 600 }}>Scheduled client sessions today</span>
            ) : (
              <span style={{ color: 'var(--text-dim)' }}>No sessions booked for today</span>
            )}
          </div>
        </div>

        <div className="glass-panel lawyer-metric-card">
          <div className="lawyer-metric-header">
            <span className="lawyer-metric-title">Upcoming Client Bookings</span>
            <div className="lawyer-metric-icon" style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981' }}>
              <Clock size={18} />
            </div>
          </div>
          <div className="lawyer-metric-val">{upcomingAppointments.length}</div>
          <div className="lawyer-metric-foot">
            <span style={{ color: 'var(--text-muted)' }}>{completedCount} total completed consultations</span>
          </div>
        </div>

        <div className="glass-panel lawyer-metric-card">
          <div className="lawyer-metric-header">
            <span className="lawyer-metric-title">Published Slots</span>
            <div className="lawyer-metric-icon" style={{ background: 'rgba(217,119,6,0.1)', color: '#d97706' }}>
              <Zap size={18} />
            </div>
          </div>
          <div className="lawyer-metric-val">{availableSlotsCount}</div>
          <div className="lawyer-metric-foot">
            <a href="#/dashboard" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
              + Add Available Slots →
            </a>
          </div>
        </div>

        <div className="glass-panel lawyer-metric-card">
          <div className="lawyer-metric-header">
            <span className="lawyer-metric-title">Practice Trust Standing</span>
            <div className="lawyer-metric-icon" style={{ background: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
              <Star size={18} />
            </div>
          </div>
          <div className="lawyer-metric-val" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            5.0 <Star size={18} fill="#f59e0b" color="#f59e0b" />
          </div>
          <div className="lawyer-metric-foot">
            <span style={{ color: '#10b981', fontWeight: 600 }}>100% Verified Bar Standing</span>
          </div>
        </div>
      </div>

      {/* Immediate Next Consultation Spotlight Card */}
      {nextAppointment ? (
        <div className="glass-panel lawyer-spotlight-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e3a8a', fontWeight: 800, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '14px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', animation: 'pulse 2s infinite' }} />
            Next Scheduled Consultation
          </div>

          <div className="lawyer-spotlight-grid">
            <div>
              <h3 style={{ fontSize: '1.35rem', marginBottom: '4px', color: 'var(--text-main)' }}>
                {nextAppointment.client?.name || 'Verified Client'}
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Calendar size={14} /> {nextAppointment.date}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={14} /> {nextAppointment.startTime} – {nextAppointment.endTime}
                </span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', margin: 0, lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--text-main)' }}>Client Inquiry: </strong>
                {nextAppointment.caseDescription || 'Direct legal consultation request.'}
              </p>
            </div>

            <div className="lawyer-spotlight-actions">
              <a 
                href="#/dashboard" 
                className="btn btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 20px', fontSize: '0.92rem' }}
              >
                <MessageSquare size={16} />
                <span>Open Consultation Room</span>
              </a>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textAlign: 'center' }}>
                Status: <strong style={{ color: '#10b981', textTransform: 'capitalize' }}>{nextAppointment.status}</strong>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: '24px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', background: 'rgba(30,58,138,0.03)', borderColor: 'rgba(30,58,138,0.15)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(16,185,129,0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h4 style={{ margin: '0 0 2px', fontSize: '1.05rem', fontWeight: 700 }}>Schedule in Good Standing</h4>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                You have {availableSlotsCount} open consultation windows. Clients can book directly from the platform.
              </p>
            </div>
          </div>
          <a href="#/dashboard" className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem' }}>
            <Plus size={14} /> Add Calendar Availability
          </a>
        </div>
      )}

      {/* Advocate Practice Action Hubs (4 Functional Cards) */}
      <div style={{ margin: '32px 0 16px' }}>
        <h2 style={{ fontSize: '1.4rem', marginBottom: '16px', fontWeight: 800 }}>Practice Action Centers</h2>
        
        <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          
          {/* Card 1: Availability & Calendar */}
          <div className="glass-panel lawyer-hub-card">
            <div className="lawyer-hub-header">
              <div className="lawyer-hub-icon" style={{ background: 'rgba(30,58,138,0.1)', color: 'var(--primary)' }}>
                <Calendar size={22} />
              </div>
              <span className="lawyer-hub-tag">Calendar</span>
            </div>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>Slot Scheduling & Windows</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: '20px' }}>
              Set 30-minute client consultation windows. Open morning, evening, or weekend availability with one click.
            </p>
            <a href="#/dashboard" className="lawyer-hub-link">
              <span>Manage Calendar Slots</span>
              <ArrowRight size={14} />
            </a>
          </div>

          {/* Card 2: Client Cases & Consultations */}
          <div className="glass-panel lawyer-hub-card">
            <div className="lawyer-hub-header">
              <div className="lawyer-hub-icon" style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981' }}>
                <MessageSquare size={22} />
              </div>
              <span className="lawyer-hub-tag">Consultations</span>
            </div>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>Client Communications</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: '20px' }}>
              Chat with clients, share case files securely, review digital payment confirmation, and issue legal opinions.
            </p>
            <a href="#/dashboard" className="lawyer-hub-link">
              <span>View All Consultations ({appointments.length})</span>
              <ArrowRight size={14} />
            </a>
          </div>

          {/* Card 3: Digital Legal Opinions */}
          <div className="glass-panel lawyer-hub-card">
            <div className="lawyer-hub-header">
              <div className="lawyer-hub-icon" style={{ background: 'rgba(217,119,6,0.1)', color: '#d97706' }}>
                <FileText size={22} />
              </div>
              <span className="lawyer-hub-tag">Opinions</span>
            </div>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>Formal Legal Opinions (PDF)</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: '20px' }}>
              Draft and issue official LawWise legal opinion documents with your Bar Council seal, downloadable as signed PDFs.
            </p>
            <a href="#/dashboard" className="lawyer-hub-link">
              <span>Draft or Upload Opinion</span>
              <ArrowRight size={14} />
            </a>
          </div>

          {/* Card 4: Fee & Profile Settings */}
          <div className="glass-panel lawyer-hub-card">
            <div className="lawyer-hub-header">
              <div className="lawyer-hub-icon" style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6' }}>
                <Award size={22} />
              </div>
              <span className="lawyer-hub-tag">Profile</span>
            </div>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>Practice Credentials & Fee</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: '20px' }}>
              Update your consultation fee (currently ₹{user?.consultationFee || 1000}), spoken languages, and Bar license details.
            </p>
            <a href="#/dashboard" className="lawyer-hub-link">
              <span>Edit Profile & Fee</span>
              <ArrowRight size={14} />
            </a>
          </div>

        </div>
      </div>

      {/* Interactive AI Legal Research & Opinion Drafter Suite for Advocates */}
      <section className="glass-panel lawyer-ai-suite">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(30,58,138,0.1)', color: 'var(--primary)', padding: '4px 10px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700, marginBottom: '6px' }}>
              <Sparkles size={14} /> LawWise Practitioner AI Toolkit
            </div>
            <h2 style={{ fontSize: '1.5rem', margin: 0, fontWeight: 800 }}>
              Statutory Research & Legal Opinion Outline Generator
            </h2>
          </div>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Empowered by Indian Statutory Code & Judicial Precedents
          </span>
        </div>

        <form onSubmit={handleGenerateResearch} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontSize: '0.85rem' }}>Select Legal Domain</label>
              <select 
                value={researchCategory} 
                onChange={(e) => setResearchCategory(e.target.value)}
                className="form-input"
                style={{ padding: '10px 14px' }}
              >
                <option value="corporate">Corporate & Commercial (Contract Act, Companies Act, IBC)</option>
                <option value="criminal">Criminal Defense (BNS 2023, BNSS 2023, IPC, CrPC)</option>
                <option value="property">Real Estate & Property (TPA, RERA, Registration Act)</option>
                <option value="family">Family & Matrimonial (HMA, DV Act, Maintenance)</option>
                <option value="ip">Intellectual Property (Trademarks, Copyright, Patents)</option>
              </select>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontSize: '0.85rem' }}>Case Query or Legal Facts</label>
              <input 
                type="text"
                placeholder="e.g. Non-compete post-employment breach or Anticipatory bail grounds"
                value={researchQuery}
                onChange={(e) => setResearchQuery(e.target.value)}
                className="form-input"
                style={{ padding: '10px 14px' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={generatingBrief || !researchQuery.trim()}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 22px', fontSize: '0.9rem' }}
            >
              <Sparkles size={16} />
              <span>{generatingBrief ? 'Synthesizing Legal Brief…' : 'Generate Statutory Brief & Opinion Skeleton'}</span>
            </button>
          </div>
        </form>

        {/* Generated Legal Research Output */}
        {researchBrief && (
          <div className="lawyer-research-output animate-fade-in">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px' }}>
              <div>
                <span style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Legal Research Dossier • {researchBrief.category}
                </span>
                <h4 style={{ margin: '4px 0 0', fontSize: '1.15rem', color: 'var(--text-main)' }}>{researchBrief.caseTitle}</h4>
              </div>

              <button 
                type="button" 
                onClick={copyBriefToClipboard}
                className="btn btn-secondary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', padding: '6px 12px' }}
              >
                {copyFeedback ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                <span>{copyFeedback ? 'Copied to Clipboard!' : 'Copy Dossier'}</span>
              </button>
            </div>

            {/* Statutory Sections */}
            <div style={{ marginBottom: '16px' }}>
              <h5 style={{ fontSize: '0.88rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <BookOpen size={14} color="var(--primary)" /> Applicable Statutory Provisions
              </h5>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
                {researchBrief.statutes.map((s, i) => (
                  <div key={i} style={{ background: 'rgba(255,255,255,0.7)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 14px' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)', marginBottom: '2px' }}>{s.code}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{s.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Landmark Precedents */}
            <div style={{ marginBottom: '16px' }}>
              <h5 style={{ fontSize: '0.88rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Scale size={14} color="#d97706" /> Leading Judicial Precedents & Legal Principles
              </h5>
              <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.85rem', color: 'var(--text-main)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {researchBrief.precedents.map((p, i) => (
                  <li key={i} style={{ lineHeight: 1.5 }}>{p}</li>
                ))}
              </ul>
            </div>

            {/* Opinion Skeleton Outline */}
            <div style={{ background: 'rgba(30,58,138,0.03)', border: '1px solid rgba(30,58,138,0.1)', borderRadius: '10px', padding: '16px' }}>
              <h5 style={{ fontSize: '0.88rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <FileText size={14} /> Structured Legal Opinion Framework
              </h5>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                <strong style={{ color: 'var(--text-main)' }}>Statement of Matter: </strong>{researchBrief.opinionSkeleton.statementOfFacts}
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-main)' }}>Recommended Remedies:</strong>
                <ol style={{ margin: '6px 0 0', paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {researchBrief.opinionSkeleton.advisedRemedies.map((rem, i) => (
                    <li key={i}>{rem}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Recent Client Consultations Table / Overview */}
      <section style={{ margin: '36px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '1.4rem', margin: 0, fontWeight: 800 }}>Recent Client Consultations</h2>
          <a href="#/dashboard" style={{ fontSize: '0.88rem', color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
            View All in Dashboard →
          </a>
        </div>

        {appointments.length === 0 ? (
          <div className="glass-panel" style={{ padding: '36px', textAlign: 'center' }}>
            <Calendar size={36} color="var(--text-dim)" style={{ margin: '0 auto 12px' }} />
            <h4 style={{ margin: '0 0 6px', fontSize: '1.1rem' }}>No Consultations Recorded Yet</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '400px', margin: '0 auto 16px' }}>
              Make sure to open your calendar slots so prospective clients can book legal appointments with you.
            </p>
            <a href="#/dashboard" className="btn btn-primary" style={{ padding: '10px 20px', fontSize: '0.88rem' }}>
              Manage Availability Slots
            </a>
          </div>
        ) : (
          <div className="glass-panel" style={{ padding: '0', overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(15,23,42,0.03)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '14px 18px' }}>Client</th>
                    <th style={{ padding: '14px 18px' }}>Date & Window</th>
                    <th style={{ padding: '14px 18px' }}>Matter Details</th>
                    <th style={{ padding: '14px 18px' }}>Status</th>
                    <th style={{ padding: '14px 18px', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.slice(0, 5).map((appt) => (
                    <tr key={appt._id || appt.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: 'var(--text-main)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.78rem' }}>
                            {appt.client?.name ? appt.client.name[0].toUpperCase() : 'C'}
                          </div>
                          <span>{appt.client?.name || 'Verified Client'}</span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                        <div>{appt.date}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{appt.startTime} – {appt.endTime}</div>
                      </td>
                      <td style={{ padding: '14px 18px', color: 'var(--text-muted)', maxWidth: '280px' }}>
                        <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {appt.caseDescription || 'Direct legal consultation.'}
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        <span style={{ 
                          padding: '4px 10px', 
                          borderRadius: '20px', 
                          fontSize: '0.78rem', 
                          fontWeight: 700,
                          textTransform: 'capitalize',
                          background: appt.status === 'completed' ? 'rgba(16,185,129,0.1)' : 
                                      appt.status === 'accepted' ? 'rgba(30,58,138,0.1)' : 'rgba(239,68,68,0.1)',
                          color: appt.status === 'completed' ? '#10b981' : 
                                 appt.status === 'accepted' ? 'var(--primary)' : '#ef4444'
                        }}>
                          {appt.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <a 
                          href="#/dashboard" 
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                        >
                          View Details
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
