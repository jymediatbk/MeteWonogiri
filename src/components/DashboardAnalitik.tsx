import React, { useMemo } from "react";
import { UserProfile, LaporanHarian, PresensiRecord } from "../types";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Users,
  FileText,
  Clock,
  Briefcase,
  TrendingUp,
  Activity,
  CheckCircle,
  AlertCircle
} from "lucide-react";

interface DashboardAnalitikProps {
  currentUser: UserProfile | null;
  isSuperadmin: boolean;
  users: UserProfile[];
  reports: LaporanHarian[];
  presensiRecords: PresensiRecord[];
}

export default function DashboardAnalitik({
  currentUser,
  isSuperadmin,
  users,
  reports,
  presensiRecords,
}: DashboardAnalitikProps) {
  const managedUsers = useMemo(() => {
    if (isSuperadmin || (currentUser?.jabatan as any) === "Admin") {
      return users.filter((u) => !u._deleted);
    }
    if (currentUser?.jabatan === "Operator") {
      if (currentUser.operatorScope === "Pegawai Pendukung") {
        return users.filter(
          (u) =>
            !u._deleted &&
            (u.jabatan === "Pegawai Pendukung" || u.isPegawaiPendukung)
        );
      } else {
        return users.filter(
          (u) =>
            !u._deleted &&
            u.jabatan !== "Pegawai Pendukung" &&
            !u.isPegawaiPendukung
        );
      }
    }
    return [];
  }, [users, isSuperadmin, currentUser]);

  const managedUserIds = useMemo(() => new Set(managedUsers.map((u) => u.id)), [managedUsers]);

  const managedReports = useMemo(() => {
    return reports.filter((r) => !r._deleted && managedUserIds.has(r.userId));
  }, [reports, managedUserIds]);

  const managedPresensi = useMemo(() => {
    return presensiRecords.filter((p) => !p._deleted && managedUserIds.has(p.userId));
  }, [presensiRecords, managedUserIds]);

  // Analytics Metrics
  const totalUsers = managedUsers.length;
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const todayPresensi = managedPresensi.filter((p) => p.date === todayStr);
  const presentTodayCount = todayPresensi.length;
  const absentTodayCount = Math.max(totalUsers - presentTodayCount, 0);

  const pendingReports = managedReports.filter((r) => r.status === "Pending").length;
  const verifiedReports = managedReports.filter((r) => r.status === "Disetujui").length;

  // Chart 1: Jabatan Distribution (Pie)
  const jabatanData = useMemo(() => {
    const counts: Record<string, number> = {};
    managedUsers.forEach((u) => {
      const j = u.jabatan || "Tidak Diketahui";
      counts[j] = (counts[j] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [managedUsers]);

  const COLORS = ["#f97316", "#0ea5e9", "#10b981", "#8b5cf6", "#f43f5e", "#eab308", "#64748b"];

  // Chart 2: Presensi 7 Hari Terakhir (Line)
  const last7DaysPresensi = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
      const dayName = new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(d);
      
      const dayPresensi = managedPresensi.filter((p) => p.date === dateStr);
      data.push({
        date: dateStr,
        name: dayName,
        Hadir: dayPresensi.length,
      });
    }
    return data;
  }, [managedPresensi]);

  // Chart 3: Laporan Harian Trend (Bar)
  const last7DaysReports = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
      const dayName = new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(d);
      
      const dayReports = managedReports.filter((r) => r.tanggal === dateStr);
      data.push({
        name: dayName,
        Laporan: dayReports.length,
      });
    }
    return data;
  }, [managedReports]);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-black font-sans tracking-tight">
            Dashboard Analitik &amp; Monitoring
          </h2>
          <p className="text-xs text-slate-300 font-bold bg-white/10 px-3 py-1 rounded-lg inline-block mt-2 font-mono uppercase tracking-wider">
            Scope: {isSuperadmin ? "Keseluruhan (Superadmin)" : (currentUser?.jabatan as any) === "Admin" ? "Keseluruhan (Admin)" : currentUser?.operatorScope || "Operator"}
          </p>
          <p className="text-sm text-slate-400 mt-2 font-sans max-w-xl">
            Tinjauan data real-time, statistik kehadiran, dan distribusi laporan pegawai di bawah pengelolaan Anda.
          </p>
        </div>
        <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 flex items-center gap-4 shrink-0">
            <Activity className="w-8 h-8 text-emerald-400" />
            <div>
                <p className="text-[10px] uppercase text-slate-400 font-bold font-mono">Status Sistem</p>
                <p className="text-sm font-bold font-mono text-white">Online &amp; Syncing</p>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
              Total Pegawai
            </h3>
          </div>
          <p className="text-3xl font-black text-slate-800 font-mono">
            {totalUsers}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
              Hadir Hari Ini
            </h3>
          </div>
          <p className="text-3xl font-black text-slate-800 font-mono">
            {presentTodayCount}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-orange-50 text-orange-600 rounded-xl">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
              Laporan Pending
            </h3>
          </div>
          <p className="text-3xl font-black text-slate-800 font-mono">
            {pendingReports}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
              Total Laporan
            </h3>
          </div>
          <p className="text-3xl font-black text-slate-800 font-mono">
            {managedReports.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-6 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            Tren Kehadiran (7 Hari Terakhir)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={last7DaysPresensi}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dx={-10} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="Hadir" 
                  stroke="#10b981" 
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6, fill: '#10b981', strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-6 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-orange-500" />
            Distribusi Jabatan Pegawai
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={jabatanData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {jabatanData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontWeight: 'bold' }}
                />
                <Legend 
                  layout="vertical" 
                  verticalAlign="middle" 
                  align="right"
                  wrapperStyle={{ fontSize: '11px', fontWeight: '600', color: '#475569' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-6 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-500" />
            Frekuensi Laporan (7 Hari Terakhir)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7DaysReports} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dx={-10} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#f1f5f9' }}
                />
                <Bar dataKey="Laporan" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
      </div>
    </div>
  );
}
