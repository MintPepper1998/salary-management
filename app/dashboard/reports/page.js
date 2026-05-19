'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatCurrency, toDateInputValue, calculateAmount } from '@/lib/utils';

export default function ReportsPage() {
  const [employees, setEmployees] = useState([]);
  const [operations, setOperations] = useState([]);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(1); return toDateInputValue(d);
  });
  const [dateTo, setDateTo] = useState(toDateInputValue(new Date()));
  const [reportData, setReportData] = useState({});
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); };

  useEffect(() => {
    Promise.all([
      supabase.from('employees').select('*').eq('is_active', true).order('e_code'),
      supabase.from('operations').select('*').eq('is_active', true).order('display_order'),
    ]).then(([{ data: emps }, { data: ops }]) => {
      setEmployees(emps || []);
      setOperations(ops || []);
    });
  }, []);

  const generateReport = async () => {
    setLoading(true);
    const { data: entries } = await supabase.from('daily_commission_entries')
      .select('*').gte('entry_date', dateFrom).lte('entry_date', dateTo);

    const data = {};
    employees.forEach(emp => {
      data[emp.id] = {};
      operations.forEach(op => { data[emp.id][op.id] = { qty: 0, amount: 0 }; });
    });

    (entries || []).forEach(e => {
      if (data[e.employee_id]?.[e.operation_id]) {
        data[e.employee_id][e.operation_id].qty += e.quantity;
        data[e.employee_id][e.operation_id].amount += parseFloat(e.amount);
      }
    });
    setReportData(data);
    setLoading(false);
  };

  const getRowTotal = (empId) => operations.reduce((sum, op) => sum + (reportData[empId]?.[op.id]?.amount || 0), 0);
  const getColQty = (opId) => employees.reduce((sum, emp) => sum + (reportData[emp.id]?.[opId]?.qty || 0), 0);
  const getColAmount = (opId) => employees.reduce((sum, emp) => sum + (reportData[emp.id]?.[opId]?.amount || 0), 0);
  const getGrandTotal = () => employees.reduce((sum, emp) => sum + getRowTotal(emp.id), 0);

  const exportExcel = async () => {
    const XLSX = (await import('xlsx')).default;
    const rows = employees.map((emp, i) => {
      const row = { 'S.No': i + 1, 'E-Code': emp.e_code, 'Name': emp.name };
      operations.forEach(op => { row[op.name] = reportData[emp.id]?.[op.id]?.qty || 0; });
      row['Total (₹)'] = getRowTotal(emp.id);
      return row;
    });
    // Add totals row
    const totRow = { 'S.No': '', 'E-Code': '', 'Name': 'TOTAL' };
    operations.forEach(op => { totRow[op.name] = getColQty(op.id); });
    totRow['Total (₹)'] = getGrandTotal();
    rows.push(totRow);

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Commission Report');
    XLSX.writeFile(wb, `Commission_Report_${dateFrom}_to_${dateTo}.xlsx`);
    showToast('Excel exported');
  };

  const exportPDF = async () => {
    const { default: jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.text('HOBBING COMMISSION CHART', 14, 20);
    doc.setFontSize(10);
    doc.text(`Period: ${dateFrom} to ${dateTo}`, 14, 28);

    const headers = ['S.No', 'E-Code', 'Name', ...operations.map(o => o.name), 'Total (₹)'];
    const rows = employees.map((emp, i) => [
      i + 1, emp.e_code, emp.name,
      ...operations.map(op => reportData[emp.id]?.[op.id]?.qty || 0),
      getRowTotal(emp.id).toFixed(2),
    ]);
    rows.push(['', '', 'TOTAL', ...operations.map(op => getColQty(op.id)), getGrandTotal().toFixed(2)]);

    autoTable(doc, { head: [headers], body: rows, startY: 34, styles: { fontSize: 7 }, headStyles: { fillColor: [240, 165, 0], textColor: [0, 0, 0] } });
    doc.save(`Commission_Report_${dateFrom}_to_${dateTo}.pdf`);
    showToast('PDF exported');
  };

  const hasData = Object.keys(reportData).length > 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Generate and export commission reports</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group">
            <label className="form-label">From Date</label>
            <input type="date" className="input" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">To Date</label>
            <input type="date" className="input" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={generateReport} disabled={loading}>
            {loading ? <><div className="spinner" /> Generating...</> : '📊 Generate Report'}
          </button>
          {hasData && (
            <>
              <button className="btn btn-secondary" onClick={exportExcel}>📊 Export Excel</button>
              <button className="btn btn-secondary" onClick={exportPDF}>📄 Export PDF</button>
              <button className="btn btn-secondary" onClick={() => window.print()}>🖨️ Print</button>
            </>
          )}
        </div>
      </div>

      {hasData && (
        <div className="commission-grid-wrapper" id="report-table">
          <table className="commission-grid">
            <thead>
              <tr>
                <th className="emp-info">S.No</th>
                <th className="emp-info">E-Code</th>
                <th className="emp-info">Employee Name</th>
                {operations.map(op => <th key={op.id} style={{ textAlign: 'center' }}>{op.name}</th>)}
                <th style={{ textAlign: 'center' }}>Total (₹)</th>
              </tr>
              <tr>
                <th className="emp-info rate-row" colSpan={3}>Per Unit Rate →</th>
                {operations.map(op => <th key={op.id} className="rate-row" style={{ textAlign: 'center' }}>₹{parseFloat(op.per_unit_rate).toFixed(2)}</th>)}
                <th className="rate-row"></th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp, idx) => (
                <tr key={emp.id}>
                  <td className="emp-info mono" style={{ color: 'var(--text-muted)' }}>{idx + 1}</td>
                  <td className="emp-info mono" style={{ color: 'var(--text-secondary)' }}>{emp.e_code}</td>
                  <td className="emp-info" style={{ fontWeight: 600 }}>{emp.name}</td>
                  {operations.map(op => (
                    <td key={op.id} style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '13px' }}>
                      {reportData[emp.id]?.[op.id]?.qty || '-'}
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
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{getColQty(op.id)}</div>
                    <div>{formatCurrency(getColAmount(op.id))}</div>
                  </td>
                ))}
                <td className="total-cell" style={{ fontSize: '15px' }}>{formatCurrency(getGrandTotal())}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {!hasData && !loading && (
        <div className="empty-state">
          <p>Select a date range and click &quot;Generate Report&quot; to view commission data.</p>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
