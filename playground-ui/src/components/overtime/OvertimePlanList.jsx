import React, { useState, useEffect, useMemo } from 'react';
import { overtimeService, departmentService } from '../../api';
import { 
    Plus, Calendar, Clock, CheckCircle2, AlertCircle, 
    TrendingUp, Filter, Send, ChevronRight, Info, Search, 
    Trash2, Activity, Users, FileText, RefreshCw, SendHorizontal,
    Briefcase, Zap, Sparkles, Target, ChevronLeft, Building2, LayoutGrid
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import TabFilter from '../ui/TabFilter';
import { useBreakpoint } from '../../hooks/useBreakpoint';

export default function OvertimePlanList({ user, onSelectPlan }) {
    const [plans, setPlans] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [page, setPage] = useState(1);
    const PER_PAGE = 10;
    const { isMobile } = useBreakpoint();
    
    const [newPlan, setNewPlan] = useState({
        departmentId: user?.departmentId || '',
        month: new Date().getMonth() === 11 ? 1 : new Date().getMonth() + 2,
        year: new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear(),
        totalBudgetHours: 0,
        description: ''
    });

    useEffect(() => {
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        setLoading(true);
        try {
            await Promise.all([fetchPlans(), fetchDepartments()]);
        } finally {
            setLoading(false);
        }
    };

    const fetchPlans = async () => {
        try {
            const res = await overtimeService.getPlans();
            const dataArray = (res && res.data && Array.isArray(res.data)) ? res.data : (Array.isArray(res) ? res : []);
            setPlans(dataArray);
        } catch (error) {
            toast.error("Lỗi khi tải danh sách kế hoạch");
        }
    };

    const fetchDepartments = async () => {
        try {
            const data = await departmentService.getAll();
            setDepartments(data || []);
        } catch (error) {
            console.error("Error fetching departments", error);
        }
    };

    const handlePublish = async (id) => {
        try {
            await overtimeService.publishPlan(id);
            toast.success("Kế hoạch đã được công bố!");
            fetchPlans();
        } catch (error) {
            toast.error("Lỗi khi công bố kế hoạch");
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Bạn có chắc chắn muốn xoá kế hoạch này?")) return;
        try {
            await overtimeService.deletePlan(id);
            toast.success("Đã xoá kế hoạch thành công!");
            fetchPlans();
        } catch (error) {
            toast.error(error.response?.data?.message || "Lỗi khi xoá kế hoạch");
        }
    };

    const handleCreatePlan = async (e) => {
        e.preventDefault();
        try {
            await overtimeService.createPlan(newPlan);
            toast.success("Thiết lập kế hoạch thành công");
            setShowCreateModal(false);
            setNewPlan({
                departmentId: user?.departmentId || '',
                month: new Date().getMonth() === 11 ? 1 : new Date().getMonth() + 2,
                year: new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear(),
                totalBudgetHours: 0,
                description: ''
            });
            fetchPlans();
        } catch (error) {
            toast.error(error.response?.data?.message || "Lỗi khi tạo kế hoạch");
        }
    };

    const filteredPlans = useMemo(() => {
        return plans.filter(plan => {
            const matchesSearch = (plan.departmentName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                                 (plan.description || '').toLowerCase().includes(searchTerm.toLowerCase());
            const matchesDept = selectedDeptFilter === 'all' || plan.departmentId?.toString() === selectedDeptFilter;
            
            let matchesStatus = true;
            if (statusFilter === 'published') matchesStatus = plan.status === 'Approved';
            if (statusFilter === 'draft') matchesStatus = plan.status === 'Draft';
            
            return matchesSearch && matchesDept && matchesStatus;
        });
    }, [plans, searchTerm, selectedDeptFilter, statusFilter]);

    const visiblePlans = useMemo(() => {
        return filteredPlans.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    }, [filteredPlans, page]);

    const totalPages = Math.ceil(filteredPlans.length / PER_PAGE);

    const stats = useMemo(() => {
        const total = plans.length;
        const approved = plans.filter(p => p.status === 'Approved').length;
        const totalHours = plans.reduce((acc, p) => acc + (p.totalBudgetHours || 0), 0);
        return { total, approved, totalHours };
    }, [plans]);

    const getAllowedDepts = () => {
        if (user?.roles?.includes('Admin')) return departments;
        const userDept = departments.find(d => d.id === user?.departmentId);
        if (!userDept) return [];
        const subDepts = departments.filter(d => d.parentDepartmentId === user?.departmentId);
        return [userDept, ...subDepts];
    };

    return (
        <div className="p-6 max-w-[1400px] mx-auto animate-fade-up">
            {/* ── C&B Standard Header ── */}
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3">
                        <Activity className="text-indigo-600" size={28} />
                        Quản lý Kế hoạch Tăng ca
                    </h1>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="text-slate-400 text-sm">Thiết lập & Điều phối định mức làm thêm giờ</span>
                        <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                        <span className="text-slate-400 text-sm">Hệ thống ngân sách tập trung</span>
                    </div>
                </div>
                
                <div className="flex items-center gap-3">
                    <button 
                        onClick={fetchInitialData}
                        className="btn btn-ghost !p-2.5 shadow-sm border-slate-200"
                        title="Làm mới"
                    >
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    </button>
                    {(user?.roles?.includes('Admin') || user?.roles?.includes('DepartmentManager')) && (
                        <button
                            onClick={() => setShowCreateModal(true)}
                            className="btn btn-primary !px-6 shadow-xl shadow-indigo-100 flex items-center gap-2"
                        >
                            <Plus size={18} />
                            Lập kế hoạch mới
                        </button>
                    )}
                </div>
            </div>

            {/* ── C&B Standard KPI Cards ── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-indigo-500">
                    <div className="w-11 h-11 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
                        <FileText size={22} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Tổng kế hoạch</p>
                        <h2 className="text-2xl font-black text-slate-800 stat-value">{stats.total}</h2>
                    </div>
                </div>

                <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-emerald-500">
                    <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
                        <CheckCircle2 size={22} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Đã công bố</p>
                        <h2 className="text-2xl font-black text-emerald-600 stat-value">{stats.approved}</h2>
                    </div>
                </div>

                <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-amber-500">
                    <div className="w-11 h-11 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
                        <Zap size={22} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Tổng ngân sách</p>
                        <h2 className="text-2xl font-black text-amber-600 stat-value">{stats.totalHours}h</h2>
                    </div>
                </div>
            </div>

            {/* ── C&B Standard Tab Filter ── */}
            <TabFilter 
                tabs={[
                    { id: 'all', label: 'TẤT CẢ PHÒNG BAN' },
                    { id: 'published', label: 'ĐÃ CÔNG BỐ' },
                    { id: 'draft', label: 'BẢN NHÁP' }
                ]}
                activeTabId={statusFilter}
                onTabChange={(id) => {
                    setStatusFilter(id);
                    setPage(1);
                }}
                className="mb-8"
            />

            {/* ── C&B Standard Filter Bar ── */}
            <div className="card !p-4 bg-slate-50/50 border-slate-200/60 mb-6 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                        type="text" 
                        placeholder="Tìm theo bộ phận hoặc diễn giải..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="input !pl-11 !py-2.5 bg-white border-slate-200 focus:bg-white font-bold"
                    />
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto">
                    <div className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-xl border border-slate-200 w-full md:w-auto">
                        <Filter size={16} className="text-slate-400" />
                        <select 
                            value={selectedDeptFilter}
                            onChange={(e) => setSelectedDeptFilter(e.target.value)}
                            className="bg-transparent text-sm font-bold outline-none cursor-pointer text-slate-700 min-w-[180px]"
                        >
                            <option value="all">Tất cả bộ phận</option>
                            {departments.map(d => (
                                <option key={d.id} value={d.id.toString()}>{d.departmentName}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* ── Main Table Content ── */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden min-h-[400px]">
                <div className="table-mobile-scroll">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 border-b border-slate-100">
                                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest w-12">#</th>
                                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Thời gian</th>
                                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Bộ phận áp dụng</th>
                                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Diễn giải / Mục tiêu</th>
                                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest text-center">Ngân sách</th>
                                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest text-center">Trạng thái</th>
                                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <RefreshCw className="w-8 h-8 animate-spin text-indigo-500" />
                                            <span className="text-sm text-slate-400 font-bold uppercase tracking-wider">Đang tải dữ liệu...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredPlans.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <FileText className="w-12 h-12 text-slate-200" />
                                            <span className="text-sm text-slate-400 font-bold">Không tìm thấy kế hoạch phù hợp.</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : visiblePlans.map((plan, idx) => {
                                const globalIdx = (page - 1) * PER_PAGE + idx + 1;
                                const isClickable = user?.roles?.includes('Admin');
                                return (
                                    <tr 
                                        key={plan.id} 
                                        onClick={() => isClickable && onSelectPlan(plan)}
                                        className={`hover:bg-slate-50/50 transition-colors group ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
                                    >
                                        <td className="px-6 py-5 text-xs font-bold text-slate-400 group-hover:text-slate-600 transition-colors">{globalIdx}</td>
                                        <td className="px-6 py-5">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-black text-slate-700 uppercase leading-none">Tháng {plan.month}</span>
                                                <span className="text-[10px] font-bold text-slate-400 mt-1">{plan.year}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-1.5 h-6 bg-indigo-500 rounded-full" />
                                                <span className="text-sm font-black text-slate-700 uppercase tracking-wide">{plan.departmentName}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 max-w-xs">
                                            <p className="text-xs font-medium text-slate-500 italic line-clamp-1 truncate">"{plan.description || 'Không có diễn giải'}"</p>
                                        </td>
                                        <td className="px-6 py-5 text-center">
                                            <div className="flex flex-col items-center">
                                                <span className="text-lg font-black text-slate-800 leading-none">{plan.totalBudgetHours}</span>
                                                <span className="text-[9px] font-black text-slate-300 uppercase tracking-tighter">Hours</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 text-center">
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                plan.status === 'Approved' 
                                                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                                                    : 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                                            }`}>
                                                {plan.status === 'Approved' ? 'Đã công bố' : 'Bản nháp'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="flex justify-end gap-2">
                                                {plan.status === 'Draft' && (user?.roles?.includes('Admin') || user?.roles?.includes('DepartmentManager')) && (
                                                    <>
                                                        <button 
                                                            onClick={(e) => { e.stopPropagation(); handlePublish(plan.id); }}
                                                            className="w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center transition-all active:scale-90 shadow-md shadow-indigo-100"
                                                            title="Công bố"
                                                        >
                                                            <Send size={14} />
                                                        </button>
                                                        <button 
                                                            onClick={(e) => { e.stopPropagation(); handleDelete(plan.id); }}
                                                            className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-all active:scale-90 border border-rose-100"
                                                            title="Xoá"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </>
                                                )}
                                                <button className="w-8 h-8 rounded-lg bg-slate-50 text-slate-400 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                                                    <ChevronRight size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/30">
                    <p className="text-xs font-medium text-slate-400">
                        Hiển thị {visiblePlans.length} trên {filteredPlans.length} kế hoạch
                    </p>
                    <div className="flex items-center gap-2">
                        <button 
                            disabled={page === 1} 
                            onClick={() => setPage(p => p - 1)} 
                            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-400 hover:bg-white hover:text-violet-600 disabled:opacity-30 transition-all shadow-sm"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <span className="text-xs font-bold text-slate-600 px-2">Trang {page} / {totalPages || 1}</span>
                        <button 
                            disabled={page >= totalPages} 
                            onClick={() => setPage(p => p + 1)} 
                            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-400 hover:bg-white hover:text-violet-600 disabled:opacity-30 transition-all shadow-sm"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Create Modal ── */}
            {showCreateModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-zoom-in">
                        <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center">
                            <div>
                                <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
                                    <Sparkles className="text-indigo-400" size={24} />
                                    Thiết lập kế hoạch OT
                                </h2>
                                <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mt-1">Hệ thống quản trị ngân sách</p>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="text-white/50 hover:text-white transition-colors">
                                <Plus size={24} className="rotate-45" />
                            </button>
                        </div>

                        <form onSubmit={handleCreatePlan} className="p-8 space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tháng</label>
                                    <select 
                                        className="input font-bold !bg-slate-50 border-none"
                                        value={newPlan.month}
                                        onChange={e => setNewPlan({...newPlan, month: parseInt(e.target.value)})}
                                    >
                                        {Array.from({length: 12}, (_, i) => i + 1).map(m => (
                                            <option key={m} value={m}>Tháng {m}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Năm</label>
                                    <select 
                                        className="input font-bold !bg-slate-50 border-none"
                                        value={newPlan.year}
                                        onChange={e => setNewPlan({...newPlan, year: parseInt(e.target.value)})}
                                    >
                                        <option value={new Date().getFullYear()}>{new Date().getFullYear()}</option>
                                        <option value={new Date().getFullYear() + 1}>{new Date().getFullYear() + 1}</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Bộ phận áp dụng</label>
                                <select 
                                    className="input font-bold !bg-slate-50 border-none"
                                    value={newPlan.departmentId}
                                    onChange={e => setNewPlan({...newPlan, departmentId: e.target.value})}
                                    required
                                >
                                    <option value="">-- Chọn bộ phận --</option>
                                    {getAllowedDepts().map(d => (
                                        <option key={d.id} value={d.id}>{d.departmentName}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tổng ngân sách (Giờ)</label>
                                <div className="relative">
                                    <Target className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                    <input 
                                        type="number" 
                                        className="input !pl-11 font-black text-indigo-600 text-lg !bg-slate-50 border-none"
                                        placeholder="Ví dụ: 100"
                                        value={newPlan.totalBudgetHours}
                                        onChange={e => setNewPlan({...newPlan, totalBudgetHours: parseInt(e.target.value)})}
                                        required
                                        min="1"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Diễn giải / Mục tiêu</label>
                                <textarea 
                                    className="input min-h-[100px] py-3 font-medium text-slate-600 !bg-slate-50 border-none"
                                    placeholder="Nhập lý do tăng ca, mục tiêu sản xuất..."
                                    value={newPlan.description}
                                    onChange={e => setNewPlan({...newPlan, description: e.target.value})}
                                />
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button 
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="btn btn-ghost flex-1 py-4 font-bold text-slate-500"
                                >
                                    Hủy bỏ
                                </button>
                                <button 
                                    type="submit"
                                    className="btn btn-primary flex-1 py-4 font-bold shadow-xl shadow-indigo-100 flex items-center justify-center gap-2"
                                >
                                    <Zap size={18} />
                                    Xác nhận thiết lập
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
