import React, { useMemo, useState, useEffect } from "react";
import { UserProfile, LaporanHarian } from "../types";
import { CheckCircle, Clock, Star, AlertCircle, FileText, ChevronRight, Activity, TrendingUp, ShieldCheck, Briefcase, CalendarDays, Award } from "lucide-react";
import { loadTugasKhususLaporan } from "../utils/storage";

interface Props {
  currentUser: UserProfile;
  reports: LaporanHarian[];
  users: UserProfile[];
  onNavigateTab: (tab: string, subTab?: string) => void;
}

export default function DashboardVerifier({ currentUser, reports, users, onNavigateTab }: Props) {
  const [tugasKhususData, setTugasKhususData] = useState<any[]>([]);

  useEffect(() => {
    const fetchTK = async () => {
      const data = await loadTugasKhususLaporan();
      setTugasKhususData(data || []);
    };
    fetchTK();
  }, []);

  const isSekretaris = currentUser.jabatan === "Sekretaris";
  const myDivisi = currentUser.divisi || "";

  // For Sekretaris, they oversee all divisions. For Kasubbag, only their division.
  const relevantReports = useMemo(() => {
    if (isSekretaris) return reports.filter(r => !r._deleted);
    return reports.filter(r => !r._deleted && r.authorDivisi === myDivisi);
  }, [reports, isSekretaris, myDivisi]);

  const pendingVerification = useMemo(() => {
    if (isSekretaris) return [];
    return relevantReports.filter((r: any) => {
      if (r.status !== "Pending" || r.userId === currentUser.id) return false;
      // Kasubbag
      if (r.authorRole === "Staf Pelaksana") return true;
      if (r.authorRole === "Pegawai Pendukung" && myDivisi === "Hukum dan SDM") return true;
      if (r.authorRole === "Jagat saksana" && myDivisi === "Keuangan, Umum, dan Logistik") return true;
      return false;
    });
  }, [relevantReports, isSekretaris, myDivisi, currentUser.id]);

  const verifiedByMe = useMemo(() => {
    return relevantReports.filter((r: any) => r.status === "Disetujui" && r.verifiedBy === currentUser.username);
  }, [relevantReports, currentUser.username]);

  const avgRating = useMemo(() => {
    const rated = verifiedByMe.filter(r => r.rating !== undefined && r.rating !== null && r.rating > 0);
    if (rated.length === 0) return "0.0";
    const sum = rated.reduce((a, b) => a + (b.rating || 0), 0);
    return (sum / rated.length).toFixed(1);
  }, [verifiedByMe]);

  const pendingTugasKhusus = useMemo(() => {
    return tugasKhususData.filter(t => !t._deleted && t.status === "Menunggu Verifikasi" && (isSekretaris || users.find(u => u.id === t.userId)?.divisi === myDivisi));
  }, [tugasKhususData, isSekretaris, myDivisi, users]);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Analytics Hero */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row gap-6 md:items-center justify-between">
        <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 bg-indigo-500/30 text-indigo-200 border border-indigo-500/30 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest font-mono">
            <Activity className="w-3 h-3" />
            Portal Verifikator {isSekretaris ? "Utama" : "Subbagian"}
          </div>
          <h2 className="text-2xl md:text-3xl font-black font-sans tracking-tight text-white">
            Analisa Kinerja <span className="text-indigo-400">{isSekretaris ? "Sekretariat" : myDivisi}</span>
          </h2>
          <p className="text-xs text-indigo-200/80 leading-relaxed font-sans max-w-xl">
            Tinjauan real-time terhadap kepatuhan laporan harian, penugasan khusus, dan capaian indikator kinerja pegawai yang berada dalam pengawasan Anda.
          </p>
        </div>
        
        {/* Performance Score */}
        <div className="relative z-10 bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/10 shrink-0 min-w-[200px]">
          <p className="text-[10px] uppercase text-indigo-300 font-bold tracking-widest font-mono mb-2">Total Verifikasi Anda</p>
          <div className="flex items-end gap-3">
            <h3 className="text-4xl font-black font-mono text-white leading-none">{verifiedByMe.length}</h3>
            <div className="pb-1">
              <span className="text-xs font-bold text-emerald-400 bg-emerald-400/20 px-2 py-0.5 rounded flex items-center gap-1">
                <CheckCircle className="w-3 h-3" /> Laporan
              </span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-slate-400 font-sans">Rata-rata Rating</span>
            <span className="text-amber-400 font-bold flex items-center gap-1 font-mono">
              <Star className="w-3.5 h-3.5 fill-amber-400" /> {avgRating}
            </span>
          </div>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* CARD 1: LAPORAN MENUNGGU VERIFIKASI */}
        <div 
          onClick={() => !isSekretaris && onNavigateTab("review_reports")}
          className={`bg-white rounded-2xl border border-slate-200 p-6 shadow-xs transition-all duration-300 group flex flex-col justify-between min-h-[220px] ${
            !isSekretaris 
              ? "hover:shadow-md hover:border-orange-400 hover:ring-4 hover:ring-orange-50/50 cursor-pointer hover:-translate-y-0.5" 
              : "opacity-75 grayscale pointer-events-none"
          }`}
        >
          <div>
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-orange-50 text-orange-600 rounded-xl group-hover:scale-105 transition-transform">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase tracking-wider text-orange-700 bg-orange-100 px-2.5 py-1 rounded-md font-mono">
                Perlu Tindakan
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                Antrean Verifikasi
              </p>
              <h3 className="text-3xl font-black text-slate-800 font-mono tracking-tight">
                {pendingVerification.length}
              </h3>
              <p className="text-xs font-bold text-slate-700">Laporan Menunggu Verifikasi</p>
            </div>
            <p className="text-[11px] text-slate-500 mt-3 leading-relaxed font-sans">
              Terdapat <strong>{pendingVerification.length}</strong> laporan harian dari staf subbagian Anda yang siap ditinjau. Tekan tombol ini untuk menilai kualitas, memeriksa bukti lampiran visual, dan memberikan persetujuan akhir.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px]">
            <span className="font-bold text-orange-600 group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
              Tinjau Sekarang &amp; Beri Bintang →
            </span>
            <span className="text-slate-400 font-mono font-bold">KASUBBAG REVIEW</span>
          </div>
        </div>

        {/* CARD 2: TUGAS STAF SAYA */}
        <div 
          onClick={() => isSekretaris ? null : onNavigateTab("tugas_staf_saya")}
          className={`bg-white rounded-2xl border border-slate-200 p-6 shadow-xs transition-all duration-300 group flex flex-col justify-between min-h-[220px] ${
            !isSekretaris 
              ? "hover:shadow-md hover:border-indigo-400 hover:ring-4 hover:ring-indigo-50/50 cursor-pointer hover:-translate-y-0.5" 
              : "opacity-75 grayscale pointer-events-none"
          }`}
        >
          <div>
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl group-hover:scale-105 transition-transform">
                <Briefcase className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase tracking-wider text-indigo-700 bg-indigo-100 px-2.5 py-1 rounded-md font-mono">
                Supervisi Tugas
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                Delegasi Kerja
              </p>
              <h3 className="text-3xl font-black text-slate-800 font-mono tracking-tight">
                {pendingTugasKhusus.length}
              </h3>
              <p className="text-xs font-bold text-slate-700">Tugas Khusus Staf Saya</p>
            </div>
            <p className="text-[11px] text-slate-500 mt-3 leading-relaxed font-sans">
              Ada <strong>{pendingTugasKhusus.length}</strong> penugasan aktif dalam pengawasan Anda. Tekan tombol ini untuk mendelegasikan instruksi harian baru, memonitor tenggat waktu, dan memastikan kelancaran aktivitas staf pelaksana.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px]">
            <span className="font-bold text-indigo-600 group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
              Kelola &amp; Delegasikan Tugas Baru →
            </span>
            <span className="text-slate-400 font-mono font-bold">STAFF ASSIGNMENTS</span>
          </div>
        </div>

        {/* CARD 3: BUKU JAGA JAGAT SAKSANA */}
        <div 
          onClick={() => onNavigateTab("laporan_pengamanan")}
          className={`bg-white rounded-2xl border border-slate-200 p-6 shadow-xs transition-all duration-300 group flex flex-col justify-between min-h-[220px] ${
            isSekretaris || (myDivisi === "Keuangan, Umum, dan Logistik") 
              ? "hover:shadow-md hover:border-emerald-400 hover:ring-4 hover:ring-emerald-50/50 cursor-pointer hover:-translate-y-0.5" 
              : "opacity-60 grayscale pointer-events-none cursor-not-allowed"
          }`}
        >
          <div>
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className={`text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md font-mono ${
                isSekretaris || (myDivisi === "Keuangan, Umum, dan Logistik") 
                  ? "text-emerald-700 bg-emerald-100" 
                  : "text-slate-500 bg-slate-100"
              }`}>
                {isSekretaris || (myDivisi === "Keuangan, Umum, dan Logistik") ? "Akses Aktif" : "Terbatas"}
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                Keamanan &amp; Ketertiban
              </p>
              <h3 className="text-lg font-black text-slate-800 font-sans tracking-tight leading-tight mt-1.5 mb-1">
                Buku Jaga Jagat Saksana
              </h3>
              <p className="text-xs font-bold text-slate-700">Jurnal Pengamanan Kantor</p>
            </div>
            <p className="text-[11px] text-slate-500 mt-3 leading-relaxed font-sans">
              Pemantauan jurnal serah terima jaga harian dan mutasi personil keamanan KPU. Tekan tombol ini untuk meninjau status keamanan fisik, kehadiran regu jaga, dan log kejadian khusus.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px]">
            <span className={`font-bold group-hover:translate-x-1 transition-transform inline-flex items-center gap-1 ${
              isSekretaris || (myDivisi === "Keuangan, Umum, dan Logistik") ? "text-emerald-600" : "text-slate-400"
            }`}>
              {isSekretaris || (myDivisi === "Keuangan, Umum, dan Logistik") ? "Lihat Log & Mutasi Keamanan →" : "Akses Hanya Divisi Logistik"}
            </span>
            <span className="text-slate-400 font-mono font-bold">JAGAT SAKSANA</span>
          </div>
        </div>
      </div>

      {/* Quick Action Shortcuts */}
      <div className="bg-slate-100/50 rounded-2xl p-6 border border-slate-200/60">
        <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-slate-500" />
          Pintasan Analisa &amp; Pelaporan
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {[
            ...(!isSekretaris ? [
              { id: "review_reports", title: "Verifikasi Laporan", icon: <CheckCircle className="w-5 h-5"/>, color: "text-blue-600", bg: "bg-blue-100" },
              { id: "peringkat_kinerja_pegawai", title: "Peringkat Kinerja", icon: <Award className="w-5 h-5"/>, color: "text-amber-600", bg: "bg-amber-100" }
            ] : []),
            { id: "rekap_mingguan_bulanan", title: "Rekap Laporan", icon: <CalendarDays className="w-5 h-5"/>, color: "text-rose-600", bg: "bg-rose-100" },
            { id: "dashboard_divisi", title: "Dashboard Divisi", icon: <Activity className="w-5 h-5"/>, color: "text-emerald-600", bg: "bg-emerald-100" },
            { id: "dokumen_hub", title: "Pusat Dokumen", icon: <FileText className="w-5 h-5"/>, color: "text-amber-600", bg: "bg-amber-100" },
          ].map(shortcut => (
            <button
              key={shortcut.id}
              onClick={() => onNavigateTab(shortcut.id)}
              className="flex flex-col items-center justify-center p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all"
            >
              <div className={`p-3 rounded-full ${shortcut.bg} ${shortcut.color} mb-3`}>
                {shortcut.icon}
              </div>
              <span className="text-xs font-bold text-slate-700 text-center">{shortcut.title}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
