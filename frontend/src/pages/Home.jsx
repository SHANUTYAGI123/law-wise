import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import LawyerCard from '../components/LawyerCard';
import Modal from '../components/Modal';
import { updateHashRoute } from '../utils/urlState';
import { Search, Sparkles, Filter, Calendar, AlertCircle, Briefcase, ShieldAlert, Users, Lightbulb, Landmark, Scale, FileText, ArrowRight, ChevronLeft, ChevronRight, Star, Quote, Award, Languages, CheckCircle } from 'lucide-react';

export default function Home({ API_URL, params = {} }) {
  const { user, token } = useAuth();
  
  // Lawyer Listings
  const [lawyers, setLawyers] = useState([]);
  const [loadingLawyers, setLoadingLawyers] = useState(true);
  const [isWakingUp, setIsWakingUp] = useState(false);
  
  // Search & Filter State
  const [practiceArea, setPracticeAreaState] = useState(params?.practiceArea || '');
  const [language, setLanguageState] = useState(params?.language || '');
  const [maxFee, setMaxFeeState] = useState(params?.maxFee || '');
  const [searchTerm, setSearchTerm] = useState(params?.q || '');

  const syncHomeFiltersUrl = (overrides = {}) => {
    updateHashRoute('#/home', {
      practiceArea: overrides.practiceArea !== undefined ? overrides.practiceArea : practiceArea,
      language: overrides.language !== undefined ? overrides.language : language,
      maxFee: overrides.maxFee !== undefined ? overrides.maxFee : maxFee,
      lawyer: overrides.lawyer !== undefined ? overrides.lawyer : (profileLawyer?._id || ''),
      book: overrides.book !== undefined ? overrides.book : (selectedLawyer?._id || '')
    });
  };

  const setPracticeArea = (val) => {
    setPracticeAreaState(val);
    syncHomeFiltersUrl({ practiceArea: val });
  };

  const setLanguage = (val) => {
    setLanguageState(val);
    syncHomeFiltersUrl({ language: val });
  };

  const setMaxFee = (val) => {
    setMaxFeeState(val);
    syncHomeFiltersUrl({ maxFee: val });
  };

  // AI Case Analysiser State
  const [caseDetails, setCaseDetails] = useState('');
  const [checkingCase, setCheckingCase] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  // Booking Modal State
  const [selectedLawyer, setSelectedLawyer] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [bookingCaseDetails, setBookingCaseDetails] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(false);

  // Detailed Lawyer Profile & Feedback Modal State
  const [profileLawyer, setProfileLawyer] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState({ type: '', text: '' });

  // Reviews dataset
  const reviews = [
    {
      id: 1,
      name: "Emily Robinson",
      role: "Client",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=120&q=80",
      text: "LawWise completely transformed how I find legal help. The AI matched me to the perfect corporate lawyer, and I booked a slot within minutes!"
    },
    {
      id: 2,
      name: "Adv. Rajesh Kumar",
      role: "Corporate Lawyer",
      avatar: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=120&q=80",
      text: "As a practitioner, the integrated video consults and automatic AI summaries let me focus on client cases rather than administrative paperwork."
    },
    {
      id: 3,
      name: "Sarah Jenkins",
      role: "Criminal Lawyer",
      avatar: "https://images.unsplash.com/photo-1594824813573-246434e3b96f?auto=format&fit=crop&w=120&q=80",
      text: "The smart case analyzer is incredibly accurate. It guides clients to the correct practice areas, preventing scheduling confusion and saving valuable time."
    },
    {
      id: 4,
      name: "David Miller",
      role: "Client",
      avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&q=80",
      text: "Secure test-gateway payments and digital legal opinion downloads are game changers. It's the most convenient and professional legal platform I've used."
    }
  ];

  const [currentReview, setCurrentReview] = useState(0);

  // Auto-advance reviews slideshow
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentReview((prev) => (prev + 1) % reviews.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [reviews.length]);

  const handlePrevReview = () => {
    setCurrentReview((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const handleNextReview = () => {
    setCurrentReview((prev) => (prev + 1) % reviews.length);
  };

  // Load Approved Lawyers on mount and when filters change + background auto-sync
  useEffect(() => {
    fetchLawyers();

    const syncLawyers = () => {
      if (document.visibilityState === 'visible') {
        fetchLawyers(true);
      }
    };
    const intervalId = setInterval(syncLawyers, 8000);
    window.addEventListener('focus', syncLawyers);
    document.addEventListener('visibilitychange', syncLawyers);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncLawyers);
      document.removeEventListener('visibilitychange', syncLawyers);
    };
  }, [practiceArea, language, maxFee]);

  // Auto-sync open lawyer booking modal slots so newly published/booked slots reflect live
  useEffect(() => {
    if (!selectedLawyer) return;
    const syncSlots = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
        const res = await fetch(`${API_URL}/slots/lawyer/${selectedLawyer._id}`, { headers });
        if (res.ok) {
          const data = await res.json();
          setSlots(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Background slot sync error:', err);
      }
    };
    const intervalId = setInterval(syncSlots, 8000);
    window.addEventListener('focus', syncSlots);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncSlots);
    };
  }, [selectedLawyer, token]);

  // Provide user feedback during Render free-tier cold starts
  useEffect(() => {
    let timer;
    if (loadingLawyers) {
      timer = setTimeout(() => setIsWakingUp(true), 3500);
    } else {
      setIsWakingUp(false);
    }
    return () => clearTimeout(timer);
  }, [loadingLawyers]);

  const fetchLawyers = async (isBackground = false) => {
    if (!isBackground) setLoadingLawyers(true);
    try {
      let url = `${API_URL}/lawyers?`;
      if (practiceArea) url += `practiceArea=${encodeURIComponent(practiceArea)}&`;
      if (language) url += `language=${encodeURIComponent(language)}&`;
      if (maxFee) url += `maxFee=${maxFee}&`;

      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        setLawyers(Array.isArray(data) ? data : []);
      } else if (!isBackground) {
        setLawyers([]);
      }
    } catch (err) {
      console.error('Fetch lawyers error:', err);
      if (!isBackground) setLawyers([]);
    } finally {
      if (!isBackground) setLoadingLawyers(false);
    }
  };

  // Run AI Case Analysiser
  const handleCaseCheck = async (e) => {
    e.preventDefault();
    if (!caseDetails.trim()) return;

    setCheckingCase(true);
    setAiResult(null);

    try {
      const res = await fetch(`${API_URL}/appointments/case-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseDetails })
      });

      if (res.ok) {
        const data = await res.json();
        const matchedArea = data.practiceArea || data.specialty || 'General Practice';
        setAiResult({ ...data, practiceArea: matchedArea });
        // Automatically set the practiceArea filter based on suggestion!
        setPracticeArea(matchedArea);
      } else {
        throw new Error('AI analysis failed');
      }
    } catch (err) {
      console.error(err);
      // Legal fallback
      setAiResult({
        practiceArea: 'General Practice',
        specialty: 'General Practice',
        reasoning: 'Consulting a General Practice advocate is recommended for your initial legal case evaluation.'
      });
      setPracticeArea('General Practice');
    } finally {
      setCheckingCase(false);
    }
  };

  // Open Detailed Lawyer Profile & Feedback Modal
  const handleViewProfile = async (lawyer, updateUrl = true) => {
    setProfileLawyer(lawyer);
    setProfileData(null);
    setLoadingProfile(true);
    setReviewNotice({ type: '', text: '' });
    setReviewRating(5);
    setReviewComment('');
    if (updateUrl && lawyer?._id) {
      const targetHash = `#/home?lawyer=${lawyer._id}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
    try {
      const res = await fetch(`${API_URL}/lawyers/${lawyer._id}/profile`);
      if (res.ok) {
        const data = await res.json();
        setProfileData(data);
      }
    } catch (err) {
      console.error('Error fetching lawyer profile:', err);
    } finally {
      setLoadingProfile(false);
    }
  };

  // Auto-open lawyer profile if URL contains ?lawyer=<id>
  useEffect(() => {
    if (params?.lawyer && lawyers.length > 0 && profileLawyer?._id !== params.lawyer) {
      const found = lawyers.find(l => l._id === params.lawyer);
      if (found) {
        handleViewProfile(found, false);
      }
    }
  }, [params?.lawyer, lawyers]);

  // Submit Rating & Feedback from Profile Modal
  const handleSubmitProfileReview = async (e) => {
    e.preventDefault();
    if (!user || !token) {
      window.location.hash = '#/login';
      return;
    }
    setSubmittingReview(true);
    setReviewNotice({ type: '', text: '' });
    try {
      const res = await fetch(`${API_URL}/lawyers/${profileLawyer._id}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          rating: reviewRating,
          comment: reviewComment
        })
      });
      const data = await res.json();
      if (res.ok) {
        setReviewNotice({ type: 'success', text: data.message || 'Feedback submitted!' });
        setReviewComment('');
        // Refresh profile & directory ratings
        handleViewProfile({ ...profileLawyer, rating: data.rating });
        fetchLawyers(true);
      } else {
        setReviewNotice({ type: 'error', text: data.message || 'Could not submit review.' });
      }
    } catch (err) {
      console.error(err);
      setReviewNotice({ type: 'error', text: 'Server error submitting review.' });
    } finally {
      setSubmittingReview(false);
    }
  };

  // Open booking modal
  const handleBookClick = async (lawyer, updateUrl = true) => {
    if (!user) {
      window.location.hash = '#/login';
      return;
    }

    if (user.role !== 'client') {
      alert('Only client accounts can book lawyer consultations.');
      return;
    }

    setSelectedLawyer(lawyer);
    if (updateUrl && lawyer?._id) {
      syncHomeFiltersUrl({ book: lawyer._id, lawyer: '' });
    }
    setLoadingSlots(true);
    setSelectedSlot(null);
    setBookingCaseDetails(caseDetails); // Auto-carry over landing page case details
    setBookingError('');
    setBookingSuccess(false);

    try {
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const res = await fetch(`${API_URL}/slots/lawyer/${lawyer._id}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setSlots(Array.isArray(data) ? data : []);
      } else {
        setSlots([]);
      }
    } catch (err) {
      console.error('Error fetching slots:', err);
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  // Confirm booking slot
  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedSlot) {
      setBookingError('Please select an available time slot.');
      return;
    }
    if (!bookingCaseDetails.trim()) {
      setBookingError('Please describe your case details for the lawyer.');
      return;
    }

    try {

      const res = await fetch(`${API_URL}/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          lawyerId: selectedLawyer._id,
          slotId: selectedSlot._id,
          caseDescription: bookingCaseDetails
        })
      });

      const data = await res.json();

      if (res.ok) {
        if (data?._id) {
          sessionStorage.setItem('pendingPayAppointmentId', data._id);
        }
        setBookingSuccess(true);
        setTimeout(() => {
          setSelectedLawyer(null);
          window.location.hash = '#/dashboard'; // Redirect to dashboard to pay
        }, 1200);
      } else {
        setBookingError(data.message || 'Failed to complete booking.');
      }
    } catch (err) {
      console.error(err);
      setBookingError('Server connection error. Booking failed.');
    }
  };

  // Filtered lawyer list (Client side name matching)
  const filteredLawyers = lawyers.filter(lawyer => 
    lawyer.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>
      
      {/* Lawyer Preview Notice Bar */}
      {user?.role === 'lawyer' && (
        <div style={{ background: 'rgba(30, 58, 138, 0.08)', border: '1px solid rgba(30, 58, 138, 0.25)', borderRadius: '12px', padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem' }}>
            <Scale size={18} />
            <span>You are previewing the public client directory as <strong>{user.name}</strong>.</span>
          </div>
          <a href="#/home" className="btn btn-primary" style={{ padding: '6px 14px', fontSize: '0.82rem' }}>
            ← Return to Practice Home
          </a>
        </div>
      )}

      {/* Hero Section */}
      <header className="hero-container animate-fade-in">
        <div>
          <h1 style={{ fontSize: '3rem', lineHeight: '1.2', background: 'linear-gradient(135deg, var(--text-main) 0%, #1e40af 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: '16px' }}>
            Your Rights. Guided by AI.<br />
            <span style={{ background: 'var(--accent-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Consulted by Legal Experts.</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.15rem', marginBottom: '30px' }}>
            Redefining the standards of modern legal services through continuous AI analysis and dedicated professional connection. Describe your case to match with the right legal expert instantly.
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'flex-start', flexWrap: 'wrap', marginBottom: '32px' }}>
            {!user ? (
              <>
                <a href="#/login" className="btn btn-primary" style={{ display: 'flex', gap: '8px', padding: '12px 24px' }}>
                  <span>Get Started</span>
                  <ArrowRight size={16} />
                </a>
                <a href="#/home#case-check-widget" className="btn btn-secondary" style={{ padding: '12px 24px' }}>AI Case Analysis</a>
                <a href="#/for-lawyers" className="btn btn-secondary" style={{ padding: '12px 24px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Briefcase size={15} /> For Advocates
                </a>
              </>
            ) : (
              <a href="#/dashboard" className="btn btn-primary" style={{ display: 'flex', gap: '8px', padding: '12px 24px' }}>
                <span>Access Dashboard</span>
                <ArrowRight size={16} />
              </a>
            )}
          </div>

          {/* Medura Hero Bottom Card */}
          <div className="glass-panel" style={{ display: 'inline-flex', gap: '20px', padding: '16px 20px', alignItems: 'center', flexWrap: 'wrap', maxWidth: '100%', background: 'rgba(255, 255, 255, 0.8)' }}>
            <div>
              <h4 style={{ fontSize: '1.75rem', margin: 0, color: 'var(--primary)', fontWeight: '800', fontFamily: 'var(--font-title)' }}>185k+</h4>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Consultations completed</p>
            </div>
            <div style={{ height: '36px', width: '1px', background: 'var(--border-color)' }}></div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '2px' }}>
                {['https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&q=80', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80'].map((src, i) => (
                  <img 
                    key={i} 
                    src={src} 
                    alt="User avatar" 
                    style={{ width: '28px', height: '28px', borderRadius: '50%', border: '2px solid #ffffff', marginLeft: i > 0 ? '-10px' : '0', objectFit: 'cover' }}
                  />
                ))}
              </div>
              <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 500 }}>Rated 4.9/5 stars by clients</p>
            </div>
          </div>
        </div>
        <div className="hero-image-wrapper">
          <img 
            src="/legal_hero.png" 
            alt="LawWise Online Legal Consultation Illustration" 
            className="hero-image"
          />
        </div>
      </header>

      {/* Our Specialized Legal Practice Areas */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '32px', marginTop: '20px' }}>
        <div style={{ textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: '8px' }}>
            Excellent Legal Services
          </span>
          <h2 style={{ fontSize: '2rem', marginBottom: '12px' }}>Browse Specialized Practice Areas</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            From virtual case analysis to legal opinion delivery, select a practice area to view available legal practitioners.
          </p>
        </div>

        <div className="card-grid">
          {[
            {
              id: 'General Practice',
              title: 'General Legal Practice',
              desc: 'Contracts, legal notices, dispute settlement, and initial case assessments.',
              iconColor: '#2563eb',
              icon: Scale,
              img: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80',
              gradStart: 'rgba(30, 58, 138, 0.55)',
              gradEnd: 'rgba(15, 23, 42, 0.85)',
              textColor: '#ffffff'
            },
            {
              id: 'Corporate & Commercial Law',
              title: 'Corporate & Commercial',
              desc: 'Company formation, contract drafting, M&A, shareholder agreements, and compliance.',
              iconColor: '#3b82f6',
              icon: Briefcase,
              img: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80',
              gradStart: 'rgba(30, 64, 175, 0.55)',
              gradEnd: 'rgba(15, 23, 42, 0.85)',
              textColor: '#ffffff'
            },
            {
              id: 'Criminal Defense',
              title: 'Criminal Defense & Trial',
              desc: 'Defense representation, bail hearings, investigations, and court proceedings.',
              iconColor: '#ef4444',
              icon: ShieldAlert,
              img: 'https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=600&q=80',
              gradStart: 'rgba(185, 28, 28, 0.55)',
              gradEnd: 'rgba(15, 23, 42, 0.85)',
              textColor: '#ffffff'
            },
            {
              id: 'Family & Matrimonial Law',
              title: 'Family & Matrimonial',
              desc: 'Divorce, child custody, marital settlements, adoption, and succession.',
              iconColor: '#10b981',
              icon: Users,
              img: 'https://images.unsplash.com/photo-1576267423445-b2e0074d68a4?auto=format&fit=crop&w=600&q=80',
              gradStart: 'rgba(5, 150, 105, 0.55)',
              gradEnd: 'rgba(15, 23, 42, 0.85)',
              textColor: '#ffffff'
            },
            {
              id: 'Intellectual Property',
              title: 'Intellectual Property',
              desc: 'Trademark registration, patent filing, copyrights, and brand protection.',
              iconColor: '#f59e0b',
              icon: Lightbulb,
              img: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80',
              gradStart: 'rgba(217, 119, 6, 0.55)',
              gradEnd: 'rgba(15, 23, 42, 0.85)',
              textColor: '#ffffff'
            },
            {
              id: 'Real Estate & Property Law',
              title: 'Real Estate & Property',
              desc: 'Property transactions, title due diligence, tenant disputes, and lease agreements.',
              iconColor: '#8b5cf6',
              icon: Landmark,
              img: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=600&q=80',
              gradStart: 'rgba(109, 40, 217, 0.55)',
              gradEnd: 'rgba(15, 23, 42, 0.85)',
              textColor: '#ffffff'
            }
          ].map(serv => {
            const Icon = serv.icon;
            return (
              <div 
                key={serv.id}
                onClick={() => {
                  setPracticeArea(serv.id);
                  document.getElementById('lawyer-directory')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="dept-card"
                style={{ 
                  backgroundImage: `linear-gradient(to bottom, ${serv.gradStart} 0%, ${serv.gradEnd} 100%), url(${serv.img})`,
                  color: serv.textColor
                }}
              >
                <div className="dept-card__header">
                  <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 800, color: 'rgba(255, 255, 255, 0.92)' }}>
                    Practice Area
                  </span>
                  
                  {/* Category icon with circle backdrop */}
                  <div style={{ 
                    width: '38px', 
                    height: '38px', 
                    borderRadius: '50%', 
                    background: 'rgba(255, 255, 255, 0.22)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    color: '#ffffff',
                    backdropFilter: 'blur(4px)',
                    border: '1px solid rgba(255, 255, 255, 0.15)'
                  }}>
                    <Icon size={16} />
                  </div>
                </div>

                <div className="dept-card__content">
                  <h4 className="dept-card__title">{serv.title}</h4>
                  <p className="dept-card__description">{serv.desc}</p>
                  
                  <div className="dept-card__action">
                    <span>Consult Experts</span>
                    <ArrowRight size={14} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Global Statistics Counters Row */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
          gap: '20px', 
          marginTop: '12px' 
        }}>
          {[
            { num: '15K+', text: 'Happy Clients Served' },
            { num: '85+', text: 'Verified Lawyers' },
            { num: '99.2%', text: 'Success & Approval Rate' },
            { num: '10 Min', text: 'Average Lawyer Response' }
          ].map((stat, idx) => (
            <div key={idx} className="glass-panel" style={{ padding: '20px', textAlign: 'center', background: '#ffffff' }}>
              <h3 style={{ fontSize: '2.2rem', color: 'var(--primary)', fontWeight: '800', margin: '0 0 4px', fontFamily: 'var(--font-title)' }}>{stat.num}</h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>{stat.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Reviews Slideshow Section */}
      <section className="reviews-section animate-fade-in">
        <div style={{ textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: '8px' }}>
            Client & Lawyer Testimonials
          </span>
          <h2 style={{ fontSize: '2rem', marginBottom: '12px' }}>What Our Community Says</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Read real-world feedback from clients and legal practitioners on their consulting experiences.
          </p>
        </div>

        <div className="review-card-container">
          {/* Controls: Left Arrow */}
          <button 
            onClick={handlePrevReview} 
            className="carousel-control-btn prev"
            aria-label="Previous review"
          >
            <ChevronLeft size={20} />
          </button>

          {/* Active Review Card */}
          <div key={currentReview} className="review-card glass-panel">
            <Quote size={32} style={{ color: 'var(--primary)', opacity: 0.15, marginBottom: '-8px' }} />
            
            <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={16} style={{ color: '#fbbf24', fill: '#fbbf24' }} />
              ))}
            </div>

            <p className="review-text">
              "{reviews[currentReview].text}"
            </p>

            <div className="review-author">
              <img 
                src={reviews[currentReview].avatar} 
                alt={reviews[currentReview].name} 
                className="review-avatar"
              />
              <div className="review-info">
                <h5 className="review-name">{reviews[currentReview].name}</h5>
                <p className="review-role">{reviews[currentReview].role}</p>
              </div>
            </div>
          </div>

          {/* Controls: Right Arrow */}
          <button 
            onClick={handleNextReview} 
            className="carousel-control-btn next"
            aria-label="Next review"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        {/* Bottom dots */}
        <div className="carousel-dots-container">
          {reviews.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentReview(idx)}
              className={`carousel-dot ${currentReview === idx ? 'active' : ''}`}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>
      </section>

      {/* Case Analyzer Widget */}
      <section id="case-check-widget" className="glass-panel animate-fade-in" style={{ padding: '32px', maxWidth: '800px', width: '100%', margin: '0 auto', scrollMarginTop: '100px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <Sparkles size={24} style={{ color: 'var(--primary)' }} />
          <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Smart AI Case Analyzer</h2>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: '20px' }}>
          Describe your legal situation (e.g., contract dispute, property issue, divorce proceedings, IP infringement). Our AI-powered assistant will suggest the right practice area for you.
        </p>

        <form onSubmit={handleCaseCheck} style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <input 
            type="text" 
            value={caseDetails} 
            onChange={(e) => setCaseDetails(e.target.value)} 
            placeholder="Describe your legal issue here (e.g., contract breach, property dispute, custody matter)..."
            className="form-input"
            style={{ flex: 1, minWidth: '280px' }}
          />
          <button 
            type="submit" 
            className="btn btn-primary"
            disabled={checkingCase}
          >
            {checkingCase ? 'Analyzing...' : 'Analyze Case'}
          </button>
        </form>

        {aiResult && (
          <div style={{ marginTop: '24px', background: 'rgba(15, 118, 110, 0.05)', border: '1px solid rgba(15, 118, 110, 0.15)', borderRadius: '12px', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em' }}>AI Recommendation</span>
              <span className="badge badge-primary" style={{ fontSize: '0.85rem' }}>{aiResult.practiceArea}</span>
            </div>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-main)', margin: 0 }}>{aiResult.reasoning}</p>
            <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button 
                onClick={() => setPracticeArea('')} 
                className="btn btn-secondary" 
                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
              >
                Clear Filter
              </button>
              <a href="#/home#lawyer-directory" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.8' }}>
                View {aiResult.practiceArea}s
              </a>
            </div>
          </div>
        )}
      </section>

      {/* Lawyer Directory Section */}
      <section id="lawyer-directory" style={{ display: 'flex', flexDirection: 'column', gap: '24px', scrollMarginTop: '100px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <h2 style={{ fontSize: '1.75rem', marginBottom: '6px' }}>Find a Legal Expert</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>Book direct slots with verified, highly-rated legal practitioners.</p>
          </div>

          {/* Search bar */}
          <div style={{ position: 'relative', maxWidth: '320px', width: '100%' }}>
            <Search size={18} style={{ position: 'absolute', left: '14px', top: '14px', color: '#64748b' }} />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search lawyer name..." 
              className="form-input" 
              style={{ width: '100%', paddingLeft: '44px' }}
            />
          </div>
        </div>

        {/* Filter Bar */}
        <div className="glass-panel" style={{ padding: '16px 24px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: 600 }}>
            <Filter size={16} />
            <span>Filters:</span>
          </div>

          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', flex: 1 }}>
            {/* Practice Area Selector */}
            <select 
              value={practiceArea} 
              onChange={(e) => setPracticeArea(e.target.value)} 
              className="form-select"
              style={{ padding: '8px 12px', fontSize: '0.85rem', minWidth: '160px' }}
            >
              <option value="">All Practice Areas</option>
              <option value="General Practice">General Practice</option>
              <option value="Corporate Lawyer">Corporate Lawyer</option>
              <option value="Criminal Lawyer">Criminal Lawyer</option>
              <option value="Family Law">Family Law</option>
              <option value="Immigration Law">Immigration Law</option>
              <option value="Real Estate Law">Real Estate Law</option>
              <option value="Intellectual Property">Intellectual Property</option>
            </select>

            {/* Language Filter */}
            <select 
              value={language} 
              onChange={(e) => setLanguage(e.target.value)} 
              className="form-select"
              style={{ padding: '8px 12px', fontSize: '0.85rem', minWidth: '130px' }}
            >
              <option value="">Any Language</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Spanish">Spanish</option>
              <option value="Mandarin">Mandarin</option>
              <option value="Russian">Russian</option>
            </select>

            {/* Fee Filter */}
            <select 
              value={maxFee} 
              onChange={(e) => setMaxFee(e.target.value)} 
              className="form-select"
              style={{ padding: '8px 12px', fontSize: '0.85rem', minWidth: '130px' }}
            >
              <option value="">Any Fee</option>
              <option value="500">Under ₹500</option>
              <option value="800">Under ₹800</option>
              <option value="1200">Under ₹1200</option>
            </select>
          </div>

          {(practiceArea || language || maxFee) && (
            <button 
              onClick={() => { setPracticeArea(''); setLanguage(''); setMaxFee(''); }} 
              className="btn btn-secondary" 
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Lawyer Grid */}
        {loadingLawyers ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
            <div style={{ width: '32px', height: '32px', border: '3px solid rgba(15, 118, 110, 0.15)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 14px' }}></div>
            <p style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-main)', margin: '0 0 6px' }}>Scanning legal registries...</p>
            {isWakingUp && (
              <p style={{ fontSize: '0.85rem', color: 'var(--primary)', maxWidth: '440px', margin: '8px auto 0', lineHeight: '1.45' }}>
                ⚡ Connecting to live legal database. On free-tier cloud instances, waking the server from idle mode may take ~30–50 seconds on your first request.
              </p>
            )}
          </div>
        ) : filteredLawyers.length === 0 ? (
          <div className="glass-panel" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <AlertCircle size={32} style={{ color: '#64748b', marginBottom: '12px' }} />
            <p style={{ fontSize: '1rem', fontWeight: 600 }}>No legal experts matching your criteria were found.</p>
            <p style={{ fontSize: '0.85rem', marginTop: '4px' }}>Try widening your search filters or clear the active AI recommendation.</p>
          </div>
        ) : (
          <div className="lawyer-grid">
            {filteredLawyers.map(lawyer => (
              <LawyerCard 
                key={lawyer._id} 
                lawyer={lawyer} 
                onBookClick={handleBookClick}
                onViewProfile={handleViewProfile}
              />
            ))}
          </div>
        )}
      </section>

      {/* Detailed Lawyer Profile & Feedback Modal */}
      <Modal
        isOpen={profileLawyer !== null}
        onClose={() => {
          setProfileLawyer(null);
          if (window.location.hash.includes('lawyer=')) {
            window.location.hash = '#/home';
          }
        }}
        title={`Advocate Profile: Adv. ${profileLawyer?.name || ''}`}
        maxWidth="680px"
      >
        {profileLawyer && (() => {
          const detail = profileData?.lawyer || profileLawyer;
          const lawyerReviews = profileData?.reviews || [];
          const completedCount = profileData?.completedConsultations ?? 0;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '78vh', overflowY: 'auto', paddingRight: '4px' }}>
              {/* Profile Header */}
              <div style={{ display: 'flex', gap: '18px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="lawyer-avatar-square" style={{ width: '80px', height: '80px', fontSize: '1.5rem' }}>
                  {detail.profilePic ? (
                    <img src={detail.profilePic} alt={detail.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    (detail.name || 'A').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '1.35rem' }}>Adv. {detail.name}</h3>
                    <span className="badge badge-success" style={{ fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle size={11} /> Verified Bar Member
                    </span>
                  </div>
                  <p style={{ margin: '6px 0', color: 'var(--primary)', fontWeight: 700, fontSize: '0.92rem' }}>
                    {detail.practiceArea || 'General Practice'}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: 'var(--text-main)' }}>
                      <Star size={15} style={{ color: '#fbbf24', fill: '#fbbf24' }} />
                      {detail.rating ? Number(detail.rating).toFixed(1) : '5.0'} / 5.0
                      <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
                        ({profileData?.reviewCount ?? lawyerReviews.length} reviews)
                      </span>
                    </span>
                    <span>• {completedCount} consultations completed</span>
                  </div>
                </div>
              </div>

              {/* Credentials Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', background: 'rgba(15, 23, 42, 0.02)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Bar License</span>
                  <strong style={{ fontSize: '0.88rem' }}>{detail.barNumber || 'Verified'}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Experience</span>
                  <strong style={{ fontSize: '0.88rem' }}>{detail.experience || 0} Years</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Languages</span>
                  <strong style={{ fontSize: '0.88rem' }}>{detail.languages?.join(', ') || 'English'}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Consultation Fee</span>
                  <strong style={{ fontSize: '0.95rem', color: '#10b981' }}>₹{detail.consultationFee}</strong>
                </div>
              </div>

              {/* Client Reviews & Feedback */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h4 style={{ margin: 0, fontSize: '1.05rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  Client Feedback & Ratings
                </h4>
                {loadingProfile ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Loading profile & reviews...</p>
                ) : lawyerReviews.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                    No client reviews yet. Be the first to share your experience after a consultation!
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '220px', overflowY: 'auto', paddingRight: '4px' }}>
                    {lawyerReviews.map(rev => (
                      <div key={rev._id} style={{ padding: '12px 14px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.02)', border: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <strong style={{ fontSize: '0.88rem' }}>{rev.clientId?.name || 'Verified Client'}</strong>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                            {[1, 2, 3, 4, 5].map(star => (
                              <Star key={star} size={13} style={{ color: '#fbbf24', fill: star <= rev.rating ? '#fbbf24' : 'transparent' }} />
                            ))}
                          </div>
                        </div>
                        {rev.comment && (
                          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                            {rev.comment}
                          </p>
                        )}
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', display: 'block', marginTop: '4px' }}>
                          {new Date(rev.updatedAt || rev.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Client Feedback Form */}
              {user?.role === 'client' && (
                <form onSubmit={handleSubmitProfileReview} style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'rgba(15, 118, 110, 0.03)' }}>
                  <strong style={{ fontSize: '0.9rem' }}>Rate & Review Adv. {detail.name}</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}
                        title={`${star} Star${star > 1 ? 's' : ''}`}
                      >
                        <Star size={22} style={{ color: '#fbbf24', fill: star <= reviewRating ? '#fbbf24' : 'transparent' }} />
                      </button>
                    ))}
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginLeft: '6px' }}>{reviewRating} / 5</span>
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    rows="2"
                    className="form-textarea"
                    placeholder="Share your feedback about the consultation..."
                    style={{ width: '100%' }}
                  />
                  {reviewNotice.text && (
                    <div style={{
                      fontSize: '0.82rem',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      background: reviewNotice.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                      color: reviewNotice.type === 'success' ? '#10b981' : '#ef4444'
                    }}>
                      {reviewNotice.text}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: '0.82rem' }} disabled={submittingReview}>
                      {submittingReview ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                  </div>
                </form>
              )}

              {/* Footer Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid var(--border-color)', paddingTop: '14px' }}>
                <button type="button" onClick={() => setProfileLawyer(null)} className="btn btn-secondary">
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detail;
                    setProfileLawyer(null);
                    handleBookClick(target);
                  }}
                  className="btn btn-primary"
                >
                  Book Consultation (₹{detail.consultationFee})
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Slot Booking Modal */}
      <Modal 
        isOpen={selectedLawyer !== null} 
        onClose={() => {
          setSelectedLawyer(null);
          syncHomeFiltersUrl({ book: '' });
        }}
        title={`Book Consultation: Adv. ${selectedLawyer?.name}`}
      >
        {bookingSuccess ? (
          <div style={{ textAlign: 'center', padding: '30px 0' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <span style={{ color: '#10b981', fontSize: '1.5rem', fontWeight: 900 }}>✓</span>
            </div>
            <h4 style={{ fontSize: '1.25rem', marginBottom: '8px' }}>Slot Reserved!</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Redirecting to payments to complete reservation...</p>
          </div>
        ) : (
          <form onSubmit={handleConfirmBooking} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {bookingError && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', padding: '10px 14px', borderRadius: '8px', fontSize: '0.85rem' }}>
                {bookingError}
              </div>
            )}

            {/* Availability Slots Grid */}
            <div>
              <label className="form-label" style={{ marginBottom: '10px', display: 'block' }}>Select Consultation Time Slot</label>
              {loadingSlots ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Loading lawyer availability...
                </div>
              ) : slots.length === 0 ? (
                <div style={{ background: 'rgba(15, 23, 42, 0.02)', border: '1px dashed var(--border-color)', padding: '24px', textAlign: 'center', borderRadius: '10px', color: 'var(--text-muted)' }}>
                  No available consultation slots listed for this practitioner.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '10px' }}>
                  {slots.map(slot => (
                    <button
                      key={slot._id}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`btn ${selectedSlot?._id === slot._id ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '8px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '2px', alignItems: 'center' }}
                    >
                      <span style={{ fontWeight: 700 }}>{slot.startTime}</span>
                      <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>{slot.date}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Case Description Input */}
            <div className="form-group">
              <label className="form-label">Describe Your Case / Legal Concern</label>
              <textarea
                value={bookingCaseDetails}
                onChange={(e) => setBookingCaseDetails(e.target.value)}
                required
                rows="4"
                className="form-textarea"
                placeholder="Describe your legal issue so the lawyer can review it beforehand..."
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
              <button 
                type="button" 
                onClick={() => setSelectedLawyer(null)} 
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="btn btn-primary"
                disabled={!selectedSlot}
              >
                Confirm & Pay ₹{selectedLawyer?.consultationFee}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
