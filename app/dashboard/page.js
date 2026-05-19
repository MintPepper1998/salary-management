'use client';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { formatCurrency, formatCompact } from '@/lib/utils';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler);

export default function DashboardPage() {
  const [stats, setStats] = useState({ employees: 0, totalCommission: 0, todayEntries: 0, topEarner: '-' });
  const [monthlyData, setMonthlyData] = useState([]);
  const [topEarners, setTopEarners] = useState([]);
  const [opBreakdown, setOpBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchDashboardData(); }, []);

  async function fetchDashboardData() {
    try {
      const { count: empCount } = await supabase.from('employees').select('*', { count: 'exact', head: true }).eq('is_active', true);
      
      const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0,0,0,0);
      const today = new Date().toISOString().split('T')[0];
      
      const { data: monthEntries } = await supabase.from('daily_commission_entries').select('amount').gte('entry_date', startOfMonth.toISOString().split('T')[0]);
      const totalCommission = monthEntries?.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0) || 0;
      
      const { data: todayData } = await supabase.from('daily_commission_entries').select('amount').eq('entry_date', today);
      
      // Top earners this month
      const { data: earnerData } = await supabase.from('daily_commission_entries')
        .select('employee_id, amount, employees(name)')
        .gte('entry_date', startOfMonth.toISOString().split('T')[0]);
      
      const earnerMap = {};
      earnerData?.forEach(e => {
        if (!earnerMap[e.employee_id]) earnerMap[e.employee_id] = { name: e.employees?.name || 'Unknown', total: 0 };
        earnerMap[e.employee_id].total += parseFloat(e.amount || 0);
      });
      const sortedEarners = Object.values(earnerMap).sort((a, b) => b.total - a.total).slice(0, 8);
      setTopEarners(sortedEarners);

      // Operation breakdown this month
      const { data: opData } = await supabase.from('daily_commission_entries')
        .select('operation_id, amount, operations(name)')
        .gte('entry_date', startOfMonth.toISOString().split('T')[0]);
      
      const opMap = {};
      opData?.forEach(e => {
        if (!opMap[e.operation_id]) opMap[e.operation_id] = { name: e.operations?.name || 'Unknown', total: 0 };
        opMap[e.operation_id].total += parseFloat(e.amount || 0);
      });
      setOpBreakdown(Object.values(opMap).sort((a, b) => b.total - a.total));

      // Monthly trend (last 6 months)
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i);
        const start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split('T')[0];
        const { data } = await supabase.from('daily_commission_entries').select('amount').gte('entry_date', start).lte('entry_date', end);
        const total = data?.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0) || 0;
        months.push({ label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }), total });
      }
      setMonthlyData(months);

      setStats({
        employees: empCount || 0,
        totalCommission,
        todayEntries: todayData?.length || 0,
        topEarner: sortedEarners[0]?.name || '-',
      });
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;

  const lineChartData = {
    labels: monthlyData.map(m => m.label),
    datasets: [{
      label: 'Commission (₹)', data: monthlyData.map(m => m.total),
      borderColor: '#f0a500', backgroundColor: 'rgba(240,165,0,0.1)',
      fill: true, tension: 0.4, pointRadius: 5, pointBackgroundColor: '#f0a500',
    }],
  };

  const barChartData = {
    labels: topEarners.map(e => e.name.split(' ')[0]),
    datasets: [{
      label: 'Commission (₹)', data: topEarners.map(e => e.total),
      backgroundColor: topEarners.map((_, i) => i === 0 ? '#f0a500' : 'rgba(240,165,0,0.4)'),
      borderRadius: 6,
    }],
  };

  const doughnutColors = ['#f0a500','#58a6ff','#2ea043','#f85149','#d29922','#8b5cf6','#ec4899','#06b6d4','#84cc16','#f97316','#6366f1','#14b8a6','#e11d48','#a855f7','#eab308'];
  const doughnutData = {
    labels: opBreakdown.map(o => o.name),
    datasets: [{
      data: opBreakdown.map(o => o.total),
      backgroundColor: doughnutColors.slice(0, opBreakdown.length),
      borderWidth: 0,
    }],
  };

  const chartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: 'rgba(36,48,68,0.5)' }, ticks: { color: '#8b949e' } }, y: { grid: { color: 'rgba(36,48,68,0.5)' }, ticks: { color: '#8b949e' } } } };
  const doughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: '#8b949e', font: { size: 11 }, padding: 12 } } } };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Hobbing Commission Overview</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card stat-card--primary">
          <div className="stat-label">Active Employees</div>
          <div className="stat-value">{stats.employees}</div>
        </div>
        <div className="stat-card stat-card--success">
          <div className="stat-label">This Month Commission</div>
          <div className="stat-value" style={{ fontSize: '22px' }}>{formatCurrency(stats.totalCommission)}</div>
        </div>
        <div className="stat-card stat-card--info">
          <div className="stat-label">Today&apos;s Entries</div>
          <div className="stat-value">{stats.todayEntries}</div>
        </div>
        <div className="stat-card stat-card--warning">
          <div className="stat-label">Top Earner</div>
          <div className="stat-value" style={{ fontSize: '18px' }}>{stats.topEarner}</div>
        </div>
      </div>

      <div className="charts-grid">
        <div className="card chart-card">
          <div className="chart-title">📈 Monthly Trend</div>
          <div className="chart-container"><Line data={lineChartData} options={chartOptions} /></div>
        </div>
        <div className="card chart-card">
          <div className="chart-title">🏆 Top Earners (This Month)</div>
          <div className="chart-container"><Bar data={barChartData} options={chartOptions} /></div>
        </div>
        <div className="card chart-card" style={{ gridColumn: 'span 2' }}>
          <div className="chart-title">🔧 Commission by Operation</div>
          <div className="chart-container"><Doughnut data={doughnutData} options={doughnutOptions} /></div>
        </div>
      </div>
    </div>
  );
}
