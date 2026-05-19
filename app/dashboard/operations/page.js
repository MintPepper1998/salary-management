'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function OperationsPage() {
  const [operations, setOperations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name: '', per_unit_rate: '' });
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); };

  async function fetchOps() {
    const { data } = await supabase.from('operations').select('*').order('display_order');
    setOperations(data || []);
    setLoading(false);
  }

  useEffect(() => { fetchOps(); }, []);

  const openAdd = () => { setForm({ name: '', per_unit_rate: '', display_order: (operations.length + 1) }); setModal('add'); };
  const openEdit = (op) => { setForm({ ...op }); setModal('edit'); };

  const handleSave = async () => {
    if (!form.name.trim() || !form.per_unit_rate) return showToast('All fields required', 'error');
    const payload = { name: form.name.trim(), per_unit_rate: parseFloat(form.per_unit_rate), display_order: parseInt(form.display_order) || 0 };
    if (modal === 'add') {
      const { error } = await supabase.from('operations').insert(payload);
      if (error) return showToast(error.message, 'error');
      showToast('Operation added');
    } else {
      const { error } = await supabase.from('operations').update(payload).eq('id', form.id);
      if (error) return showToast(error.message, 'error');
      showToast('Operation updated');
    }
    setModal(null);
    fetchOps();
  };

  const toggleActive = async (op) => {
    await supabase.from('operations').update({ is_active: !op.is_active }).eq('id', op.id);
    showToast(`${op.name} ${op.is_active ? 'deactivated' : 'activated'}`);
    fetchOps();
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Operations</h1>
          <p className="page-subtitle">Manage operation types and per-unit rates</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Operation</button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr><th>Order</th><th>Operation Name</th><th>Per Unit Rate (₹)</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {operations.map((op) => (
              <tr key={op.id}>
                <td className="mono">{op.display_order}</td>
                <td style={{ fontWeight: 500 }}>{op.name}</td>
                <td className="mono" style={{ color: 'var(--primary)' }}>₹{parseFloat(op.per_unit_rate).toFixed(2)}</td>
                <td><span className={`badge ${op.is_active ? 'badge-active' : 'badge-inactive'}`}>{op.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(op)}>Edit</button>
                    <button className="btn btn-sm" style={{ background: op.is_active ? 'var(--danger-muted)' : 'var(--success-muted)', color: op.is_active ? 'var(--danger)' : 'var(--success)', border: 'none' }}
                      onClick={() => toggleActive(op)}>{op.is_active ? 'Deactivate' : 'Activate'}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">{modal === 'add' ? 'Add Operation' : 'Edit Operation'}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Operation Name</label>
                <input className="input" placeholder="e.g. O.B Drill" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Per Unit Rate (₹)</label>
                <input className="input" type="number" step="0.01" placeholder="e.g. 0.25" value={form.per_unit_rate} onChange={e => setForm({ ...form, per_unit_rate: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Display Order</label>
                <input className="input" type="number" placeholder="1" value={form.display_order} onChange={e => setForm({ ...form, display_order: e.target.value })} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave}>Save</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
