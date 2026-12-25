import React, { useState } from 'react';
import Table          from '../../components/ui/Table';
import Button         from '../../components/ui/Button';
import Modal          from '../../components/ui/Modal';
import FormField      from '../../components/ui/FormField';
import Alert          from '../../components/ui/Alert';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import useApi         from '../../hooks/useApi';
import useForm        from '../../hooks/useForm';
import { blogService } from '../../services';
import './Portal.css';

const CATEGORIES = ['Tech', 'Career', 'Security', 'Academy News', 'Web Development', 'Data Science', 'Cloud', 'General'];

const validate = (v) => {
  const e = {};
  if (!v.title.trim())   e.title   = 'Required';
  if (!v.content.trim()) e.content = 'Required';
  return e;
};

function AdminBlog() {
  const [search,   setSearch]   = useState('');
  const [open,     setOpen]     = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [alert,    setAlert]    = useState(null);
  const [editForm, setEditForm] = useState({ title: '', category: 'Tech', excerpt: '', content: '', isPublished: false });
  const [editSaving, setEditSaving] = useState(false);

  const { data, loading, error, refetch } = useApi(
    () => blogService.getAll({ published: 'all' }),
    { initialData: { posts: [] } }
  );

  const posts    = data?.posts || [];
  const filtered = posts.filter((p) => p.title.toLowerCase().includes(search.toLowerCase()));

  const openEdit = (post) => {
    setSelected(post);
    setEditForm({ title: post.title, category: post.category || 'Tech', excerpt: post.excerpt || '', content: post.content || '', isPublished: post.isPublished });
    setEditOpen(true);
  };

  const handleEdit = async () => {
    if (!editForm.title.trim() || !editForm.content.trim()) {
      setAlert({ type: 'error', msg: 'Title and content are required.' });
      return;
    }
    setEditSaving(true);
    try {
      await blogService.update(selected._id, editForm);
      setAlert({ type: 'success', msg: `Post "${editForm.title}" updated.` });
      setEditOpen(false);
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to update post.' });
    } finally { setEditSaving(false); }
  };

  const handleDelete = async (post) => {
    if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    try {
      await blogService.remove(post._id);
      setAlert({ type: 'success', msg: `Post "${post.title}" deleted.` });
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to delete post.' });
    }
  };

  const handleTogglePublish = async (post) => {
    try {
      await blogService.update(post._id, { isPublished: !post.isPublished });
      setAlert({ type: 'success', msg: `Post "${post.title}" ${post.isPublished ? 'unpublished' : 'published'}.` });
      refetch();
    } catch (err) {
      setAlert({ type: 'error', msg: err.message || 'Failed to update.' });
    }
  };

  const columns = [
    { key: 'title',       label: 'Title' },
    { key: 'author',      label: 'Author',    render: (v) => v ? `${v.firstName} ${v.lastName}` : '—' },
    { key: 'category',    label: 'Category' },
    { key: 'publishedAt', label: 'Published', render: (v) => v ? new Date(v).toLocaleDateString() : '—' },
    { key: 'isPublished', label: 'Status',    render: (v) => <span className={`badge badge--${v ? 'success' : 'muted'}`}>{v ? 'Published' : 'Draft'}</span> },
    { key: 'actions',     label: 'Actions',   render: (_, row) => (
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
    initialValues: { title: '', category: 'Tech', excerpt: '', content: '', isPublished: false },
    validate,
    onSubmit: async (vals) => {
      await blogService.create({ ...vals, isPublished: vals.isPublished === true || vals.isPublished === 'true' });
      setAlert({ type: 'success', msg: `Post "${vals.title}" created.` });
      setOpen(false);
      reset();
      refetch();
    },
  });

  return (
    <div className="portal-page">
      <div className="portal-page__header">
        <h1 className="portal-page__title">Blog</h1>
        <p className="portal-page__subtitle">Create and manage blog posts and news articles for the public website.</p>
      </div>

      {alert && <Alert type={alert.type} onClose={() => setAlert(null)}>{alert.msg}</Alert>}
      {error  && <Alert type="error">{error}</Alert>}

      <div className="section-toolbar">
        <div className="section-toolbar__left">
          <input className="portal-search" type="search" placeholder="Search posts..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="section-toolbar__right">
          <Button size="sm" onClick={() => setOpen(true)}>+ New Post</Button>
        </div>
      </div>

      {loading ? <LoadingSpinner label="Loading posts..." /> : (
        <Table columns={columns} data={filtered} emptyMsg="No posts yet. Click '+ New Post' to create one." />
      )}

      {/* Create Post Modal */}
      <Modal isOpen={open} onClose={() => setOpen(false)} title="New Blog Post" size="lg"
        footer={<>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button loading={saving} onClick={handleSubmit}>Create Post</Button>
        </>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {apiError && <Alert type="error" onClose={() => setApiError('')}>{apiError}</Alert>}
          <FormField label="Title *"   name="title"   value={values.title}   onChange={handleChange} error={errors.title} required placeholder="e.g. Introduction to Cybersecurity" />
          <div className="form-card__row">
            <div className="form-field">
              <label className="form-field__label">Category</label>
              <select className="form-field__input" name="category" value={values.category} onChange={handleChange}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <FormField label="Excerpt"  name="excerpt"  value={values.excerpt}  onChange={handleChange} placeholder="Short summary shown on the blog listing page..." />
          <FormField label="Content *" name="content" type="textarea" rows={10} value={values.content} onChange={handleChange} error={errors.content} required placeholder="Write your full blog post here..." />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" id="isPublished" checked={values.isPublished} onChange={(e) => handleChange({ target: { name: 'isPublished', value: e.target.checked } })} />
            <label htmlFor="isPublished" style={{ fontSize: 'var(--font-size-sm)', cursor: 'pointer' }}>Publish immediately (visible on public website)</label>
          </div>
        </div>
      </Modal>

      {/* Edit Post Modal */}
      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} title={`Edit — ${selected?.title}`} size="lg"
        footer={<>
          <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button loading={editSaving} onClick={handleEdit}>Save Changes</Button>
        </>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <FormField label="Title *" name="title" value={editForm.title} onChange={(e) => setEditForm(p => ({...p, title: e.target.value}))} required />
          <div className="form-field">
            <label className="form-field__label">Category</label>
            <select className="form-field__input" value={editForm.category} onChange={(e) => setEditForm(p => ({...p, category: e.target.value}))}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <FormField label="Excerpt" name="excerpt" value={editForm.excerpt} onChange={(e) => setEditForm(p => ({...p, excerpt: e.target.value}))} />
          <FormField label="Content *" name="content" type="textarea" rows={10} value={editForm.content} onChange={(e) => setEditForm(p => ({...p, content: e.target.value}))} required />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" id="editPublished" checked={editForm.isPublished} onChange={(e) => setEditForm(p => ({...p, isPublished: e.target.checked}))} />
            <label htmlFor="editPublished" style={{ fontSize: 'var(--font-size-sm)', cursor: 'pointer' }}>Published (visible on public website)</label>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default AdminBlog;
