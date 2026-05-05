import React, { useState, useEffect, useMemo } from 'react';
import { schedulingService } from '../../api';
import { 
    Calendar, Info, Clock, MapPin, RefreshCw, AlertCircle, 
    Sun, Sunset, Moon, Coffee, Download, ChevronLeft, 
    ChevronRight, CalendarDays, CalendarCheck, Sparkles,
    ShieldCheck, Zap, Activity, Target
} from 'lucide-react';
import { toast } from 'react-hot-toast';

const normalizeShiftCode = (raw) => {
    if (!raw) return 'OFF';
    const map = {
        S1: 'C1', C1_old: 'C2', D1: 'C3',
        '1': 'C1', '2': 'C2', '3': 'C3',
        'Ca 1': 'C1', 'Ca 2': 'C2', 'Ca 3': 'C3',
        'Ca Sáng': 'C1', 'Ca Chiều': 'C2', 'Ca Đêm': 'C3',
    };
    return map[raw] ?? raw;
};

const SHIFT_META = {
    HC:  { label: 'Hành chính',   sub: '08:00 - 17:00',  icon: Coffee, cls: 'bg-violet-50 text-violet-700 border-violet-200',  dot: 'bg-violet-500', color: 'violet', glow: 'shadow-violet-200' },
    C1:  { label: 'Ca 1 (Sáng)',  sub: '06:00 - 14:00',  icon: Sun,    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', color: 'emerald', glow: 'shadow-emerald-200' },
    C2:  { label: 'Ca 2 (Chiều)', sub: '14:00 - 22:00', icon: Sunset, cls: 'bg-amber-50 text-amber-700 border-amber-200',      dot: 'bg-amber-500',   color: 'amber',   glow: 'shadow-amber-200' },
    C3:  { label: 'Ca 3 (Đêm)',   sub: '22:00 - 06:00', icon: Moon,   cls: 'bg-slate-900 text-white border-slate-700',          dot: 'bg-slate-400',   color: 'slate',   glow: 'shadow-slate-300' },
    OFF: { label: 'Ngày nghỉ',    sub: 'Nghỉ tuần/Lễ',   icon: Coffee, cls: 'bg-rose-50 text-rose-500 border-rose-100 border-dashed', dot: 'bg-rose-300', color: 'rose',    glow: 'shadow-rose-100' },
};

const getMeta = (code) => SHIFT_META[code] ?? {
    label: code, sub: '', icon: Info,
    cls: 'bg-slate-100 text-slate-500 border-slate-200',
    dot: 'bg-slate-400', color: 'slate', glow: 'shadow-slate-100'
};

export default function MySchedule({ user, onBack }) {
    const [periods, setPeriods] = useState([]);
    const [selectedPeriod, setSelectedPeriod] = useState(null);
    const [scheduleData, setScheduleData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedDay, setSelectedDay] = useState(null);

    const isBeforeToday = (dateStr) => {
        if (!dateStr) return false;
        const d = new Date(dateStr);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return new Date(d.getFullYear(), d.getMonth(), d.getDate()) < today;
    };

    const isToday = (dateStr) => {
        const d = new Date(dateStr);
        const today = new Date();
        return d.getDate() === today.getDate() &&
            d.getMonth() === today.getMonth() &&
            d.getFullYear() === today.getFullYear();
    };

    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const pResult = await schedulingService.getPeriods();
            setPeriods(pResult);
            if (pResult.length > 0) {
                // Find period that contains today or is in the future
                const today = new Date();
                const active = pResult.find(p => {
                    const start = new Date(p.startDate);
                    const end = new Date(p.endDate);
                    return today >= start && today <= end;
                }) || pResult.find(p => !isBeforeToday(p.endDate)) || pResult[0];
                
                setSelectedPeriod(active.id);
                setSelectedYear(new Date(active.startDate).getFullYear());
            }
        } catch (e) { 
            console.error(e);
            toast.error("Lỗi khi tải danh sách kỳ công");
        } finally { setLoading(false); }
    };

    const loadSchedule = async () => {
        if (!selectedPeriod) return;
        setLoading(true);
        try {
            const data = await schedulingService.getPersonalSchedule(selectedPeriod);
            setScheduleData(data);
            if (data.schedules?.length > 0) {
                const today = data.schedules.find(s => isToday(s.date));
                setSelectedDay(today || data.schedules[0]);
            }
        } catch (e) { 
            console.error(e);
            toast.error("Lỗi khi tải lịch ca cá nhân");
        } finally { setLoading(false); }
    };

    useEffect(() => { fetchInitialData(); }, []);
    useEffect(() => { if (selectedPeriod) loadSchedule(); }, [selectedPeriod]);

    const years = useMemo(() => 
        [...new Set(periods.map(p => new Date(p.startDate).getFullYear()))].sort((a, b) => b - a),
    [periods]);

    const stats = useMemo(() => {
        if (!scheduleData?.schedules) return null;
        const counts = { HC: 0, C1: 0, C2: 0, C3: 0, OFF: 0 };
        let totalOt = 0;
        scheduleData.schedules.forEach(s => {
            const code = normalizeShiftCode(s.shiftCode);
            if (code in counts) counts[code]++;
            totalOt += (s.otHours || 0);
        });
        const totalWork = counts.HC + counts.C1 + counts.C2 + counts.C3;
        return { ...counts, totalWork, totalOt };
    }, [scheduleData]);

    const selectedCode = selectedDay ? normalizeShiftCode(selectedDay.shiftCode) : null;
    const selectedMeta = selectedCode ? getMeta(selectedCode) : null;

    return (
        <div className="p-6 animate-fade-in">
            {/* ── Header Section ── */}
            <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <div className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-700 text-[9px] font-black uppercase tracking-wider">Hệ thống Lịch ca</div>
                        <div className="w-1 h-1 rounded-full bg-slate-300"></div>
                        <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Cá nhân</div>
                    </div>
                    <h1 className="text-3xl font-black text-slate-800 flex items-center gap-3 tracking-tight">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200 shrink-0">
                            <CalendarDays size={24} />
                        </div>
                        Lịch trình làm việc
                    </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3 bg-white/50 backdrop-blur-sm p-2 rounded-2xl border border-slate-200/60 shadow-sm">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-100">
                        <Calendar size={14} className="text-slate-400" />
                        <select
                            className="bg-transparent border-none text-xs font-black text-slate-700 focus:ring-0 cursor-pointer pr-4"
                            value={selectedYear}
                            onChange={(e) => setSelectedYear(Number(e.target.value))}
                        >
                            {years.map(y => <option key={y} value={y}>Năm {y}</option>)}
                        </select>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-100 min-w-[180px]">
                        <Activity size={14} className="text-violet-500" />
                        <select
                            className="bg-transparent border-none text-xs font-black text-slate-700 focus:ring-0 cursor-pointer w-full pr-4"
                            value={selectedPeriod || ''}
                            onChange={(e) => setSelectedPeriod(Number(e.target.value))}
                        >
                            {periods.filter(p => new Date(p.startDate).getFullYear() === selectedYear).map(p => (
                                <option key={p.id} value={p.id}>{p.periodName}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-1">
                        <button onClick={loadSchedule} className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors shadow-sm text-slate-500">
                            <RefreshCw className={loading ? 'animate-spin' : ''} size={16} />
                        </button>
                        <button className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors shadow-sm text-slate-500">
                            <Download size={16} />
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Statistics Grid ── */}
            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
                    {[
                        { code: 'C1', label: 'Ca 1 (Sáng)',  icon: Sun,    val: stats.C1, color: 'emerald', desc: '06h - 14h' },
                        { code: 'C2', label: 'Ca 2 (Chiều)', icon: Sunset, val: stats.C2, color: 'amber',   desc: '14h - 22h' },
                        { code: 'C3', label: 'Ca 3 (Đêm)',   icon: Moon,   val: stats.C3, color: 'slate',   desc: '22h - 06h' },
                        { code: 'HC', label: 'Hành chính',   icon: Coffee, val: stats.HC, color: 'violet',  desc: '08h - 17h' },
                        { code: 'OFF',label: 'Ngày nghỉ',    icon: Coffee, val: stats.OFF, color: 'rose',    desc: 'Tuần/Lễ' },
                        { code: 'OT', label: 'Tăng ca',     icon: Zap,    val: `${stats.totalOt}h`, color: 'indigo', desc: 'Giờ OT' },
                    ].map(item => (
                        <div key={item.code} className="card group relative overflow-hidden !p-4 hover:-translate-y-1 transition-all duration-300 shadow-sm border-slate-200/60">
                            <div className={`absolute top-0 left-0 w-1 h-full bg-${item.color}-500 opacity-70`} />
                            <div className="flex items-center gap-3 mb-3">
                                <div className={`w-9 h-9 rounded-xl bg-${item.color}-50 text-${item.color}-600 flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 shadow-sm`}>
                                    <item.icon size={18} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{item.label}</p>
                                    <p className="text-[9px] font-bold text-slate-300 uppercase truncate">{item.desc}</p>
                                </div>
                            </div>
                            <p className="text-2xl font-black text-slate-800 tracking-tighter">{item.val}</p>
                        </div>
                    ))}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* ── Main Calendar Container ── */}
                <div className="lg:col-span-8 space-y-6">
                    <div className="card !p-0 overflow-hidden border-slate-200/60 shadow-xl bg-white relative">
                        {/* Calendar Header Row */}
                        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/50">
                            {['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'].map(day => (
                                <div key={day} className="py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest border-r border-slate-100 last:border-r-0">
                                    {day}
                                </div>
                            ))}
                        </div>

                        {/* Calendar Days Grid */}
                        <div className="grid grid-cols-7 bg-slate-100/20">
                            {scheduleData && (() => {
                                const cells = [];
                                const firstDay = new Date(scheduleData.schedules[0].date);
                                const paddingLen = firstDay.getDay();
                                
                                // Padding for empty days at start
                                for (let i = 0; i < paddingLen; i++) {
                                    cells.push(<div key={`pad-${i}`} className="h-28 border-r border-b border-slate-100 last:border-r-0 bg-slate-50/30" />);
                                }

                                scheduleData.schedules.forEach((day, idx) => {
                                    const isTodayDate = isToday(day.date);
                                    const isSelected = selectedDay?.date === day.date;
                                    const normCode = normalizeShiftCode(day.shiftCode);
                                    const meta = getMeta(normCode);

                                    cells.push(
                                        <div
                                            key={idx}
                                            onClick={() => setSelectedDay(day)}
                                            className={`h-24 md:h-32 border-r border-b border-slate-100 last:border-r-0 p-2 md:p-4 transition-all cursor-pointer group relative overflow-hidden
                                                ${isTodayDate ? 'bg-indigo-50/50' : 'bg-white'} 
                                                ${isSelected ? 'z-20 ring-4 ring-inset ring-indigo-500/20' : 'hover:bg-slate-50'}`}
                                        >
                                            {isSelected && <div className="absolute top-0 right-0 w-8 h-8 bg-indigo-500 text-white flex items-center justify-center rounded-bl-2xl shadow-lg animate-fade-in"><Sparkles size={12} /></div>}
                                            
                                            <div className="flex justify-between items-start mb-3 relative z-10">
                                                <span className={`text-xs md:text-sm font-black transition-colors ${isTodayDate ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-900'}`}>
                                                    {new Date(day.date).getDate()}
                                                </span>
                                                {isTodayDate && <span className="px-1.5 py-0.5 rounded-md bg-indigo-600 text-white text-[8px] font-black uppercase shadow-sm">Hôm nay</span>}
                                            </div>

                                            <div className="flex flex-col gap-2 relative z-10">
                                                {normCode !== 'OFF' ? (
                                                    <div className={`px-2 py-1.5 rounded-xl border-2 text-[9px] md:text-[10px] font-black w-full text-center shadow-sm group-hover:scale-105 transition-all duration-300 ${meta.cls} ${meta.glow}`}>
                                                        {normCode}
                                                    </div>
                                                ) : (
                                                    <div className="text-[9px] font-black text-rose-300 uppercase tracking-widest mt-2 border-2 border-rose-100 border-dashed px-2 py-1.5 rounded-xl w-full text-center">OFF</div>
                                                )}
                                                
                                                {day.otHours > 0 && (
                                                    <div className="flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] font-black uppercase shadow-md animate-pulse">
                                                        <Zap size={8} /> {day.otHours}H OT
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                });

                                // Padding for empty days at end
                                const remaining = (7 - (cells.length % 7)) % 7;
                                for (let i = 0; i < remaining; i++) {
                                    cells.push(<div key={`pad-end-${i}`} className="h-28 border-r border-b border-slate-100 last:border-r-0 bg-slate-50/30" />);
                                }
                                return cells;
                            })()}
                        </div>
                    </div>
                    
                    {/* Legend Banner */}
                    <div className="card !p-4 bg-slate-800 text-white border-none shadow-lg flex flex-wrap items-center justify-around gap-6">
                        <div className="flex items-center gap-2 opacity-80"><ShieldCheck size={16} className="text-emerald-400" /> <span className="text-[10px] font-bold uppercase tracking-widest">Lịch đã phê duyệt</span></div>
                        <div className="flex items-center gap-2 opacity-80"><Target size={16} className="text-amber-400" /> <span className="text-[10px] font-bold uppercase tracking-widest">Sắp xếp tự động</span></div>
                        <div className="flex items-center gap-2 opacity-80"><Activity size={16} className="text-indigo-400" /> <span className="text-[10px] font-bold uppercase tracking-widest">Dữ liệu thời gian thực</span></div>
                    </div>
                </div>

                {/* ── Detailed Panel ── */}
                <div className="lg:col-span-4 space-y-6">
                    {selectedDay ? (
                        <div className="card !p-0 overflow-hidden border-none shadow-2xl bg-white ring-1 ring-slate-200 animate-fade-in">
                            <div className="p-8">
                                <div className="flex items-center justify-between mb-8">
                                    <div className="flex flex-col">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Chi tiết ngày công</p>
                                        <h3 className="text-xl font-black text-slate-800">{new Date(selectedDay.date).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })}</h3>
                                    </div>
                                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ${selectedMeta?.cls}`}>
                                        <selectedMeta.icon size={24} />
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    {/* Main Shift Display */}
                                    <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 relative group overflow-hidden">
                                        <div className={`absolute top-0 right-0 w-24 h-24 -mr-12 -mt-12 rounded-full opacity-10 transition-transform group-hover:scale-150 ${selectedMeta?.dot}`} />
                                        <div className="relative z-10">
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase shadow-sm ${selectedMeta?.cls}`}>Ca {selectedCode}</div>
                                                <span className="text-sm font-black text-slate-800">{selectedMeta?.label}</span>
                                            </div>
                                            <div className="flex items-center gap-4 text-slate-600">
                                                <Clock size={16} className="text-indigo-500" />
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Thời gian làm việc</p>
                                                    <p className="text-base font-black text-slate-700">
                                                        {selectedDay.startTime
                                                            ? `${selectedDay.startTime.substring(0, 5)} – ${selectedDay.endTime?.substring(0, 5)}`
                                                            : (selectedMeta?.sub || '--:--')}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* OT Info if exists */}
                                    {selectedDay.otHours > 0 && (
                                        <div className="p-6 rounded-3xl bg-amber-50/50 border border-amber-100">
                                            <div className="flex items-center gap-4 text-amber-700">
                                                <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0 shadow-sm">
                                                    <Zap size={20} />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-0.5">Tăng ca (OT)</p>
                                                    <p className="text-lg font-black text-amber-800">{selectedDay.otHours} giờ tích lũy</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Secondary Info */}
                                    <div className="grid grid-cols-1 gap-4">
                                        <div className="flex items-center gap-4 px-4 py-3 bg-slate-50/50 rounded-2xl border border-slate-100">
                                            <MapPin size={16} className="text-slate-400" />
                                            <div>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Phòng ban</p>
                                                <p className="text-xs font-bold text-slate-600">{scheduleData?.departmentName || '—'}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 px-4 py-3 bg-slate-50/50 rounded-2xl border border-slate-100">
                                            <CalendarCheck size={16} className="text-slate-400" />
                                            <div>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Ghi chú</p>
                                                <p className="text-xs font-bold text-slate-600">{selectedDay.note || 'Lịch chính thức hệ thống'}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="px-8 py-4 bg-slate-50 flex items-center justify-between border-t border-slate-100">
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Trạng thái: Chốt ca</span>
                                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black">
                                    <ShieldCheck size={10} /> ĐÃ DUYỆT
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="card h-96 bg-slate-50/50 border-dashed border-2 border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-4">
                            <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-sm">
                                <AlertCircle size={32} className="opacity-20" />
                            </div>
                            <p className="text-xs font-black uppercase tracking-widest">Chọn một ngày để xem chi tiết</p>
                        </div>
                    )}

                    {/* Quick Legend Guide */}
                    <div className="card !p-6 border-slate-200/60 shadow-sm bg-gradient-to-br from-white to-slate-50">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                            <Info size={14} className="text-indigo-500" /> Danh mục ca làm việc
                        </h4>
                        <div className="space-y-4">
                            {[
                                { code: 'C1', label: 'Ca Sáng', range: '06h - 14h', color: 'emerald' },
                                { code: 'C2', label: 'Ca Chiều', range: '14h - 22h', color: 'amber' },
                                { code: 'C3', label: 'Ca Đêm', range: '22h - 06h', color: 'slate' },
                                { code: 'HC', label: 'Hành chính', range: '08h - 17h', color: 'violet' },
                            ].map(item => (
                                <div key={item.code} className="flex items-center justify-between group cursor-help">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-[10px] font-black shrink-0 transition-all group-hover:rotate-12 ${SHIFT_META[item.code].cls}`}>
                                            {item.code}
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[11px] font-black text-slate-700">{item.label}</span>
                                            <span className="text-[9px] font-bold text-slate-400">{item.range}</span>
                                        </div>
                                    </div>
                                    <div className={`w-1.5 h-1.5 rounded-full ${SHIFT_META[item.code].dot} opacity-50`} />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
