import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import ChatRoom from '../components/ChatRoom';
import Modal from '../components/Modal';
import { updateHashRoute } from '../utils/urlState';
import { Calendar, Clock, Plus, Trash2, Check, X, FileSpreadsheet, PlusCircle, Sparkles, Send, Scale, Star, BadgePercent, User, Upload, AlertTriangle, FileText, ArrowRight, IndianRupee, Lock, MessageSquare } from 'lucide-react';

// ─── Practice Area → Fee Guidance Map (mirrors LoginRegister) ──────────────────────
// Keys match both registration specialties and dashboard practice areas
const PRACTICE_AREA_FEES = {
  'General Practice':          { min: 500,  suggested: 800,  max: 2000 },
  'Corporate & Commercial Law':{ min: 2000, suggested: 3000, max: 8000 },
  'Corporate Lawyer':          { min: 2000, suggested: 3000, max: 8000 },
  'Criminal Defense':          { min: 1500, suggested: 2000, max: 6000 },
  'Criminal Lawyer':           { min: 1500, suggested: 2000, max: 6000 },
  'Family & Matrimonial Law':  { min: 800,  suggested: 1200, max: 3500 },
  'Family Law':                { min: 800,  suggested: 1200, max: 3500 },
  'Intellectual Property':     { min: 2000, suggested: 3500, max: 9000 },
  'Real Estate & Property Law':{ min: 1000, suggested: 1800, max: 5000 },
  'Real Estate Law':           { min: 1000, suggested: 1800, max: 5000 },
  'Civil Litigation':          { min: 1000, suggested: 1500, max: 4500 },
  'Labor & Employment':        { min: 800,  suggested: 1200, max: 3000 },
  'Tax & Financial Law':       { min: 1500, suggested: 2500, max: 7000 },
  'Immigration Law':           { min: 1200, suggested: 2000, max: 5000 },
};

// ─── 30-Minute Consultation Window Presets ───────────────────────────────────────
const SLOT_WINDOWS_30MIN = [
  { start: '08:00', end: '08:30', label: '08:00 AM – 08:30 AM (Early Morning)' },
  { start: '08:30', end: '09:00', label: '08:30 AM – 09:00 AM' },
  { start: '09:00', end: '09:30', label: '09:00 AM – 09:30 AM (Morning)' },
  { start: '09:30', end: '10:00', label: '09:30 AM – 10:00 AM' },
  { start: '10:00', end: '10:30', label: '10:00 AM – 10:30 AM' },
  { start: '10:30', end: '11:00', label: '10:30 AM – 11:00 AM' },
  { start: '11:00', end: '11:30', label: '11:00 AM – 11:30 AM' },
  { start: '11:30', end: '12:00', label: '11:30 AM – 12:00 PM (Mid-day)' },
  { start: '12:00', end: '12:30', label: '12:00 PM – 12:30 PM' },
  { start: '12:30', end: '13:00', label: '12:30 PM – 01:00 PM' },
  { start: '13:00', end: '13:30', label: '01:00 PM – 01:30 PM (Lunch Hour)' },
  { start: '13:30', end: '14:00', label: '01:30 PM – 02:00 PM' },
  { start: '14:00', end: '14:30', label: '02:00 PM – 02:30 PM (Afternoon)' },
  { start: '14:30', end: '15:00', label: '02:30 PM – 03:00 PM' },
  { start: '15:00', end: '15:30', label: '03:00 PM – 03:30 PM' },
  { start: '15:30', end: '16:00', label: '03:30 PM – 04:00 PM' },
  { start: '16:00', end: '16:30', label: '04:00 PM – 04:30 PM' },
  { start: '16:30', end: '17:00', label: '04:30 PM – 05:00 PM' },
  { start: '17:00', end: '17:30', label: '05:00 PM – 05:30 PM (Evening)' },
  { start: '17:30', end: '18:00', label: '05:30 PM – 06:00 PM' },
  { start: '18:00', end: '18:30', label: '06:00 PM – 06:30 PM' },
  { start: '18:30', end: '19:00', label: '06:30 PM – 07:00 PM' },
  { start: '19:00', end: '19:30', label: '07:00 PM – 07:30 PM' },
  { start: '19:30', end: '20:00', label: '07:30 PM – 08:00 PM' }
];

export default function LawyerDashboard({ API_URL, subRoute = '', params = {} }) {
  const { user, setUser, token } = useAuth();

  // Tab State (synced with #/dashboard/<tab>)
  const validTabs = ['bookings', 'slots', 'chats', 'profile'];
  const initialTab = validTabs.includes(subRoute) ? subRoute : 'bookings';
  const [activeTab, setActiveTabState] = useState(initialTab); // bookings, slots, chats, profile
  const [selectedChatAppt, setSelectedChatApptState] = useState(null);

  const syncLawyerUrl = (tab, overrides = {}) => {
    const nextParams = {
      filter: overrides.filter !== undefined ? overrides.filter : (bookingFilter !== 'all' ? bookingFilter : ''),
      slotFilter: overrides.slotFilter !== undefined ? overrides.slotFilter : (slotFilter !== 'all' ? slotFilter : ''),
      chat: overrides.chat !== undefined ? overrides.chat : (selectedChatAppt?._id || ''),
      consult: overrides.consult !== undefined ? overrides.consult : (activeConsult?._id || '')
    };
    updateHashRoute(`#/dashboard/${tab}`, nextParams);
  };

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    syncLawyerUrl(tab);
  };

  const setSelectedChatAppt = (appt) => {
    setSelectedChatApptState(appt);
    syncLawyerUrl(activeTab, { chat: appt?._id || '' });
  };

  useEffect(() => {
    if (subRoute && validTabs.includes(subRoute) && subRoute !== activeTab) {
      setActiveTabState(subRoute);
    }
  }, [subRoute]);

  // Profile Form States
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileEmail, setProfileEmail] = useState(user?.email || '');
  const [profileSpeciality, setProfileSpeciality] = useState(user?.practiceArea || '');
  const [profileLanguages, setProfileLanguages] = useState(user?.languages?.join(', ') || '');
  const [profileExperience, setProfileExperience] = useState(user?.experience || 0);
  const [profileFee, setProfileFee] = useState(user?.consultationFee || 0);
  const [profilePic, setProfilePic] = useState(user?.profilePic || '');
  const [profilePicPreview, setProfilePicPreview] = useState(user?.profilePic || '');
  const [profileSaveLoading, setProfileSaveLoading] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('');
  const [profileErrorMsg, setProfileErrorMsg] = useState('');

  // Handle local image file uploads and convert to Base64
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setProfileErrorMsg('Image size should be less than 2MB');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setProfilePic(reader.result); // Base64 string
      setProfilePicPreview(reader.result); // Base64 string for preview
    };
    reader.onerror = () => {
      setProfileErrorMsg('Error reading file');
    };
    reader.readAsDataURL(file);
  };

  // Submit profile updates to backend
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileSaveLoading(true);
    setProfileSuccessMsg('');
    setProfileErrorMsg('');

    try {
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: profileName,
          email: profileEmail,
          practiceArea: profileSpeciality,
          languages: profileLanguages,
          experience: profileExperience,
          consultationFee: profileFee,
          profilePic
        })
      });

      let data;
      try {
        data = await res.json();
      } catch (e) {
        data = { message: `Server error (${res.status}). Failed to parse response.` };
      }
      if (res.ok) {
        setProfileSuccessMsg('Profile updated successfully!');
        setUser(data); // update context state
      } else {
        setProfileErrorMsg(data.message || 'Failed to update profile.');
      }
    } catch (err) {
      console.error(err);
      setProfileErrorMsg('Network error. Failed to update profile.');
    } finally {
      setProfileSaveLoading(false);
    }
  };
  
  // Slots State
  const [slots, setSlots] = useState([]);
  const [slotDate, setSlotDate] = useState(new Date().toISOString().split('T')[0]);
  const [slotTime, setSlotTime] = useState('09:00');
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Appointments State
  const [appointments, setAppointments] = useState([]);
  const [loadingAppts, setLoadingAppts] = useState(false);
  const [bookingFilter, setBookingFilterState] = useState(params?.filter || 'all'); // 'all' | 'pending' | 'accepted' | 'completed' | 'cancelled'
  const [slotFilter, setSlotFilterState] = useState(params?.slotFilter || 'all'); // 'all' | 'available' | 'booked'

  // Active Consult State
  const [activeConsult, setActiveConsultState] = useState(null);

  const setBookingFilter = (f) => {
    setBookingFilterState(f);
    syncLawyerUrl(activeTab, { filter: f === 'all' ? '' : f });
  };

  const setSlotFilter = (f) => {
    setSlotFilterState(f);
    syncLawyerUrl(activeTab, { slotFilter: f === 'all' ? '' : f });
  };

  const setActiveConsult = (apptOrUpdater) => {
    if (typeof apptOrUpdater === 'function') {
      setActiveConsultState(apptOrUpdater);
      return;
    }
    setActiveConsultState(apptOrUpdater);
    syncLawyerUrl(activeTab, { consult: apptOrUpdater?._id || '' });
  };

  // Restore filter / chat / consult from URL params
  useEffect(() => {
    if (params?.filter && params.filter !== bookingFilter) setBookingFilterState(params.filter);
    if (!params?.filter && bookingFilter !== 'all') setBookingFilterState('all');
    if (params?.slotFilter && params.slotFilter !== slotFilter) setSlotFilterState(params.slotFilter);
    if (!params?.slotFilter && slotFilter !== 'all') setSlotFilterState('all');
    if (appointments.length > 0) {
      if (params?.chat) {
        const foundChat = appointments.find(a => a._id === params.chat);
        if (foundChat && selectedChatAppt?._id !== foundChat._id) setSelectedChatApptState(foundChat);
      } else if (selectedChatAppt) {
        setSelectedChatApptState(null);
      }
      if (params?.consult) {
        const foundConsult = appointments.find(a => a._id === params.consult);
        if (foundConsult && activeConsult?._id !== foundConsult._id) setActiveConsultState(foundConsult);
      } else if (activeConsult) {
        setActiveConsultState(null);
      }
    }
  }, [params?.filter, params?.slotFilter, params?.chat, params?.consult, appointments]);

  // Client Case Documents State for current consultation
  const [clientReports, setClientReports] = useState([]);
  const [loadingClientReports, setLoadingClientReports] = useState(false);
  const [selectedClientReport, setSelectedClientReport] = useState(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState('legalOpinion'); // legalOpinion, reports
  const [reportDetailTab, setReportDetailTab] = useState('insights'); // insights, findings

  // LegalOpinion Builder State
  const [legalAssessment, setLegalAssessment] = useState('');
  const [recommendations, setRecommendations] = useState([{ name: '', dosage: '', frequency: '', duration: '' }]);
  const [opinionNotes, setOpinionNotes] = useState('');
  const [submittingOpinion, setSubmittingOpinion] = useState(false);

  useEffect(() => {
    fetchSlots();
    fetchAppointments();

    const syncDashboard = () => {
      if (document.visibilityState === 'visible') {
        fetchSlots(true);
        fetchAppointments(true);
      }
    };
    const intervalId = setInterval(syncDashboard, 8000);
    window.addEventListener('focus', syncDashboard);
    document.addEventListener('visibilitychange', syncDashboard);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncDashboard);
      document.removeEventListener('visibilitychange', syncDashboard);
    };
  }, []);

  useEffect(() => {
    if (activeConsult && activeConsult.clientId) {
      fetchClientReports(activeConsult.clientId._id);
    } else {
      setClientReports([]);
      setActiveWorkspaceTab('legalOpinion');
    }
  }, [activeConsult]);

  const fetchClientReports = async (clientId) => {
    setLoadingClientReports(true);
    try {
      const res = await fetch(`${API_URL}/reports?clientId=${clientId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setClientReports(data);
      }
    } catch (err) {
      console.error('Error fetching client reports:', err);
    } finally {
      setLoadingClientReports(false);
    }
  };

  // Fetch Slots
  const fetchSlots = async (isBackground = false) => {
    if (!isBackground) setLoadingSlots(true);
    try {
      const res = await fetch(`${API_URL}/slots/lawyer/${user._id}?all=true`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSlots(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (!isBackground) setLoadingSlots(false);
    }
  };

  // Fetch Appointments
  const fetchAppointments = async (isBackground = false) => {
    if (!isBackground) setLoadingAppts(true);
    try {
      const res = await fetch(`${API_URL}/appointments/my-bookings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAppointments(data);
        setActiveConsult(prev => {
          if (!prev) return null;
          const fresh = Array.isArray(data) ? data.find(a => a._id === prev._id) : null;
          return fresh || prev;
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (!isBackground) setLoadingAppts(false);
    }
  };

  // Add Availability Slot
  const handleAddSlot = async (e) => {
    e.preventDefault();
    if (!slotDate || !slotTime) return;

    // Look up the selected 30-min window
    const selectedWindow = SLOT_WINDOWS_30MIN.find(w => w.start === slotTime);
    const endTime = selectedWindow ? selectedWindow.end : (() => {
      const [hours, minutes] = slotTime.split(':').map(Number);
      const endMinutes = (minutes + 30) % 60;
      const endHours = hours + Math.floor((minutes + 30) / 60);
      return `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;
    })();

    try {
      const res = await fetch(`${API_URL}/slots`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          slots: [{
            date: slotDate,
            startTime: slotTime,
            endTime: endTime
          }]
        })
      });

      const data = await res.json();
      if (res.ok) {
        fetchSlots();
      } else {
        alert(data.message || 'Failed to create slot.');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating slot.');
    }
  };

  // Delete Slot
  const handleDeleteSlot = async (slotId) => {
    if (!window.confirm('Delete this available slot?')) return;

    try {
      const res = await fetch(`${API_URL}/slots/${slotId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        fetchSlots();
      } else {
        const data = await res.json();
        alert(data.message || 'Cannot delete slot.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Delete Cancelled/Rejected Appointment
  const handleDeleteAppointment = async (apptId) => {
    if (!window.confirm('Permanently delete this cancelled consultation from your queue?')) return;
    try {
      const res = await fetch(`${API_URL}/appointments/${apptId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchAppointments(true);
      } else {
        const data = await res.json();
        alert(data.message || 'Could not delete consultation.');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting consultation.');
    }
  };

  // Update Booking Status (Accept/Reject)
  const handleUpdateStatus = async (apptId, newStatus) => {
    const confirmMsg = newStatus === 'rejected' ? 'Are you sure you want to REJECT this appointment? This triggers a refund if they paid.' : 'Accept this consultation appointment?';
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch(`${API_URL}/appointments/${apptId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        fetchAppointments(true);
        fetchSlots(true);
      } else {
        const data = await res.json();
        alert(data.message || 'Failed to update status.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // LegalOpinion Recommendations Builder helpers
  const handleRecommendationChange = (index, field, value) => {
    const updated = [...recommendations];
    updated[index][field] = value;
    setRecommendations(updated);
  };

  const addRecommendationRow = () => {
    setRecommendations([...recommendations, { name: '', dosage: '', frequency: '', duration: '' }]);
  };

  const removeRecommendationRow = (index) => {
    if (recommendations.length === 1) return;
    setRecommendations(recommendations.filter((_, idx) => idx !== index));
  };

  // Submit digital legalOpinion
  const handleOpinionSubmit = async (e) => {
    e.preventDefault();
    if (!legalAssessment.trim()) {
      alert('Please fill out a legal assessment.');
      return;
    }

    const invalidAction = recommendations.some(m => !m.name.trim() || !m.dosage.trim() || !m.frequency.trim() || !m.duration.trim());
    if (invalidAction) {
      alert('Please fill out all fields for each recommended legal action.');
      return;
    }

    setSubmittingOpinion(true);
    try {
      const res = await fetch(`${API_URL}/appointments/${activeConsult._id}/legalOpinion`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          legalAssessment,
          recommendations,
          notes: opinionNotes
        })
      });

      if (res.ok) {
        alert('Legal opinion saved! LawWise AI has compiled consultation summaries.');
        setActiveConsult(null);
        setLegalAssessment('');
        setRecommendations([{ name: '', dosage: '', frequency: '', duration: '' }]);
        setOpinionNotes('');
        fetchAppointments();
      } else {
        const data = await res.json();
        alert(data.message || 'Failed to submit legalOpinion');
      }
    } catch (err) {
      console.error(err);
      alert('Server error saving legalOpinion.');
    } finally {
      setSubmittingOpinion(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }} className="animate-fade-in">
      
      {/* Header & Earnings */}
      <div className="dashboard-banner glass-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', boxSizing: 'border-box' }}>
        <div>
          <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>Lawyer Dashboard</h2>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Status: {user.isApproved ? (
              <span className="badge badge-success">Approved & Verified</span>
            ) : (
              <span className="badge badge-warning">Pending Bar Verification</span>
            )}
          </p>
        </div>

        {/* Analytics stats */}
        <div style={{ display: 'flex', gap: '16px' }}>
          <div className="glass-panel" style={{ padding: '12px 20px', textAlign: 'center', minWidth: '120px', background: 'rgba(255, 255, 255, 0.7)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Consult Rating</span>
            <h4 style={{ fontSize: '1.5rem', color: '#fbbf24', display: 'flex', alignItems: 'center', justify: 'center', gap: '4px', margin: 0 }}>
              <Star size={18} style={{ fill: '#fbbf24' }} />
              {user.rating ? user.rating.toFixed(1) : '5.0'}
            </h4>
          </div>
          
          <div className="glass-panel" style={{ padding: '12px 20px', textAlign: 'center', minWidth: '150px', background: 'rgba(255, 255, 255, 0.7)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Earnings</span>
            <h4 style={{ fontSize: '1.5rem', color: '#10b981', margin: 0 }}>
              ₹{appointments
                .filter(a => a.paymentStatus === 'paid')
                .reduce((sum, a) => sum + (a.lawyerId?.consultationFee ?? user.consultationFee ?? 0), 0) || user.earnings || 0}
            </h4>
          </div>
        </div>
      </div>

      {/* Tabs navigation */}
      {!activeConsult && (
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginTop: '-12px' }}>
          <button
            onClick={() => setActiveTab('bookings')}
            className={`btn ${activeTab === 'bookings' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Scale size={15} />
            <span>Consultations ({appointments.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('slots')}
            className={`btn ${activeTab === 'slots' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Calendar size={15} />
            <span>Slots Publication ({slots.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('chats')}
            className={`btn ${activeTab === 'chats' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <MessageSquare size={15} />
            <span>Chats ({appointments.filter(a => a.paymentStatus === 'paid' && (a.status === 'accepted' || a.status === 'completed')).length})</span>
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`btn ${activeTab === 'profile' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <User size={15} />
            <span>My Profile</span>
          </button>
        </div>
      )}

      {/* Main Grid Layout */}
      {activeConsult ? (
        // Active Consultation Workspace (Chat + LegalOpinion Panel side-by-side)
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1.4rem' }}>
              Consulting: <span style={{ color: 'var(--primary)' }}>{activeConsult.clientId?.name}</span>
            </h3>
            <button 
              onClick={() => setActiveConsult(null)} 
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: '0.85rem' }}
            >
              Exit consultation panel
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', alignItems: 'start' }}>
            {/* Left: Chat */}
            <ChatRoom 
              appointmentId={activeConsult._id}
              currentUser={user}
              partnerName={activeConsult.clientId?.name}
            />

            {/* Right Side Consultation Workspace Panel */}
            <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Secondary Tabs */}
              <div style={{ display: 'flex', gap: '10px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                <button
                  type="button"
                  onClick={() => setActiveWorkspaceTab('legalOpinion')}
                  className={`btn ${activeWorkspaceTab === 'legalOpinion' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '6px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
                >
                  <Scale size={13} style={{ marginRight: '4px', display: 'inline-block', verticalAlign: 'middle' }} />
                  <span style={{ verticalAlign: 'middle' }}>Write Legal Opinion</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveWorkspaceTab('reports')}
                  className={`btn ${activeWorkspaceTab === 'reports' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '6px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
                >
                  <Sparkles size={13} style={{ marginRight: '4px', display: 'inline-block', verticalAlign: 'middle' }} />
                  <span style={{ verticalAlign: 'middle' }}>Client Case Documents ({clientReports.length})</span>
                </button>
              </div>

              {activeWorkspaceTab === 'legalOpinion' ? (
                /* LEGAL OPINION WRITER FORM */
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <Scale size={20} style={{ color: 'var(--primary)' }} />
                    <h4 style={{ margin: 0, fontSize: '1.15rem' }}>Write Legal Opinion & Advice</h4>
                  </div>

                  <form onSubmit={handleOpinionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    
                    {/* Legal Assessment */}
                    <div className="form-group">
                      <label className="form-label">Legal Assessment & Matter Summary</label>
                      <input
                        type="text"
                        value={legalAssessment}
                        onChange={(e) => setLegalAssessment(e.target.value)}
                        required
                        className="form-input"
                        placeholder="e.g. Breach of Non-Disclosure Agreement, Trademark Infringement, Title Due Diligence"
                      />
                    </div>

                    {/* Recommendations List Builder */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <label className="form-label" style={{ margin: 0 }}>Recommended Legal Actions & Next Steps</label>
                        <button 
                          type="button" 
                          onClick={addRecommendationRow} 
                          className="btn btn-secondary" 
                          style={{ padding: '4px 8px', fontSize: '0.75rem', display: 'flex', gap: '4px' }}
                        >
                          <PlusCircle size={12} /> Add Legal Action
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {recommendations.map((item, index) => (
                          <div key={index} style={{ display: 'flex', gap: '8px', alignItems: 'center', background: 'rgba(15, 23, 42, 0.02)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1.5 }}>
                              <input 
                                type="text" 
                                value={item.name} 
                                onChange={(e) => handleRecommendationChange(index, 'name', e.target.value)} 
                                placeholder="Action (e.g. Issue Legal Notice)" 
                                className="form-input" 
                                style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                              />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                              <input 
                                type="text" 
                                value={item.dosage} 
                                onChange={(e) => handleRecommendationChange(index, 'dosage', e.target.value)} 
                                placeholder="Details (e.g. Section 138 NI Act)" 
                                className="form-input" 
                                style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                              />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                              <input 
                                type="text" 
                                value={item.frequency} 
                                onChange={(e) => handleRecommendationChange(index, 'frequency', e.target.value)} 
                                placeholder="Timeline (e.g. Within 15 days)" 
                                className="form-input" 
                                style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                              />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                              <input 
                                type="text" 
                                value={item.duration} 
                                onChange={(e) => handleRecommendationChange(index, 'duration', e.target.value)} 
                                placeholder="Notes (e.g. Speed Post)" 
                                className="form-input" 
                                style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                              />
                            </div>
                            <button 
                              type="button" 
                              onClick={() => removeRecommendationRow(index)}
                              className="btn btn-danger"
                              style={{ padding: '8px', borderRadius: '6px' }}
                              disabled={recommendations.length === 1}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Additional Notes */}
                    <div className="form-group">
                      <label className="form-label">Advocate's Advisory Remarks & Statutory Cautions</label>
                      <textarea
                        value={opinionNotes}
                        onChange={(e) => setOpinionNotes(e.target.value)}
                        rows="3"
                        className="form-textarea"
                        placeholder="Preserve all correspondence, email records, and payment invoices. Do not sign supplementary waivers without prior legal consultation."
                      />
                    </div>

                    <button 
                      type="submit" 
                      className="btn btn-primary"
                      style={{ width: '100%', padding: '12px' }}
                      disabled={submittingOpinion}
                    >
                      {submittingOpinion ? 'Submitting & generating summaries...' : 'Submit Opinion & Close Consultation'}
                    </button>
                  </form>
                </>
              ) : (
                /* CLIENT CASE DOCUMENTS LISTING FOR LAWYERS */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Sparkles size={20} style={{ color: 'var(--primary)' }} />
                      <h4 style={{ margin: 0, fontSize: '1.15rem' }}>Client's Case Records</h4>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#0f766e', background: 'rgba(15, 118, 110, 0.08)', padding: '6px 12px', borderRadius: '8px' }}>
                      <Lock size={13} style={{ flexShrink: 0 }} />
                      <span><strong>Privileged Access:</strong> Strict confidentiality active. Only case documents specifically entrusted to your legal representation are displayed.</span>
                    </div>
                  </div>
                  
                  {loadingClientReports ? (
                    <div style={{ textAlign: 'center', padding: '40px' }}>
                      <div style={{ width: '24px', height: '24px', border: '2px solid rgba(15, 118, 110, 0.15)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto' }}></div>
                    </div>
                  ) : clientReports.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                      <FileText size={32} style={{ color: '#64748b', marginBottom: '8px', opacity: 0.6 }} />
                      <p style={{ fontSize: '0.9rem', margin: '0 0 4px', fontWeight: 600 }}>No documents shared specifically with you.</p>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', margin: 0 }}>The client may have kept documents private or assigned them to other advocates handling separate legal matters.</p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '420px', overflowY: 'auto', paddingRight: '4px' }}>
                      {clientReports.map(report => (
                        <div 
                          key={report._id} 
                          style={{ 
                            padding: '14px', 
                            background: 'rgba(15, 23, 42, 0.02)', 
                            border: '1px solid var(--border-color)', 
                            borderRadius: '10px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '12px'
                          }}
                        >
                          <div style={{ overflow: 'hidden' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '2px' }}>
                              <Lock size={11} /> {report.analysis?.document_type || "Legal Document"} • Privileged To You
                            </span>
                            <strong style={{ fontSize: '0.88rem', color: 'var(--text-main)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {report.fileName}
                            </strong>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block', marginTop: '2px' }}>
                              Severity: <strong style={{ color: ['high', 'critical'].includes(report.analysis?.severity) ? '#ef4444' : 'inherit' }}>{report.analysis?.severity || "low"}</strong> | {new Date(report.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <button 
                            type="button"
                            onClick={() => {
                              setSelectedClientReport(report);
                              setReportDetailTab('insights');
                            }}
                            className="btn btn-primary"
                            style={{ padding: '4px 12px', fontSize: '0.75rem', flexShrink: 0 }}
                          >
                            Review
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>
        </div>
      ) : activeTab === 'profile' ? (
        // Render Profile Editor View
        <div className="glass-panel animate-fade-in" style={{ padding: '36px', maxWidth: '800px', margin: '0 auto', width: '100%' }}>
          <h3 style={{ fontSize: '1.5rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={22} style={{ color: 'var(--primary)' }} />
            <span>Edit Lawyer Profile</span>
          </h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
            Update your public listing details, practiceArea, languages, consultation fee, and upload a profile photo.
          </p>

          {profileSuccessMsg && (
            <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#10b981', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.9rem' }}>
              {profileSuccessMsg}
            </div>
          )}

          {profileErrorMsg && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.9rem' }}>
              {profileErrorMsg}
            </div>
          )}

          <form onSubmit={handleProfileSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Profile Picture Upload Section */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px', background: 'rgba(15, 23, 42, 0.02)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                {profilePicPreview ? (
                  <img src={profilePicPreview} alt="Profile preview" style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--primary)' }} />
                ) : (
                  <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', fontWeight: 700, border: '1px solid var(--border-color)' }}>
                    {profileName ? profileName.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0,2).toUpperCase() : 'LW'}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '200px' }}>
                <label className="form-label" style={{ margin: 0, fontWeight: 700 }}>Profile Photo</label>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <label className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', margin: 0 }}>
                    <Upload size={14} />
                    <span>Upload Image</span>
                    <input type="file" accept="image/*" onChange={handleImageChange} style={{ display: 'none' }} />
                  </label>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Max 2MB. Supports PNG, JPG, JPEG.</span>
                </div>
                <input
                  type="text"
                  value={profilePic}
                  onChange={(e) => { setProfilePic(e.target.value); setProfilePicPreview(e.target.value); }}
                  placeholder="Or paste profile image URL directly..."
                  className="form-input"
                  style={{ padding: '6px 10px', fontSize: '0.8rem', marginTop: '4px' }}
                />
              </div>
            </div>

            {/* General Fields Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  required
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  required
                  className="form-input"
                />
              </div>
            </div>

            {/* Specialty & Languages */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div className="form-group">
                <label className="form-label">Practice Area</label>
                <select
                  value={profileSpeciality}
                  onChange={(e) => {
                    setProfileSpeciality(e.target.value);
                    // Suggest the fee for the new area if not already customised
                    const suggested = PRACTICE_AREA_FEES[e.target.value]?.suggested;
                    if (suggested) setProfileFee(suggested);
                  }}
                  required
                  className="form-input"
                  style={{ height: '42px' }}
                >
                  <option value="General Practice">General Practice</option>
                  <option value="Corporate Lawyer">Corporate Lawyer</option>
                  <option value="Criminal Lawyer">Criminal Lawyer</option>
                  <option value="Family Law">Family Law</option>
                  <option value="Immigration Law">Immigration Law</option>
                  <option value="Real Estate Law">Real Estate Law</option>
                  <option value="Intellectual Property">Intellectual Property</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Languages (comma separated)</label>
                <input
                  type="text"
                  value={profileLanguages}
                  onChange={(e) => setProfileLanguages(e.target.value)}
                  placeholder="e.g. English, Hindi, Spanish"
                  required
                  className="form-input"
                />
              </div>
            </div>

            {/* Experience & Fee */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
               <div className="form-group">
                 <label className="form-label">Experience (years)</label>
                 <input
                   type="number"
                   min="0"
                   value={profileExperience}
                   onChange={(e) => setProfileExperience(e.target.value)}
                   required
                   className="form-input"
                 />
               </div>

               <div className="form-group">
                 <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                   Consultation Fee (₹)
                   {PRACTICE_AREA_FEES[profileSpeciality] && (
                     <span style={{
                       fontSize: '0.7rem', fontWeight: 600, padding: '1px 7px',
                       background: 'var(--primary-glow)', color: 'var(--primary)',
                       borderRadius: '20px', border: '1px solid var(--border-color-glow)',
                       whiteSpace: 'nowrap'
                     }}>
                       ₹{PRACTICE_AREA_FEES[profileSpeciality].min.toLocaleString('en-IN')}
                       –₹{PRACTICE_AREA_FEES[profileSpeciality].max.toLocaleString('en-IN')}
                     </span>
                   )}
                 </label>
                 <div style={{ position: 'relative' }}>
                   <IndianRupee size={15} style={{ position: 'absolute', left: '12px', top: '13px', color: '#64748b' }} />
                   <input
                     type="number"
                     min={PRACTICE_AREA_FEES[profileSpeciality]?.min ?? 500}
                     value={profileFee}
                     onChange={(e) => setProfileFee(e.target.value)}
                     required
                     className="form-input"
                     style={{ paddingLeft: '32px' }}
                   />
                 </div>
                 {PRACTICE_AREA_FEES[profileSpeciality] && (
                   <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                     Suggested: ₹{PRACTICE_AREA_FEES[profileSpeciality].suggested.toLocaleString('en-IN')}
                   </p>
                 )}
               </div>
            </div>

            {/* License details indicator */}
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', background: 'var(--primary-glow)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color-glow)' }}>
              <Sparkles size={16} style={{ color: 'var(--primary)' }} />
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                License Number: <strong>{user?.barNumber}</strong>. To update registration licensing details, please contact system support.
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '12px', fontSize: '0.95rem', fontWeight: 700, marginTop: '8px' }}
              disabled={profileSaveLoading}
            >
              {profileSaveLoading ? 'Saving changes...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>
      ) : activeTab === 'slots' ? (
        /* SLOTS PUBLICATION & SCHEDULE PAGE */
        <div style={{ display: 'grid', gridTemplateColumns: '0.9fr 1.1fr', gap: '32px', alignItems: 'start' }}>
          
          {/* Slots Manager Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-panel" style={{ padding: '24px' }}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={18} style={{ color: 'var(--primary)' }} />
                <span>Publish availability Slot</span>
              </h3>

              <form onSubmit={handleAddSlot} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Date</label>
                  <input
                    type="date"
                    value={slotDate}
                    onChange={(e) => setSlotDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    required
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={14} style={{ color: 'var(--primary)' }} />
                    <span>30-Minute Consultation Window</span>
                  </label>
                  <select
                    value={slotTime}
                    onChange={(e) => setSlotTime(e.target.value)}
                    required
                    className="form-input"
                    style={{ height: '44px', fontWeight: 600, fontSize: '0.9rem' }}
                  >
                    {SLOT_WINDOWS_30MIN.map(w => (
                      <option key={w.start} value={w.start}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button 
                  type="submit" 
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={!user.isApproved}
                >
                  <Plus size={16} />
                  <span>Publish 30-min Slot</span>
                </button>
              </form>
            </div>

            {/* Slots List */}
            <div className="glass-panel" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '1.15rem', margin: 0 }}>Your Slots Schedule</h3>
              </div>
              {slots.length > 0 && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
                  {[
                    { key: 'all', label: 'All', count: slots.length },
                    { key: 'available', label: 'Available', count: slots.filter(s => s.status !== 'booked').length },
                    { key: 'booked', label: 'Booked', count: slots.filter(s => s.status === 'booked').length }
                  ].map(tab => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setSlotFilter(tab.key)}
                      className={`btn ${slotFilter === tab.key ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: '999px' }}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  ))}
                </div>
              )}
              {loadingSlots ? (
                <div style={{ textAlign: 'center', padding: '10px' }}>Loading...</div>
              ) : slots.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No slots published.</p>
              ) : (() => {
                const filteredSlots = slots.filter(s =>
                  slotFilter === 'all' ? true : slotFilter === 'booked' ? s.status === 'booked' : s.status !== 'booked'
                );
                if (filteredSlots.length === 0) {
                  return <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No {slotFilter} slots.</p>;
                }
                return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '460px', overflowY: 'auto', paddingRight: '4px' }}>
                  {filteredSlots.map(slot => (
                    <div key={slot._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'rgba(15, 23, 42, 0.02)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                      <div style={{ fontSize: '0.85rem' }}>
                        <strong>{slot.date}</strong> @ {slot.startTime} - {slot.endTime}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {slot.status === 'booked' ? (
                          <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Booked</span>
                        ) : (
                          <>
                            <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>Available</span>
                            <button 
                              onClick={() => handleDeleteSlot(slot._id)} 
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                );
              })()}
            </div>
          </div>
        </div>
      ) : activeTab === 'chats' ? (
        /* DEDICATED CHATS PAGE */
        (() => {
          const chatAppts = appointments.filter(a => a.paymentStatus === 'paid' && (a.status === 'accepted' || a.status === 'completed'));
          const currentChat = selectedChatAppt ? (chatAppts.find(a => a._id === selectedChatAppt._id) || null) : null;
          return (
            <div style={{ display: 'grid', gridTemplateColumns: currentChat ? '0.85fr 1.15fr' : '1fr', gap: '28px', alignItems: 'start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <h3 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', margin: 0 }}>
                  Client Consultation Chats
                </h3>
                {chatAppts.length === 0 ? (
                  <div className="glass-panel" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <MessageSquare size={32} style={{ color: '#64748b', marginBottom: '10px', opacity: 0.6 }} />
                    <p style={{ margin: 0 }}>No active paid consultations available for chat yet.</p>
                  </div>
                ) : (
                  chatAppts.map(appt => {
                    const isSelected = currentChat?._id === appt._id;
                    return (
                      <div
                        key={appt._id}
                        onClick={() => setSelectedChatAppt(isSelected ? null : appt)}
                        className="glass-panel"
                        style={{
                          padding: '16px',
                          cursor: 'pointer',
                          borderColor: isSelected ? 'var(--primary)' : 'var(--border-color)',
                          background: isSelected ? 'rgba(15, 118, 110, 0.05)' : undefined,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '1rem' }}>{appt.clientId?.name || 'Client'}</strong>
                          <span className={`badge ${appt.status === 'completed' ? 'badge-success' : 'badge-warning'}`} style={{ textTransform: 'capitalize' }}>
                            {appt.status}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {appt.date} @ {appt.startTime}
                        </span>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {appt.caseDescription}
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveConsult(appt);
                            }}
                            className="btn btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                          >
                            Open Legal Opinion & Docs
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {currentChat && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedChatAppt(null)}
                      className="btn btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                    >
                      Close Chat
                    </button>
                  </div>
                  <ChatRoom
                    appointmentId={currentChat._id}
                    currentUser={user}
                    partnerName={currentChat.clientId?.name}
                  />
                </div>
              )}
            </div>
          );
        })()
      ) : (
        /* CONSULTATIONS / BOOKINGS PAGE */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h3 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', margin: 0 }}>Consultation Booking Requests</h3>

            {!loadingAppts && appointments.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { key: 'all', label: 'All', count: appointments.length },
                  { key: 'pending', label: 'Pending', count: appointments.filter(a => a.status === 'pending').length },
                  { key: 'accepted', label: 'Accepted', count: appointments.filter(a => a.status === 'accepted').length },
                  { key: 'completed', label: 'Completed', count: appointments.filter(a => a.status === 'completed').length },
                  { key: 'cancelled', label: 'Cancelled / Rejected', count: appointments.filter(a => a.status === 'cancelled' || a.status === 'rejected').length }
                ].map(cat => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setBookingFilter(cat.key)}
                    className={`btn ${bookingFilter === cat.key ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '999px' }}
                  >
                    {cat.label} ({cat.count})
                  </button>
                ))}
              </div>
            )}

            {loadingAppts ? (
              <div style={{ textAlign: 'center', padding: '40px' }}>Loading queue...</div>
            ) : appointments.length === 0 ? (
              <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Clock size={32} style={{ color: '#64748b', marginBottom: '12px' }} />
                <p>No active booking requests in queue.</p>
              </div>
            ) : (() => {
              const getApptPriority = (a) => {
                if (a.status === 'accepted' && a.paymentStatus === 'paid') return 0;
                if (a.status === 'pending' || a.status === 'accepted') return 1;
                if (a.status === 'completed') return 2;
                return 3; // cancelled, rejected, others
              };
              const filteredAppointments = [...appointments]
                .sort((a, b) => getApptPriority(a) - getApptPriority(b))
                .filter(appt => {
                  if (bookingFilter === 'all') return true;
                  if (bookingFilter === 'cancelled') return appt.status === 'cancelled' || appt.status === 'rejected';
                  return appt.status === bookingFilter;
                });
              if (filteredAppointments.length === 0) {
                return (
                  <div className="glass-panel" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <p style={{ margin: 0 }}>No {bookingFilter === 'cancelled' ? 'cancelled or rejected' : bookingFilter} bookings.</p>
                  </div>
                );
              }
              return filteredAppointments.map(appt => (
                <div key={appt._id} className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <h4 style={{ fontSize: '1.1rem', margin: 0 }}>{appt.clientId?.name || 'Client'}</h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{appt.clientId?.email}</p>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', marginBottom: '4px' }}>
                        <span className="badge badge-primary">{appt.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}</span>
                        <span className="badge badge-warning" style={{ textTransform: 'capitalize' }}>{appt.status}</span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{appt.date} @ {appt.startTime}</span>
                    </div>
                  </div>

                  <div style={{ background: 'rgba(15, 23, 42, 0.02)', padding: '10px 14px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <strong>Case Inquiry:</strong> {appt.caseDescription}
                  </div>

                  {/* Action buttons */}
                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '12px', marginTop: '4px' }}>
                    {appt.status === 'pending' && (
                      <>
                        <button 
                          onClick={() => handleUpdateStatus(appt._id, 'rejected')} 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#ef4444' }}
                        >
                          <X size={14} /> Reject
                        </button>
                        <button 
                          onClick={() => handleUpdateStatus(appt._id, 'accepted')} 
                          className="btn btn-primary" 
                          style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                        >
                          <Check size={14} /> Accept
                        </button>
                      </>
                    )}

                    {appt.status === 'accepted' && appt.paymentStatus === 'paid' && (
                      <button 
                        onClick={() => setActiveConsult(appt)} 
                        className="btn btn-primary" 
                        style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                      >
                        <Clock size={14} />
                        <span>Enter Consultation Panel</span>
                      </button>
                    )}

                    {appt.status === 'completed' && (
                      <span className="badge badge-success" style={{ padding: '6px 12px' }}>Consultation Finished</span>
                    )}

                    {(appt.status === 'cancelled' || appt.status === 'rejected') && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <span className="badge badge-danger" style={{ padding: '6px 12px' }}>
                          {appt.status === 'rejected' ? 'Appointment Rejected' : 'Appointment Cancelled'}
                        </span>
                        <button
                          onClick={() => handleDeleteAppointment(appt._id)}
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#ef4444', borderColor: 'rgba(239,68,68,0.25)', display: 'flex', alignItems: 'center', gap: '5px' }}
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ));
            })()}
        </div>
      )}

      {/* CLIENT CASE DOCUMENT REVIEW MODAL FOR LAWYER */}
      {selectedClientReport && (
        <Modal
          isOpen={selectedClientReport !== null}
          onClose={() => setSelectedClientReport(null)}
          title={`Legal Document Review: ${selectedClientReport.fileName}`}
          maxWidth="850px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '78vh', overflowY: 'auto', paddingRight: '4px', boxSizing: 'border-box' }}>
            
            {/* Severity Warning Alert Box */}
            {selectedClientReport.analysis?.requires_urgent_attention && (
              <div style={{ background: 'rgba(239, 68, 68, 0.07)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', padding: '14px', borderRadius: '12px', display: 'flex', gap: '10px' }}>
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ fontSize: '0.92rem', display: 'block', marginBottom: '2px' }}>Urgent Legal Concern</strong>
                  <span style={{ fontSize: '0.85rem' }}>{selectedClientReport.analysis?.urgent_reason}</span>
                </div>
              </div>
            )}

            {/* Navigation Tabs */}
            <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              <button 
                type="button"
                onClick={() => setReportDetailTab('insights')} 
                className={`btn ${reportDetailTab === 'insights' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '6px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
              >
                AI Insights & Summary
              </button>
              <button 
                type="button"
                onClick={() => setReportDetailTab('findings')} 
                className={`btn ${reportDetailTab === 'findings' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '6px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
              >
                Key Case Issues ({selectedClientReport.analysis?.key_issues?.length || 0})
              </button>
            </div>

            {reportDetailTab === 'insights' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ background: 'rgba(15, 118, 110, 0.03)', border: '1px solid rgba(15, 118, 110, 0.1)', padding: '16px', borderRadius: '8px' }}>
                  <h4 style={{ margin: '0 0 6px', fontSize: '0.95rem', color: 'var(--primary)' }}>Client Friendly Explanation</h4>
                  <p style={{ fontSize: '0.88rem', margin: 0, lineHeight: '1.5', color: 'var(--text-main)' }}>
                    {selectedClientReport.analysis?.client_friendly_explanation}
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: '16px' }}>
                  <div className="glass-panel" style={{ padding: '16px' }}>
                    <h4 style={{ margin: '0 0 6px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>Case Summary</h4>
                    <p style={{ fontSize: '0.85rem', margin: 0, lineHeight: '1.4', color: 'var(--text-muted)' }}>
                      {selectedClientReport.analysis?.summary}
                    </p>
                  </div>
                  <div className="glass-panel" style={{ padding: '16px' }}>
                    <h4 style={{ margin: '0 0 6px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>AI Potential Concerns</h4>
                    <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.84rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {selectedClientReport.analysis?.potential_issues?.map((c, i) => (
                        <li key={i}>{c}</li>
                      )) || <li>No concerns flagged.</li>}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {reportDetailTab === 'findings' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {selectedClientReport.analysis?.key_issues?.length > 0 ? (
                  selectedClientReport.analysis.key_issues.map((f, idx) => (
                    <div 
                      key={idx} 
                      style={{ 
                        background: 'rgba(245, 158, 11, 0.03)', 
                        border: '1px solid rgba(245, 158, 11, 0.15)', 
                        borderLeft: '4px solid #f59e0b', 
                        padding: '12px', 
                        borderRadius: '8px',
                        display: 'grid',
                        gridTemplateColumns: '1.5fr 1fr 1fr 2fr',
                        gap: '10px',
                        alignItems: 'start'
                      }}
                    >
                      <div>
                        <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Finding</span>
                        <strong style={{ fontSize: '0.84rem' }}>{f.finding}</strong>
                      </div>
                      <div>
                        <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Value</span>
                        <span style={{ fontSize: '0.84rem', color: '#ef4444', fontWeight: 700 }}>{f.value}</span>
                      </div>
                      <div>
                        <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Ref Range</span>
                        <span style={{ fontSize: '0.84rem' }}>{f.legal_standard}</span>
                      </div>
                      <div>
                        <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Legal Note</span>
                        <p style={{ fontSize: '0.8rem', margin: 0, color: 'var(--text-muted)', lineHeight: '1.3' }}>{f.explanation}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p style={{ fontSize: '0.88rem', color: '#10b981', textAlign: 'center' }}>All case elements reviewed with no critical issues.</p>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '14px', marginTop: '6px' }}>
              <div>
                {selectedClientReport.fileUrl && (
                  <a 
                    href={selectedClientReport.fileUrl} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="btn btn-secondary" 
                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                  >
                    Download Original PDF
                  </a>
                )}
              </div>
              <button 
                type="button"
                onClick={() => setSelectedClientReport(null)} 
                className="btn btn-primary"
              >
                Close Review
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
}
