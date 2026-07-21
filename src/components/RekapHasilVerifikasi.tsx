import React, { useState, useMemo, useEffect } from 'react';
import { CheckCircle, Search, Calendar, Filter, Star, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { ExpandableText } from './ExpandableText';
import AttachedDocuments from './AttachedDocuments';

// Simple ISO week calculator
function getISOWeek(date: Date) {
  const dt = new Date(date.valueOf());
  const dayn = (date.getDay() + 6) % 7;
  dt.setDate(dt.getDate() - dayn + 3);
  const firstThursday = dt.valueOf();
  dt.setMonth(0, 1);
  if (dt.getDay() !== 4) {
    dt.setMonth(0, 1 + ((4 - dt.getDay()) + 7) % 7);
  }
  return 1 + Math.ceil((firstThursday - dt.valueOf()) / 604800000);
}

interface Report {
  id: string;
  userId: string;
  authorName: string;
  authorRole: string;
  judul: string;
  uraian: string;
  tanggal: string;
  rating?: number;
  catatanKoreksi?: string;
  verifiedAt?: string | null;
  externalLinks?: { title: string; url: string }[];
  digunakanSebagaiBahanLaporan?: boolean;
}

interface Props {
  verifiedReports: Report[];
  onToggleBahanLaporan: (rep: Report) => Promise<void> | void;
  title?: string;
  description?: string;
  finalizedRecapReportIds?: Set<string>;
}

export default function RekapHasilVerifikasi({
  verifiedReports,
  onToggleBahanLaporan,
  title = "Hasil Verifikasi Pegawai",
  description = "Daftar laporan pegawai yang sudah Anda verifikasi.",
  finalizedRecapReportIds
}: Props) {
  const [filterMode, setFilterMode] = useState<"Semua" | "Hari Ini" | "Minggu Ini" | "Bulan Ini" | "Tanggal">("Semua");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loadingToggleId, setLoadingToggleId] = useState<string | null>(null);

  const handleToggle = async (rep: Report) => {
    setLoadingToggleId(rep.id);
    try {
      await onToggleBahanLaporan(rep);
    } finally {
      setLoadingToggleId(null);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [filterMode, selectedDate, selectedUser, pageSize]);

  const users = useMemo(() => {
    const uniqueUsers = Array.from(new Set(verifiedReports.map(r => r.authorName)));
    return uniqueUsers.sort();
  }, [verifiedReports]);

  const filteredReports = useMemo(() => {
    let filtered = verifiedReports;

    // Filter by User
    if (selectedUser) {
      filtered = filtered.filter(r => r.authorName === selectedUser);
    }

    // Filter by Date Mode
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    if (filterMode === "Hari Ini") {
      filtered = filtered.filter(r => r.tanggal.startsWith(todayStr));
    } else if (filterMode === "Minggu Ini") {
      const currentWeek = getISOWeek(today);
      const currentYear = today.getFullYear();
      filtered = filtered.filter(r => {
        const d = new Date(r.tanggal);
        return getISOWeek(d) === currentWeek && d.getFullYear() === currentYear;
      });
    } else if (filterMode === "Bulan Ini") {
      const currentMonth = today.getMonth();
      const currentYear = today.getFullYear();
      filtered = filtered.filter(r => {
        const d = new Date(r.tanggal);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });
    } else if (filterMode === "Tanggal" && selectedDate) {
      filtered = filtered.filter(r => r.tanggal.startsWith(selectedDate));
    }

    // Sort descending by date, secondary sort by verifiedAt
    return filtered.sort((a, b) => {
      const dateDiff = new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime();
      if (dateDiff !== 0) return dateDiff;
      
      const aVerified = a.verifiedAt ? new Date(a.verifiedAt).getTime() : 0;
      const bVerified = b.verifiedAt ? new Date(b.verifiedAt).getTime() : 0;
      return bVerified - aVerified;
    });
  }, [verifiedReports, filterMode, selectedDate, selectedUser]);

  const paginatedReports = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredReports.slice(startIndex, startIndex + pageSize);
  }, [filteredReports, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredReports.length / pageSize);

  const reportsToday = useMemo(() => {
    const today = new Date();
    return verifiedReports.filter(r => {
      if (!r.verifiedAt) return false;
      const d = new Date(r.verifiedAt);
      return d.getDate() === today.getDate() && 
             d.getMonth() === today.getMonth() && 
             d.getFullYear() === today.getFullYear();
    });
  }, [verifiedReports]);

  return (
    <div className="mt-8 pt-8 border-t border-slate-200">
      <h3 className="font-display font-bold text-md text-slate-900 mb-2">
        {title}
      </h3>
      <p className="text-xs text-slate-500 mb-4">
        {description}
      </p>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl">
          <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide">Diverifikasi Hari Ini</p>
          <p className="text-2xl font-bold text-emerald-900">{reportsToday.length}</p>
        </div>
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Total Diverifikasi</p>
          <p className="text-2xl font-bold text-slate-800">{verifiedReports.length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 p-4 rounded-xl flex flex-wrap gap-4 items-end mb-6 shadow-sm">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
            Filter User
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="w-full text-xs p-2.5 pl-9 rounded-lg border border-slate-300 focus:ring-2 focus:ring-orange-500/50 appearance-none bg-white"
            >
              <option value="">Semua User</option>
              {users.map(u => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
            Periode Laporan
          </label>
          <div className="relative">
            <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value as any)}
              className="w-full text-xs p-2.5 pl-9 rounded-lg border border-slate-300 focus:ring-2 focus:ring-orange-500/50 appearance-none bg-white"
            >
              <option value="Semua">Semua Waktu</option>
              <option value="Hari Ini">Hari Ini</option>
              <option value="Minggu Ini">Minggu Ini</option>
              <option value="Bulan Ini">Bulan Ini</option>
              <option value="Tanggal">Pilih Tanggal...</option>
            </select>
          </div>
        </div>

        {filterMode === "Tanggal" && (
          <div className="flex-1 min-w-[150px]">
             <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
               Pilih Tanggal
             </label>
             <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input 
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full text-xs p-2.5 pl-9 rounded-lg border border-slate-300 focus:ring-2 focus:ring-orange-500/50 bg-white font-mono"
                />
             </div>
          </div>
        )}

        <div className="flex-1 min-w-[150px]">
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
            Jumlah Tampil
          </label>
          <div className="relative">
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-orange-500/50 appearance-none bg-white"
            >
              <option value={25}>25 Laporan</option>
              <option value={50}>50 Laporan</option>
              <option value={75}>75 Laporan</option>
              <option value={100}>100 Laporan</option>
            </select>
          </div>
        </div>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs">
          Belum ada laporan yang cocok dengan filter.
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedReports.map(rep => (
            <div 
              key={rep.id} 
              className={`border p-4 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm transition-colors duration-300 ${
                rep.digunakanSebagaiBahanLaporan 
                  ? 'bg-teal-50/80 border-teal-200 shadow-teal-500/5' 
                  : 'bg-white border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold text-sm text-slate-900">{rep.authorName}</span>
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{rep.authorRole}</span>
                </div>
                <h4 className="font-semibold text-xs text-slate-700">{rep.judul}</h4>
                
                {/* Info List */}
                <div className="mt-2 text-[10px] space-y-0.5">
                  <p><span className="font-semibold text-slate-600">Tanggal:</span> <span className="text-slate-500">{new Date(rep.tanggal).toLocaleDateString("id-ID", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span></p>
                  {rep.rating && (
                    <p className="flex items-center gap-1">
                      <span className="font-semibold text-slate-600">Rating:</span> 
                      <span className="flex items-center text-amber-500">
                        {Array.from({ length: rep.rating }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-current" />
                        ))}
                      </span>
                    </p>
                  )}
                  {rep.catatanKoreksi && (
                    <p><span className="font-semibold text-slate-600">Catatan:</span> <span className="text-slate-500 italic">{rep.catatanKoreksi}</span></p>
                  )}
                </div>
              </div>
              
              <div className="shrink-0 flex items-center gap-2">
                {finalizedRecapReportIds?.has(rep.id) ? (
                  <span className="text-[10px] font-bold px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded">
                    🔒 Sudah Direkap (Final)
                  </span>
                ) : (
                  <>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded border ${rep.digunakanSebagaiBahanLaporan ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {rep.digunakanSebagaiBahanLaporan ? '✅ Dipilih sebagai bahan laporan' : 'Belum dipilih'}
                    </span>
                    <button
                      onClick={() => handleToggle(rep)}
                      disabled={loadingToggleId === rep.id}
                      className={`text-[10px] font-bold px-3 py-1.5 rounded-lg transition-colors border flex items-center gap-1.5 disabled:opacity-70 disabled:cursor-not-allowed ${
                        rep.digunakanSebagaiBahanLaporan
                          ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 border-rose-200'
                          : 'bg-orange-100 text-orange-700 hover:bg-orange-200 border-orange-200'
                      }`}
                    >
                      {loadingToggleId === rep.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Menyimpan...</span>
                        </>
                      ) : rep.digunakanSebagaiBahanLaporan ? 'Batal Pilih' : 'Gunakan Sebagai Bahan Laporan'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 gap-4 border-t border-slate-100">
              <p className="text-[10px] text-slate-500 font-medium">
                Menampilkan {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, filteredReports.length)} dari {filteredReports.length} laporan
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="flex items-center justify-center p-2 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                  title="Halaman Sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-slate-700 min-w-[3rem] text-center">
                  {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="flex items-center justify-center p-2 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                  title="Halaman Berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
