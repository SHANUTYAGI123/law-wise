import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { UserCheck, Users, ShieldAlert, Award, FileText, BadgeCent, Scale, RefreshCw, BarChart2, Trash2 } from 'lucide-react';
import { updateHashRoute } from '../utils/urlState';

export default function AdminDashboard({ API_URL, subRoute = '', params = {} }) {
  const { token } = useAuth();
  
  // Pending Lawyers
  const [lawyers, setLawyers] = useState([]);
  const [loadingLawyers, setLoadingLawyers] = useState(false);

  // Global Bookings
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  // Refund State
  const [refundLoading, setRefundLoading] = useState(false);

  // Navigation & Category Filters
  const resolveAdminTab = (route) => (route === 'consultations' ? 'consultations' : 'advocates');
  const [activeTab, setActiveTabState] = useState(() => resolveAdminTab(subRoute)); // 'advocates' | 'consultations'
  const [lawyerFilter, setLawyerFilterState] = useState(params?.lawyerFilter || 'pending'); // 'pending' | 'approved' | 'all'
  const [bookingFilter, setBookingFilterState] = useState(params?.filter || 'all'); // 'all' | 'active' | 'pending' | 'completed' | 'cancelled' | 'refunded'

  const syncAdminUrl = (tab, overrides = {}) => {
    updateHashRoute(`#/dashboard/${tab}`, {
      lawyerFilter: overrides.lawyerFilter !== undefined ? overrides.lawyerFilter : (lawyerFilter !== 'pending' ? lawyerFilter : ''),
      filter: overrides.filter !== undefined ? overrides.filter : (bookingFilter !== 'all' ? bookingFilter : '')
    });
  };

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    syncAdminUrl(tab);
  };

  const setLawyerFilter = (f) => {
    setLawyerFilterState(f);
    syncAdminUrl(activeTab, { lawyerFilter: f === 'pending' ? '' : f });
  };

  const setBookingFilter = (f) => {
    setBookingFilterState(f);
    syncAdminUrl(activeTab, { filter: f === 'all' ? '' : f });
  };

  useEffect(() => {
    if (subRoute) {
      setActiveTabState(resolveAdminTab(subRoute));
    }
  }, [subRoute]);

  useEffect(() => {
    if (params?.lawyerFilter && params.lawyerFilter !== lawyerFilter) setLawyerFilterState(params.lawyerFilter);
    if (!params?.lawyerFilter && lawyerFilter !== 'pending') setLawyerFilterState('pending');
    if (params?.filter && params.filter !== bookingFilter) setBookingFilterState(params.filter);
    if (!params?.filter && bookingFilter !== 'all') setBookingFilterState('all');
  }, [params?.lawyerFilter, params?.filter]);

  useEffect(() => {
    fetchAdminData();

    const syncAdmin = () => {
      if (document.visibilityState === 'visible') {
        fetchLawyers(true);
        fetchBookings(true);
      }
    };
    const intervalId = setInterval(syncAdmin, 8000);
    window.addEventListener('focus', syncAdmin);
    document.addEventListener('visibilitychange', syncAdmin);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncAdmin);
      document.removeEventListener('visibilitychange', syncAdmin);
    };
  }, []);

  const fetchAdminData = () => {
    fetchLawyers();
    fetchBookings();
  };

  // Fetch all lawyer profiles for approval
  const fetchLawyers = async (isBackground = false) => {
    if (!isBackground) setLoadingLawyers(true);
    try {
      const res = await fetch(`${API_URL}/lawyers/admin/all`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLawyers(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (!isBackground) setLoadingLawyers(false);
    }
  };

  // Fetch all platform bookings
  const fetchBookings = async (isBackground = false) => {
    if (!isBackground) setLoadingBookings(true);
    try {
      const res = await fetch(`${API_URL}/appointments/admin/all`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setBookings(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (!isBackground) setLoadingBookings(false);
    }
  };

  // Approve Lawyer Bar License
  const handleApproveLawyer = async (lawyerId, approveStatus) => {
    const action = approveStatus ? 'APPROVE' : 'REJECT';
    if (!window.confirm(`Are you sure you want to ${action} this lawyer profile?`)) return;

    try {
      const res = await fetch(`${API_URL}/lawyers/${lawyerId}/approve`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isApproved: approveStatus })
      });

      if (res.ok) {
        alert(`Lawyer has been ${approveStatus ? 'approved' : 'disabled'} successfully.`);
        fetchLawyers();
      } else {
        const data = await res.json();
        alert(data.message || 'Error updating lawyer profile');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Process Refund for Cancelled Appointment
  const handleProcessRefund = async (apptId) => {
    if (!window.confirm('Process refund for this cancelled appointment? This will call the Razorpay refund simulation.')) return;

    setRefundLoading(true);
    try {
      const res = await fetch(`${API_URL}/payments/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ appointmentId: apptId })
      });

      const data = await res.json();
      if (res.ok) {
        alert('Refund processed successfully. Client has been notified.');
        fetchBookings();
      } else {
        alert(data.message || 'Refund failed');
      }
    } catch (err) {
      console.error(err);
      alert('Error connecting to refund endpoint.');
    } finally {
      setRefundLoading(false);
    }
  };

  // Delete Cancelled/Rejected Booking
  const handleDeleteBooking = async (apptId) => {
    if (!window.confirm('Permanently delete this cancelled consultation record?')) return;
    try {
      const res = await fetch(`${API_URL}/appointments/${apptId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchBookings(true);
      } else {
        const data = await res.json();
        alert(data.message || 'Could not delete booking.');
      }
    } catch (err) {
      console.error(err);
      alert('Error connecting to delete endpoint.');
    }
  };

  // Metrics calculations
  const totalVolume = bookings
    .filter(b => b.paymentStatus === 'paid' || b.paymentStatus === 'refunded')
    .reduce((sum, b) => sum + (b.lawyerId?.consultationFee || 1000), 0);

  const pendingApprovals = lawyers.filter(d => !d.isApproved);
  const approvedLawyers = lawyers.filter(d => d.isApproved);
  const activeBookings = bookings.filter(b => b.status === 'accepted');

  const getBookingPriority = (b) => {
    if (b.status === 'accepted' && b.paymentStatus === 'paid') return 0;
    if (b.status === 'pending' || b.status === 'accepted') return 1;
    if (b.status === 'completed') return 2;
    return 3;
  };

  const filteredLawyers = lawyers.filter(doc => {
    if (lawyerFilter === 'pending') return !doc.isApproved;
    if (lawyerFilter === 'approved') return doc.isApproved;
    return true;
  });

  const filteredBookings = [...bookings]
    .sort((a, b) => getBookingPriority(a) - getBookingPriority(b))
    .filter(b => {
      if (bookingFilter === 'all') return true;
      if (bookingFilter === 'active') return b.status === 'accepted' || (b.status === 'pending' && b.paymentStatus === 'paid');
      if (bookingFilter === 'pending') return b.status === 'pending';
      if (bookingFilter === 'completed') return b.status === 'completed';
      if (bookingFilter === 'cancelled') return b.status === 'cancelled' || b.status === 'rejected';
      if (bookingFilter === 'refunded') return b.paymentStatus === 'refunded';
      return true;
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }} className="animate-fade-in">
      
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>Admin Dashboard</h2>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>Moderate users, verify lawyer credentials, and coordinate refunds.</p>
        </div>
        <button onClick={fetchAdminData} className="btn btn-secondary" style={{ display: 'flex', gap: '6px' }}>
          <RefreshCw size={16} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Analytics widgets */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '20px' }}>
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.1)', display: 'flex' }}>
            <ShieldAlert size={24} style={{ color: '#f59e0b' }} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pending Approvals</span>
            <h3 style={{ fontSize: '1.75rem', margin: 0 }}>{pendingApprovals.length}</h3>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(15, 118, 110, 0.08)', display: 'flex' }}>
            <UserCheck size={24} style={{ color: 'var(--primary)' }} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Approved Advocates</span>
            <h3 style={{ fontSize: '1.75rem', margin: 0 }}>{approvedLawyers.length}</h3>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(14, 165, 233, 0.08)', display: 'flex' }}>
            <Users size={24} style={{ color: '#38bdf8' }} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Bookings</span>
            <h3 style={{ fontSize: '1.75rem', margin: 0 }}>{bookings.length}</h3>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.08)', display: 'flex' }}>
            <BadgeCent size={24} style={{ color: '#10b981' }} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Volume Channeled</span>
            <h3 style={{ fontSize: '1.75rem', margin: 0, color: '#10b981' }}>₹{totalVolume}</h3>
          </div>
        </div>
      </div>

      {/* Top Section Tabs */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
        <button
          type="button"
          onClick={() => setActiveTab('advocates')}
          className={`btn ${activeTab === 'advocates' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Scale size={15} />
          <span>Advocates Verification ({lawyers.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('consultations')}
          className={`btn ${activeTab === 'consultations' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '8px 16px', fontSize: '0.9rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <BarChart2 size={15} />
          <span>Global Consultations ({bookings.length})</span>
        </button>
      </div>

      {activeTab === 'advocates' ? (
        /* Lawyer Approvals & Directory Section */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <h3 style={{ fontSize: '1.25rem', display: 'flex', gap: '8px', alignItems: 'center', margin: 0 }}>
              <ShieldAlert size={18} style={{ color: '#fbbf24' }} />
              <span>Lawyer Bar Verification Portal</span>
            </h3>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { key: 'pending', label: 'Pending', count: pendingApprovals.length },
                { key: 'approved', label: 'Approved', count: approvedLawyers.length },
                { key: 'all', label: 'All Advocates', count: lawyers.length }
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setLawyerFilter(tab.key)}
                  className={`btn ${lawyerFilter === tab.key ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '999px' }}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
          </div>

          {loadingLawyers ? (
            <div>Loading profiles...</div>
          ) : filteredLawyers.length === 0 ? (
            <div className="glass-panel" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {lawyerFilter === 'pending'
                ? 'All lawyer registrations verified and approved. No pending items.'
                : 'No advocates found in this category.'}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
              {filteredLawyers.map(doc => (
                <div key={doc._id} className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <h4 style={{ fontSize: '1.1rem', margin: 0 }}>Adv. {doc.name}</h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', marginBottom: 0 }}>
                        <Scale size={14} style={{ color: 'var(--primary)' }} /> {doc.practiceArea}
                      </p>
                    </div>
                    <span className={`badge ${doc.isApproved ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.68rem' }}>
                      {doc.isApproved ? 'Approved' : 'Pending'}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div><strong>License Number:</strong> <code style={{ color: '#38bdf8', fontSize: '0.85rem' }}>{doc.barNumber}</code></div>
                    <div><strong>Experience:</strong> {doc.experience} Years</div>
                    <div><strong>Fee:</strong> ₹{doc.consultationFee}</div>
                    <div><strong>Languages:</strong> {doc.languages?.join(', ')}</div>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                    {doc.isApproved ? (
                      <button 
                        onClick={() => handleApproveLawyer(doc._id, false)} 
                        className="btn btn-secondary" 
                        style={{ flex: 1, padding: '8px', fontSize: '0.8rem', color: '#ef4444' }}
                      >
                        Disable / Revoke Approval
                      </button>
                    ) : (
                      <>
                        <button 
                          onClick={() => handleApproveLawyer(doc._id, false)} 
                          className="btn btn-secondary" 
                          style={{ flex: 1, padding: '8px', fontSize: '0.8rem', color: '#ef4444' }}
                        >
                          Reject License
                        </button>
                        <button 
                          onClick={() => handleApproveLawyer(doc._id, true)} 
                          className="btn btn-primary" 
                          style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                        >
                          Approve Profile
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Global Bookings Directory Section */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <h3 style={{ fontSize: '1.25rem', display: 'flex', gap: '8px', alignItems: 'center', margin: 0 }}>
              <BarChart2 size={18} style={{ color: '#38bdf8' }} />
              <span>Global Consultation Directory</span>
            </h3>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { key: 'all', label: 'All', count: bookings.length },
                { key: 'active', label: 'Active / Paid', count: bookings.filter(b => b.status === 'accepted' || (b.status === 'pending' && b.paymentStatus === 'paid')).length },
                { key: 'pending', label: 'Pending', count: bookings.filter(b => b.status === 'pending').length },
                { key: 'completed', label: 'Completed', count: bookings.filter(b => b.status === 'completed').length },
                { key: 'cancelled', label: 'Cancelled / Rejected', count: bookings.filter(b => b.status === 'cancelled' || b.status === 'rejected').length },
                { key: 'refunded', label: 'Refunded', count: bookings.filter(b => b.paymentStatus === 'refunded').length }
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setBookingFilter(tab.key)}
                  className={`btn ${bookingFilter === tab.key ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '999px' }}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
          </div>

          {loadingBookings ? (
            <div>Loading bookings logs...</div>
          ) : filteredBookings.length === 0 ? (
            <div className="glass-panel" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No bookings in this category.
            </div>
          ) : (
            <div className="glass-panel" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(15, 23, 42, 0.02)' }}>
                    <th style={{ padding: '16px 20px', color: 'var(--text-muted)', fontWeight: 600 }}>Client</th>
                    <th style={{ padding: '16px 20px', color: 'var(--text-muted)', fontWeight: 600 }}>Lawyer</th>
                    <th style={{ padding: '16px 20px', color: 'var(--text-muted)', fontWeight: 600 }}>Date/Time</th>
                    <th style={{ padding: '16px 20px', color: 'var(--text-muted)', fontWeight: 600 }}>Payment</th>
                    <th style={{ padding: '16px 20px', color: 'var(--text-muted)', fontWeight: 600 }}>Status</th>
                    <th style={{ padding: '16px 20px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map(b => (
                    <tr key={b._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '14px 20px' }}>
                        <div style={{ fontWeight: 600 }}>{b.clientId?.name || 'Deleted'}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{b.clientId?.email}</div>
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <div>Adv. {b.lawyerId?.name || 'Deleted'}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--primary)' }}>{b.lawyerId?.practiceArea}</div>
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <div>{b.date}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{b.startTime} - {b.endTime}</div>
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <span className={`badge ${b.paymentStatus === 'paid' ? 'badge-success' : b.paymentStatus === 'refunded' ? 'badge-danger' : 'badge-warning'}`} style={{ fontSize: '0.65rem' }}>
                          {b.paymentStatus}
                        </span>
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <span className={`badge ${b.status === 'completed' ? 'badge-success' : b.status === 'cancelled' || b.status === 'rejected' ? 'badge-danger' : 'badge-primary'}`} style={{ fontSize: '0.65rem', textTransform: 'capitalize' }}>
                          {b.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
                          {/* Process refund if cancelled/rejected and still marked paid */}
                          {(b.status === 'cancelled' || b.status === 'rejected') && b.paymentStatus === 'paid' && (
                            <button
                              onClick={() => handleProcessRefund(b._id)}
                              className="btn btn-danger"
                              style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                              disabled={refundLoading}
                            >
                              Process Refund
                            </button>
                          )}
                          {b.paymentStatus === 'refunded' && (
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Refunded ✓</span>
                          )}
                          {(b.status === 'cancelled' || b.status === 'rejected') && (
                            <button
                              onClick={() => handleDeleteBooking(b._id)}
                              className="btn btn-secondary"
                              style={{ padding: '6px 10px', fontSize: '0.75rem', color: '#ef4444', borderColor: 'rgba(239,68,68,0.25)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              title="Delete cancelled consultation"
                            >
                              <Trash2 size={13} />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
