import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button         from '../../components/ui/Button';
import Alert          from '../../components/ui/Alert';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Modal          from '../../components/ui/Modal';
import useApi         from '../../hooks/useApi';
import { paymentService, enrollmentService } from '../../services';
import api            from '../../services/api';
import '../admin/Portal.css';
import './StudentPayments.css';

// ── Academy bank account details ─────────────────────────
const BANK_DETAILS = [
  {
    bankName:      'GTBank (Guaranty Trust Bank)',
    accountName:   'Abdulwahab Dare Ajape',
    accountNumber: '0116721847',
    note:          'Please use your full name as the transfer description/narration.',
  },
  {
    bankName:      'OPay',
    accountName:   'Ajape Abdulwahab Dare',
    accountNumber: '7064359797',
    note:          'Please use your full name as the transfer description/narration.',
  },
];

const statusColor = { Verified: 'success', Pending: 'warning', Failed: 'error', Refunded: 'info' };

function StudentPayments() {
  const [searchParams]              = useSearchParams();
  const [alert,        setAlert]    = useState(null);
  const [payModal,     setPayModal] = useState(false);
  const [submitting,   setSubmitting] = useState(false);
  const [verifying,    setVerifying]  = useState(false);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [copied,       setCopied]   = useState(null);
  const screenshotRef = useRef(null);

  const { data, loading, error, refetch } = useApi(
    () => paymentService.getAll(),
    { initialData: { payments: [] } }
  );

  const { data: enrollData } = useApi(
    () => enrollmentService.getAll(),
    { initialData: { enrollments: [] } }
  );

  const payments    = data?.payments    || [];
  const enrollments = enrollData?.enrollments || [];
  const verified    = payments.filter((p) => p.status === 'Verified');
  const pending     = payments.filter((p) => p.status === 'Pending');
  const totalPaid   = verified.reduce((s, p) => s + (p.amount || 0), 0);

  // Handle redirect back from Paystack
  useEffect(() => {
    const reference = searchParams.get('reference') || searchParams.get('trxref');
    if (!reference) return;
    setVerifying(true);
    api.get(`/payments/verify/${reference}`)
      .then((res) => { setAlert({ type: 'success', msg: res.data.message || 'Payment verified!' }); refetch(); })
      .catch((err) => { setAlert({ type: 'error', msg: err.message || 'Payment verification failed.' }); })
      .finally(() => setVerifying(false));
  }, []);

  const copyAccountNumber = () => {
    navigator.clipboard.writeText(BANK_DETAILS.accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleBankTransferSubmit = async () => {
    if (!selectedCourse) { setAlert({ type: 'error', msg: 'Please select a course.' }); return; }
    const file = screenshotRef.current?.files?.[0];
    if (!file) { setAlert({ type: 'error', msg: 'Please upload your payment screenshot.' }); return; }

    const enrollment = enrollments.find((e) => e.course?._id === selectedCourse || e.course === selectedCourse);
    if (!enrollment) return;
    const amount = enrollment.course?.price || 0;

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('screenshot', file);
      fd.append('courseId',   selectedCourse);
      fd.append('amount',     amount);
      fd.append('description', `Bank transfer for ${enrollment.course?.title}`);

      await paymentService.bankTransfer(fd);
      setAlert({ type: 'success', msg: 'Payment submitted! Admin will verify within 24 hours.' });
      setPayModal(false);
      setSelectedCourse('');
      if (screenshotRef.current) screenshotRef.current.value = '';
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to submit payment.' });
    } finally { setSubmitting(false); }
  };

  const unpaidCourses = enrollments.filter((e) => {
    const courseId = e.course?._id || e.course;
    return !verified.some((p) => (p.course?._id || p.course)?.toString() === courseId?.toString());
  });

  return (
    <div className="portal-page">
      <div className="portal-page__header">
        <h1 className="portal-page__title">Payments</h1>
        <p className="portal-page__subtitle">Pay your course fees via bank transfer and upload your receipt for verification.</p>
      </div>

      {verifying && <div style={{ textAlign: 'center', padding: 'var(--space-xl)' }}><LoadingSpinner label="Verifying your payment..." /></div>}
      {alert && <Alert type={alert.type} onClose={() => setAlert(null)}>{alert.msg}</Alert>}
      {error  && <Alert type="error">{error}</Alert>}

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-md)', maxWidth: 500, marginBottom: 'var(--space-xl)' }}>
        {[
          { label: 'Total Paid',   value: `₦${totalPaid.toLocaleString()}`, color: 'var(--color-success)' },
          { label: 'Pending',      value: pending.length,                    color: 'var(--color-warning)' },
          { label: 'Transactions', value: payments.length,                   color: 'var(--color-primary)' },
        ].map((s) => (
          <div key={s.label} className="payment-stat">
            <p className="payment-stat__value" style={{ color: s.color }}>{s.value}</p>
            <p className="payment-stat__label">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Bank Details Card */}
      <div style={{ background: 'var(--color-bg-secondary)', border: '1px solid var(--color-primary)', borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', marginBottom: 'var(--space-lg)' }}>
        <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 700, marginBottom: 'var(--space-md)', color: 'var(--color-primary)' }}>
          Academy Bank Accounts
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {BANK_DETAILS.map((bank, idx) => (
            <div key={idx} style={{ background: 'var(--color-bg-card)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)', border: '1px solid var(--color-border)' }}>
              <p style={{ fontWeight: 700, fontSize: 'var(--font-size-sm)', color: 'var(--color-primary)', marginBottom: 'var(--space-sm)' }}>{bank.bankName}</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)', marginBottom: 'var(--space-sm)' }}>
                <div>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Account Name</p>
                  <p style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>{bank.accountName}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Account Number</p>
                  <p style={{ fontWeight: 700, fontSize: 'var(--font-size-base)', letterSpacing: 1 }}>{bank.accountNumber}</p>
                </div>
              </div>
              <button className="btn btn--outline btn--sm" onClick={() => { navigator.clipboard.writeText(bank.accountNumber); setCopied(idx); setTimeout(() => setCopied(null), 2000); }}>
                {copied === idx ? '✓ Copied!' : 'Copy Account Number'}
              </button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-md)', flexWrap: 'wrap' }}>
          {unpaidCourses.length > 0 && (
            <Button size="sm" onClick={() => setPayModal(true)}>
              Upload Payment Screenshot
            </Button>
          )}
        </div>
        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-warning)', marginTop: 'var(--space-sm)' }}>
          {BANK_DETAILS[0].note}
        </p>
      </div>

      {/* Payment History */}
      {loading ? (
        <LoadingSpinner label="Loading payments..." />
      ) : payments.length === 0 ? (
        <div className="portal-empty">
          <p className="portal-empty__title">No payments yet</p>
          <p className="portal-empty__text">Make a bank transfer and upload your screenshot to get started.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          {payments.map((p) => (
            <div key={p._id} className="payment-row">
              <div>
                <p className="payment-row__title">{p.description || p.course?.title || 'Course Fee'}</p>
                <p className="payment-row__meta">
                  {new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                  {p.paymentMethod && ` · ${p.paymentMethod}`}
                </p>
                {p.status === 'Failed' && p.rejectionReason && (
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-danger)', marginTop: 4 }}>
                    Rejected: {p.rejectionReason}
                  </p>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', flexShrink: 0 }}>
                <span style={{ fontWeight: 'bold', color: 'var(--color-success)' }}>
                  ₦{(p.amount || 0).toLocaleString()}
                </span>
                <span className={`badge badge--${statusColor[p.status]}`}>{p.status}</span>
                {p.screenshotUrl && (
                  <a href={p.screenshotUrl} target="_blank" rel="noopener noreferrer" className="btn btn--ghost btn--sm">
                    View Receipt
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bank Transfer Modal */}
      <Modal isOpen={payModal} onClose={() => setPayModal(false)} title="Upload Payment Screenshot"
        footer={<>
          <Button variant="ghost" onClick={() => setPayModal(false)}>Cancel</Button>
          <Button loading={submitting} onClick={handleBankTransferSubmit}>Submit Payment</Button>
        </>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <div style={{ background: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)', fontSize: 'var(--font-size-sm)' }}>
            <p style={{ fontWeight: 600, marginBottom: 8 }}>Steps to pay:</p>
            <ol style={{ paddingLeft: 20, lineHeight: 2, color: 'var(--color-text-secondary)' }}>
              <li>Transfer the course fee to the academy account</li>
              <li>Take a screenshot of your transfer receipt</li>
              <li>Select your course and upload the screenshot below</li>
              <li>Admin will verify within 24 hours</li>
            </ol>
          </div>

          <div className="form-field">
            <label className="form-field__label">Select Course *</label>
            <select className="form-field__input" value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}>
              <option value="">Choose a course</option>
              {unpaidCourses.map((e) => {
                const course = e.course;
                return (
                  <option key={course?._id} value={course?._id}>
                    {course?.title} {course?.price > 0 ? `— ₦${course.price.toLocaleString()}` : '(Free)'}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-field">
            <label className="form-field__label">Payment Screenshot *</label>
            <input ref={screenshotRef} type="file" className="form-field__input" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png" />
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: 4 }}>
              Upload a clear screenshot of your bank transfer receipt. Accepted: JPG, PNG — max 10 MB
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default StudentPayments;
