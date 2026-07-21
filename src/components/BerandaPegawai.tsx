import React, { useState, useMemo, useEffect } from "react";
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell 
} from "recharts";
import { 
  User, Star, Briefcase, FileText, Image as ImageIcon, Archive, 
  Award, Target, CalendarDays, ChevronLeft, ChevronRight, Activity 
} from "lucide-react";
import { 
  UserProfile, LaporanHarian, TugasKhususLaporan, 
  HistoryKompetensi, GalleryPhoto, ArsipData 
} from "../types";
import {
  loadReports,
  loadTugasKhususLaporan,
  loadHistoryKompetensi,
  loadGalleryPhotos,
  loadArsip,
} from "../utils/storage";

interface BerandaPegawaiProps {
  pegawai: UserProfile;
  currentUser?: UserProfile | null;
  onClose: () => void;
  globalReports?: LaporanHarian[];
  onNavigateTab?: (tab: string, initialSubTab?: string) => void;
}

export default function BerandaPegawai({ pegawai, currentUser, onClose, globalReports, onNavigateTab }: BerandaPegawaiProps) {
  const [reports, setReports] = useState<LaporanHarian[]>([]);
  const [tugasKhusus, setTugasKhusus] = useState<TugasKhususLaporan[]>([]);
  const [kompetensi, setKompetensi] = useState<HistoryKompetensi[]>([]);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>([]);
  const [arsip, setArsip] = useState<ArsipData[]>([]);

  // Month navigation
  const [currentMonthOffset, setCurrentMonthOffset] = useState(0);

  useEffect(() => {
    // Load all required data
    const allReports = globalReports || loadReports();
    const allTugasKhusus = loadTugasKhususLaporan();
    const allKompetensi = loadHistoryKompetensi();
    const allGallery = loadGalleryPhotos();
    const allArsip = loadArsip();

    // Filter by user ID
    setReports(allReports.filter(r => r.userId === pegawai.id && !r._deleted));
    setTugasKhusus(allTugasKhusus.filter(t => t.userId === pegawai.id && !t._deleted));
    setKompetensi(allKompetensi.filter(k => k.userId === pegawai.id && !k._deleted));
    setGalleryPhotos(allGallery.filter(g => g.userId === pegawai.id && !g._deleted));
    setArsip(allArsip.filter(a => a.userId === pegawai.id && !a._deleted));
  }, [pegawai.id, globalReports]);

  // Date calculations
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  const todayStr = `${year}-${month}-${day}`;

  const targetDate = new Date(today.getFullYear(), today.getMonth() + currentMonthOffset, 1);
  const monthName = targetDate.toLocaleString("id-ID", { month: "long", year: "numeric" });
  const targetMonth = targetDate.getMonth();
  const targetYear = targetDate.getFullYear();

  // Metrics
  const dailyReports = reports.filter(r => r.tanggal && r.tanggal.startsWith(todayStr));
  const verifiedDailyReports = dailyReports.filter(r => r.status === "Disetujui");
  
  // Classification
  const sentCount = dailyReports.filter(r => r.status !== "Draft").length;
  let performaLabel = "Belum Ada Laporan";
  let performaColor = "bg-slate-100 text-slate-600 border-slate-200";
  if (sentCount > 0 && sentCount < 3) {
    performaLabel = "Standar (< 3 Laporan)";
    performaColor = "bg-amber-100 text-amber-800 border-amber-200";
  } else if (sentCount >= 3 && sentCount <= 5) {
    performaLabel = "Aktif (3-5 Laporan)";
    performaColor = "bg-blue-100 text-blue-800 border-blue-200";
  } else if (sentCount > 5) {
    performaLabel = "Produktif (> 5 Laporan)";
    performaColor = "bg-emerald-100 text-emerald-800 border-emerald-200";
  }

  // Monthly stats
  const monthlyReports = reports.filter(r => {
    if (!r.tanggal) return false;
    const [y, m] = r.tanggal.split('T')[0].split('-');
    return parseInt(m, 10) - 1 === targetMonth && parseInt(y, 10) === targetYear;
  });
  const monthlyTugasKhusus = tugasKhusus.filter(t => {
    if (!t.tanggalSelesai) return false;
    const [y, m] = t.tanggalSelesai.split('T')[0].split('-');
    return parseInt(m, 10) - 1 === targetMonth && parseInt(y, 10) === targetYear;
  });

  const monthlySent = monthlyReports.filter(r => r.status !== "Draft").length + monthlyTugasKhusus.length;
  const monthlyStars = monthlyReports.reduce((acc, curr) => acc + (curr.rating || 0), 0) + 
                       monthlyTugasKhusus.reduce((acc, curr) => acc + (curr.rating || 0), 0);
  const monthlyVerified = monthlyReports.filter(r => r.status === "Disetujui").length + monthlyTugasKhusus.filter(t => t.status === "Dinilai").length;

  // Chart data (Last 7 days of the selected month)
  // For simplicity, we just show daily count for the selected month grouped by day
  const chartData = useMemo(() => {
    const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const data = [];
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      const dayReports = monthlyReports.filter(r => r.tanggal && r.tanggal.startsWith(dateStr));
      if (dayReports.length > 0 || (currentMonthOffset === 0 && i <= today.getDate())) {
        data.push({
          day: i.toString(),
          dikirim: dayReports.filter(r => r.status !== "Draft").length,
          diverifikasi: dayReports.filter(r => r.status === "Disetujui").length
        });
      }
    }
    return data;
  }, [monthlyReports, targetMonth, targetYear, currentMonthOffset]);

  // Kompetensi stats
  const totalJP = kompetensi.filter(k => k.status === "Lulus").reduce((acc, curr) => acc + (curr.jumlahJp || 0), 0);

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 overflow-y-auto no-scrollbar pb-20">
      {/* Header Profile Section */}
      <div className="bg-slate-900 text-white relative pt-8 pb-16 px-6 sm:px-8 border-b border-slate-800 shrink-0">
        <button 
          onClick={onClose}
          className="absolute top-4 left-4 sm:top-6 sm:left-6 flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-medium bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Kembali</span>
        </button>
        
        <div className="w-full flex flex-col sm:flex-row items-center gap-6 mt-8">
          <div className="w-32 h-32 rounded-3xl bg-slate-800 border-4 border-slate-700 shadow-xl overflow-hidden shrink-0 flex items-center justify-center">
            {pegawai.fotoProfile ? (
              <img src={pegawai.fotoProfile} alt={pegawai.namaLengkap} className="w-full h-full object-cover" />
            ) : (
              <User className="w-16 h-16 text-slate-500" />
            )}
          </div>
          <div className="text-center sm:text-left space-y-2">
            <h1 className="text-3xl font-display font-bold tracking-tight text-white">{pegawai.namaLengkap}</h1>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="px-3 py-1 bg-orange-500/20 text-orange-400 border border-orange-500/30 rounded-full text-xs font-semibold">
                {pegawai.jabatan}
              </span>
              {pegawai.divisi && (
                <span className="px-3 py-1 bg-slate-800 text-slate-300 border border-slate-700 rounded-full text-xs font-semibold">
                  {pegawai.divisi}
                </span>
              )}
            </div>
            <p className="text-slate-400 text-sm max-w-lg mt-2">
              Akumulasi performa harian dan riwayat capaian kerja yang telah diverifikasi oleh pimpinan.
            </p>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 -mt-10 relative z-10 space-y-6">
        
        {/* Top KPIs / Daily Performance */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col">
            <div className="flex items-center gap-2 text-slate-500 mb-3">
              <Activity className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">Performa Harian (Hari Ini)</span>
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="text-3xl font-black text-slate-800 mb-2">{sentCount} <span className="text-base font-medium text-slate-500">Laporan</span></div>
              <div className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex self-start ${performaColor}`}>
                {performaLabel}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col">
            <div className="flex items-center justify-between text-slate-500 mb-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Laporan Selesai</span>
              </div>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold">Hari Ini</span>
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="text-3xl font-black text-slate-800 mb-1">{verifiedDailyReports.length}</div>
              <p className="text-sm text-slate-500">Telah Diverifikasi Pimpinan</p>
            </div>
          </div>

          <button
            onClick={() => onNavigateTab?.("history_kompetensi", "leaderboard")}
            className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col text-left hover:scale-[1.02] hover:border-amber-400 hover:shadow-md transition-all cursor-pointer group w-full"
          >
            <div className="flex items-center gap-2 text-slate-500 mb-3">
              <Award className="w-4 h-4 text-amber-500 group-hover:animate-bounce" />
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600">Total Jam Pelajaran</span>
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="text-3xl font-black text-slate-800 mb-1 group-hover:text-amber-600 transition-colors">
                {totalJP} <span className="text-base font-medium text-slate-500">JP</span>
              </div>
              <p className="text-xs text-slate-500">Dari {kompetensi.filter(k => k.status === "Lulus").length} Pelatihan Valid</p>
              <div className="text-[10px] text-amber-600 font-extrabold mt-2 flex items-center gap-1 group-hover:underline">
                Buka Leaderboard JP Terbanyak 🏆
              </div>
            </div>
          </button>
        </div>

        {/* Progress Bulanan */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-orange-500" />
                Progres Bulanan
              </h2>
              <p className="text-xs text-slate-500">Statistik laporan dan perolehan bintang</p>
            </div>
            
            <div className="flex items-center bg-slate-100 rounded-lg p-1 shrink-0">
              <button 
                onClick={() => setCurrentMonthOffset(prev => prev - 1)}
                className="p-1.5 hover:bg-white rounded-md transition-colors text-slate-600"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="px-4 text-sm font-bold text-slate-700 min-w-[120px] text-center">
                {monthName}
              </div>
              <button 
                onClick={() => setCurrentMonthOffset(prev => prev + 1)}
                disabled={currentMonthOffset >= 0}
                className={`p-1.5 rounded-md transition-colors ${currentMonthOffset >= 0 ? "text-slate-300 cursor-not-allowed" : "hover:bg-white text-slate-600"}`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 space-y-4">
              <div className="p-4 bg-orange-50/50 rounded-xl border border-orange-100/50">
                <p className="text-xs font-bold text-orange-600 uppercase tracking-wider mb-1">Total Laporan</p>
                <div className="text-2xl font-black text-slate-800">{monthlySent}</div>
              </div>
              <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100/50">
                <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">Laporan Diverifikasi</p>
                <div className="text-2xl font-black text-slate-800">{monthlyVerified}</div>
              </div>
              <div className="p-4 bg-amber-50/50 rounded-xl border border-amber-100/50 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-1">Bintang</p>
                  <div className="text-2xl font-black text-slate-800">{monthlyStars}</div>
                </div>
                <Star className="w-8 h-8 text-amber-400 fill-amber-400 opacity-20" />
              </div>
            </div>

            <div className="lg:col-span-2 h-[250px] w-full">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      labelStyle={{ fontWeight: 'bold', color: '#1e293b', marginBottom: '4px' }}
                      itemStyle={{ fontSize: '12px', padding: '2px 0' }}
                    />
                    <Bar dataKey="dikirim" name="Dikirim" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="diverifikasi" name="Diverifikasi" fill="#f97316" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">
                  Belum ada data aktivitas di bulan ini.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3 Columns Layout for other metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-8">
          
          {/* Riwayat Pelatihan */}
          <div 
            onClick={() => onNavigateTab?.("history_kompetensi", "pribadi")}
            className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-indigo-500 group-hover:scale-110 transition-transform" />
                Histori Kompetensi
              </h3>
              <span className="text-[10px] text-indigo-600 font-extrabold opacity-0 group-hover:opacity-100 transition-opacity">
                Detail →
              </span>
            </div>
            <div className="p-0 flex-1 flex flex-col">
              {kompetensi.length > 0 ? (
                <ul className="divide-y divide-slate-100 overflow-y-auto max-h-[300px]">
                  {kompetensi.map((k, i) => (
                    <li key={i} className="p-4 hover:bg-slate-50 transition-colors">
                      <p className="text-sm font-semibold text-slate-800 line-clamp-2 leading-tight mb-1">{k.namaPelatihan}</p>
                      <div className="flex items-center justify-between mt-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${k.status === "Lulus" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                          {k.status}
                        </span>
                        <span className="text-xs font-medium text-slate-500">{k.jumlahJp} JP</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="p-6 text-center text-sm text-slate-400 m-auto">
                  Belum ada riwayat pelatihan.
                </div>
              )}
            </div>
          </div>

          {/* Tugas Khusus */}
          <div 
            onClick={() => onNavigateTab?.("tugas_khusus_user")}
            className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col hover:border-sky-400 hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Target className="w-4 h-4 text-sky-500 group-hover:scale-110 transition-transform" />
                Tugas Khusus Diselesaikan
              </h3>
              <span className="text-[10px] text-sky-600 font-extrabold opacity-0 group-hover:opacity-100 transition-opacity">
                Detail →
              </span>
            </div>
            <div className="p-0 flex-1 flex flex-col">
              {tugasKhusus.length > 0 ? (
                <ul className="divide-y divide-slate-100 overflow-y-auto max-h-[300px]">
                  {tugasKhusus.map((t, i) => (
                    <li key={i} className="p-4 hover:bg-slate-50 transition-colors">
                      <p className="text-sm font-semibold text-slate-800 line-clamp-1 mb-1">{t.judul}</p>
                      <p className="text-xs text-slate-500 line-clamp-2">{t.keterangan}</p>
                      <div className="text-[10px] text-slate-400 mt-2 font-mono">
                        Diselesaikan: {t.tanggalSelesai}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="p-6 text-center text-sm text-slate-400 m-auto">
                  Belum ada tugas khusus yang diselesaikan.
                </div>
              )}
            </div>
          </div>

          {/* Arsip & Galeri */}
          <div className="space-y-6 flex flex-col">
            <div 
              onClick={() => onNavigateTab?.("manajemen_arsip")}
              className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex-1 hover:border-teal-400 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Archive className="w-4 h-4 text-teal-500 group-hover:scale-110 transition-transform" />
                  Arsip Dokumen
                </h3>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-teal-600 font-extrabold opacity-0 group-hover:opacity-100 transition-opacity">
                    Detail →
                  </span>
                  <span className="text-xs font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">{arsip.length}</span>
                </div>
              </div>
              <div className="p-4 text-sm text-slate-600">
                Telah mengarsipkan <strong>{arsip.length}</strong> dokumen ke dalam sistem e-Arsip KPU.
              </div>
            </div>

            <div 
              onClick={() => onNavigateTab?.("galeri_foto")}
              className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex-1 hover:border-rose-400 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-rose-500" />
                  Galeri Publik
                </h3>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-rose-600 font-extrabold opacity-0 group-hover:opacity-100 transition-opacity">
                    Detail →
                  </span>
                  <span className="text-xs font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">{galleryPhotos.length}</span>
                </div>
              </div>
              <div className="p-4">
                {galleryPhotos.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {galleryPhotos.slice(0, 3).map((photo, i) => (
                      <div key={i} className="aspect-square rounded-lg bg-slate-100 overflow-hidden border border-slate-200">
                        <img src={photo.thumbnailUrl || photo.fileUrl} alt={photo.title} className="w-full h-full object-cover" />
                      </div>
                    ))}
                    {galleryPhotos.length > 3 && (
                      <div className="col-span-3 text-center text-xs text-slate-500 mt-1">
                        +{galleryPhotos.length - 3} foto lainnya
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-sm text-slate-400 text-center py-2">
                    Belum ada foto yang dibagikan.
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
