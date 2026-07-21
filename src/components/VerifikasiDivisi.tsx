import React, { useState, useMemo } from "react";
import { LaporanHarian, UserProfile } from "../types";
import { CheckCircle, Clock, Check, X, FileText, Send, History, Image, Eye } from "lucide-react";
import { ExpandableText } from "./ExpandableText";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { Download } from "lucide-react";

export default function VerifikasiDivisi({
  currentUser,
  reports,
  onUpdateReport,
}: {
  currentUser: UserProfile;
  reports: LaporanHarian[];
  onUpdateReport: (reportId: string, status: string, rating: number, notes: string) => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<"Antrian" | "Riwayat">("Antrian");
  const [reviewRatings, setReviewRatings] = useState<Record<string, number>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({});
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const pendingRekap = useMemo(() => {
    return reports.filter(
      (r) => r.isRekap && r.status === "Pending" && !r._deleted
    );
  }, [reports]);

  const historyRekap = useMemo(() => {
    return reports.filter(
      (r) =>
        r.isRekap &&
        (r.status === "Disetujui" || r.status === "Direvisi") &&
        r.verifiedBy === currentUser.username &&
        !r._deleted
    ).sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());
  }, [reports, currentUser.username]);

  
  const handleDownloadExcel = (report: LaporanHarian) => {
    if (!report.rekapData || report.rekapData.length === 0) {
      alert("Tidak ada data rekap untuk diunduh.");
      return;
    }

    const wsData = [
      ["No", "Kepala Subbagian", "Judul Capaian", "Uraian Detail", "Data Dukung", "Dokumentasi"],
    ];

    report.rekapData.forEach((row, idx) => {
      wsData.push([
        (idx + 1).toString(),
        report.authorName,
        row.judulCapaian,
        row.uraianDetail,
        row.dataDukung || "-",
        row.dokumentasi || "-",
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    // Auto-size columns
    ws["!cols"] = [
      { wch: 5 },  // No
      { wch: 25 }, // Kepala Subbagian
      { wch: 30 }, // Judul
      { wch: 50 }, // Uraian
      { wch: 25 }, // Data Dukung
      { wch: 25 }, // Dokumentasi
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Laporan");
    
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const fileName = `Rekap_Laporan_${report.authorName.replace(/\s+/g, "_")}_${report.tanggal}.xlsx`;
    
    saveAs(new Blob([wbout], { type: "application/octet-stream" }), fileName);
  };

  const handleSubmit = async (reportId: string, status: string) => {
    const rating = reviewRatings[reportId] || 0;
    const notes = reviewNotes[reportId] || "";

    if (status === "Disetujui" && rating === 0) {
      alert("Silakan berikan penilaian (bintang) terlebih dahulu.");
      return;
    }

    setLoadingIds((prev) => ({ ...prev, [reportId]: true }));
    try {
      await onUpdateReport(reportId, status, rating, notes);
    } finally {
      setLoadingIds((prev) => ({ ...prev, [reportId]: false }));
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900">
            Verifikasi Divisi (Sekretaris)
          </h2>
          <p className="text-xs text-slate-500 font-sans">
            Menu penilaian dan pengarsipan rekap laporan dari Kepala Subbagian.
          </p>
        </div>
      </div>

      <div className="flex border-b border-slate-200 gap-4 mb-4">
        <button
          onClick={() => setActiveTab("Antrian")}
          className={`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === "Antrian"
              ? "border-orange-500 text-orange-600"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Antrean Penilaian ({pendingRekap.length})
        </button>
        <button
          onClick={() => setActiveTab("Riwayat")}
          className={`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === "Riwayat"
              ? "border-emerald-500 text-emerald-600"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Riwayat ({historyRekap.length})
        </button>
      </div>

      {activeTab === "Antrian" && (
        <div className="space-y-4">
          {pendingRekap.length === 0 ? (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-10 text-center">
              <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
              <h3 className="font-display font-bold text-slate-800 text-lg">
                Semua rekap laporan telah diverifikasi
              </h3>
              <p className="text-sm text-slate-500">
                Tidak ada rekap laporan Kepala Subbagian yang menunggu penilaian saat ini.
              </p>
            </div>
          ) : (
            pendingRekap.map((report) => (
              <div
                key={report.id}
                className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5"
              >
                <div className="space-y-6">
                  {/* Info Section */}
                  <div className="w-full space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded font-mono text-[10px] font-bold tracking-widest uppercase">
                        Pending
                      </span>
                      <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(report.tanggal).toLocaleDateString("id-ID", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="text-sm font-extrabold text-slate-900">
                        Judul Laporan: <span className="text-orange-600 font-bold">{report.judul}</span>
                      </div>
                      <div className="text-xs text-slate-500 font-semibold">
                        Tanggal Laporan: {new Date(report.tanggal).toLocaleDateString("id-ID", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </div>
                      <div className="text-xs text-slate-500 pt-1">
                        <span className="font-bold">Pengirim:</span> {report.authorName} ({report.authorDivisi})
                      </div>
                    </div>

                    {report.rekapData && report.rekapData.length > 0 && (
                      <div className="bg-white rounded-xl border border-slate-200 mt-2 overflow-hidden shadow-sm">
                        <div className="bg-slate-50/75 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-slate-500" />
                            Isi Laporan
                          </span>
                          <button
                            onClick={() => handleDownloadExcel(report)}
                            className="px-2.5 py-1 bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> Unduh XLSX
                          </button>
                        </div>
                        <div className="overflow-x-auto max-w-full">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-bold">
                                <th className="px-3 py-2 w-12 text-center border-r border-slate-200">No</th>
                                <th className="px-3 py-2 w-1/4 border-r border-slate-200">Judul</th>
                                <th className="px-3 py-2 w-1/2 border-r border-slate-200">Uraian</th>
                                <th className="px-3 py-2 w-24 text-center border-r border-slate-200">Dokumen</th>
                                <th className="px-3 py-2 text-center">Dokumentasi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {report.rekapData.map((row, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/40">
                                  <td className="px-3 py-2 text-center text-slate-500 border-r border-slate-200 font-mono">
                                    {idx + 1}
                                  </td>
                                  <td className="px-3 py-2 font-bold text-slate-800 border-r border-slate-200 break-words">
                                    {row.judulCapaian}
                                  </td>
                                  <td className="px-3 py-2 text-slate-600 border-r border-slate-200 align-top break-words">
                                    <ExpandableText text={row.uraianDetail} lines={3} />
                                  </td>
                                  <td className="px-3 py-2 text-center border-r border-slate-200">
                                    {row.dataDukung && row.dataDukung !== "-" ? (
                                      <a
                                        href={row.dataDukung}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 hover:text-blue-800 text-[10px] font-extrabold rounded-lg border border-blue-200 transition-colors"
                                      >
                                        <Download className="w-3 h-3 text-blue-600" />
                                        Unduh berkas
                                      </a>
                                    ) : (
                                      <span className="text-slate-400 font-medium">-</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {row.dokumentasi ? (
                                      <button
                                        onClick={() => setSelectedPhoto(row.dokumentasi)}
                                        className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 hover:text-emerald-800 text-[10px] font-extrabold rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                                      >
                                        <Eye className="w-3 h-3 text-emerald-600" />
                                        Lihat Foto
                                      </button>
                                    ) : (
                                      <span className="text-slate-400 font-medium">-</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Penilaian Sekretaris Form Section */}
                  <div className="w-full bg-orange-50/45 border border-orange-100 rounded-2xl p-5 shrink-0">
                    <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider font-mono border-b border-orange-100 pb-2 mb-4 flex items-center gap-1.5">
                      <Send className="w-3.5 h-3.5 text-orange-500" />
                      Penilaian Sekretaris
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                      {/* Kolom 1: Catatan */}
                      <div className="md:col-span-7 space-y-1.5">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                          Catatan
                        </span>
                        <textarea
                          placeholder="Masukkan catatan penilaian jika ada..."
                          value={reviewNotes[report.id] || ""}
                          onChange={(e) => setReviewNotes((prev) => ({ ...prev, [report.id]: e.target.value }))}
                          className="w-full text-xs px-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all placeholder:text-slate-400 resize-none h-[42px] leading-normal"
                        />
                      </div>

                      {/* Kolom 2: Bintang */}
                      <div className="md:col-span-2 space-y-1.5">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                          Bintang <span className="text-red-500">*</span>
                        </span>
                        <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-3 h-[42px]">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onClick={() => setReviewRatings((prev) => ({ ...prev, [report.id]: star }))}
                              className={`text-2xl transition-all hover:scale-125 active:scale-95 focus:outline-none cursor-pointer ${
                                (reviewRatings[report.id] || 0) >= star
                                  ? "text-yellow-400 drop-shadow-[0_1px_1px_rgba(0,0,0,0.05)]"
                                  : "text-slate-200 hover:text-yellow-200"
                              }`}
                            >
                              ★
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Kolom 3: Revisi */}
                      <div className="md:col-span-1">
                        <button
                          disabled={loadingIds[report.id]}
                          onClick={() => handleSubmit(report.id, "Direvisi")}
                          className="w-full h-[42px] px-1 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 disabled:opacity-50"
                          title="Revisi"
                        >
                          <X className="w-3.5 h-3.5 shrink-0" />
                          <span className="hidden xl:inline">Revisi</span>
                          <span className="inline xl:hidden">Rev</span>
                        </button>
                      </div>

                      {/* Kolom 4: Nilai & Arsipkan */}
                      <div className="md:col-span-2">
                        <button
                          disabled={loadingIds[report.id]}
                          onClick={() => handleSubmit(report.id, "Disetujui")}
                          className="w-full h-[42px] px-2 bg-orange-600 hover:bg-orange-700 text-white shadow hover:shadow-md hover:shadow-orange-900/20 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1 disabled:opacity-50 whitespace-nowrap"
                        >
                          {loadingIds[report.id] ? "Memproses..." : (
                            <>
                              <Check className="w-4 h-4 shrink-0" />
                              <span className="text-[11px]">Nilai & Arsipkan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "Riwayat" && (
        <div className="space-y-4">
          {historyRekap.length === 0 ? (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-10 text-center">
              <History className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="font-display font-bold text-slate-800 text-lg">
                Belum ada riwayat penilaian
              </h3>
              <p className="text-sm text-slate-500">
                Rekap laporan yang sudah Anda nilai akan muncul di sini.
              </p>
            </div>
          ) : (
            historyRekap.map((report) => (
              <div
                key={report.id}
                className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5"
              >
                <div className="space-y-6">
                  <div className="w-full space-y-4">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded font-mono text-[10px] font-bold tracking-widest uppercase ${
                        report.status === "Disetujui" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                      }`}>
                        {report.status}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(report.tanggal).toLocaleDateString("id-ID", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="text-sm font-extrabold text-slate-900">
                        Judul Laporan: <span className="text-emerald-600 font-bold">{report.judul}</span>
                      </div>
                      <div className="text-xs text-slate-500 font-semibold">
                        Tanggal Laporan: {new Date(report.tanggal).toLocaleDateString("id-ID", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </div>
                      <div className="text-xs text-slate-500 pt-1">
                        <span className="font-bold">Pengirim:</span> {report.authorName} ({report.authorDivisi})
                      </div>
                    </div>
                    
                    {report.rekapData && report.rekapData.length > 0 && (
                      <div className="bg-white rounded-xl border border-slate-200 mt-2 overflow-hidden shadow-sm">
                        <div className="bg-slate-50/75 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-slate-500" />
                            Isi Laporan
                          </span>
                          <button
                            onClick={() => handleDownloadExcel(report)}
                            className="px-2.5 py-1 bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> Unduh XLSX
                          </button>
                        </div>
                        <div className="overflow-x-auto max-w-full">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-bold">
                                <th className="px-3 py-2 w-12 text-center border-r border-slate-200">No</th>
                                <th className="px-3 py-2 w-1/4 border-r border-slate-200">Judul</th>
                                <th className="px-3 py-2 w-1/2 border-r border-slate-200">Uraian</th>
                                <th className="px-3 py-2 w-24 text-center border-r border-slate-200">Dokumen</th>
                                <th className="px-3 py-2 text-center">Dokumentasi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {report.rekapData.map((row, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/40">
                                  <td className="px-3 py-2 text-center text-slate-500 border-r border-slate-200 font-mono">
                                    {idx + 1}
                                  </td>
                                  <td className="px-3 py-2 font-bold text-slate-800 border-r border-slate-200 break-words">
                                    {row.judulCapaian}
                                  </td>
                                  <td className="px-3 py-2 text-slate-600 border-r border-slate-200 align-top break-words">
                                    <ExpandableText text={row.uraianDetail} lines={3} />
                                  </td>
                                  <td className="px-3 py-2 text-center border-r border-slate-200">
                                    {row.dataDukung && row.dataDukung !== "-" ? (
                                      <a
                                        href={row.dataDukung}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 hover:text-blue-800 text-[10px] font-extrabold rounded-lg border border-blue-200 transition-colors"
                                      >
                                        <Download className="w-3 h-3 text-blue-600" />
                                        Unduh berkas
                                      </a>
                                    ) : (
                                      <span className="text-slate-400 font-medium">-</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {row.dokumentasi ? (
                                      <button
                                        onClick={() => setSelectedPhoto(row.dokumentasi)}
                                        className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 hover:text-emerald-800 text-[10px] font-extrabold rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                                      >
                                        <Eye className="w-3 h-3 text-emerald-600" />
                                        Lihat Foto
                                      </button>
                                    ) : (
                                      <span className="text-slate-400 font-medium">-</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                  </div>
                  
                  {/* Penilaian Anda Section */}
                  <div className="w-full bg-slate-50/70 border border-slate-200 rounded-2xl p-4">
                    <h4 className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-2">
                      Penilaian Anda
                    </h4>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex text-lg text-yellow-400">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span key={star} className={star <= (report.rating || 0) ? "opacity-100" : "opacity-30 grayscale"}>★</span>
                        ))}
                      </div>
                      {report.catatanKoreksi && (
                        <div className="text-xs text-slate-600 italic bg-white px-3 py-1.5 rounded-lg border border-slate-100 flex-1">
                          Catatan: "{report.catatanKoreksi}"
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col transform transition-all animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <span className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Image className="w-4 h-4 text-emerald-500" />Pratinjau Foto Dokumentasi
              </span>
              <button
                onClick={() => setSelectedPhoto(null)}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {/* Image Container */}
            <div className="p-6 bg-slate-50 flex items-center justify-center min-h-[300px] max-h-[450px]">
              <img
                src={selectedPhoto}
                alt="Dokumentasi Capaian"
                className="max-h-[380px] max-w-full rounded-lg object-contain shadow-sm border border-slate-200 bg-white"
              />
            </div>
            
            {/* Footer with Tutup and Unduh */}
            <div className="px-5 py-3.5 bg-white border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setSelectedPhoto(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  const link = document.createElement("a");
                  link.href = selectedPhoto;
                  link.download = `dokumentasi_${new Date().getTime()}.png`;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                }}
                className="px-4 py-2 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Unduh Foto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
