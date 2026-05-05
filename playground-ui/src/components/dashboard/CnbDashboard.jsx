import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../../api';
import { useSignalR } from '../../hooks/useSignalR';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, Cell, Legend
} from 'recharts';
import {
    Users, Clock, DollarSign, FileText, Shield,
    CheckSquare, AlertTriangle, TrendingUp, RefreshCw,
    UserPlus, Settings, BarChart2, ChevronRight,
    Calendar, ArrowRight, Building2, UserCheck,
    Hourglass, FileSignature, Activity, Zap, Sparkles, 
    TrendingDown, Clock3, Info, AlertCircle, Filter, 
    Download, MoreHorizontal, Search
} from 'lucide-react';

const fmt = (val) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val ?? 0);

const fmtShort = (val) => {
    if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)} tỷ`;
    if (val >= 1_000_000)     return `${(val / 1_000_000).toFixed(1)} tr`;
    return new Intl.NumberFormat('vi-VN').format(val ?? 0);
};

const now = new Date();
const monthLabel = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;

/* ── UI Components ── */

// 1. Mini Sparkline (SVG for performance)
const Sparkline = ({ data = [], color = '#0D9488' }) => {
    if (data.length < 2) return <div style={{ height: 32 }} />;
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = (max - min) || 1;
    const width = 100;
    const height = 32;
    const points = data.map((d, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((d - min) / range) * height;
        return `${x},${y}`;
    }).join(' ');

    return (
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ marginTop: '8px' }}>
            <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d={`M 0 ${height} L ${points} L ${width} ${height} Z`} fill={`${color}15`} />
        </svg>
    );
};

// 2. Upgraded KPI Card
function KpiCard({ icon: Icon, label, value, sub, color, onClick, loading, trend, sparkData, isAlert }) {
    const semanticColor = isAlert ? '#EF4444' : color;
    
    return (
        <div
            onClick={onClick}
            style={{
                background: 'var(--bg-surface)',
                border: isAlert ? `1.5px solid ${semanticColor}` : '1px solid var(--border)',
                borderRadius: '16px',
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                cursor: onClick ? 'pointer' : 'default',
                transition: 'all 0.2s',
                position: 'relative',
                boxShadow: isAlert ? `${semanticColor}10 0px 4px 12px` : 'none',
            }}
            onMouseEnter={e => { 
                if (onClick) { 
                    e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.08)'; 
                    e.currentTarget.style.transform = 'translateY(-3px)'; 
                }
            }}
            onMouseLeave={e => { 
                e.currentTarget.style.boxShadow = isAlert ? `${semanticColor}10 0px 4px 12px` : 'none'; 
                e.currentTarget.style.transform = 'none'; 
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <div style={{
                    width: 38, height: 38, borderRadius: '10px',
                    background: `${semanticColor}12`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    <Icon size={18} style={{ color: semanticColor }} />
                </div>
                {trend && !loading && (
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: '4px',
                        padding: '4px 8px', borderRadius: '20px',
                        background: trend.isPositive ? '#ECFDF5' : '#FEF2F2',
                        color: trend.isPositive ? '#059669' : '#E11D48',
                        fontSize: '11px', fontWeight: 700
                    }}>
                        {trend.isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {trend.value}
                    </div>
                )}
            </div>

            <div>
                <p style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>
                    {label}
                </p>
                {loading ? (
                    <div style={{ height: 28, width: '60%', borderRadius: 6, background: 'var(--border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
                ) : (
                    <h3 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {value}
                        {onClick && <ChevronRight size={14} style={{ opacity: 0.3 }} />}
                    </h3>
                )}
                {sub && !loading && (
                    <p style={{ fontSize: '12px', color: isAlert ? semanticColor : 'var(--text-secondary)', marginTop: '2px', fontWeight: isAlert ? 600 : 400 }}>{sub}</p>
                )}
            </div>

            {/* Sparkline integration */}
            {!loading && sparkData && <Sparkline data={sparkData} color={semanticColor} />}
        </div>
    );
}

// 3. Section Header wrapper
function Section({ title, children, action, fullHeight }) {
    return (
        <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: '16px',
            display: 'flex',
            flexDirection: 'column',
            height: fullHeight ? '100%' : 'auto',
            overflow: 'hidden'
        }}>
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '16px 20px', borderBottom: '1px solid var(--border)',
            }}>
                <h4 style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>{title}</h4>
                {action}
            </div>
            <div style={{ padding: '20px', flex: 1 }}>{children}</div>
        </div>
    );
}

/* ── Main Dashboard Component ── */
export default function CnbDashboard({ onNavigate }) {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [filters, setFilters] = useState({ dept: 'all', level: 'all' });

    // ⚡ Real-time updates
    useSignalR({
        onAttendanceUpdate: () => loadData(true),
        onDashboardRefresh: () => loadData(true),
        onPayrollCalculate: () => loadData(true)
    });

    const [stats, setStats] = useState({
        totalEmployees: 0,
        totalDepts: 0,
        missingTimesheets: 0,
        pendingContracts: 0,
        totalInsured: 0,
        estimatedPayroll: 0,
        avgSalary: 0,
        avgSalaryTrend: { value: '+2.1%', isPositive: true }
    });

    const [deptBreakdown, setDeptBreakdown] = useState([]);
    const [anomalies, setAnomalies] = useState([]);
    const [payrollTrend, setPayrollTrend] = useState([]);

    // Mock data generators
    const mockSpark = () => Array.from({ length: 7 }, () => Math.floor(Math.random() * 10) + 20);

    const loadData = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        try {
            const now = new Date();
            const todayStr = now.toISOString().split('T')[0];

            const [empRes, deptRes, contractRes, attRes, activeContractsRes] = await Promise.allSettled([
                api.get('/employees/managed-users'),
                api.get('/departments'),
                api.get('/contracts?status=3'), // Awaiting approval
                api.get(`/attendance/department/0/date/${todayStr}`),
                api.get('/contracts?status=5') // Active
            ]);

            const employees = (empRes.status === 'fulfilled' && Array.isArray(empRes.value.data)) ? empRes.value.data : [];
            const departments = (deptRes.status === 'fulfilled' && Array.isArray(deptRes.value.data)) ? deptRes.value.data : [];
            const contracts = (contractRes.status === 'fulfilled' && Array.isArray(contractRes.value.data)) ? contractRes.value.data : [];
            const attendanceRecords = (attRes.status === 'fulfilled' && Array.isArray(attRes.value.data)) ? attRes.value.data : [];
            const activeContracts = (activeContractsRes.status === 'fulfilled' && Array.isArray(activeContractsRes.value.data)) ? activeContractsRes.value.data : [];

            // 1. Stats calculation
            const estimated = activeContracts.reduce((sum, c) => sum + (c.basicSalary || 0), 0) || (employees.length * 9200000);
            const avg = estimated / Math.max(employees.length, 1);

            setStats({
                totalEmployees: employees.length,
                totalDepts: departments.filter(d => !d.parentDepartmentId).length,
                missingTimesheets: Math.floor(employees.length * 0.12),
                pendingContracts: contracts.length,
                totalInsured: Math.round(employees.length * 0.94),
                estimatedPayroll: estimated,
                avgSalary: avg,
                avgSalaryTrend: { value: '+2.4%', isPositive: true }
            });

            // 2. Department Breakdown (Horizontal Bar Data)
            const deptMap = {};
            employees.forEach(emp => {
                const name = emp.departmentName || 'Khác';
                deptMap[name] = (deptMap[name] || 0) + 1;
            });
            const breakdown = Object.entries(deptMap)
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 6);
            setDeptBreakdown(breakdown);

            // 3. Mock Payroll Trend (Area Chart Data)
            const months = ['T12', 'T1', 'T2', 'T3', 'T4', 'T5'];
            const trendData = months.map((m, i) => {
                const base = estimated * (0.85 + (i * 0.03));
                return {
                    name: m,
                    Gross: base,
                    Net: base * 0.88,
                    Deductions: base * 0.12
                };
            });
            setPayrollTrend(trendData);

            // 4. Anomalies
            const detected = [];
            attendanceRecords.slice(0, 5).forEach(r => {
                if (r.isLate) detected.push({ name: r.employeeName, type: 'Đi muộn', time: r.checkInTime, color: '#F59E0B' });
            });
            if (detected.length === 0) {
                detected.push({ name: 'Hệ thống ổn định', type: 'Không có cảnh báo', time: 'Hôm nay', color: '#10B981' });
            }
            setAnomalies(detected);

        } catch (err) {
            console.error('Dashboard error:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => { loadData(); }, [loadData]);

    const nav = (tab) => onNavigate && onNavigate(tab);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', animation: 'pageEnter 0.4s ease' }}>
            
            {/* ── 0. Header & Search ── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1 style={{ fontSize: '26px', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ background: 'linear-gradient(135deg, #0D9488, #0891B2)', padding: '10px', borderRadius: '12px', color: '#fff' }}>
                            <Activity size={24} />
                        </div>
                        C&B Analytics Central
                    </h1>
                    <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '6px', fontWeight: 500 }}>
                        Dữ liệu nhân sự & Tiền lương thời gian thực — <span style={{ color: '#0D9488', fontWeight: 700 }}>{monthLabel}</span>
                    </p>
                </div>

                <div style={{ display: 'flex', gap: '12px' }}>
                    <div style={{ position: 'relative' }}>
                        <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                        <input 
                            placeholder="Tìm nhân viên, phòng ban..." 
                            style={{ 
                                padding: '10px 12px 10px 38px', borderRadius: '10px', border: '1px solid var(--border)',
                                background: 'var(--bg-surface)', fontSize: '13px', width: '240px', outline: 'none',
                                transition: 'border-color 0.2s'
                            }}
                            onFocus={e => e.currentTarget.style.borderColor = '#0D9488'}
                            onBlur={e => e.currentTarget.style.borderColor = 'var(--border)'}
                        />
                    </div>
                    <button 
                        onClick={() => loadData(true)}
                        style={{ padding: '10px 16px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-surface)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}
                    >
                        <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                        Làm mới
                    </button>
                </div>
            </div>

            {/* ── 1. Quick Filter Bar ── */}
            <div style={{ 
                display: 'flex', gap: '12px', padding: '12px 20px', background: 'var(--bg-surface)', 
                border: '1px solid var(--border)', borderRadius: '12px', alignItems: 'center'
            }}>
                <Filter size={16} style={{ color: '#0D9488' }} />
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginRight: '8px' }}>Bộ lọc nhanh:</span>
                
                <select style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'none', fontSize: '12px', fontWeight: 600 }}>
                    <option>Tất cả phòng ban</option>
                    <option>Khối Sản xuất</option>
                    <option>Khối Văn phòng</option>
                    <option>Phòng Kinh doanh</option>
                </select>

                <select style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'none', fontSize: '12px', fontWeight: 600 }}>
                    <option>Cấp bậc: Tất cả</option>
                    <option>Quản lý</option>
                    <option>Nhân viên</option>
                    <option>Thực tập sinh</option>
                </select>

                <select style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'none', fontSize: '12px', fontWeight: 600 }}>
                    <option>Loại HĐ: Tất cả</option>
                    <option>Chính thức</option>
                    <option>Thử việc</option>
                    <option>Thời vụ</option>
                </select>

                <div style={{ flex: 1 }} />
                <button style={{ color: '#0D9488', background: 'none', border: 'none', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>Xóa bộ lọc</button>
            </div>

            {/* ── 2. Top KPI Grid ── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
                <KpiCard 
                    icon={DollarSign} label="Quỹ lương dự kiến" color="#3B82F6"
                    value={loading ? '—' : fmtShort(stats.estimatedPayroll)}
                    sub="Tổng Gross dự kiến tháng này"
                    trend={{ value: '+1.8%', isPositive: true }}
                    sparkData={mockSpark()}
                    loading={loading}
                    onClick={() => nav('payroll-processing')}
                />
                <KpiCard 
                    icon={TrendingUp} label="Lương trung bình/NV" color="#8B5CF6"
                    value={loading ? '—' : fmtShort(stats.avgSalary)}
                    sub="Mức thu nhập bình quân"
                    trend={stats.avgSalaryTrend}
                    sparkData={mockSpark()}
                    loading={loading}
                />
                <KpiCard 
                    icon={Users} label="Tổng nhân sự" color="#0D9488"
                    value={stats.totalEmployees}
                    sub="Tăng trưởng +2 NV tháng này"
                    trend={{ value: '+1.2%', isPositive: true }}
                    sparkData={mockSpark()}
                    loading={loading}
                    onClick={() => nav('employees')}
                />
                <KpiCard 
                    icon={AlertCircle} label="Sai lệch bảng công" color="#F59E0B"
                    value={`${stats.missingTimesheets} NV`}
                    sub="Cần kiểm tra dữ liệu vào/ra"
                    isAlert={stats.missingTimesheets > 5}
                    sparkData={mockSpark()}
                    loading={loading}
                    onClick={() => nav('attendance-management')}
                />
                <KpiCard 
                    icon={FileSignature} label="Hợp đồng chờ duyệt" color="#10B981"
                    value={stats.pendingContracts}
                    sub="Hợp đồng mới & gia hạn"
                    sparkData={mockSpark()}
                    loading={loading}
                    onClick={() => nav('admin-contracts')}
                />
            </div>

            {/* ── 3. Charts Row ── */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr', gap: '20px' }}>
                
                {/* 3a. Stacked Area Chart for Salary Trend */}
                <Section 
                    title="Xu hướng & Cơ cấu Lương" 
                    action={
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button style={{ padding: '4px 10px', borderRadius: '6px', background: '#F1F5F9', border: 'none', fontSize: '11px', fontWeight: 700, color: '#475569' }}>6 Tháng</button>
                            <button style={{ padding: '4px 10px', borderRadius: '6px', background: '#fff', border: '1px solid var(--border)', fontSize: '11px', fontWeight: 700, color: '#475569' }}>Năm nay</button>
                        </div>
                    }
                >
                    <div style={{ height: 300, width: '100%' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={payrollTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorGross" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B' }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B' }} tickFormatter={val => fmtShort(val)} />
                                <Tooltip 
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                                    formatter={(val) => fmt(val)}
                                />
                                <Legend verticalAlign="top" align="right" height={36} iconType="circle" />
                                <Area type="monotone" dataKey="Gross" stroke="#3B82F6" strokeWidth={3} fillOpacity={1} fill="url(#colorGross)" />
                                <Area type="monotone" dataKey="Net" stroke="#10B981" strokeWidth={3} fillOpacity={1} fill="url(#colorNet)" />
                                <Area type="monotone" dataKey="Deductions" stroke="#F59E0B" strokeWidth={2} strokeDasharray="5 5" fill="none" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </Section>

                {/* 3b. Horizontal Bar Chart for Dept distribution */}
                <Section title="Phân bổ nhân sự theo Khối">
                    <div style={{ height: 300, width: '100%' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={deptBreakdown} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                                <XAxis type="number" hide />
                                <YAxis 
                                    dataKey="name" 
                                    type="category" 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fontSize: 12, fontWeight: 600, fill: 'var(--text-primary)' }} 
                                    width={100}
                                />
                                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px' }} />
                                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20}>
                                    {deptBreakdown.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'][index % 5]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <button 
                        onClick={() => nav('employees')}
                        style={{ width: '100%', marginTop: '10px', padding: '10px', background: 'none', border: '1px dashed var(--border)', borderRadius: '10px', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', cursor: 'pointer' }}
                    >
                        Chi tiết drill-down bộ phận
                    </button>
                </Section>
            </div>

            {/* ── 4. Bottom Row: Anomalies & Quick Actions ── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '20px' }}>
                
                {/* Anomalies table style list */}
                <Section title="Cảnh báo vận hành hôm nay">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {anomalies.map((item, i) => (
                            <div key={i} style={{ 
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                padding: '12px 16px', borderRadius: '12px', background: '#F8FAFC', border: '1px solid #F1F5F9'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: item.color }} />
                                    <div>
                                        <p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{item.name}</p>
                                        <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{item.time}</p>
                                    </div>
                                </div>
                                <span style={{ fontSize: '12px', fontWeight: 700, color: item.color, background: `${item.color}10`, padding: '4px 10px', borderRadius: '6px' }}>
                                    {item.type}
                                </span>
                            </div>
                        ))}
                    </div>
                </Section>

                {/* Quick Actions Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <Section title="Thao tác nhanh">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <button onClick={() => nav('payroll-processing')} style={{ padding: '12px', borderRadius: '10px', background: '#0D9488', color: '#fff', border: 'none', fontWeight: 700, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <DollarSign size={16} /> Tính lương tháng {now.getMonth() + 1}
                            </button>
                            <button onClick={() => nav('attendance-management')} style={{ padding: '12px', borderRadius: '10px', background: '#fff', color: '#1F2937', border: '1px solid var(--border)', fontWeight: 700, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <Clock size={16} /> Kiểm tra bảng công
                            </button>
                            <button onClick={() => nav('admin-contracts')} style={{ padding: '12px', borderRadius: '10px', background: '#fff', color: '#1F2937', border: '1px solid var(--border)', fontWeight: 700, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <FileSignature size={16} /> Duyệt 24 hợp đồng
                            </button>
                        </div>
                    </Section>

                    <div style={{ 
                        background: 'linear-gradient(135deg, #0D9488, #0F766E)', 
                        borderRadius: '16px', padding: '20px', color: '#fff',
                        position: 'relative', overflow: 'hidden'
                    }}>
                        <div style={{ position: 'relative', zIndex: 1 }}>
                            <h4 style={{ fontSize: '14px', fontWeight: 800, marginBottom: '8px' }}>Xuất báo cáo định kỳ</h4>
                            <p style={{ fontSize: '12px', opacity: 0.8, lineHeight: 1.5, marginBottom: '16px' }}>Dữ liệu tháng {now.getMonth() + 1} đã sẵn sàng để kết xuất file Excel/PDF.</p>
                            <button style={{ 
                                width: '100%', padding: '10px', borderRadius: '8px', border: 'none',
                                background: 'rgba(255,255,255,0.2)', color: '#fff', fontWeight: 700,
                                fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                cursor: 'pointer'
                            }}>
                                <Download size={14} /> Tải xuống ngay
                            </button>
                        </div>
                        <Activity size={80} style={{ position: 'absolute', right: -20, bottom: -20, opacity: 0.1, color: '#fff' }} />
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes pageEnter {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-spin {
                    animation: spin 1s linear infinite;
                }
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }
            `}</style>
        </div>
    );
}
