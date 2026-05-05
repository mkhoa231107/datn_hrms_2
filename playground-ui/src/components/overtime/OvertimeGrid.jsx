import React, { useState, useEffect, useMemo } from 'react';
import { overtimeService, departmentService } from '../../api';
import { 
    Search, Calendar, Clock, CheckCircle2, AlertCircle, 
    Save, Filter, ChevronLeft, ChevronRight, Users, 
    TrendingUp, Info, Activity, Zap, FileText, RefreshCw, 
    ArrowRight, MapPin, Building2, Sparkles, Target, Lock, MousePointer2, FileDown,
    FileSearch
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useBreakpoint } from '../../hooks/useBreakpoint';

export default function OvertimeGrid({ user, initialPlan, onBack }) {
    const [plans, setPlans] = useState([]);
    const [managedDepts, setManagedDepts] = useState([]);
    const [gridData, setGridData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [selectedPlanId, setSelectedPlanId] = useState(initialPlan?.id?.toString() || '');
    const [month, setMonth] = useState(initialPlan?.month || new Date().getMonth() + 1);
    const [year, setYear] = useState(initialPlan?.year || new Date().getFullYear());
    const [selectedDate, setSelectedDate] = useState(new Date().getDate());
    const [searchTerm, setSearchTerm] = useState('');
    const { isMobile } = useBreakpoint();

    // Generate month options for the combobox (Current year only)
    const monthOptions = useMemo(() => {
        const options = [];
        const currentYear = new Date().getFullYear();
        for (let m = 1; m <= 12; m++) {
            options.push({ month: m, year: currentYear, label: `Tháng ${m}/${currentYear}` });
        }
        return options;
    }, []);

    useEffect(() => {
        const fetchDepts = async () => {
            try {
                const depts = await departmentService.getAll();
                setManagedDepts(depts);
                fetchPlans(depts);
            } catch (error) {
                console.error("Error fetching departments", error);
            }
        };
        fetchDepts();
    }, [month, year]);

    useEffect(() => {
        if (selectedPlanId) {
            fetchGrid();
        } else {
            setGridData(null);
        }
    }, [selectedPlanId]);

    const fetchPlans = async (allDepts = managedDepts) => {
        try {
            const data = await overtimeService.getPlans();
            const dataArray = (data && data.data && Array.isArray(data.data)) ? data.data : (Array.isArray(data) ? data : []);
            
            // Filter by Month/Year AND Managed Departments (Self + Sub-depts)
            let allowedIds = [];
            if (user?.roles?.includes('Admin')) {
                allowedIds = allDepts.map(d => d.id);
            } else {
                const userDeptId = user?.departmentId;
                const subDepts = allDepts.filter(d => d.parentDepartmentId === userDeptId || d.id === userDeptId);
                allowedIds = subDepts.map(d => d.id);
            }

            const filtered = dataArray.filter(p => 
                p.month === month && 
                p.year === year && 
                allowedIds.includes(p.departmentId)
            );
            
            setPlans(filtered);
            
            if (filtered.length > 0) {
                const alreadySelectedInFiltered = filtered.find(p => p.id.toString() === selectedPlanId);
                if (!alreadySelectedInFiltered) {
                    setSelectedPlanId(filtered[0].id.toString());
                }
            } else {
                setSelectedPlanId('');
            }
        } catch (error) {
            toast.error("Lỗi khi tải danh sách ngân sách");
        }
    };

    const fetchGrid = async () => {
        setLoading(true);
        try {
            const plan = plans.find(p => p.id.toString() === selectedPlanId);
            if (!plan) return;
            const res = await overtimeService.getAssignmentGrid(plan.departmentId, month, year);
            setGridData(res);
        } catch (error) {
            toast.error("Lỗi khi tải dữ liệu gán giờ");
        } finally {
            setLoading(false);
        }
    };

    const handleAssign = (employeeId, day, value) => {
        if (!gridData) return;
        const newGrid = { ...gridData };
        const row = newGrid.rows.find(r => r.employeeId === employeeId);
        if (row) {
            row.dailyValues[day - 1] = value;
            setGridData(newGrid);
        }
    };

    const handleQuickAssign = (value) => {
        if (!gridData) return;
        const newGrid = { ...gridData };
        newGrid.rows.forEach(row => {
            row.dailyValues[selectedDate - 1] = value;
        });
        setGridData(newGrid);
    };

    const handleSave = async () => {
        if (!selectedPlanId || !gridData) return;
        setSaving(true);
        try {
            const assignments = [];
            gridData.rows.forEach(row => {
                row.dailyValues.forEach((hours, index) => {
                    if (hours > 0) {
                        const day = index + 1;
                        assignments.push({
                            employeeId: row.employeeId,
                            date: `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`,
                            hours: hours
                        });
                    }
                });
            });
            await overtimeService.bulkAssign({
                planId: parseInt(selectedPlanId),
                assignments: assignments
            });
            toast.success("Đã lưu dữ liệu tăng ca thành công!");
            fetchGrid();
        } catch (error) {
            toast.error(error.response?.data?.message || "Lỗi khi lưu dữ liệu");
        } finally {
            setSaving(false);
        }
    };

    const currentPlan = useMemo(() => plans.find(p => p.id.toString() === selectedPlanId), [plans, selectedPlanId]);

    const stats = useMemo(() => {
        if (!gridData || !gridData.rows) return { totalAssigned: 0, budget: 0, percent: 0 };
        const total = gridData.rows.reduce((acc, row) => {
            const dailyValues = row.dailyValues || [];
            return acc + dailyValues.reduce((a, b) => a + (b || 0), 0);
        }, 0);
        const budget = currentPlan?.totalBudgetHours || 0;
        const percent = budget > 0 ? Math.round((total / budget) * 100) : 0;
        return { totalAssigned: total, budget, percent };
    }, [gridData, currentPlan]);

    const filteredRows = useMemo(() => {
        if (!gridData || !gridData.rows) return [];
        return gridData.rows.filter(row => 
            (row.employeeName || '').toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [gridData, searchTerm]);

    const isCurrentDayLocked = useMemo(() => {
        const today = new Date();
        const d = new Date(year, month - 1, selectedDate);
        const diff = today.getTime() - d.getTime();
        return diff > (48 * 60 * 60 * 1000);
    }, [selectedDate, month, year]);

    const handleMonthChange = (e) => {
        const [m, y] = e.target.value.split('/').map(Number);
        setMonth(m);
        setYear(y);
    };

    return (
        <div className="p-6 max-w-[1400px] mx-auto animate-fade-up">
            {/* ── C&B Standard Header ── */}
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3">
                        <Activity className="text-indigo-600" size={28} />
                        Phân bổ định mức Tăng ca
                    </h1>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="text-slate-400 text-sm">Gán giờ làm thêm cho nhân sự theo ngân sách</span>
                        <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                        <span className="text-slate-400 text-sm">Cập nhật thời gian thực</span>
                    </div>
                </div>
                
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => { fetchPlans(); fetchGrid(); }}
                        className="btn btn-ghost !p-2.5 shadow-sm border-slate-200"
                        title="Làm mới"
                    >
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button 
                        onClick={() => {}} // Export logic if needed
                        className="btn btn-ghost !py-2.5 !px-4 shadow-sm border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                    >
                        <FileDown size={18} /> Xuất báo cáo
                    </button>
                </div>
            </div>

            {/* ── C&B Standard KPI Cards ── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-indigo-500">
                    <div className="w-11 h-11 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
                        <Zap size={22} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Đã gán tháng này</p>
                        <div className="flex items-baseline gap-1">
                            <h2 className="text-2xl font-black text-slate-800 stat-value">{stats.totalAssigned}</h2>
                            <span className="text-xs font-bold text-slate-300">/ {stats.budget}h</span>
                        </div>
                    </div>
                </div>

                <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-emerald-500">
                    <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
                        <Calendar size={22} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Ngày đang chọn</p>
                        <h2 className="text-2xl font-black text-emerald-600 stat-value">{selectedDate.toString().padStart(2, '0')}/{month.toString().padStart(2, '0')}</h2>
                    </div>
                </div>

                <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-amber-500">
                    <div className="w-11 h-11 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
                        <TrendingUp size={22} />
                    </div>
                    <div className="flex-1">
                        <div className="flex justify-between items-end mb-1.5">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tỷ lệ sử dụng</p>
                            <span className={`text-sm font-black ${stats.percent > 100 ? 'text-rose-500' : 'text-amber-600'}`}>{stats.percent}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                                className={`h-full transition-all duration-1000 ${stats.percent > 100 ? 'bg-rose-500' : 'bg-amber-500'}`} 
                                style={{ width: `${Math.min(stats.percent, 100)}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Main Workspace: Content Area ── */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Left Sidebar: Calendar & Context */}
                <div className="xl:col-span-3 space-y-6 sticky top-6">
                    <div className="card !p-6 border-slate-100 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                <Calendar size={14} className="text-indigo-500" /> Lịch gán giờ
                            </h3>
                            <div className="flex items-center gap-1">
                                <select 
                                    value={`${month}/${year}`}
                                    onChange={handleMonthChange}
                                    className="bg-slate-50 text-[10px] font-black text-slate-700 outline-none cursor-pointer border border-slate-200 rounded px-2 py-1"
                                >
                                    {monthOptions.map(opt => (
                                        <option key={`${opt.month}/${opt.year}`} value={`${opt.month}/${opt.year}`}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                            {['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map(d => (
                                <div key={d} className="text-[9px] font-black text-slate-300 text-center uppercase mb-1">{d}</div>
                            ))}
                            {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                                <button
                                    key={day}
                                    onClick={() => setSelectedDate(day)}
                                    className={`aspect-square rounded-lg flex items-center justify-center text-xs font-bold transition-all relative ${
                                        selectedDate === day 
                                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' 
                                            : 'text-slate-500 hover:bg-slate-50'
                                    }`}
                                >
                                    {day}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="card !p-5 bg-indigo-900 text-white border-none shadow-xl shadow-indigo-100 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-125 transition-transform">
                            <Sparkles size={40} />
                        </div>
                        <div className="relative z-10">
                            <p className="text-[9px] font-black text-indigo-300 uppercase tracking-widest mb-1">Ngân sách hiện tại</p>
                            <h4 className="text-lg font-black leading-tight mb-4">{currentPlan?.departmentName || '—'}</h4>
                            <div className="flex items-center justify-between">
                                <div className="text-xs font-bold text-indigo-200">Định mức:</div>
                                <div className="text-lg font-black">{currentPlan?.totalBudgetHours || 0}h</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Right Panel: Grid & Table */}
                <div className="xl:col-span-9 flex flex-col gap-6">
                    {/* Filter & Action Bar */}
                    <div className="card !p-4 bg-slate-50/50 border-slate-200/60 flex flex-col md:flex-row gap-4 items-center">
                        <div className="relative flex-1 w-full">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input 
                                type="text" 
                                placeholder="Tìm tên nhân sự..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="input !pl-11 !py-2.5 bg-white border-slate-200 focus:bg-white font-bold"
                            />
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-xl border border-slate-200 min-w-[200px]">
                                <Filter size={16} className="text-slate-400" />
                                <select 
                                    value={selectedPlanId}
                                    onChange={(e) => setSelectedPlanId(e.target.value)}
                                    className="bg-transparent text-sm font-bold outline-none cursor-pointer text-slate-700 w-full"
                                >
                                    <option value="">-- Chọn ngân sách --</option>
                                    {plans.map(p => (
                                        <option key={p.id} value={p.id.toString()}>{p.departmentName}</option>
                                    ))}
                                </select>
                            </div>
                            <button 
                                onClick={handleSave}
                                disabled={saving || !selectedPlanId || isCurrentDayLocked}
                                className="btn btn-primary !px-6 shadow-xl shadow-indigo-100 flex items-center gap-2"
                            >
                                {saving ? <RefreshCw size={18} className="animate-spin" /> : <Save size={18} />}
                                Lưu ngay
                            </button>
                        </div>
                    </div>

                    {/* Main List Container */}
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden min-h-[500px]">
                        {/* Quick Action Banner */}
                        {selectedPlanId && (
                            <div className="px-8 py-4 bg-indigo-600 text-white flex items-center justify-between animate-fade-down">
                                <div className="flex items-center gap-3">
                                    <Zap size={16} className="text-indigo-300" />
                                    <span className="text-[11px] font-black uppercase tracking-widest">Gán nhanh {selectedDate}/{month}:</span>
                                </div>
                                <div className="flex gap-2">
                                    {[0, 0.5, 1, 1.5, 2].map(val => (
                                        <button
                                            key={val}
                                            disabled={!selectedPlanId || isCurrentDayLocked}
                                            onClick={() => handleQuickAssign(val)}
                                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white text-white hover:text-indigo-600 text-xs font-black transition-all border border-white/10"
                                        >
                                            {val}h
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* List Content */}
                        <div className="divide-y divide-slate-50">
                            {loading && plans.length > 0 ? (
                                <div className="p-32 flex flex-col items-center gap-3">
                                    <RefreshCw className="animate-spin text-indigo-500" size={32} />
                                    <span className="text-xs font-bold text-slate-400 uppercase">Đang đồng bộ dữ liệu...</span>
                                </div>
                            ) : plans.length === 0 ? (
                                <div className="p-40 text-center flex flex-col items-center justify-center gap-6 animate-fade-up">
                                    <div className="w-24 h-24 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center border-2 border-dashed border-slate-200">
                                        <FileSearch size={48} />
                                    </div>
                                    <div>
                                        <p className="text-xl font-black text-slate-700 mb-1 uppercase tracking-tight">Chưa có kế hoạch cho tháng này</p>
                                        <p className="text-sm font-bold text-slate-400">Vui lòng chọn tháng khác hoặc liên hệ Trưởng phòng để lập kế hoạch.</p>
                                    </div>
                                </div>
                            ) : filteredRows.length > 0 ? (
                                filteredRows.map(row => (
                                    <div key={row.employeeId} className="px-8 py-5 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                                        <div className="flex items-center gap-4">
                                            <div className="w-11 h-11 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 font-black text-xs uppercase">
                                                {row.employeeName.split(' ').pop().charAt(0)}
                                            </div>
                                            <div>
                                                <h4 className="text-sm font-black text-slate-700 leading-none mb-1 uppercase">{row.employeeName}</h4>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{row.employeeCode || 'STAFF'}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4">
                                            <div className="px-4 py-1.5 bg-slate-50 rounded-lg border border-slate-100 text-[11px] font-black text-slate-500">
                                                TỔNG THÁNG: {row.dailyValues.reduce((a, b) => a + (b || 0), 0)}h
                                            </div>
                                            <div className="flex gap-1.5 p-1 bg-white border border-slate-100 rounded-xl shadow-sm">
                                                {[0, 0.5, 1, 1.5, 2].map(v => (
                                                    <button
                                                        key={v}
                                                        disabled={isCurrentDayLocked || row.employeeId === user?.employeeId}
                                                        onClick={() => handleAssign(row.employeeId, selectedDate, v)}
                                                        className={`w-9 h-9 rounded-lg text-xs font-black transition-all ${
                                                            row.dailyValues[selectedDate - 1] === v 
                                                                ? 'bg-indigo-600 text-white shadow-md' 
                                                                : 'text-slate-400 hover:bg-slate-50'
                                                        } ${(row.employeeId === user?.employeeId) ? 'opacity-30 cursor-not-allowed' : ''}`}
                                                        title={row.employeeId === user?.employeeId ? "Bạn không thể tự gán tăng ca cho mình" : ""}
                                                    >
                                                        {v}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="p-32 text-center flex flex-col items-center gap-3 opacity-30">
                                    <Activity size={48} />
                                    <p className="text-sm font-black uppercase tracking-widest">Không có nhân sự</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
