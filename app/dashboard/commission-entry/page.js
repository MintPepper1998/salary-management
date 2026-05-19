'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { formatCurrency, toDateInputValue, calculateAmount } from '@/lib/utils';

export default function CommissionEntryPage() {
  const [employees, setEmployees] = useState([]);
  const [operations, setOperations] = useState([]);
  const [entryDate, setEntryDate] = useState(toDateInputValue(new Date()));
  const [grid, setGrid] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [{ data: emps }, { data: ops }, { data: entries }] = await Promise.all([
      supabase.from('employees').select('*').eq('is_active', true).order('e_code'),
      supabase.from('operations').select('*').eq('is_active', true).order('display_order'),
      supabase.from('daily_commission_entries').select('*').eq('entry_date', entryDate),
    ]);
    setEmployees(emps || []);
    setOperations(ops || []);

    const gridData = {};
    (emps || []).forEach(emp => {
      gridData[emp.id] = {};
      (ops || []).forEach(op => { gridData[emp.id][op.id] = 0; });
    });
    (entries || []).forEach(entry => {
      if (gridData[entry.employee_id]) gridData[entry.employee_id][entry.operation_id] = entry.quantity;
    });
    setGrid(gridData);
    setLoading(false);
  }, [entryDate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const updateCell = (empId, opId, value) => {
    const qty = parseInt(value) || 0;
    setGrid(prev => ({ ...prev, [empId]: { ...prev[empId], [opId]: qty } }));
  };

  const getRowTotal = (empId) => {
    return operations.reduce((sum, op) => sum + calculateAmount(grid[empId]?.[op.id] || 0, op.per_unit_rate), 0);
  };

  const getColTotal = (opId) => {
    return employees.reduce((sum, emp) => sum + (grid[emp.id]?.[opId] || 0), 0);
  };

  const getColAmount = (opId) => {
    const op = operations.find(o => o.id === opId);
    return employees.reduce((sum, emp) => sum + calculateAmount(grid[emp.id]?.[opId] || 0, op?.per_unit_rate), 0);
  };

  const getGrandTotal = () => {
    return employees.reduce((sum, emp) => sum + getRowTotal(emp.id), 0);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const upserts = [];
      employees.forEach(emp => {
        operations.forEach(op => {
          const qty = grid[emp.id]?.[op.id] || 0;
          if (qty > 0) {
            upserts.push({
              employee_id: emp.id,
              operation_id: op.id,
              entry_date: entryDate,
              quantity: qty,
              amount: calculateAmount(qty, op.per_unit_rate),
            });
          }
        });
      });

      // Delete existing entries for this date first, then insert
      await supabase.from('daily_commission_entries').delete().eq('entry_date', entryDate);
      if (upserts.length > 0) {
        const { error } = await supabase.from('daily_commission_entries').insert(upserts);
        if (error) throw error;
      }
      showToast(`Saved ${upserts.length} entries for ${entryDate}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
    setSaving(false);
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Commission Entry</h1>
          <p className="page-subtitle">Enter daily production quantities</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <input type="date" className="input" style={{ width: '180px' }} value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)} />
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <><div className="spinner" /> Saving...</> : '💾 Save All'}
          </button>
        </div>
      </div>

      <div className="commission-grid-wrapper">
        <table className="commission-grid">
          <thead>
            <tr>
              <th className="emp-info" rowSpan={2}>S.No</th>
              <th className="emp-info" rowSpan={2} style={{ minWidth: '100px' }}>E-Code</th>
              <th className="emp-info" rowSpan={2} style={{ minWidth: '160px' }}>Employee Name</th>
              {operations.map(op => (
                <th key={op.id} style={{ textAlign: 'center' }}>{op.name}</th>
              ))}
              <th style={{ textAlign: 'center' }} rowSpan={2}>Total (₹)</th>
            </tr>
            <tr>
              {operations.map(op => (
                <th key={op.id} className="rate-row" style={{ textAlign: 'center' }}>₹{op.per_unit_rate}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employees.map((emp, idx) => (
              <tr key={emp.id}>
                <td className="emp-info" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-muted)' }}>{idx + 1}</td>
                <td className="emp-info" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-secondary)' }}>{emp.e_code}</td>
                <td className="emp-info" style={{ fontWeight: 600 }}>{emp.name}</td>
                {operations.map(op => (
                  <td key={op.id}>
                    <input
                      type="number"
                      className={`qty-input ${(grid[emp.id]?.[op.id] || 0) > 0 ? 'has-value' : ''}`}
                      value={grid[emp.id]?.[op.id] || ''}
                      placeholder="0"
                      min="0"
                      onChange={(e) => updateCell(emp.id, op.id, e.target.value)}
                    />
                  </td>
                ))}
                <td className="total-cell">{formatCurrency(getRowTotal(emp.id))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} style={{ textAlign: 'right', fontWeight: 700 }}>TOTAL</td>
              {operations.map(op => (
                <td key={op.id} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{getColTotal(op.id)}</div>
                  <div style={{ fontSize: '13px' }}>{formatCurrency(getColAmount(op.id))}</div>
                </td>
              ))}
              <td className="total-cell" style={{ fontSize: '15px' }}>{formatCurrency(getGrandTotal())}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
