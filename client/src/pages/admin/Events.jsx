import React, { useState } from 'react';
import Table          from '../../components/ui/Table';
import Button         from '../../components/ui/Button';
import Modal          from '../../components/ui/Modal';
import FormField      from '../../components/ui/FormField';
import Alert          from '../../components/ui/Alert';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import useApi         from '../../hooks/useApi';
import useForm        from '../../hooks/useForm';
import { eventService } from '../../services';
import './Portal.css';

const EVENT_TYPES = ['Bootcamp', 'Workshop', 'Ceremony', 'Career Event', 'Open Day', 'Seminar', 'Hackathon', 'Graduation'];

const validate = (v) => {
  const e = {};
  if (!v.title.trim())    e.title    = 'Required';
  if (!v.type)            e.type     = 'Required';
  if (!v.date)            e.date     = 'Required';
  if (!v.location.trim()) e.location = 'Required';
  return e;
};

function AdminEvents() {
  const [open,     setOpen]     = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [alert,    setAlert]    = useState(null);
  const [editForm, setEditForm] = useState({ title: '', type: 'Workshop', date: '', time: '', location: '', capacity: '', description: '', isPublished: true });
  const [editSaving, setEditSaving] = useState(false);

  const { data, loading, error, refetch } = useApi(
    () => eventService.getAll(),
    { initialData: { events: [] } }
  );

  const events = data?.events || [];

  const openEdit = (event) => {
    setSelected(event);
    setEditForm({
      title:       event.title,
      type:        event.type || 'Workshop',
      date:        event.date ? new Date(event.date).toISOString().split('T')[0] : '',
      time:        event.time || '',
      location:    event.location || '',
      capacity:    event.capacity?.toString() || '',
      description: event.description || '',
      isPublished: event.isPublished,
    });
    setEditOpen(true);
  };

  const handleEdit = async () => {
    if (!editForm.title.trim() || !editForm.date || !editForm.location.trim()) {
      setAlert({ type: 'error', msg: 'Title, date and location are required.' });
      return;
    }
    setEditSaving(true);
    try {
      await eventService.update(selected._id, { ...editForm, capacity: editForm.capacity ? Number(editForm.capacity) : null });
      setAlert({ type: 'success', msg: `Event "${editForm.title}" updated.` });
      setEditOpen(false);
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to update event.' });
    } finally { setEditSaving(false); }
  };

  const handleDelete = async (event) => {
    if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) return;
    try {
      await eventService.remove(event._id);
      setAlert({ type: 'success', msg: `Event "${event.title}" deleted.` });
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to delete event.' });
    }
  };

  const handleTogglePublish = async (event) => {
    try {
      await eventService.update(event._id, { isPublished: !event.isPublished });
      setAlert({ type: 'success', msg: `Event "${event.title}" ${event.isPublished ? 'unpublished' : 'published'}.` });
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to update.' });
    }
  };

  const columns = [
    { key: 'title',    label: 'Event' },
    { key: 'type',     label: 'Type',    render: (v) => <span className="badge badge--info">{v}</span> },
    { key: 'date',     label: 'Date',    render: (v) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) },
    { key: 'location', label: 'Location' },
    { key: 'registrations', label: 'Registered', render: (v) => <span className="badge badge--primary">{v?.length || 0}</span> },
    { key: 'isPublished', label: 'Status', render: (v) => <span className={`badge badge--${v ? 'success' : 'muted'}`}>{v ? 'Published' : 'Draft'}</span> },
    { key: 'actions',  label: 'Actions', render: (_, row) => (
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        <button className="btn btn--ghost btn--sm" onClick={() => openEdit(row)}>Edit</button>
        <button className="btn btn--outline btn--sm" onClick={() => handleTogglePublish(row)}>
          {row.isPublished ? 'Unpublish' : 'Publish'}
        </button>
        <button className="btn btn--danger btn--sm" onClick={() => handleDelete(row)}>Delete</button>
      </div>
    )},
  ];

  const { values, errors, loading: saving, apiError, handleChange, handleSubmit, setApiError, reset } = useForm({
    initialValues: { title: '', type: 'Workshop', date: '', time: '', location: '', capacity: '', description: '', isPublished: true },
    validate,
    onSubmit: async (vals) => {
      await eventService.create({ ...vals, capacity: vals.capacity ? Number(vals.capacity) : null });
      setAlert({ type: 'success', msg: `Event "${vals.title}" created.` });
      setOpen(false);
      reset();
      refetch();
    },
  });

  const EventForm = ({ vals, onChange, errs, isEdit = false }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <FormField label="Event Title *" name="title" value={vals.title} onChange={onChange} error={errs?.title} required placeholder="e.g. Web Development Bootcamp 2026" />
      <div className="form-card__row">
        <div className="form-field">
          <label className="form-field__label">Event Type *</label>
          <select className="form-field__input" name="type" value={vals.type} onChange={onChange}>
            {EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <FormField label="Date *" name="date" type="date" value={vals.date} onChange={onChange} error={errs?.date} required />
      </div>
      <div className="form-card__row">
        <FormField label="Time" name="time" value={vals.time} onChange={onChange} placeholder="e.g. 9:00 AM - 5:00 PM" />
        <FormField label="Capacity" name="capacity" type="number" value={vals.capacity} onChange={onChange} placeholder="Leave blank for unlimited" />
      </div>
      <FormField label="Location *" name="location" value={vals.location} onChange={onChange} error={errs?.location} required placeholder="e.g. Apex Tech Academy, Ilorin / Online (Zoom)" />
      <FormField label="Description" name="description" type="textarea" rows={4} value={vals.description} onChange={onChange} placeholder="Describe the event, what attendees will learn, who should attend..." />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="checkbox" id={isEdit ? 'editEvtPublished' : 'evtPublished'} checked={vals.isPublished} onChange={(e) => onChange({ target: { name: 'isPublished', value: e.target.checked } })} />
        <label htmlFor={isEdit ? 'editEvtPublished' : 'evtPublished'} style={{ fontSize: 'var(--font-size-sm)', cursor: 'pointer' }}>Published (visible on public website)</label>
      </div>
    </div>
  );

  return (
    <div className="portal-page">
      <div className="portal-page__header">
        <h1 className="portal-page__title">Events</h1>
        <p className="portal-page__subtitle">Create and manage academy events, bootcamps and workshops.</p>
      </div>

      {alert && <Alert type={alert.type} onClose={() => setAlert(null)}>{alert.msg}</Alert>}
      {error  && <Alert type="error">{error}</Alert>}

      <div className="section-toolbar">
        <div className="section-toolbar__right">
          <Button size="sm" onClick={() => setOpen(true)}>+ New Event</Button>
        </div>
      </div>

      {loading ? <LoadingSpinner label="Loading events..." /> : (
        <Table columns={columns} data={events} emptyMsg="No events yet. Click '+ New Event' to create one." />
      )}

      {/* Create Event Modal */}
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Create New Event" size="lg"
        footer={<>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button loading={saving} onClick={handleSubmit}>Create Event</Button>
        </>}>
        {apiError && <Alert type="error" onClose={() => setApiError('')}>{apiError}</Alert>}
        <EventForm vals={values} onChange={handleChange} errs={errors} />
      </Modal>

      {/* Edit Event Modal */}
      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} title={`Edit — ${selected?.title}`} size="lg"
        footer={<>
          <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button loading={editSaving} onClick={handleEdit}>Save Changes</Button>
        </>}>
        <EventForm
          vals={editForm}
          onChange={(e) => setEditForm(p => ({...p, [e.target.name]: e.target.value}))}
          errs={{}}
          isEdit
        />
      </Modal>
    </div>
  );
}

export default AdminEvents;
