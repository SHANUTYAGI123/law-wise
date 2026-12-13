import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import ChatRoom from '../components/ChatRoom';
import Modal from '../components/Modal';
import { updateHashRoute } from '../utils/urlState';
import { Calendar, CreditCard, MessageSquare, FileText, XCircle, Sparkles, Download, Scale, AlertTriangle, Upload, Trash2, ArrowRight, Zap, CheckCircle, Lock, Shield, Star } from 'lucide-react';

export default function ClientDashboard({ API_URL, subRoute = '', params = {} }) {
  const { user, token } = useAuth();

  // Bookings list
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingFilter, setBookingFilterState] = useState(params?.filter || 'all'); // 'all' | 'unpaid' | 'active' | 'completed' | 'cancelled'

  // Selected Chat Session
  const [activeConsultation, setActiveConsultationState] = useState(null);

  // Selected AI Summary / Notes
  const [selectedAIReview, setSelectedAIReviewState] = useState(null);

  // Rate Advocate Modal State
  const [ratingAppt, setRatingApptState] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [ratingFeedback, setRatingFeedback] = useState({ type: '', text: '' });

  // Payment State
  const [payingAppt, setPayingApptState] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [isMockPayment, setIsMockPayment] = useState(true);
  const [orderData, setOrderData] = useState(null);

  // Case Documents State
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [selectedReport, setSelectedReport] = useState(null);
  const [chatMessage, setChatMessage] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Lawyer Confidentiality & Assignment State
  const [uploadLawyerId, setUploadLawyerId] = useState('');
  const [availableLawyers, setAvailableLawyers] = useState([]);
  const [updatingPermId, setUpdatingPermId] = useState(null);

  // Tabs: 'appointments' or 'reports'
  const resolveClientTab = (route) => (route === 'documents' || route === 'reports' ? 'reports' : 'appointments');
  const [activeTab, setActiveTabState] = useState(() => resolveClientTab(subRoute));

  const syncClientUrl = (tab, overrides = {}) => {
    const basePath = tab === 'reports' ? '#/dashboard/documents' : '#/dashboard/consultations';
    updateHashRoute(basePath, {
      filter: overrides.filter !== undefined ? overrides.filter : (bookingFilter !== 'all' ? bookingFilter : ''),
      chat: overrides.chat !== undefined ? overrides.chat : (activeConsultation?._id || ''),
      pay: overrides.pay !== undefined ? overrides.pay : (payingAppt?._id || ''),
      rate: overrides.rate !== undefined ? overrides.rate : (ratingAppt?._id || ''),
      summary: overrides.summary !== undefined ? overrides.summary : (selectedAIReview?._id || '')
    });
  };

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    syncClientUrl(tab);
  };

  const setBookingFilter = (f) => {
    setBookingFilterState(f);
    syncClientUrl(activeTab, { filter: f === 'all' ? '' : f });
  };

  const setActiveConsultation = (apptOrUpdater) => {
    if (typeof apptOrUpdater === 'function') {
      setActiveConsultationState(apptOrUpdater);
      return;
    }
    setActiveConsultationState(apptOrUpdater);
    syncClientUrl(activeTab, { chat: apptOrUpdater?._id || '' });
  };

  const setPayingAppt = (appt) => {
    setPayingApptState(appt);
    syncClientUrl(activeTab, { pay: appt?._id || '' });
  };

  const setRatingAppt = (appt) => {
    setRatingApptState(appt);
    syncClientUrl(activeTab, { rate: appt?._id || '' });
  };

  const setSelectedAIReview = (appt) => {
    setSelectedAIReviewState(appt);
    syncClientUrl(activeTab, { summary: appt?._id || '' });
  };

  useEffect(() => {
    if (subRoute) {
      setActiveTabState(resolveClientTab(subRoute));
    }
  }, [subRoute]);

  useEffect(() => {
    if (params?.filter && params.filter !== bookingFilter) setBookingFilterState(params.filter);
    if (!params?.filter && bookingFilter !== 'all') setBookingFilterState('all');
    if (appointments.length > 0) {
      if (params?.chat) {
        const found = appointments.find(a => a._id === params.chat);
        if (found && activeConsultation?._id !== found._id) setActiveConsultationState(found);
      } else if (activeConsultation) {
        setActiveConsultationState(null);
      }
      if (params?.rate) {
        const found = appointments.find(a => a._id === params.rate);
        if (found && ratingAppt?._id !== found._id) setRatingApptState(found);
      } else if (ratingAppt) {
        setRatingApptState(null);
      }
      if (params?.summary) {
        const found = appointments.find(a => a._id === params.summary);
        if (found && selectedAIReview?._id !== found._id) setSelectedAIReviewState(found);
      } else if (selectedAIReview) {
        setSelectedAIReviewState(null);
      }
    }
  }, [params?.filter, params?.chat, params?.rate, params?.summary, appointments]);
  const [detailTab, setDetailTab] = useState('insights'); // insights, findings, chat

  useEffect(() => {
    fetchMyConsultations();
    fetchMyReports();
    fetchLawyersList();
  }, []);

  const fetchLawyersList = async () => {
    try {
      const res = await fetch(`${API_URL}/lawyers`);
      if (res.ok) {
        const data = await res.json();
        setAvailableLawyers(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error loading lawyers list:', err);
    }
  };

  // Derive unique hired lawyers from client's appointments
  const hiredLawyerMap = React.useMemo(() => {
    const map = new Map();
    (appointments || []).forEach(a => {
      const l = a.lawyer || a.lawyerId;
      if (l && (l._id || l.id)) {
        const id = l._id || l.id;
        const name = l.name || 'Advocate';
        const practiceArea = l.practiceArea || '';
        map.set(id, { id, name, practiceArea, isHired: true });
      }
    });
    return map;
  }, [appointments]);

  // Combined options: Hired advocates first, then other verified advocates
  const lawyerOptions = React.useMemo(() => {
    const list = [];
    const seen = new Set();

    hiredLawyerMap.forEach(l => {
      seen.add(l.id);
      list.push(l);
    });

    (availableLawyers || []).forEach(l => {
      const id = l._id || l.id;
      if (id && !seen.has(id)) {
        seen.add(id);
        list.push({
          id,
          name: l.name || 'Advocate',
          practiceArea: l.practiceArea || '',
          isHired: false
        });
      }
    });

    return list;
  }, [hiredLawyerMap, availableLawyers]);

  // Polling ref to handle background status updates without multiple intervals
  const pollingRef = React.useRef(null);
  const [retryingId, setRetryingId] = useState(null);

  const fetchMyReports = async (isBackground = false) => {
    if (!isBackground) setLoadingReports(true);
    try {
      const res = await fetch(`${API_URL}/reports`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setReports(data);

        // Keep selectedReport synchronized if open in modal
        setSelectedReport(prev => {
          if (!prev) return null;
          const fresh = data.find(r => (r._id || r.id) === (prev._id || prev.id));
          return fresh || prev;
        });

        // If any report is currently processing, poll periodically
        const hasProcessing = data.some(r => r.status === 'processing');
        if (hasProcessing) {
          if (pollingRef.current) clearTimeout(pollingRef.current);
          pollingRef.current = setTimeout(() => {
            fetchMyReports(true);
          }, 3000);
        }
      }
    } catch (err) {
      console.error('Error loading reports:', err);
    } finally {
      if (!isBackground) setLoadingReports(false);
    }
  };

  useEffect(() => {
    const syncConsultations = () => {
      if (document.visibilityState === 'visible') {
        fetchMyConsultations(true);
        fetchMyReports(true);
      }
    };
    const intervalId = setInterval(syncConsultations, 8000);
    window.addEventListener('focus', syncConsultations);
    document.addEventListener('visibilitychange', syncConsultations);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncConsultations);
      document.removeEventListener('visibilitychange', syncConsultations);
      if (pollingRef.current) clearTimeout(pollingRef.current);
    };
  }, []);

  const handlePdfUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert('Only PDF legal documents are supported.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('File size exceeds the 5MB limit.');
      return;
    }

    setUploading(true);
    setUploadProgress('Reading PDF file...');

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setUploadProgress('Uploading document...');
        const base64 = reader.result;

        const chosen = lawyerOptions.find(l => l.id === uploadLawyerId);
        const assignedName = uploadLawyerId === 'all'
          ? 'All Hired Lawyers'
          : (chosen ? chosen.name : 'Private (Only Me)');

        const res = await fetch(`${API_URL}/reports/upload`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            fileBase64: base64,
            fileName: file.name,
            assignedLawyerId: uploadLawyerId || null,
            assignedLawyerName: assignedName
          })
        });

        const data = await res.json();
        if (res.ok) {
          fetchMyReports();
          const targetMsg = uploadLawyerId === 'all'
            ? 'Shared with all your booked advocates.'
            : uploadLawyerId
              ? `Privileged confidentiality assigned exclusively to Adv. ${assignedName}.`
              : 'Stored privately in your personal vault (no advocate access).';

          if (res.status === 202 || data.status === 'processing') {
            alert(`Document uploaded! AI analysis has started in the background.\n\n${targetMsg}\n\nThe findings will appear automatically when analysis completes.`);
          } else {
            alert(`Document analyzed successfully!\n\n${targetMsg}`);
          }
        } else {
          alert(data.message || 'Failed to upload and analyze report.');
        }
      } catch (err) {
        console.error(err);
        alert('Network error occurred during document upload.');
      } finally {
        setUploading(false);
        setUploadProgress('');
        if (e.target) e.target.value = '';
      }
    };
    reader.onerror = () => {
      alert('Error reading PDF file.');
      setUploading(false);
      setUploadProgress('');
      if (e.target) e.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleRetryReport = async (reportId) => {
    setRetryingId(reportId);
    try {
      const res = await fetch(`${API_URL}/reports/${reportId}/retry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        fetchMyReports();
        alert('AI analysis restarted in background. Status will update automatically.');
      } else {
        alert(data.message || 'Failed to restart document analysis.');
      }
    } catch (err) {
      console.error('Retry report error:', err);
      alert('Network error attempting to restart analysis.');
    } finally {
      setRetryingId(null);
    }
  };

  const handleUpdateDocumentPermission = async (reportId, newLawyerId) => {
    setUpdatingPermId(reportId);
    try {
      const chosen = lawyerOptions.find(l => l.id === newLawyerId);
      const newName = newLawyerId === 'all'
        ? 'All Hired Lawyers'
        : (chosen ? chosen.name : 'Private (Only Me)');

      const res = await fetch(`${API_URL}/reports/${reportId}/assign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          assignedLawyerId: newLawyerId || null,
          assignedLawyerName: newName
        })
      });

      if (res.ok) {
        const updated = await res.json();
        setReports(prev => prev.map(r => r._id === reportId ? updated : r));
        if (selectedReport?._id === reportId) {
          setSelectedReport(updated);
        }
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to update document sharing permission.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating document sharing permissions.');
    } finally {
      setUpdatingPermId(null);
    }
  };

  const handleSendChat = async (reportId) => {
    if (!chatMessage.trim()) return;

    setChatLoading(true);
    try {
      const res = await fetch(`${API_URL}/reports/${reportId}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ message: chatMessage })
      });

      if (res.ok) {
        const data = await res.json();
        // Update selectedReport state
        setSelectedReport(prev => ({
          ...prev,
          chatHistory: data.chatHistory
        }));
        // Update in reports list
        setReports(prev => prev.map(r => r._id === reportId ? { ...r, chatHistory: data.chatHistory } : r));
        setChatMessage('');
      } else {
        const data = await res.json();
        alert(data.message || 'AI chat helper failed.');
      }
    } catch (err) {
      console.error(err);
      alert('Network error communicating with AI.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleDeleteReport = async (reportId) => {
    if (!window.confirm('Delete this document and its AI analysis? This action is permanent.')) return;

    try {
      const res = await fetch(`${API_URL}/reports/${reportId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchMyReports();
        if (selectedReport?._id === reportId) {
          setSelectedReport(null);
        }
      } else {
        alert('Failed to delete report.');
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const fetchMyConsultations = async (isBackground = false) => {
    if (!isBackground) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await fetch(`${API_URL}/appointments/my-bookings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAppointments(data);
        setActiveConsultation(prev => {
          if (!prev) return null;
          const fresh = Array.isArray(data) ? data.find(a => a._id === prev._id) : null;
          return fresh || prev;
        });
        const pendingPayId = sessionStorage.getItem('pendingPayAppointmentId');
        if (pendingPayId && Array.isArray(data)) {
          sessionStorage.removeItem('pendingPayAppointmentId');
          const targetAppt = data.find(a => a._id === pendingPayId && a.paymentStatus === 'pending');
          if (targetAppt) {
            handleStartPayment(targetAppt);
          }
        }
      } else if (!isBackground) {
        let errData = {};
        try { errData = await res.json(); } catch { /* ignore non-JSON errors */ }
        setError(errData?.message || 'Failed to retrieve bookings.');
      }
    } catch (err) {
      console.error(err);
      if (!isBackground) {
        setError('Connection failure. Could not reload dashboard.');
      }
    } finally {
      if (!isBackground) {
        setLoading(false);
      }
    }
  };

  // Delete Cancelled/Rejected Appointment
  const handleDeleteAppointment = async (apptId) => {
    if (!window.confirm('Permanently delete this cancelled consultation from your history?')) return;
    try {
      const res = await fetch(`${API_URL}/appointments/${apptId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchMyConsultations(true);
      } else {
        const data = await res.json();
        alert(data.message || 'Could not delete consultation.');
      }
    } catch (err) {
      console.error(err);
      alert('Error connecting to server.');
    }
  };

  // Cancel Appointment
  const handleCancelAppointment = async (apptId) => {
    if (!window.confirm('Are you sure you want to cancel this consultation? If paid, a refund request will be filed.')) return;

    try {
      const res = await fetch(`${API_URL}/appointments/${apptId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status: 'cancelled',
          cancellationReason: 'Cancelled by client from portal.'
        })
      });

      if (res.ok) {
        fetchMyConsultations();
      } else {
        const data = await res.json();
        alert(data.message || 'Failed to cancel appointment.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating status.');
    }
  };

  // Complete Payment (Razorpay sandbox simulator or real checkout setup)
  const handleStartPayment = async (appt) => {
    setPayingAppt(appt);
    setPaymentSuccess(false);
    setPaymentLoading(true);
    setOrderData(null);
    try {
      const orderRes = await fetch(`${API_URL}/payments/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ appointmentId: appt._id })
      });

      const data = await orderRes.json();
      if (orderRes.ok) {
        setOrderData(data);
        setIsMockPayment(data.isMock);
      } else {
        alert(data.message || 'Failed to initialize payment.');
        setPayingAppt(null);
      }
    } catch (err) {
      console.error(err);
      alert('Error connecting to payment gateway.');
      setPayingAppt(null);
    } finally {
      setPaymentLoading(false);
    }
  };

  // Instant Test Simulator (bypasses card entry during development and test mode)
  const handleSimulatePayment = async (targetAppt = null) => {
    const apptToPay = targetAppt || payingAppt;
    if (!apptToPay) return;
    setPaymentLoading(true);
    try {
      const verifyRes = await fetch(`${API_URL}/payments/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          appointmentId: apptToPay._id,
          simulateSuccess: true
        })
      });

      if (verifyRes.ok) {
        setPaymentSuccess(true);
        setTimeout(() => {
          setPayingAppt(null);
          fetchMyConsultations();
        }, 1200);
      } else {
        const verifyData = await verifyRes.json();
        throw new Error(verifyData.message || 'Payment simulation failed');
      }
    } catch (err) {
      console.error(err);
      alert('Error during simulated payment: ' + err.message);
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleProcessPayment = async () => {
    if (!orderData) {
      alert('Payment order details not loaded yet. Please try again.');
      return;
    }
    setPaymentLoading(true);
    try {
      if (orderData.isMock) {
        console.log('Using simulated mock payment flow...');
        const verifyRes = await fetch(`${API_URL}/payments/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            appointmentId: payingAppt._id,
            simulateSuccess: true
          })
        });

        if (verifyRes.ok) {
          setPaymentSuccess(true);
          setTimeout(() => {
            setPayingAppt(null);
            fetchMyConsultations();
          }, 1500);
        } else {
          const verifyData = await verifyRes.json();
          throw new Error(verifyData.message || 'Payment verification failed');
        }
      } else {
        // Real/Test Razorpay Checkout Flow
        const options = {
          key: orderData.keyId,
          name: 'LawWise Legal Services',
          description: `Consultation Fee - Ref: ${payingAppt._id.slice(-6)}`,
          order_id: orderData.orderId,
          handler: async function (response) {
            setPaymentLoading(true);
            try {
              const verifyRes = await fetch(`${API_URL}/payments/verify`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                  appointmentId: payingAppt._id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature
                })
              });

              if (verifyRes.ok) {
                setPaymentSuccess(true);
                setTimeout(() => {
                  setPayingAppt(null);
                  fetchMyConsultations();
                }, 1500);
              } else {
                const verifyData = await verifyRes.json();
                alert(`Verification failed: ${verifyData.message || 'Signature check failed'}`);
              }
            } catch (err) {
              console.error(err);
              alert('Error during payment verification.');
            } finally {
              setPaymentLoading(false);
            }
          },
          prefill: {
            name: user?.name || '',
            email: user?.email || ''
          },
          theme: {
            color: '#0f766e'
          },
          modal: {
            ondismiss: function () {
              setPaymentLoading(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      }
    } catch (err) {
      console.error(err);
      alert(`Payment failed: ${err.message}`);
      setPaymentLoading(false);
    }
  };

  // Download PDF
  const handleOpenRatingModal = (appt) => {
    setRatingAppt(appt);
    setRatingValue(5);
    setRatingComment('');
    setRatingFeedback({ type: '', text: '' });
  };

  const handleSubmitRating = async (e) => {
    e.preventDefault();
    if (!ratingAppt?.lawyerId?._id) return;
    setRatingSubmitting(true);
    setRatingFeedback({ type: '', text: '' });
    try {
      const res = await fetch(`${API_URL}/lawyers/${ratingAppt.lawyerId._id}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          rating: ratingValue,
          comment: ratingComment,
          appointmentId: ratingAppt._id
        })
      });
      const data = await res.json();
      if (res.ok) {
        setRatingFeedback({ type: 'success', text: data.message || 'Feedback saved!' });
        setTimeout(() => {
          setRatingAppt(null);
          fetchMyConsultations(true);
        }, 1200);
      } else {
        setRatingFeedback({ type: 'error', text: data.message || 'Could not submit feedback.' });
      }
    } catch (err) {
      console.error(err);
      setRatingFeedback({ type: 'error', text: 'Server error saving feedback.' });
    } finally {
      setRatingSubmitting(false);
    }
  };

  const handleDownloadPDF = (apptId) => {
    window.open(`${API_URL}/appointments/${apptId}/legalOpinion/pdf?token=${token}`, '_blank');

    // Fallback: If opening in new tab requires query param auth, let's trigger native download:
    fetch(`${API_URL}/appointments/${apptId}/legalOpinion/pdf`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error('Failed to download');
        return res.blob();
      })
      .then(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `legalOpinion_${apptId.slice(-6)}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(err => console.error('Silent download fallback failed:', err));
  };

  // Download Invoice PDF
  const handleDownloadInvoice = (apptId) => {
    window.open(`${API_URL}/appointments/${apptId}/invoice/pdf?token=${token}`, '_blank');

    // Fallback: If opening in new tab requires query param auth, trigger native download:
    fetch(`${API_URL}/appointments/${apptId}/invoice/pdf`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error('Failed to download');
        return res.blob();
      })
      .then(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice_${apptId.slice(-6)}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(err => console.error('Silent download fallback failed:', err));
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending': return <span className="badge badge-warning">Pending Payment</span>;
      case 'accepted': return <span className="badge badge-primary">Approved</span>;
      case 'rejected': return <span className="badge badge-danger">Rejected</span>;
      case 'completed': return <span className="badge badge-success">Completed</span>;
      case 'cancelled': return <span className="badge badge-danger">Cancelled</span>;
      default: return <span className="badge badge-secondary">{status}</span>;
    }
  };

  const getPaymentStatusBadge = (status) => {
    switch (status) {
      case 'pending': return <span className="badge badge-warning" style={{ opacity: 0.8 }}>Unpaid</span>;
      case 'paid': return <span className="badge badge-success" style={{ opacity: 0.8 }}>Paid</span>;
      case 'refunded': return <span className="badge badge-danger" style={{ opacity: 0.8 }}>Refunded</span>;
      default: return null;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }} className="animate-fade-in">

      <div className="dashboard-banner glass-panel">
        <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>Client Dashboard</h2>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>Manage your consultations, join active rooms, and upload case documents for AI analysis.</p>
      </div>

      {/* Primary Dashboard Navigation Tabs */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginTop: '-12px' }}>
        <button
          onClick={() => setActiveTab('appointments')}
          className={`btn ${activeTab === 'appointments' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px' }}
        >
          <Calendar size={14} style={{ marginRight: '6px', display: 'inline-block', verticalAlign: 'middle' }} />
          <span style={{ verticalAlign: 'middle' }}>My Consultations</span>
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={`btn ${activeTab === 'reports' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px' }}
        >
          <Sparkles size={14} style={{ marginRight: '6px', display: 'inline-block', verticalAlign: 'middle' }} />
          <span style={{ verticalAlign: 'middle' }}>Case Documents</span>
        </button>
      </div>

      {error && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', padding: '12px', borderRadius: '8px', fontSize: '0.88rem' }}>
          {error}
        </div>
      )}

      {activeTab === 'appointments' ? (
        /* CONSULTATIONS TAB VIEW */
        <div style={{ display: 'grid', gridTemplateColumns: activeConsultation ? '1.1fr 0.9fr' : '1fr', gap: '32px', alignItems: 'start' }}>

          {/* Appointments List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h3 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', margin: 0 }}>Your Scheduled Consultations</h3>

            {!loading && appointments.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { key: 'all', label: 'All', count: appointments.length },
                  { key: 'unpaid', label: 'Unpaid', count: appointments.filter(a => a.paymentStatus === 'pending' && a.status !== 'cancelled' && a.status !== 'rejected').length },
                  { key: 'active', label: 'Active / Paid', count: appointments.filter(a => a.status === 'accepted' || (a.status === 'pending' && a.paymentStatus === 'paid')).length },
                  { key: 'completed', label: 'Completed', count: appointments.filter(a => a.status === 'completed').length },
                  { key: 'cancelled', label: 'Cancelled', count: appointments.filter(a => a.status === 'cancelled' || a.status === 'rejected').length }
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

            {loading ? (
              <div style={{ textAlign: 'center', padding: '40px' }}>
                <div style={{ width: '30px', height: '30px', border: '3px solid rgba(15, 118, 110, 0.15)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto' }}></div>
              </div>
            ) : appointments.length === 0 ? (
              <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Calendar size={32} style={{ color: '#64748b', marginBottom: '12px' }} />
                <p>No booked consultations found.</p>
                <a href="#/home" className="btn btn-primary" style={{ marginTop: '16px', fontSize: '0.85rem' }}>Find a Legal Expert</a>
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
                  if (bookingFilter === 'unpaid') return appt.paymentStatus === 'pending' && appt.status !== 'cancelled' && appt.status !== 'rejected';
                  if (bookingFilter === 'active') return appt.status === 'accepted' || (appt.status === 'pending' && appt.paymentStatus === 'paid');
                  if (bookingFilter === 'completed') return appt.status === 'completed';
                  if (bookingFilter === 'cancelled') return appt.status === 'cancelled' || appt.status === 'rejected';
                  return true;
                });
              if (filteredAppointments.length === 0) {
                return (
                  <div className="glass-panel" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <p style={{ margin: 0 }}>No consultations in this category.</p>
                  </div>
                );
              }
              return filteredAppointments.map(appt => (
                <div key={appt._id} className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                      <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(15, 118, 110, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Scale size={24} style={{ color: 'var(--primary)' }} />
                      </div>
                      <div>
                        <h4 style={{ fontSize: '1.1rem', margin: 0 }}>Adv. {appt.lawyerId?.name || 'Practitioner'}</h4>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{appt.lawyerId?.practiceArea || 'General Specialist'}</p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {getPaymentStatusBadge(appt.paymentStatus)}
                        {getStatusBadge(appt.status)}
                      </div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {appt.date} @ {appt.startTime}
                      </span>
                    </div>
                  </div>

                  {/* Case Details & AI Suggestion carrying card */}
                  <div style={{ background: 'rgba(15, 23, 42, 0.02)', padding: '12px 16px', borderRadius: '8px', borderLeft: '3px solid rgba(15, 23, 42, 0.1)', fontSize: '0.9rem' }}>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '4px' }}><strong>Case Inquiry / Details:</strong> {appt.caseDescription}</p>
                    {appt.aiPracticeAreaSuggestion && (
                      <p style={{ color: 'var(--primary)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Sparkles size={14} />
                        <span><strong>AI Match Suggestion:</strong> {appt.aiPracticeAreaSuggestion}</span>
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>

                    {/* Unpaid Booking Actions */}
                    {(appt.status === 'pending' || appt.status === 'accepted') && appt.paymentStatus === 'pending' && (
                      <>
                        <button
                          onClick={() => handleStartPayment(appt)}
                          className="btn btn-primary"
                          style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                        >
                          <CreditCard size={14} />
                          <span>Complete Payment</span>
                        </button>

                        <button
                          onClick={() => handleSimulatePayment(appt)}
                          className="btn btn-secondary"
                          style={{
                            padding: '8px 16px',
                            fontSize: '0.85rem',
                            color: '#10b981',
                            borderColor: 'rgba(16, 185, 129, 0.3)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: 'rgba(16, 185, 129, 0.05)'
                          }}
                          title="Instantly approve and confirm in test mode"
                        >
                          <Zap size={14} />
                          <span>Instant Test Confirm</span>
                        </button>
                      </>
                    )}

                    {/* Active Consultation Room Action */}
                    {appt.status === 'accepted' && appt.paymentStatus === 'paid' && (
                      <button
                        onClick={() => setActiveConsultation(
                          activeConsultation?._id === appt._id ? null : appt
                        )}
                        className="btn btn-primary"
                        style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                      >
                        <MessageSquare size={14} />
                        <span>
                          {activeConsultation?._id === appt._id ? 'Close Chat View' : 'Join Consultation Chat'}
                        </span>
                      </button>
                    )}

                    {/* Completed Consultation Actions */}
                    {appt.status === 'completed' && (
                      <>
                        {appt.aiSummary && (
                          <button
                            onClick={() => setSelectedAIReview(appt)}
                            className="btn btn-secondary"
                            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                          >
                            <Sparkles size={14} style={{ color: 'var(--primary)' }} />
                            <span>View Consultation Summary</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleDownloadPDF(appt._id)}
                          className="btn btn-primary"
                          style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                        >
                          <Download size={14} />
                          <span>Download Legal Opinion PDF</span>
                        </button>
                      </>
                    )}

                    {/* Rate Advocate Action for Paid / Completed Consultations */}
                    {(appt.paymentStatus === 'paid' && (appt.status === 'accepted' || appt.status === 'completed')) && (
                      <button
                        onClick={() => handleOpenRatingModal(appt)}
                        className="btn btn-secondary"
                        style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Star size={14} style={{ color: '#fbbf24', fill: '#fbbf24' }} />
                        <span>Rate Advocate</span>
                      </button>
                    )}

                    {/* Invoice Download Action for Paid/Completed */}
                    {(appt.paymentStatus === 'paid' || appt.paymentStatus === 'refunded') && (
                      <button
                        onClick={() => handleDownloadInvoice(appt._id)}
                        className="btn btn-secondary"
                        style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <FileText size={14} />
                        <span>Download Invoice</span>
                      </button>
                    )}

                    {/* Cancellation Action */}
                    {!['completed', 'cancelled', 'rejected'].includes(appt.status) && (
                      <button
                        onClick={() => handleCancelAppointment(appt._id)}
                        className="btn btn-secondary"
                        style={{ padding: '8px 16px', fontSize: '0.85rem', color: '#ef4444', borderColor: 'rgba(239,68,68,0.2)' }}
                      >
                        <XCircle size={14} />
                        <span>Cancel Appt</span>
                      </button>
                    )}

                    {/* Delete Cancelled / Rejected Consultation */}
                    {['cancelled', 'rejected'].includes(appt.status) && (
                      <button
                        onClick={() => handleDeleteAppointment(appt._id)}
                        className="btn btn-secondary"
                        style={{ padding: '8px 16px', fontSize: '0.85rem', color: '#ef4444', borderColor: 'rgba(239,68,68,0.25)', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Trash2 size={14} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ));
            })()}
          </div>

          {/* Real-time Consultation Chat Area (Right Hand Panel) */}
          {activeConsultation && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)' }}>Active Consultation Session</h3>
                <button
                  onClick={() => setActiveConsultation(null)}
                  className="btn btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                >
                  Close Chat Panel
                </button>
              </div>

              <ChatRoom
                appointmentId={activeConsultation._id}
                currentUser={user}
                partnerName={`Adv. ${activeConsultation.lawyerId?.name}`}
              />
            </div>
          )}
        </div>
      ) : (
        /* LEGAL CASE DOCUMENTS ANALYZER TAB VIEW */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }} className="animate-fade-in">

          {/* Advocate Confidentiality & Privacy Control */}
          <div
            className="glass-panel"
            style={{
              padding: '22px 26px',
              borderRadius: '16px',
              border: '1.5px solid rgba(15, 118, 110, 0.25)',
              background: 'linear-gradient(135deg, rgba(15, 118, 110, 0.05) 0%, rgba(255, 255, 255, 0.8) 100%)',
              boxShadow: '0 4px 20px -2px rgba(15, 118, 110, 0.06)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '20px' }}>
              <div style={{ flex: '1 1 340px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <Shield size={20} style={{ color: 'var(--primary)' }} />
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
                    Document Confidentiality & Advocate Sharing
                  </h4>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                  Choose which specific advocate has privileged access to this upload. Other advocates you have hired for different matters will <strong>NOT</strong> be able to view or access this file.
                </p>
              </div>

              <div style={{ flex: '1 1 300px', minWidth: '260px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', display: 'block', marginBottom: '6px' }}>
                  Assign Privileged Access To:
                </label>
                <select
                  value={uploadLawyerId}
                  onChange={(e) => setUploadLawyerId(e.target.value)}
                  className="form-control"
                  style={{
                    width: '100%',
                    fontSize: '0.88rem',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1.5px solid var(--primary)',
                    background: 'var(--card-bg, #fff)',
                    color: 'var(--text-main)',
                    fontWeight: 600
                  }}
                >
                  <option value="">🔒 Private (Personal Vault Only — No Advocate Access)</option>

                  {lawyerOptions.some(l => l.isHired) && (
                    <optgroup label="── My Booked Advocates ──">
                      {lawyerOptions.filter(l => l.isHired).map(l => (
                        <option key={l.id} value={l.id}>
                          ⚖️ Adv. {l.name} — {l.practiceArea || 'Advocate'}
                        </option>
                      ))}
                    </optgroup>
                  )}

                  {lawyerOptions.some(l => !l.isHired) && (
                    <optgroup label="── Other Verified Advocates ──">
                      {lawyerOptions.filter(l => !l.isHired).map(l => (
                        <option key={l.id} value={l.id}>
                          ⚖️ Adv. {l.name} — {l.practiceArea || 'Specialist'}
                        </option>
                      ))}
                    </optgroup>
                  )}

                  <option value="all">🌐 Share with ALL My Booked Advocates</option>
                </select>

                <div style={{
                  marginTop: '10px',
                  fontSize: '0.78rem',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  background: uploadLawyerId === '' ? 'rgba(100, 116, 139, 0.08)' : uploadLawyerId === 'all' ? 'rgba(234, 179, 8, 0.1)' : 'rgba(15, 118, 110, 0.08)',
                  color: uploadLawyerId === '' ? '#64748b' : uploadLawyerId === 'all' ? '#ca8a04' : 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  <Lock size={13} style={{ flexShrink: 0 }} />
                  {uploadLawyerId === '' ? (
                    <span><strong>Vault Mode:</strong> Document is strictly private for your AI review only.</span>
                  ) : uploadLawyerId === 'all' ? (
                    <span><strong>Shared:</strong> All advocates you have booked consultations with can review this.</span>
                  ) : (
                    <span><strong>Confidential:</strong> Privileged strictly to <strong>Adv. {lawyerOptions.find(l => l.id === uploadLawyerId)?.name || 'Selected Advocate'}</strong>.</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Drag & Drop Upload Zone */}
          <div
            className="glass-panel"
            style={{
              padding: '36px',
              border: '2px dashed var(--primary)',
              borderRadius: '16px',
              textAlign: 'center',
              background: uploading ? 'rgba(15, 118, 110, 0.04)' : 'rgba(255, 255, 255, 0.4)',
              cursor: uploading ? 'not-allowed' : 'pointer',
              position: 'relative',
              transition: 'all 0.3s ease'
            }}
          >
            {uploading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                <div style={{ width: '40px', height: '40px', border: '3px solid rgba(15, 118, 110, 0.15)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                <div>
                  <h4 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: '0 0 4px' }}>AI Legal Analyzer Active</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>{uploadProgress}</p>
                </div>
              </div>
            ) : (
              <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', margin: 0 }}>
                <div style={{ padding: '14px', borderRadius: '50%', background: 'rgba(15, 118, 110, 0.08)', color: 'var(--primary)' }}>
                  <Upload size={32} />
                </div>
                <div>
                  <h4 style={{ fontSize: '1.2rem', color: 'var(--text-main)', margin: '0 0 4px' }}>Upload Legal Case Document (PDF)</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '0 0 12px' }}>Drag & drop or browse your local files (PDF only, max 5MB)</p>
                  <span className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '6px 16px' }}>Select File</span>
                </div>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handlePdfUpload}
                  style={{ display: 'none' }}
                />
              </label>
            )}
          </div>

          {/* List of Analyzed Reports */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', margin: 0 }}>
              Analyzed Case Documents ({reports.length})
            </h3>

            {loadingReports ? (
              <div style={{ textAlign: 'center', padding: '40px' }}>
                <div style={{ width: '24px', height: '24px', border: '2px solid rgba(15, 118, 110, 0.15)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto' }}></div>
              </div>
            ) : reports.length === 0 ? (
              <div className="glass-panel" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <FileText size={36} style={{ color: '#64748b', marginBottom: '12px', opacity: 0.7 }} />
                <p style={{ fontSize: '0.95rem', margin: 0 }}>No analyzed legal documents yet.</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)', margin: '4px 0 0' }}>Upload your case documents for AI-powered legal analysis and insights.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                {reports.map(report => {
                  const reportId = report._id || report.id;
                  const isProcessing = report.status === 'processing';
                  const isFailed = report.status === 'failed';
                  const isCompleted = !isProcessing && !isFailed;

                  const severityColors = {
                    low: { bg: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', text: '#10b981' },
                    medium: { bg: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.3)', text: '#f59e0b' },
                    high: { bg: 'rgba(249, 115, 22, 0.12)', border: '1px solid rgba(249, 115, 22, 0.3)', text: '#f97316' },
                    critical: { bg: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.4)', text: '#ef4444', pulse: true }
                  };

                  let badge = { text: `${report.analysis?.severity || "Normal"} Severity`, bg: 'rgba(100, 116, 139, 0.12)', border: '1px solid rgba(100, 116, 139, 0.3)', color: '#64748b' };
                  if (isProcessing) {
                    badge = { text: 'Analyzing...', bg: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.4)', color: '#3b82f6', pulse: true };
                  } else if (isFailed) {
                    badge = { text: 'Analysis Failed', bg: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.4)', color: '#ef4444' };
                  } else if (severityColors[report.analysis?.severity]) {
                    const c = severityColors[report.analysis?.severity];
                    badge = { text: `${report.analysis?.severity} Severity`, bg: c.bg, border: c.border, color: c.text, pulse: c.pulse };
                  }

                  return (
                    <div
                      key={reportId}
                      className="glass-panel"
                      style={{
                        padding: '20px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '14px',
                        border: isFailed
                          ? '1px solid rgba(239, 68, 68, 0.3)'
                          : isProcessing
                            ? '1px solid rgba(59, 130, 246, 0.4)'
                            : (badge.pulse ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid var(--border-color)'),
                        boxShadow: badge.pulse ? '0 0 12px rgba(239, 68, 68, 0.08)' : 'none'
                      }}
                    >
                      <div>
                        {/* Header: Report Type & Status / Severity Badge */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary)', letterSpacing: '0.05em' }}>
                            {isProcessing ? 'AI Processing' : (report.analysis?.document_type || "Legal Analysis")}
                          </span>
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 900,
                              textTransform: 'uppercase',
                              padding: '2px 8px',
                              borderRadius: '12px',
                              backgroundColor: badge.bg,
                              color: badge.color,
                              border: badge.border,
                              animation: badge.pulse ? 'pulse-glow 1.5s infinite' : 'none'
                            }}
                          >
                            {badge.text}
                          </span>
                        </div>

                        {/* Title: File Name */}
                        <h4 style={{ fontSize: '1.05rem', margin: '0 0 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {report.fileName}
                        </h4>

                        {/* Date uploaded */}
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-dim)', margin: '0 0 12px' }}>
                          Uploaded {new Date(report.createdAt).toLocaleDateString()}
                        </p>

                        {/* Quick summary snippet or error/progress notice */}
                        {isProcessing ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#3b82f6', fontSize: '0.85rem', padding: '8px 10px', background: 'rgba(59, 130, 246, 0.06)', borderRadius: '6px' }}>
                            <span style={{ width: '12px', height: '12px', border: '2px solid rgba(59,130,246,0.3)', borderTopColor: '#3b82f6', borderRadius: '50%', display: 'inline-block', animation: 'spin 1s linear infinite' }} />
                            <span>AI analysis is in progress...</span>
                          </div>
                        ) : isFailed ? (
                          <div style={{ color: '#ef4444', fontSize: '0.82rem', background: 'rgba(239, 68, 68, 0.06)', padding: '8px 10px', borderRadius: '6px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                            <strong>Analysis issue:</strong> {report.error || 'AI document analysis could not be completed.'}
                          </div>
                        ) : (
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, lineClamp: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {report.analysis?.summary}
                          </p>
                        )}
                      </div>

                      {/* Privileged Sharing Badge & Quick Reassign */}
                      <div
                        style={{
                          padding: '8px 12px',
                          background: report.assignedLawyerId === 'all'
                            ? 'rgba(234, 179, 8, 0.08)'
                            : report.assignedLawyerId
                              ? 'rgba(15, 118, 110, 0.07)'
                              : 'rgba(100, 116, 139, 0.08)',
                          border: `1px solid ${report.assignedLawyerId === 'all'
                            ? 'rgba(234, 179, 8, 0.25)'
                            : report.assignedLawyerId
                              ? 'rgba(15, 118, 110, 0.22)'
                              : 'rgba(100, 116, 139, 0.2)'
                            }`,
                          borderRadius: '8px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          marginTop: '6px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: report.assignedLawyerId ? 'var(--primary)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Lock size={12} />
                            {report.assignedLawyerId === 'all' ? 'Shared with All Advocates' : report.assignedLawyerId ? `Privileged: Adv. ${report.assignedLawyerName || 'Lawyer'}` : 'Confidential (Only Me)'}
                          </span>
                          {updatingPermId === reportId && (
                            <span style={{ fontSize: '0.7rem', color: 'var(--primary)' }}>Saving...</span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <label style={{ fontSize: '0.73rem', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>Access:</label>
                          <select
                            value={report.assignedLawyerId || ''}
                            onChange={(e) => handleUpdateDocumentPermission(reportId, e.target.value)}
                            disabled={updatingPermId === reportId}
                            style={{
                              width: '100%',
                              fontSize: '0.76rem',
                              padding: '4px 6px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--card-bg, #fff)',
                              color: 'var(--text-main)',
                              cursor: 'pointer'
                            }}
                          >
                            <option value="">🔒 Private (Personal Vault Only)</option>
                            {lawyerOptions.map(l => (
                              <option key={l.id} value={l.id}>
                                ⚖️ Adv. {l.name} {l.isHired ? '★ (Hired)' : ''}
                              </option>
                            ))}
                            <option value="all">🌐 All My Hired Advocates</option>
                          </select>
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '12px', marginTop: '4px' }}>
                        <button
                          onClick={() => handleDeleteReport(reportId)}
                          style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '4px' }}
                          title="Delete Report"
                        >
                          <Trash2 size={16} />
                        </button>

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          {report.fileUrl && (
                            <a
                              href={report.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                            >
                              View PDF
                            </a>
                          )}
                          {isFailed && (
                            <button
                              onClick={() => handleRetryReport(reportId)}
                              disabled={retryingId === reportId}
                              className="btn btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                            >
                              {retryingId === reportId ? 'Retrying...' : 'Retry'}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedReport(report);
                              setDetailTab('insights');
                            }}
                            className="btn btn-primary"
                            style={{ padding: '4px 12px', fontSize: '0.75rem' }}
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      )}

      {/* Razorpay Sandbox Payment Simulator Modal */}
      <Modal
        isOpen={payingAppt !== null}
        onClose={() => setPayingAppt(null)}
        title={isMockPayment ? "Razorpay Payment Sandbox Simulator" : "Secure Payment Gateway"}
      >
        {paymentSuccess ? (
          <div style={{ textAlign: 'center', padding: '24px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 4px' }}>
              <span style={{ color: '#10b981', fontSize: '1.5rem', fontWeight: 900 }}>✓</span>
            </div>
            <h4 style={{ fontSize: '1.25rem', margin: 0 }}>Payment Approved!</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>Email confirmation has been queued.</p>
            <button
              type="button"
              onClick={() => handleDownloadInvoice(payingAppt._id)}
              className="btn btn-primary"
              style={{ marginTop: '12px', padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Download size={14} />
              <span>Download Invoice PDF</span>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: 'rgba(15, 23, 42, 0.02)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Paying for consultation with:</p>
              <h4 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: '4px 0' }}>Adv. {payingAppt?.lawyerId?.name}</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--primary)' }}>{payingAppt?.lawyerId?.practiceArea}</p>
              <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '12px', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Total Amount:</span>
                <span style={{ color: '#10b981' }}>₹{payingAppt?.lawyerId?.consultationFee || 1000}</span>
              </div>
            </div>

            {isMockPayment ? (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', background: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.15)', padding: '12px', borderRadius: '8px', fontSize: '0.85rem', color: '#fbbf24' }}>
                <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                <div>
                  <strong>Sandbox Simulation Mode:</strong> Razorpay integration is running in mock mode. Clicking confirm will simulate a successful card capture.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', background: 'rgba(15, 118, 110, 0.05)', border: '1px solid rgba(15, 118, 110, 0.15)', padding: '12px', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--primary)' }}>
                <CreditCard size={18} style={{ flexShrink: 0, color: 'var(--primary)' }} />
                <div>
                  <strong>Gateway Test Mode:</strong> You can test with Razorpay's test modal, or use the <strong>Instant Test Confirm</strong> button to immediately approve and open the consultation chat.
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end', marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => setPayingAppt(null)}
                className="btn btn-secondary"
                disabled={paymentLoading}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => handleSimulatePayment(payingAppt)}
                className="btn btn-primary"
                disabled={paymentLoading}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Zap size={15} />
                <span>Instant Test Confirm (1-Click)</span>
              </button>

              {!isMockPayment && (
                <button
                  type="button"
                  onClick={handleProcessPayment}
                  className="btn btn-secondary"
                  disabled={paymentLoading}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <CreditCard size={15} />
                  <span>{paymentLoading ? 'Opening...' : `Razorpay Modal (₹${payingAppt?.lawyerId?.consultationFee || 1000})`}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* LawWise AI Review Summary Overlay Modal */}
      <Modal
        isOpen={selectedAIReview !== null}
        onClose={() => setSelectedAIReview(null)}
        title="LawWise AI Consultation Summary"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          <div style={{ background: 'rgba(15, 118, 110, 0.04)', border: '1px solid rgba(15, 118, 110, 0.12)', padding: '16px 20px', borderRadius: '12px' }}>
            <h4 style={{ color: 'var(--primary)', fontSize: '0.9rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={14} />
              <span>Case Summary</span>
            </h4>
            <p style={{ fontSize: '0.95rem', lineHeight: '1.5', margin: 0, color: 'var(--text-main)' }}>
              {selectedAIReview?.aiSummary}
            </p>
          </div>

          <div style={{ background: 'rgba(14, 165, 233, 0.04)', border: '1px solid rgba(14, 165, 233, 0.12)', padding: '16px 20px', borderRadius: '12px' }}>
            <h4 style={{ color: '#38bdf8', fontSize: '0.9rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={14} />
              <span>Smart Follow-up Reminders</span>
            </h4>
            <p style={{ fontSize: '0.95rem', lineHeight: '1.5', margin: 0, color: 'var(--text-muted)' }}>
              {selectedAIReview?.followUpReminder}
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
            <button
              onClick={() => setSelectedAIReview(null)}
              className="btn btn-primary"
            >
              Close Review
            </button>
          </div>
        </div>
      </Modal>

      {/* AI LEGAL CASE REPORT DETAILS PANEL (MODAL) */}
      {selectedReport && (
        <Modal
          isOpen={selectedReport !== null}
          onClose={() => setSelectedReport(null)}
          title={`AI Report Review: ${selectedReport.fileName}`}
          maxWidth="900px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '78vh', overflowY: 'auto', paddingRight: '4px', boxSizing: 'border-box' }}>

            {/* Urgent Attention Alert Box */}
            {selectedReport.analysis?.requires_urgent_attention && (
              <div style={{ background: 'rgba(239, 68, 68, 0.07)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', padding: '16px', borderRadius: '12px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ fontSize: '0.95rem', display: 'block', marginBottom: '4px' }}>Urgent Attention Required</strong>
                  <span style={{ fontSize: '0.88rem', color: '#fca5a5' }}>{selectedReport.analysis?.urgent_reason}</span>
                </div>
              </div>
            )}

            {/* Privileged Advocate Confidentiality Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                padding: '12px 18px',
                background: selectedReport.assignedLawyerId === 'all'
                  ? 'rgba(234, 179, 8, 0.08)'
                  : selectedReport.assignedLawyerId
                    ? 'rgba(15, 118, 110, 0.08)'
                    : 'rgba(100, 116, 139, 0.08)',
                border: `1px solid ${selectedReport.assignedLawyerId === 'all'
                  ? 'rgba(234, 179, 8, 0.25)'
                  : selectedReport.assignedLawyerId
                    ? 'rgba(15, 118, 110, 0.22)'
                    : 'rgba(100, 116, 139, 0.2)'
                  }`,
                borderRadius: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ padding: '8px', borderRadius: '50%', background: 'rgba(15, 118, 110, 0.12)', color: 'var(--primary)' }}>
                  <Lock size={16} />
                </div>
                <div>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)', display: 'block' }}>
                    Attorney-Client Privilege Status
                  </span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Currently shared with: <strong style={{ color: 'var(--primary)' }}>{selectedReport.assignedLawyerName || 'Private (Only Me)'}</strong>
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Change Privileged Access:</span>
                <select
                  value={selectedReport.assignedLawyerId || ''}
                  onChange={(e) => handleUpdateDocumentPermission(selectedReport._id, e.target.value)}
                  disabled={updatingPermId === selectedReport._id}
                  className="form-control"
                  style={{ fontSize: '0.8rem', padding: '6px 10px', borderRadius: '8px', minWidth: '220px' }}
                >
                  <option value="">🔒 Private (Personal Vault Only)</option>
                  {lawyerOptions.map(l => (
                    <option key={l.id} value={l.id}>
                      ⚖️ Adv. {l.name} {l.isHired ? '★ (Hired)' : ''}
                    </option>
                  ))}
                  <option value="all">🌐 All My Hired Advocates</option>
                </select>
              </div>
            </div>

            {selectedReport.status === 'processing' ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', background: 'rgba(59, 130, 246, 0.05)', borderRadius: '12px', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
                <div style={{ width: '36px', height: '36px', border: '3px solid rgba(59,130,246,0.2)', borderTopColor: '#3b82f6', borderRadius: '50%', margin: '0 auto 16px', animation: 'spin 1s linear infinite' }} />
                <h4 style={{ color: '#3b82f6', margin: '0 0 8px', fontSize: '1.1rem' }}>AI Document Analysis In Progress</h4>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '500px', margin: '0 auto 8px' }}>
                  Your document is currently being analyzed by our legal AI engine. Findings and issues will update automatically once completed.
                </p>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Typically takes 15–30 seconds.</span>
              </div>
            ) : selectedReport.status === 'failed' ? (
              <div style={{ padding: '24px', background: 'rgba(239, 68, 68, 0.06)', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.25)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#ef4444' }}>
                  <AlertTriangle size={24} />
                  <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#ef4444' }}>Analysis Could Not Be Completed</h4>
                </div>
                <p style={{ margin: 0, color: 'var(--text-main)', fontSize: '0.92rem', lineHeight: '1.5' }}>
                  {selectedReport.error || 'The AI service encountered an error while analyzing this document.'}
                </p>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  <strong>Recommendations:</strong>
                  <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                    <li>Ensure the document contains readable text and not scanned images without OCR.</li>
                    <li>Verify the file is not corrupted or password-protected.</li>
                  </ul>
                </div>
                <div style={{ paddingTop: '6px' }}>
                  <button
                    onClick={() => handleRetryReport(selectedReport._id || selectedReport.id)}
                    disabled={retryingId === (selectedReport._id || selectedReport.id)}
                    className="btn btn-primary"
                    style={{ fontSize: '0.85rem', padding: '8px 18px' }}
                  >
                    {retryingId === (selectedReport._id || selectedReport.id) ? 'Retrying Analysis...' : 'Retry AI Analysis'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Modal Inside Navigation Tabs */}
                <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <button
                    onClick={() => setDetailTab('insights')}
                    className={`btn ${detailTab === 'insights' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
                  >
                    Summary & Insights
                  </button>
                  <button
                    onClick={() => setDetailTab('findings')}
                    className={`btn ${detailTab === 'findings' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
                  >
                    Key Issues ({selectedReport.analysis?.key_issues?.length || 0})
                  </button>
                  <button
                    onClick={() => setDetailTab('chat')}
                    className={`btn ${detailTab === 'chat' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
                  >
                    Ask Document AI Chat
                  </button>
                </div>

                {/* CONTENT OF DETAIL TABS */}
                {detailTab === 'insights' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                    {/* Client-Friendly Legal Explanation */}
                    <div style={{ background: 'rgba(15, 118, 110, 0.04)', border: '1px solid rgba(15, 118, 110, 0.1)', padding: '18px 24px', borderRadius: '12px' }}>
                      <h4 style={{ color: 'var(--primary)', margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>AI Client Explanation</h4>
                      <p style={{ fontSize: '0.94rem', lineHeight: '1.6', margin: 0, color: 'var(--text-main)' }}>
                        {selectedReport.analysis?.client_friendly_explanation}
                      </p>
                    </div>

                    {/* Summary & Specialists */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '20px', flexWrap: 'wrap' }}>

                      {/* Summary Box */}
                      <div className="glass-panel" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Case Summary</h4>
                        <p style={{ fontSize: '0.9rem', lineHeight: '1.5', margin: 0, color: 'var(--text-main)' }}>
                          {selectedReport.analysis?.summary}
                        </p>
                      </div>

                      {/* Recommended Practice Areas */}
                      <div className="glass-panel" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Recommended Practice Areas</h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {selectedReport.analysis?.recommended_practice_areas?.length > 0 ? (
                            selectedReport.analysis.recommended_practice_areas.map((spec, idx) => (
                              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(15, 23, 42, 0.02)', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{spec}</span>
                                <a
                                  href="#/home"
                                  onClick={() => setSelectedReport(null)}
                                  style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '2px' }}
                                >
                                  <span>Book</span>
                                  <ArrowRight size={10} />
                                </a>
                              </div>
                            ))
                          ) : (
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-dim)' }}>No specific specialist suggested.</span>
                          )}
                        </div>
                      </div>

                    </div>

                    {/* Legal Disclaimer */}
                    <div style={{ background: 'rgba(100, 116, 139, 0.05)', borderLeft: '3px solid #64748b', padding: '12px 18px', borderRadius: '4px', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                      <strong>Important Disclaimer:</strong> {selectedReport.analysis?.disclaimer}
                    </div>

                  </div>
                )}

                {detailTab === 'findings' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                    {/* Findings Table list */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <h4 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-main)' }}>Key Case Issues Identified</h4>

                      {selectedReport.analysis?.key_issues?.length > 0 ? (
                        selectedReport.analysis.key_issues.map((f, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: 'rgba(245, 158, 11, 0.03)',
                              border: '1px solid rgba(245, 158, 11, 0.15)',
                              borderLeft: '4px solid #f59e0b',
                              padding: '16px',
                              borderRadius: '8px',
                              display: 'grid',
                              gridTemplateColumns: '1.5fr 1fr 1fr 2fr',
                              gap: '12px',
                              alignItems: 'start',
                              boxSizing: 'border-box'
                            }}
                          >
                            <div>
                              <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 600 }}>Clause / Item</span>
                              <strong style={{ fontSize: '0.88rem', color: 'var(--text-main)' }}>{f.finding}</strong>
                            </div>
                            <div>
                              <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 600 }}>Provision</span>
                              <span style={{ fontSize: '0.88rem', color: '#ef4444', fontWeight: 700 }}>{f.value}</span>
                            </div>
                            <div>
                              <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 600 }}>Standard Practice</span>
                              <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>{f.legal_standard}</span>
                            </div>
                            <div>
                              <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 600 }}>Legal Meaning & Risk</span>
                              <p style={{ fontSize: '0.84rem', margin: 0, color: 'var(--text-muted)', lineHeight: '1.3' }}>{f.explanation}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="glass-panel" style={{ padding: '24px', textAlign: 'center', color: '#10b981' }}>
                          <strong>No critical issues identified. Case analysis within standard parameters!</strong>
                        </div>
                      )}
                    </div>

                    {/* Potential Concerns & Next Steps */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', flexWrap: 'wrap' }}>

                      {/* Concerns */}
                      <div className="glass-panel" style={{ padding: '20px' }}>
                        <h4 style={{ margin: '0 0 10px', fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Potential Legal Concerns</h4>
                        <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '6px', color: 'var(--text-muted)' }}>
                          {selectedReport.analysis?.potential_issues?.map((c, i) => (
                            <li key={i}>{c}</li>
                          )) || <li>No general concerns flagged.</li>}
                        </ul>
                      </div>

                      {/* Next Steps */}
                      <div className="glass-panel" style={{ padding: '20px' }}>
                        <h4 style={{ margin: '0 0 10px', fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Recommended Next Steps</h4>
                        <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '6px', color: 'var(--text-muted)' }}>
                          {selectedReport.analysis?.next_steps?.map((s, i) => (
                            <li key={i}>{s}</li>
                          )) || <li>Follow standard legal counsel guidance.</li>}
                        </ul>
                      </div>

                    </div>

                  </div>
                )}

                {detailTab === 'chat' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                      <h4 style={{ margin: '0 0 4px', fontSize: '1.02rem' }}>Legal Assistant Chatbot</h4>
                      <p style={{ color: 'var(--text-dim)', fontSize: '0.78rem', margin: 0 }}>
                        Discuss specific findings or ask legal questions about your case details.
                      </p>
                    </div>

                    {/* Messages Panel */}
                    <div
                      style={{
                        maxHeight: '320px',
                        overflowY: 'auto',
                        background: 'rgba(15, 23, 42, 0.02)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px'
                      }}
                    >
                      {/* Default AI Introduction Message */}
                      <div style={{ display: 'flex', gap: '10px', alignSelf: 'flex-start', maxWidth: '85%' }}>
                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--primary-glow)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Sparkles size={12} style={{ color: 'var(--primary)' }} />
                        </div>
                        <div style={{ background: '#f1f5f9', padding: '10px 14px', borderRadius: '0 12px 12px 12px', fontSize: '0.86rem', color: '#1e293b', lineHeight: '1.4' }}>
                          Hello! I have fully processed your document. Ask me anything about your case details or legal analysis.
                        </div>
                      </div>

                      {selectedReport.chatHistory?.map((chat, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            gap: '10px',
                            alignSelf: chat.sender === 'client' ? 'flex-end' : 'flex-start',
                            flexDirection: chat.sender === 'client' ? 'row-reverse' : 'row',
                            maxWidth: '85%'
                          }}
                        >
                          <div
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              background: chat.sender === 'client' ? 'var(--primary)' : 'var(--primary-glow)',
                              color: chat.sender === 'client' ? '#fff' : 'var(--primary)',
                              border: '1px solid var(--border-color)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              fontSize: '0.65rem',
                              fontWeight: 700
                            }}
                          >
                            {chat.sender === 'client' ? 'ME' : 'AI'}
                          </div>
                          <div
                            style={{
                              background: chat.sender === 'client' ? 'var(--primary)' : '#f1f5f9',
                              color: chat.sender === 'client' ? '#fff' : '#1e293b',
                              padding: '10px 14px',
                              borderRadius: chat.sender === 'client' ? '12px 0 12px 12px' : '0 12px 12px 12px',
                              fontSize: '0.86rem',
                              lineHeight: '1.4',
                              whiteSpace: 'pre-wrap'
                            }}
                          >
                            {chat.message}
                          </div>
                        </div>
                      ))}

                      {/* AI Typing Indicator */}
                      {chatLoading && (
                        <div style={{ display: 'flex', gap: '10px', alignSelf: 'flex-start' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Sparkles size={12} style={{ color: 'var(--primary)' }} />
                          </div>
                          <div style={{ background: '#f1f5f9', padding: '10px 14px', borderRadius: '0 12px 12px 12px', display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <div style={{ width: '6px', height: '6px', background: '#94a3b8', borderRadius: '50%', animation: 'bounce-dot 1.2s infinite 0.1s' }}></div>
                            <div style={{ width: '6px', height: '6px', background: '#94a3b8', borderRadius: '50%', animation: 'bounce-dot 1.2s infinite 0.2s' }}></div>
                            <div style={{ width: '6px', height: '6px', background: '#94a3b8', borderRadius: '50%', animation: 'bounce-dot 1.2s infinite 0.3s' }}></div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Prompt Suggestions */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                      {["Explain key legal issues", "What are my legal options?", "Should I take legal action?"].map((sug, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setChatMessage(sug)}
                          className="btn btn-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.72rem', borderRadius: '6px' }}
                          disabled={chatLoading}
                        >
                          {sug}
                        </button>
                      ))}
                    </div>

                    {/* Form Input */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendChat(selectedReport._id);
                      }}
                      style={{ display: 'flex', gap: '10px', alignItems: 'center' }}
                    >
                      <input
                        type="text"
                        value={chatMessage}
                        onChange={(e) => setChatMessage(e.target.value)}
                        placeholder="Type your legal question here (e.g., what are my rights in this situation?)..."
                        className="form-input"
                        style={{ flex: 1 }}
                        disabled={chatLoading}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        style={{ padding: '10px 20px' }}
                        disabled={chatLoading || !chatMessage.trim()}
                      >
                        Send
                      </button>
                    </form>

                  </div>
                )}
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginTop: '8px' }}>
              <button
                onClick={() => setSelectedReport(null)}
                className="btn btn-primary"
              >
                Close Analysis
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Rate Advocate Feedback Modal */}
      {ratingAppt && (
        <Modal
          isOpen={ratingAppt !== null}
          onClose={() => setRatingAppt(null)}
          title={`Rate Adv. ${ratingAppt.lawyerId?.name || 'Advocate'}`}
        >
          <form onSubmit={handleSubmitRating} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Share your experience from your consultation on {ratingAppt.date} @ {ratingAppt.startTime}.
            </p>
            <div>
              <label className="form-label" style={{ display: 'block', marginBottom: '8px' }}>Your Rating</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingValue(star)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}
                  >
                    <Star size={28} style={{ color: '#fbbf24', fill: star <= ratingValue ? '#fbbf24' : 'transparent' }} />
                  </button>
                ))}
                <span style={{ fontWeight: 700, fontSize: '0.95rem', marginLeft: '6px' }}>{ratingValue} / 5</span>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Written Feedback (Optional)</label>
              <textarea
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                rows="3"
                className="form-textarea"
                placeholder="How helpful was the legal advice, clarity, and professionalism?"
                style={{ width: '100%' }}
              />
            </div>

            {ratingFeedback.text && (
              <div style={{
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                background: ratingFeedback.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                color: ratingFeedback.type === 'success' ? '#10b981' : '#ef4444'
              }}>
                {ratingFeedback.text}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
              <button type="button" onClick={() => setRatingAppt(null)} className="btn btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={ratingSubmitting}>
                {ratingSubmitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Bounce keyframe and pulse css animations helper injected */}
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse-glow {
          0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
          70% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
        @keyframes bounce-dot {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
      `}</style>

    </div>
  );
}
