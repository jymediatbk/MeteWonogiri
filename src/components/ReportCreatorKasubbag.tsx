import React, { useState, useContext, useMemo } from "react";
import { ExpandableText } from "./ExpandableText";
import { UserProfile, LaporanHarian } from "../types";
import { NotificationContext } from "../App";
import { loadReports, saveReports } from "../utils/storage";
import { 
  FileText, 
  Image, 
  Send,
  Save,
  Search,
  Filter,
  CheckCircle2
} from "lucide-react";

function getWibDateStr() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

interface ReportCreatorKasubbagProps {
  currentUser: UserProfile;
  initialReport?: LaporanHarian;
  onSuccess: () => void;
}

export default function ReportCreatorKasubbag({ currentUser, initialReport, onSuccess }: ReportCreatorKasubbagProps) {
  const showNotification = useContext(NotificationContext);
  const [filterDate, setFilterDate] = useState(initialReport?.tanggal || getWibDateStr());
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"Nama" | "Waktu">("Nama");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(initialReport?.id || null);
  const [customRows, setCustomRows] = useState<any[]>(initialReport?.rekapData?.filter(r => r.isCustom) || []);

  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [newCustomRow, setNewCustomRow] = useState({
    namaPegawai: currentUser.namaLengkap,
    judulCapaian: "",
    uraianDetail: "",
    dataDukung: "-",
    dokumentasi: null as string | null
  });
  const [customDataDukungName, setCustomDataDukungName] = useState("");
  const [customDokumentasiName, setCustomDokumentasiName] = useState("");

  const allReports = loadReports();

  const verifiedSubordinateReports = useMemo(() => {
    const finalizedRecapReportIds = new Set<string>();
    allReports.forEach(rec => {
      if (
        rec.isRekap &&
        rec.id !== draftId &&
        (rec.status === "Pending" || rec.status === "Disetujui") &&
        !rec._deleted &&
        rec.rekapData
      ) {
        rec.rekapData.forEach((row: any) => {
          if (row.originalReportId) {
            finalizedRecapReportIds.add(row.originalReportId);
          }
        });
      }
    });

    return allReports.filter(r => 
      r.status === "Disetujui" &&
      r.digunakanSebagaiBahanLaporan === true &&
      r.verifiedBy === currentUser.username &&
      !r._deleted &&
      !finalizedRecapReportIds.has(r.id) &&
      r.tanggal <= filterDate
    ).filter(r => 
      r.authorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.judul.toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a, b) => {
      if (sortBy === "Nama") {
        return a.authorName.localeCompare(b.authorName);
      }
      return 0; // Default order or time could be implemented if timestamp exists
    });
  }, [allReports, filterDate, currentUser.username, searchTerm, sortBy, draftId]);

  const compiledRekapData = useMemo(() => {
    const baseRows = verifiedSubordinateReports.map((r, index) => ({
      no: index + 1,
      namaPegawai: r.authorName,
      judulCapaian: r.judul,
      uraianDetail: r.uraian,
      dataDukung: r.dokumenData || "-",
      dokumentasi: r.fotoData || null,
      isCustom: false,
      originalReportId: r.id
    }));

    const customRowsMapped = customRows.map((r, index) => ({
      ...r,
      no: baseRows.length + index + 1
    }));

    return [...baseRows, ...customRowsMapped];
  }, [verifiedSubordinateReports, customRows]);

  const handleAddCustomRow = () => {
    if (!newCustomRow.judulCapaian.trim() || !newCustomRow.uraianDetail.trim()) {
      showNotification("Judul dan uraian harus diisi.", "error");
      return;
    }
    setCustomRows(prev => [...prev, {
      ...newCustomRow,
      id: "custom_" + Date.now(),
      isCustom: true
    }]);
    setNewCustomRow({
      namaPegawai: currentUser.namaLengkap,
      judulCapaian: "",
      uraianDetail: "",
      dataDukung: "-",
      dokumentasi: null
    });
    setCustomDataDukungName("");
    setCustomDokumentasiName("");
    setIsAddingCustom(false);
  };

  const handleCustomDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      showNotification("Ukuran dokumen maksimal adalah 100MB.", "error");
      return;
    }
    setCustomDataDukungName(file.name);
    // Use lightweight mock string for local storage since we aren't using real cloud storage here yet, 
    // or we can use FileReader for actual base64 if needed. Let's use a mock string just like App.tsx does.
    // Wait, the main App uses a FileReader for the actual fotoData and dokumenData in some cases,
    // actually, let's just use FileReader to base64 so it works locally and persists.
    const reader = new FileReader();
    reader.onload = (event) => {
      setNewCustomRow(prev => ({ ...prev, dataDukung: event.target?.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleCustomPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showNotification("Ukuran foto maksimal adalah 10MB.", "error");
      return;
    }
    setCustomDokumentasiName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setNewCustomRow(prev => ({ ...prev, dokumentasi: event.target?.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const saveRekap = async (status: "Draft" | "Pending") => {
    setIsSubmitting(true);
    try {
      if (compiledRekapData.length === 0) {
        showNotification("Tidak ada laporan yang telah diverifikasi untuk direkap pada tanggal ini.", "error");
        setIsSubmitting(false);
        return;
      }

      const newReport: LaporanHarian = {
        id: draftId || "rep_" + Date.now().toString(),
        userId: currentUser.id,
        authorName: currentUser.namaLengkap,
        authorRole: currentUser.jabatan,
        authorDivisi: currentUser.divisi,
        tanggal: filterDate,
        judul: `Rekap Laporan Kinerja Harian Pegawai Subbagian ${currentUser.divisi || ""}`,
        uraian: "Rekapitulasi otomatis dari sistem untuk laporan harian pegawai subbagian.",
        output: "Tersusunnya rekapitulasi laporan harian pegawai.",
        dokumenName: null,
        dokumenData: null,
        dokumenSize: null,
        fotoName: null,
        fotoData: null,
        fotoSize: null,
        status: status,
        catatanKoreksi: null,
        rating: null,
        verifiedBy: null,
        verifiedAt: null,
        updatedAt: new Date().toISOString(),
        isRekap: true,
        rekapData: compiledRekapData
      };

      const reports = loadReports();
      const existingIndex = reports.findIndex(r => r.id === newReport.id);
      if (existingIndex >= 0) {
        reports[existingIndex] = newReport;
      } else {
        reports.unshift(newReport);
      }
      await saveReports(reports);

      if (status === "Draft") {
        setDraftId(newReport.id);
        showNotification("Rekap laporan berhasil disimpan sebagai draf.", "success");
      } else {
        showNotification("Rekap laporan berhasil dikirim ke Sekretaris.", "success");
        onSuccess();
      }
    } catch (err: any) {
      showNotification("Gagal menyimpan rekap laporan: " + err.message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getFullDateDisplay = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-800 mb-2">Buat Rekap Laporan Subbagian</h2>
        <p className="text-sm text-slate-500 mb-6">
          Verifikasi dan kompilasi laporan harian dari pegawai di bawah naungan Subbagian {currentUser.divisi}.
        </p>

        <div className="flex flex-col md:flex-row gap-4 mb-6 bg-slate-50 p-4 rounded-2xl border border-slate-100">
          <div className="flex-1">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Rekap</label>
            <input 
              type="date" 
              value={filterDate}
              max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split("T")[0]}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Cari Pegawai / Judul</label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Cari nama atau capaian..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Urutkan Berdasarkan</label>
            <div className="relative">
              <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select 
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 appearance-none"
              >
                <option value="Nama">Nama Pegawai (A-Z)</option>
                <option value="Waktu">Waktu (Default)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
          <div className="bg-slate-800 text-white p-4 text-center">
            <h3 className="font-bold text-lg">Rekap Laporan Kinerja Harian Pegawai Subbagian {currentUser.divisi}</h3>
            <p className="text-sm text-slate-300 mt-1">{getFullDateDisplay(filterDate)}</p>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[800px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-bold text-slate-700 w-12 text-center">No</th>
                  <th className="px-4 py-3 font-bold text-slate-700 w-64">Judul Capaian</th>
                  <th className="px-4 py-3 font-bold text-slate-700">Uraian Detail</th>
                  <th className="px-4 py-3 font-bold text-slate-700 w-32 text-center">Data Dukung</th>
                  <th className="px-4 py-3 font-bold text-slate-700 w-32 text-center">Dokumentasi</th>
                  <th className="px-4 py-3 font-bold text-slate-700 w-12 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {compiledRekapData.length > 0 ? (
                  compiledRekapData.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-center text-slate-500 font-medium">{row.no}</td>
                      <td className="px-4 py-3 text-slate-700 font-medium">{row.judulCapaian}</td>
                      <td className="px-4 py-3 align-top"><ExpandableText text={row.uraianDetail} /></td>
                      <td className="px-4 py-3 text-center">
                        {row.dataDukung && row.dataDukung !== "-" ? (
                          <a href={row.dataDukung} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                            <FileText className="w-3.5 h-3.5" />
                            File
                          </a>
                        ) : (
                          <span className="text-slate-400 font-bold">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {row.dokumentasi ? (
                          <a href={row.dokumentasi} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                            <Image className="w-3.5 h-3.5" />
                            Foto
                          </a>
                        ) : (
                          <span className="text-slate-400 font-bold">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {row.isCustom ? (
                          <button
                            onClick={() => setCustomRows(prev => prev.filter(r => r.id !== row.id))}
                            className="text-rose-500 hover:text-rose-700 font-bold text-xs bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-md"
                          >
                            Hapus
                          </button>
                        ) : (
                          <span className="text-slate-300 text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-400">
                        <CheckCircle2 className="w-10 h-10 mb-3 text-slate-300" />
                        <p className="font-bold text-slate-600">Belum Ada Data</p>
                        <p className="text-xs mt-1">Belum ada laporan pegawai yang telah diverifikasi pada tanggal ini.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Custom Row Form */}
        <div className="mt-6 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm">
          <div className="bg-slate-50 p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h4 className="font-bold text-slate-800 text-sm">Laporan Harian Khusus (Tambahan)</h4>
              <p className="text-xs text-slate-500">Tambahkan capaian kinerja Anda sendiri ke dalam rekap ini.</p>
            </div>
            {!isAddingCustom && (
              <button
                onClick={() => setIsAddingCustom(true)}
                className="px-4 py-2 bg-orange-100 hover:bg-orange-200 text-orange-700 text-xs font-bold rounded-lg transition-colors border border-orange-200"
              >
                + Buat Laporan Harian Khusus
              </button>
            )}
          </div>
          
          {isAddingCustom && (
            <div className="p-4 space-y-4">
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">Judul Capaian</label>
                  <span className={`text-[10px] font-bold ${newCustomRow.judulCapaian.length >= 200 ? 'text-red-500' : 'text-slate-400'}`}>
                    {newCustomRow.judulCapaian.length}/200
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={200}
                  value={newCustomRow.judulCapaian}
                  onChange={e => setNewCustomRow(prev => ({...prev, judulCapaian: e.target.value}))}
                  placeholder="Contoh: Menyusun laporan evaluasi mingguan..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
                />
              </div>
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">Uraian Detail</label>
                  <span className={`text-[10px] font-bold ${newCustomRow.uraianDetail.length >= 1000 ? 'text-red-500' : 'text-slate-400'}`}>
                    {newCustomRow.uraianDetail.length}/1000
                  </span>
                </div>
                <textarea
                  value={newCustomRow.uraianDetail}
                  maxLength={1000}
                  onChange={e => setNewCustomRow(prev => ({...prev, uraianDetail: e.target.value}))}
                  placeholder="Jelaskan detail capaian kinerja Anda secara rinci..."
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Upload Dokumen (Opsional)</label>
                  <div className="relative">
                    <input
                      type="file"
                      onChange={handleCustomDocChange}
                      accept=".pdf,.doc,.docx"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm flex items-center justify-between text-slate-500 hover:bg-slate-100 transition-colors">
                      <span className="truncate mr-2">
                        {customDataDukungName || "Pilih dokumen..."}
                      </span>
                      <FileText className="w-4 h-4 shrink-0" />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Upload Dokumentasi Foto (Opsional)</label>
                  <div className="relative">
                    <input
                      type="file"
                      onChange={handleCustomPhotoChange}
                      accept="image/*"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm flex items-center justify-between text-slate-500 hover:bg-slate-100 transition-colors">
                      <span className="truncate mr-2">
                        {customDokumentasiName || "Pilih foto..."}
                      </span>
                      <Image className="w-4 h-4 shrink-0" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button
                  onClick={() => setIsAddingCustom(false)}
                  className="px-4 py-2 text-slate-500 hover:text-slate-700 text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  onClick={handleAddCustomRow}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  Tambahkan ke Rekap
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-slate-100">
          <button
            onClick={() => saveRekap("Draft")}
            disabled={isSubmitting || compiledRekapData.length === 0}
            className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            Simpan Sebagai Draf
          </button>
          <button
            onClick={() => saveRekap("Pending")}
            disabled={isSubmitting || compiledRekapData.length === 0}
            className="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl text-sm transition-colors flex items-center gap-2 shadow-md shadow-orange-500/20 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Kirim Laporan ke Sekretaris
          </button>
        </div>
      </div>
    </div>
  );
}
