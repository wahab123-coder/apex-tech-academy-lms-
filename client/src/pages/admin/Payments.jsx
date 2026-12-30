import React, { useState } from 'react';
import Table             from '../../components/ui/Table';
import Alert             from '../../components/ui/Alert';
import DashboardStatCard from '../../components/ui/DashboardStatCard';
import LoadingSpinner    from '../../components/ui/LoadingSpinner';
import Button            from '../../components/ui/Button';
import Modal             from '../../components/ui/Modal';
import useApi            from '../../hooks/useApi';
import api               from '../../services/api';
import { paymentService, userService } from '../../services';
import './Portal.css';

const statusColor = { Verified: 'success', Pending: 'warning', Failed: 'error', Refunded: 'info' };

function AdminPayments() {
  const [search,       setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [alert,        setAlert]        = useState(null);
  const [verifying,    setVerifying]    = useState(null);
  const [rejecting,    setRejecting]    = useState(null);
  const [rejectModal,  setRejectModal]  = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [screenshotModal, setScreenshotModal] = useState(null);

  const { data, loading, error, refetch } = useApi(
    () => paymentService.getAll(),
    { initialData: { payments: [] } }
  );

  // Pending student approvals
  const { data: pendingData, loading: loadingPending, refetch: refetchPending } = useApi(
    () => userService.getAll({ role: 'student', limit: 100 }),
    { initialData: { users: [] } }
  );

  const payments = data?.payments || [];
  const allStudents = pendingData?.users || [];
  const pendingStudents = allStudents.filter(s => s.isApproved === false);

  const filtered = payments.filter((p) => {
    const name = `${p.student?.firstName} ${p.student?.lastName}`.toLowerCase();
    const matchSearch = name.includes(search.toLowerCase());
    const matchStatus = statusFilter === 'All' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const verified     = payments.filter(p => p.status === 'Verified');
  const totalRevenue = verified.reduce((sum, p) => sum + p.amount, 0);
  const pendingPay   = payments.filter(p => p.status === 'Pending').length;
  const failed       = payments.filter(p => p.status === 'Failed').length;

  const handleVerify = async (paymentId) => {
    setVerifying(paymentId);
    try {
      await paymentService.adminVerify(paymentId);
      setAlert({ type: 'success', msg: 'Payment verified and receipt generated.' });
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message });
    } finally { setVerifying(null); }
  };

  const handleReject = async () => {
    if (!rejectModal) return;
    setRejecting(rejectModal);
    try {
      await paymentService.adminReject(rejectModal, rejectReason);
      setAlert({ type: 'success', msg: 'Payment rejected.' });
      setRejectModal(null);
      setRejectReason('');
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message });
    } finally { setRejecting(null); }
  };

  const handleApproveStudent = async (student) => {
    try {
      await userService.approve(student._id);
      setAlert({ type: 'success', msg: `${student.firstName} ${student.lastName}'s account approved.` });
      refetchPending();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message });
    }
  };

  const columns = [
    { key: 'student',     label: 'Student',   render: (v) => v ? `${v.firstName} ${v.lastName}` : '—' },
    { key: 'course',      label: 'Course',    render: (v) => v?.title || '—' },
    { key: 'amount',      label: 'Amount',    render: (v, r) => `₦${v?.toLocaleString()}` },
    { key: 'paymentMethod', label: 'Method',  render: (v) => v || '—' },
    { key: 'createdAt',   label: 'Date',      render: (v) => new Date(v).toLocaleDateString() },
    { key: 'status',      label: 'Status',    render: (v) => <span className={`badge badge--${statusColor[v]}`}>{v}</span> },
    { key: 'actions',     label: 'Actions',   render: (_, row) => (
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {row.screenshotUrl && (
          <button className="btn btn--ghost btn--sm" onClick={() => setScreenshotModal(row)}>
            View Screenshot
          </button>
        )}
        {row.status === 'Pending' && (
          <>
            <Button size="sm" loading={verifying === row._id} onClick={() => handleVerify(row._id)}>
              Approve
            </Button>
            <button className="btn btn--danger btn--sm" onClick={() => { setRejectModal(row._id); setRejectReason(''); }}>
              Reject
            </button>
          </>
        )}
        {row.status === 'Verified' && <span className="badge badge--success">Paid</span>}
        {row.status === 'Failed' && row.rejectionReason && (
          <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>{row.rejectionReason}</span>
        )}
      </div>
    )},
  ];

  return (
    <div className="portal-page">
      <div className="portal-page__header">
        <h1 className="portal-page__title">Payments</h1>
        <p className="portal-page__subtitle">Review bank transfer screenshots and approve student payments.</p>
      </div>

      {alert && <Alert type={alert.type} onClose={() => setAlert(null)}>{alert.msg}</Alert>}
      {error  && <Alert type="error">{error}</Alert>}

      {/* Pending Student Approvals */}
      {pendingStudents.length > 0 && (
        <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid var(--color-warning)', borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', marginBottom: 'var(--space-lg)' }}>
          <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 700, color: 'var(--color-warning)', marginBottom: 'var(--space-md)' }}>
            Pending Student Approvals ({pendingStudents.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            {pendingStudents.map((student) => (
              <div key={student._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--color-bg-card)', borderRadius: 'var(--radius-md)', padding: 'var(--space-sm) var(--space-md)' }}>
                <div>
                  <p style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>{student.firstName} {student.lastName}</p>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>{student.email} · Registered {new Date(student.createdAt).toLocaleDateString()}</p>
                  {student.interests?.length > 0 && (
                    <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-primary)', marginTop: 2 }}>
                      Interested in: {student.interests.slice(0, 3).join(', ')}
                    </p>
                  )}
                </div>
                <Button size="sm" onClick={() => handleApproveStudent(student)}>
                  Approve Account
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <DashboardStatCard title="Total Revenue" value={`₦${totalRevenue.toLocaleString()}`} icon="💰" color="success" />
        <DashboardStatCard title="Verified"      value={verified.length} icon="✅" color="primary" />
        <DashboardStatCard title="Pending"       value={pendingPay}      icon="⏳" color="warning" />
        <DashboardStatCard title="Rejected"      value={failed}          icon="❌" color="error"   />
      </div>

      <div className="section-toolbar">
        <div className="section-toolbar__left">
          <input className="portal-search" type="search" placeholder="Search by student..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <div style={{ display: 'flex', gap: 4 }}>
            {['All', 'Verified', 'Pending', 'Failed'].map((s) => (
              <button key={s} className={`filter-btn ${statusFilter === s ? 'active' : ''}`}
                onClick={() => setStatusFilter(s)}>{s}</button>
            ))}
          </div>
        </div>
      </div>

      {loading ? <LoadingSpinner label="Loading payments..." /> : (
        <Table columns={columns} data={filtered} emptyMsg="No payment records found." />
      )}

      {/* Screenshot Modal */}
      <Modal isOpen={!!screenshotModal} onClose={() => setScreenshotModal(null)}
        title={`Payment Screenshot — ${screenshotModal?.student?.firstName} ${screenshotModal?.student?.lastName}`}
        footer={<>
          <Button variant="ghost" onClick={() => setScreenshotModal(null)}>Close</Button>
          {screenshotModal?.status === 'Pending' && (
            <>
              <Button onClick={() => { handleVerify(screenshotModal._id); setScreenshotModal(null); }}>Approve Payment</Button>
              <button className="btn btn--danger" onClick={() => { setRejectModal(screenshotModal._id); setScreenshotModal(null); }}>Reject</button>
            </>
          )}
        </>}>
        {screenshotModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)', background: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)' }}>
              <div><p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Student</p><p style={{ fontWeight: 600 }}>{screenshotModal.student?.firstName} {screenshotModal.student?.lastName}</p></div>
              <div><p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Course</p><p style={{ fontWeight: 600 }}>{screenshotModal.course?.title}</p></div>
              <div><p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Amount</p><p style={{ fontWeight: 600, color: 'var(--color-success)' }}>₦{screenshotModal.amount?.toLocaleString()}</p></div>
              <div><p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Date</p><p style={{ fontWeight: 600 }}>{new Date(screenshotModal.createdAt).toLocaleDateString()}</p></div>
            </div>
            <img src={screenshotModal.screenshotUrl} alt="Payment screenshot" style={{ width: '100%', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }} />
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal isOpen={!!rejectModal} onClose={() => setRejectModal(null)} title="Reject Payment"
        footer={<>
          <Button variant="ghost" onClick={() => setRejectModal(null)}>Cancel</Button>
          <Button variant="danger" loading={!!rejecting} onClick={handleReject}>Reject Payment</Button>
        </>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
            The student will be notified that their payment was rejected.
          </p>
          <div className="form-field">
            <label className="form-field__label">Reason for rejection</label>
            <textarea className="form-field__input" rows={3} value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Screenshot is unclear, wrong amount transferred, transfer not received..." />
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default AdminPayments;
