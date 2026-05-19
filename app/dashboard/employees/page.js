'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ e_code: '', name: '' });
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); };

  async function fetchEmployees() {
    const { data } = await supabase.from('employees').select('*').order('e_code');
    setEmployees(data || []);
    setLoading(false);
  }

  useEffect(() => { fetchEmployees(); }, []);

  const openAdd = () => { setForm({ e_code: '', name: '' }); setModal('add'); };
  const openEdit = (emp) => { setForm({ e_code: emp.e_code, name: emp.name, id: emp.id }); setModal('edit'); };

  const handleSave = async () => {
    if (!form.e_code.trim() || !form.name.trim()) return showToast('All fields required', 'error');
    if (modal === 'add') {
      const { error } = await supabase.from('employees').insert({ e_code: form.e_code.trim(), name: form.name.trim() });
      if (error) return showToast(error.message, 'error');
      showToast('Employee added');
    } else {
      const { error } = await supabase.from('employees').update({ e_code: form.e_code.trim(), name: form.name.trim() }).eq('id', form.id);
      if (error) return showToast(error.message, 'error');
      showToast('Employee updated');
    }
    setModal(null);
    fetchEmployees();
  };

  const toggleActive = async (emp) => {
    await supabase.from('employees').update({ is_active: !emp.is_active }).eq('id', emp.id);
    showToast(`${emp.name} ${emp.is_active ? 'deactivated' : 'activated'}`);
    fetchEmployees();
  };

  const filtered = employees.filter(e =>
    e.name.toLowerCase().includes(search.toLowerCase()) || e.e_code.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employees</h1>
          <p className="page-subtitle">Manage hobbing department employees</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Employee</button>
      </div>

      <div className="toolbar">
        <input className="input search-input" placeholder="Search by name or code..." value={search} onChange={e => setSearch(e.target.value)} />
        <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{filtered.length} employees</span>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th><th>E-Code</th><th>Name</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((emp, i) => (
              <tr key={emp.id}>
                <td className="mono">{i + 1}</td>
                <td className="mono">{emp.e_code}</td>
                <td style={{ fontWeight: 500 }}>{emp.name}</td>
                <td><span className={`badge ${emp.is_active ? 'badge-active' : 'badge-inactive'}`}>{emp.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(emp)}>Edit</button>
                    <button className="btn btn-sm" style={{ background: emp.is_active ? 'var(--danger-muted)' : 'var(--success-muted)', color: emp.is_active ? 'var(--danger)' : 'var(--success)', border: 'none' }}
                      onClick={() => toggleActive(emp)}>{emp.is_active ? 'Deactivate' : 'Activate'}</button>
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
            <h2 className="modal-title">{modal === 'add' ? 'Add Employee' : 'Edit Employee'}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Employee Code</label>
                <input className="input" placeholder="e.g. PSAS-100" value={form.e_code} onChange={e => setForm({ ...form, e_code: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="input" placeholder="Enter full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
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
