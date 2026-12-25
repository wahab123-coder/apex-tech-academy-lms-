import React, { useState } from 'react';
import Table          from '../../components/ui/Table';
import Button         from '../../components/ui/Button';
import Modal          from '../../components/ui/Modal';
import FormField      from '../../components/ui/FormField';
import Alert          from '../../components/ui/Alert';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import useApi         from '../../hooks/useApi';
import useForm        from '../../hooks/useForm';
import { announcementService } from '../../services';
import './Portal.css';

function AdminAnnouncements() {
  const [open,  setOpen]  = useState(false);
  const [alert, setAlert] = useState(null);

  const { data, loading, error, refetch } = useApi(
    () => announcementService.getAll(),
    { initialData: { announcements: [] } }
  );

  const announcements = data?.announcements || [];

  const handleDelete = async (announcement) => {
    if (!window.confirm(`Delete "${announcement.title}"?`)) return;
    try {
      await announcementService.remove(announcement._id);
      setAlert({ type: 'success', msg: 'Announcement deleted.' });
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to delete.' });
    }
  };

  const handleToggleActive = async (announcement) => {
    try {
      await announcementService.update(announcement._id, { isActive: !announcement.isActive });
      setAlert({ type: 'success', msg: `Announcement ${announcement.isActive ? 'deactivated' : 'activated'}.` });
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to update.' });
    }
  };

  const columns = [
    { key: 'title',     label: 'Announcement' },
    { key: 'audience',  label: 'Audience',    render: (v) => (
      <span className={`badge badge--${v === 'all' ? 'primary' : v === 'students' ? 'info' : 'warning'}`}>
        {v === 'all' ? 'Everyone' : v === 'students' ? 'Students' : 'Instructors'}
      </span>
    )},
    { key: 'message',   label: 'Message',     render: (v) => v?.slice(0, 60) + (v?.length > 60 ? '…' : '') },
    { key: 'createdBy', label: 'By',          render: (v) => v ? `${v.firstName} ${v.lastName}` : '—' },
    { key: 'createdAt', label: 'Date',        render: (v) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) },
    { key: 'isActive',  label: 'Status',      render: (v) => <span className={`badge badge--${v ? 'success' : 'muted'}`}>{v ? 'Active' : 'Inactive'}</span> },
    { key: 'actions',   label: 'Actions',     render: (_, row) => (
      <div style={{ display: 'flex', gap: 4 }}>
        <button className="btn btn--outline btn--sm" onClick={() => handleToggleActive(row)}>
          {row.isActive ? 'Deactivate' : 'Activate'}
        </button>
        <button className="btn btn--danger btn--sm" onClick={() => handleDelete(row)}>Delete</button>
      </div>
    )},
  ];

  const { values, errors, loading: saving, apiError, handleChange, handleSubmit, setApiError, reset } = useForm({
    initialValues: { title: '', message: '', audience: 'all' },
    validate: (v) => {
      const e = {};
      if (!v.title.trim())   e.title   = 'Required';
      if (!v.message.trim()) e.message = 'Required';
      return e;
    },
    onSubmit: async (vals) => {
      await announcementService.create(vals);
      setAlert({ type: 'success', msg: `Announcement posted to ${vals.audience === 'all' ? 'everyone' : vals.audience}.` });
      setOpen(false);
      reset();
      refetch();
    },
  });

  return (
    <div className="portal-page">
      <div className="portal-page__header">
        <h1 className="portal-page__title">Announcements</h1>
        <p className="portal-page__subtitle">Post announcements to students, instructors or the entire academy.</p>
      </div>

      {alert && <Alert type={alert.type} onClose={() => setAlert(null)}>{alert.msg}</Alert>}
      {error  && <Alert type="error">{error}</Alert>}

      <div className="section-toolbar">
        <div className="section-toolbar__right">
          <Button size="sm" onClick={() => setOpen(true)}>+ New Announcement</Button>
        </div>
      </div>

      {loading ? <LoadingSpinner label="Loading announcements..." /> : (
        <Table columns={columns} data={announcements} emptyMsg="No announcements yet. Click '+ New Announcement' to post one." />
      )}

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Post New Announcement"
        footer={<>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button loading={saving} onClick={handleSubmit}>Post Announcement</Button>
        </>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {apiError && <Alert type="error" onClose={() => setApiError('')}>{apiError}</Alert>}
          <FormField label="Title *" name="title" value={values.title} onChange={handleChange} error={errors.title} required placeholder="e.g. Important Update — New Courses Available" />
          <div className="form-field">
            <label className="form-field__label">Send To</label>
            <select className="form-field__input" name="audience" value={values.audience} onChange={handleChange}>
              <option value="all">Everyone (Students + Instructors)</option>
              <option value="students">Students only</option>
              <option value="instructors">Instructors only</option>
            </select>
          </div>
          <FormField label="Message *" name="message" type="textarea" rows={6} value={values.message} onChange={handleChange} error={errors.message} required placeholder="Write your announcement message here..." />
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
            This announcement will appear on the dashboard of all selected users.
          </p>
        </div>
      </Modal>
    </div>
  );
}

export default AdminAnnouncements;
