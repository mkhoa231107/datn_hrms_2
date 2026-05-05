import React, { useState, useEffect, useMemo } from 'react';
import { overtimeService } from '../../api';
import { 
    Calendar as CalendarIcon, Clock, Info, CheckCircle, 
    ChevronLeft, ChevronRight, Zap, Target, Sparkles,
    ShieldCheck, Activity, Download, RefreshCw, AlertCircle,
    List, CalendarDays, Search, Filter, FileText, ChevronDown
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import TabFilter from '../ui/TabFilter';

export default function MyOvertimeSchedule({ user }) {
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' or 'list'
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchMySchedule();
  }, [month, year]);

  const fetchMySchedule = async () => {
    try {
      setLoading(true);
      const fromDate = new Date(year, month - 1, 1).toISOString();
      const toDate = new Date(year, month, 0).toISOString();
      const res = await overtimeService.getMySchedule(fromDate, toDate);
      const dataArray = (res && res.data && Array.isArray(res.data)) ? res.data : (Array.isArray(res) ? res : []);
      setAssignments(dataArray);
      
      // Auto select today or first assignment if not selected
      if (dataArray.length > 0 && !selectedAssignment) {
          const todayStr = new Date().toLocaleDateString('en-CA');
          const todayAss = dataArray.find(a => new Date(a.date).toLocaleDateString('en-CA') === todayStr);
          setSelectedAssignment(todayAss || dataArray[0]);
      }
    } catch (error) {
      toast.error("Không thể tải lịch tăng ca");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (id) => {
    try {
      await overtimeService.confirmAssignment(id);
      toast.success("Đã xác nhận thành công");
      // Update local state to avoid full refresh
      setAssignments(prev => prev.map(a => a.id === id ? { ...a, isConfirmed: true } : a));
      if (selectedAssignment?.id === id) {
          setSelectedAssignment(prev => ({ ...prev, isConfirmed: true }));
      }
    } catch (error) {
      toast.error("Lỗi khi xác nhận");
    }
  };

  const stats = useMemo(() => {
    const totalMax = assignments.reduce((sum, a) => sum + (a.assignedMaxHours || 0), 0);
    const confirmedCount = assignments.filter(a => a.isConfirmed).length;
    return {
        totalMax,
        count: assignments.length,
        confirmedCount,
        pendingCount: assignments.length - confirmedCount
    };
  }, [assignments]);

  const filteredAssignments = useMemo(() => {
      if (!searchTerm) return assignments;
      return assignments.filter(a => 
          new Date(a.date).toLocaleDateString('vi-VN').includes(searchTerm) ||
          (a.assignedBy || '').toLowerCase().includes(searchTerm.toLowerCase())
      );
  }, [assignments, searchTerm]);

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in space-y-8">
      {/* ── Standard CNB_HR Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3">
            <Activity className="text-amber-500" size={28} />
            Lịch trình Tăng ca Cá nhân
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-slate-400 text-sm">Theo dõi & Xác nhận kế hoạch làm thêm giờ</span>
            <span className="w-1 h-1 rounded-full bg-slate-300"></span>
            <span className="text-slate-400 text-sm">Dữ liệu được đồng bộ từ Quản lý bộ phận</span>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-white/50 backdrop-blur-sm p-2 rounded-2xl border border-slate-200/60 shadow-sm">
          <button 
            onClick={() => setMonth(m => m === 1 ? 12 : m - 1)}
            className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors shadow-sm text-slate-500"
          >
            <ChevronLeft size={18} />
          </button>
          
          <div className="flex items-center gap-3 px-6 py-2 bg-slate-900 rounded-xl shadow-lg shadow-slate-200">
             <CalendarIcon size={16} className="text-amber-400" />
             <span className="text-sm font-black text-white tracking-tight tabular-nums">Tháng {month} / {year}</span>
          </div>

          <button 
            onClick={() => setMonth(m => m === 12 ? 1 : m + 1)}
            className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors shadow-sm text-slate-500"
          >
            <ChevronRight size={18} />
          </button>
          
          <button onClick={fetchMySchedule} className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors shadow-sm text-slate-500 ml-2">
            <RefreshCw className={loading ? 'animate-spin' : ''} size={18} />
          </button>
        </div>
      </div>

      {/* ── Standard CNB_HR KPI Cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-amber-500 shadow-sm">
            <div className="w-11 h-11 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
                <Target size={22} />
            </div>
            <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Tổng định mức</p>
                <h2 className="text-2xl font-black text-slate-800 tabular-nums leading-none">{stats.totalMax}h</h2>
            </div>
        </div>

        <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-indigo-500 shadow-sm">
            <div className="w-11 h-11 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
                <CalendarIcon size={22} />
            </div>
            <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Số ngày OT</p>
                <h2 className="text-2xl font-black text-slate-800 tabular-nums leading-none">{stats.count} ngày</h2>
            </div>
        </div>

        <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-emerald-500 shadow-sm">
            <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
                <ShieldCheck size={22} />
            </div>
            <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Đã xác nhận</p>
                <h2 className="text-2xl font-black text-emerald-600 tabular-nums leading-none">{stats.confirmedCount}</h2>
            </div>
        </div>

        <div className="card !p-5 flex items-center gap-5 border-l-4 border-l-rose-500 shadow-sm bg-slate-50/50">
            <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center shrink-0">
                <AlertCircle size={22} />
            </div>
            <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Chưa xác nhận</p>
                <h2 className="text-2xl font-black text-rose-600 tabular-nums leading-none">{stats.pendingCount}</h2>
            </div>
        </div>
      </div>

      {/* ── Standard Tab Filter for View Toggling ── */}
      <TabFilter 
        tabs={[
            { id: 'calendar', label: 'XEM THEO LỊCH', icon: CalendarDays },
            { id: 'list', label: 'DANH SÁCH CHI TIẾT', icon: List }
        ]}
        activeTabId={viewMode}
        onTabChange={setViewMode}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Content Area */}
        <div className="lg:col-span-8 space-y-6">
            {viewMode === 'calendar' ? (
                <div className="card !p-0 overflow-hidden border-slate-200/60 shadow-xl bg-white ring-1 ring-slate-100">
                    <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
                        <h2 className="text-sm font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                            <CalendarIcon size={16} className="text-indigo-500" />
                            Biểu đồ phân bổ OT
                        </h2>
                        <div className="flex gap-4">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-slate-800" />
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Có lịch</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Đã xác nhận</span>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-7 bg-slate-50/50">
                        {['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map(d => (
                            <div key={d} className="py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest border-r border-slate-100 last:border-r-0">
                                {d}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7">
                        {(() => {
                            const firstDay = new Date(year, month - 1, 1).getDay();
                            const daysInMonth = new Date(year, month, 0).getDate();
                            const cells = [];
                            
                            for (let i = 0; i < firstDay; i++) {
                                cells.push(<div key={`empty-${i}`} className="h-28 md:h-32 border-r border-b border-slate-100 last:border-r-0 bg-slate-50/30" />);
                            }
                            
                            for (let d = 1; d <= daysInMonth; d++) {
                                const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                                const ot = assignments.find(a => new Date(a.date).toLocaleDateString('en-CA') === dateStr);
                                const isSelected = selectedAssignment?.date && new Date(selectedAssignment.date).toLocaleDateString('en-CA') === dateStr;

                                cells.push(
                                    <div 
                                        key={d} 
                                        onClick={() => ot && setSelectedAssignment(ot)}
                                        className={`h-28 md:h-32 border-r border-b border-slate-100 last:border-r-0 p-3 md:p-4 transition-all relative group overflow-hidden
                                            ${ot ? 'cursor-pointer hover:bg-slate-50/50' : 'bg-white'}
                                            ${isSelected ? 'z-20 bg-amber-50/30 ring-2 ring-inset ring-amber-500/20' : ''}`}
                                    >
                                        <div className="flex justify-between items-start mb-3">
                                            <span className={`text-xs md:text-sm font-black ${ot ? (ot.isConfirmed ? 'text-emerald-600' : 'text-slate-800') : 'text-slate-300'}`}>
                                                {d}
                                            </span>
                                            {ot?.isConfirmed && <CheckCircle size={14} className="text-emerald-500" />}
                                        </div>

                                        {ot && (
                                            <div className="flex flex-col gap-2">
                                                <div className={`px-2 py-1.5 rounded-xl border-2 text-[10px] font-black w-full text-center shadow-sm transition-all duration-300
                                                    ${ot.isConfirmed 
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100 shadow-emerald-100' 
                                                        : 'bg-slate-900 text-white border-slate-800 shadow-slate-200 group-hover:scale-105'}`}>
                                                    {ot.assignedMaxHours}H
                                                </div>
                                                {isSelected && <div className="absolute top-0 right-0 w-8 h-8 bg-amber-500 text-white flex items-center justify-center rounded-bl-2xl shadow-lg animate-fade-in"><Sparkles size={12} /></div>}
                                            </div>
                                        )}
                                    </div>
                                );
                            }
                            
                            const remaining = (7 - (cells.length % 7)) % 7;
                            for (let i = 0; i < remaining; i++) {
                                cells.push(<div key={`rem-${i}`} className="h-28 md:h-32 border-r border-b border-slate-100 last:border-r-0 bg-slate-50/30" />);
                            }
                            return cells;
                        })()}
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-fade-up">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row gap-4 justify-between items-center">
                        <div className="relative w-full md:w-96">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input 
                                type="text"
                                placeholder="Tìm kiếm ngày hoặc người giao..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="input !pl-10 !py-2 text-sm font-bold bg-white"
                            />
                        </div>
                        <button className="btn btn-ghost !p-2 border border-slate-200 bg-white">
                            <Download size={18} className="text-slate-500" />
                        </button>
                    </div>
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                                <th className="px-6 py-4">Ngày</th>
                                <th className="px-6 py-4">Thứ</th>
                                <th className="px-6 py-4">Hạn mức</th>
                                <th className="px-6 py-4">Người giao</th>
                                <th className="px-6 py-4 text-center">Trạng thái</th>
                                <th className="px-6 py-4"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {filteredAssignments.map(a => (
                                <tr key={a.id} className="hover:bg-slate-50/50 group transition-colors">
                                    <td className="px-6 py-4 text-sm font-black text-slate-700 tabular-nums">
                                        {new Date(a.date).toLocaleDateString('vi-VN')}
                                    </td>
                                    <td className="px-6 py-4 text-xs font-bold text-slate-500 uppercase italic">
                                        {new Date(a.date).toLocaleDateString('vi-VN', { weekday: 'long' })}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-black">
                                            {a.assignedMaxHours}h
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm font-bold text-slate-600">
                                        {a.assignedBy || 'Quản lý bộ phận'}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        {a.isConfirmed ? (
                                            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-wider border border-emerald-100">Đã xác nhận</span>
                                        ) : (
                                            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-600 text-[10px] font-black uppercase tracking-wider border border-amber-100">Đợi xác nhận</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button 
                                            onClick={() => setSelectedAssignment(a)}
                                            className="p-2 rounded-lg bg-slate-50 text-slate-400 hover:bg-indigo-600 hover:text-white transition-all shadow-sm border border-slate-100"
                                        >
                                            <ChevronRight size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <div className="card !p-4 bg-amber-900 text-white border-none shadow-lg flex flex-wrap items-center justify-around gap-6">
                <div className="flex items-center gap-2 opacity-80"><Zap size={16} className="text-amber-400" /> <span className="text-[10px] font-bold uppercase tracking-widest">Hạn mức OT cao nhất</span></div>
                <div className="flex items-center gap-2 opacity-80"><Target size={16} className="text-orange-400" /> <span className="text-[10px] font-bold uppercase tracking-widest">Dữ liệu chốt cuối tháng</span></div>
                <div className="flex items-center gap-2 opacity-80"><ShieldCheck size={16} className="text-emerald-400" /> <span className="text-[10px] font-bold uppercase tracking-widest">Hệ thống chốt tự động</span></div>
            </div>
        </div>

        {/* ── Details Panel (Standard Side Layout) ── */}
        <div className="lg:col-span-4 space-y-6">
            {selectedAssignment ? (
                <div className="card !p-0 overflow-hidden border-none shadow-2xl bg-white ring-1 ring-slate-200 animate-fade-in">
                    <div className="p-8">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex flex-col">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Chi tiết Tăng ca</p>
                                <h3 className="text-xl font-black text-slate-800 tracking-tight">
                                    {new Date(selectedAssignment.date).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })}
                                </h3>
                            </div>
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-all duration-500 ${selectedAssignment.isConfirmed ? 'bg-emerald-500 text-white shadow-emerald-200' : 'bg-amber-400 text-amber-950 shadow-orange-200 rotate-12 group-hover:rotate-0'}`}>
                                <Zap size={24} />
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 relative group overflow-hidden">
                                <div className="absolute top-0 right-0 w-24 h-24 -mr-12 -mt-12 rounded-full bg-indigo-500/10 opacity-20 group-hover:scale-150 transition-transform duration-700" />
                                <div className="relative z-10 space-y-4">
                                    <div className="flex items-center gap-3">
                                        <div className="px-2 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider shadow-sm">PHÂN BỔ</div>
                                        <span className="text-lg font-black text-slate-800 tabular-nums">{selectedAssignment.assignedMaxHours} GIỜ</span>
                                    </div>
                                    <div className="flex items-center gap-4 text-slate-600">
                                        <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm border border-slate-100 group-hover:rotate-6 transition-transform">
                                            <Target size={20} className="text-indigo-500" />
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Người giao</p>
                                            <p className="text-sm font-black text-slate-700">{selectedAssignment.assignedBy || 'Quản lý bộ phận'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 p-4 rounded-2xl bg-amber-50 border border-amber-100 animate-pulse">
                                <Info size={16} className="text-amber-600 shrink-0" />
                                <p className="text-[10px] font-bold text-amber-800 leading-tight italic">
                                    Vui lòng check-out đúng khung giờ để được ghi nhận công làm thêm đầy đủ.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="p-8 bg-slate-50 border-t border-slate-100">
                        {selectedAssignment.isConfirmed ? (
                            <div className="w-full py-4 rounded-2xl bg-emerald-100 text-emerald-700 text-center text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-inner">
                                <ShieldCheck size={16} /> ĐÃ XÁC NHẬN
                            </div>
                        ) : (
                            <button 
                                onClick={() => handleConfirm(selectedAssignment.id)}
                                className="w-full py-4 rounded-2xl bg-slate-900 text-white hover:bg-black transition-all active:scale-95 text-xs font-black uppercase tracking-widest shadow-xl shadow-slate-200 flex items-center justify-center gap-2"
                            >
                                <CheckCircle size={16} className="text-emerald-400" />
                                XÁC NHẬN NGAY
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <div className="card h-96 bg-slate-50/50 border-dashed border-2 border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-4 group">
                    <div className="w-16 h-16 rounded-3xl bg-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                        <AlertCircle size={32} className="opacity-20" />
                    </div>
                    <div className="text-center">
                        <p className="text-xs font-black uppercase tracking-widest">Chọn ngày để xem</p>
                        <p className="text-[9px] font-bold text-slate-300 uppercase tracking-widest mt-1 italic">Dữ liệu phân bổ tháng {month}</p>
                    </div>
                </div>
            )}

            {/* Support Utils Card */}
            <div className="card !p-6 border-slate-200/60 shadow-sm bg-gradient-to-br from-white to-slate-50">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                    <Download size={14} className="text-indigo-500" /> Tiện ích cá nhân
                </h4>
                <div className="space-y-4">
                    <button className="w-full p-4 rounded-2xl border border-slate-100 bg-white flex items-center justify-between group hover:border-indigo-500/30 transition-all shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:rotate-12 transition-transform shadow-sm">
                                <FileText size={20} />
                            </div>
                            <div className="text-left">
                                <p className="text-xs font-black text-slate-800">Xuất lịch tăng ca</p>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest italic">Định dạng PDF/Excel</p>
                            </div>
                        </div>
                        <ChevronRight size={16} className="text-slate-300" />
                    </button>
                    
                    <button className="w-full p-4 rounded-2xl border border-slate-100 bg-white flex items-center justify-between group hover:border-amber-500/30 transition-all shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:rotate-12 transition-transform shadow-sm">
                                <Zap size={20} />
                            </div>
                            <div className="text-left">
                                <p className="text-xs font-black text-slate-800">Gửi phản hồi</p>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest italic">Điều chỉnh sai sót</p>
                            </div>
                        </div>
                        <ChevronRight size={16} className="text-slate-300" />
                    </button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}
