
import React, { useState } from "react";
import { LaporanHarian } from "../types";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { Download } from "lucide-react";
import { FileText, Edit, Send, AlertCircle, CheckCircle, XCircle, Eye, Trash2 } from "lucide-react";

interface ReportManagementSectionProps {
  reports: LaporanHarian[];
  currentUser: any;
  setActiveTab: (tab: string) => void;
  setEditingReport: (report: LaporanHarian) => void;
  onUpdateStatus: (id: string, newStatus: LaporanHarian["status"]) => void;
  onDelete?: (id: string) => void;
}


export default function ReportManagementSection({ reports, currentUser, setActiveTab, setEditingReport, onUpdateStatus, onDelete }: ReportManagementSectionProps) {
  const [activeSubTab, setActiveSubTab] = useState<"draf" | "pending" | "revisi" | "rekap">("draf");

  const handleDownloadExcel = (report: LaporanHarian) => {
    if (!report.rekapData || report.rekapData.length === 0) {
      alert("Tidak ada data rekap untuk diunduh.");
      return;
    }

    const nameHeader = currentUser?.jabatan === "Sekretaris" ? "Kepala Subbagian" : "Nama Pegawai";
    const wsData = [
      ["No", nameHeader, "Judul Capaian", "Uraian Detail", "Data Dukung", "Dokumentasi"],
    ];

    report.rekapData.forEach((row: any, idx: number) => {
      wsData.push([
        (idx + 1).toString(),
        currentUser?.jabatan === "Sekretaris" ? report.authorName : row.namaPegawai,
        row.judulCapaian,
        row.uraianDetail,
        row.dataDukung || "-",
        row.dokumentasi || "-",
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    ws["!cols"] = [
      { wch: 5 },  { wch: 25 }, { wch: 30 }, { wch: 50 }, { wch: 25 }, { wch: 25 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Laporan");
    
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const fileName = `Laporan_Subbagian_${report.tanggal}.xlsx`;
    
    saveAs(new Blob([wbout], { type: "application/octet-stream" }), fileName);
  };

  const myReports = reports.filter((r) => r.userId === currentUser.id && !(r as any)._deleted);
  const drafts = myReports.filter(r => r.status === "Draft");
  const pending = myReports.filter(r => r.status === "Pending");
  const revised = myReports.filter(r => r.status === "Direvisi");
  const verified = myReports.filter(r => r.status === "Disetujui");

  const tabs = [
    { id: "draf", label: "Draf", reports: drafts },
    { id: "pending", label: "Menunggu Verifikasi", reports: pending },
    { id: "revisi", label: "Perlu Revisi", reports: revised },
    { id: "rekap", label: "Rekap Laporan", reports: verified },
  ];

  return (
    <div className="space-y-4">
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar pb-1">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${activeSubTab === tab.id ? "border-b-2 border-orange-600 text-orange-600" : "text-slate-500"}`}
          >
            {tab.label} ({tab.reports.length})
          </button>
        ))}
      </div>
      
      <div className="space-y-3 font-sans text-xs">
        {tabs.find(t => t.id === activeSubTab)?.reports.map(rep => (
          <div key={rep.id} className="p-4 bg-white border border-slate-200 rounded-lg flex justify-between items-start">
            <div className="space-y-1">
              <h4 className="font-bold">{rep.judul}</h4>
              
              {rep.isRekap && rep.rekapData && (
                <button
                  onClick={() => handleDownloadExcel(rep)}
                  className="mt-2 px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer w-fit"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh XLSX
                </button>
              )}

              {rep.isRekap && rep.rekapData ? (
                <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden bg-white max-w-full overflow-x-auto">
                  <table className="w-full text-left text-[10px] min-w-[500px]">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-2 py-1.5 font-bold text-slate-700 w-8 text-center">No</th>
                        <th className="px-2 py-1.5 font-bold text-slate-700 w-24">
                          {currentUser?.jabatan === "Sekretaris" ? "Kepala Subbagian" : "Nama Pegawai"}
                        </th>
                        <th className="px-2 py-1.5 font-bold text-slate-700 w-32">Judul Capaian</th>
                        <th className="px-2 py-1.5 font-bold text-slate-700">Uraian Detail</th>
                        <th className="px-2 py-1.5 font-bold text-slate-700 w-16 text-center">Data</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rep.rekapData.slice(0, 3).map((row: any, idx: number) => (
                        <tr key={idx}>
                          <td className="px-2 py-1.5 text-center text-slate-500">{row.no}</td>
                          <td className="px-2 py-1.5 font-bold text-slate-800 truncate">{currentUser?.jabatan === "Sekretaris" ? rep.authorName : row.namaPegawai}</td>
                          <td className="px-2 py-1.5 text-slate-700 truncate">{row.judulCapaian}</td>
                          <td className="px-2 py-1.5 text-slate-600 truncate max-w-[150px]">{row.uraianDetail}</td>
                          <td className="px-2 py-1.5 text-center">
                            {(row.dataDukung && row.dataDukung !== "-") || row.dokumentasi ? "Ada" : "-"}
                          </td>
                        </tr>
                      ))}
                      {rep.rekapData.length > 3 && (
                        <tr>
                          <td colSpan={5} className="px-2 py-1.5 text-center text-slate-400 italic bg-slate-50">
                            ... {rep.rekapData.length - 3} laporan lainnya
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-500">{rep.uraian}</p>
              )}
              <div className="flex gap-2">
                {rep.dokumenData && rep.dokumenData !== "[See GCS Backup for File]" && (
                    <a href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=dokumenData&nama=${encodeURIComponent(rep.judul + " " + rep.tanggal)}`} target="_blank" rel="noopener noreferrer" className="text-[10px] bg-slate-100 px-2 py-1 rounded text-slate-600 hover:bg-slate-200">
                        📄 Unduh Dokumen
                    </a>
                )}
                {rep.fotoData && rep.fotoData !== "[See GCS Backup for File]" && (
                    <a href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=fotoData&nama=${encodeURIComponent(rep.judul + " " + rep.tanggal)}`} target="_blank" rel="noopener noreferrer" className="text-[10px] bg-slate-100 px-2 py-1 rounded text-slate-600 hover:bg-slate-200">
                        📷 Unduh Foto
                    </a>
                )}
              </div>
              <p className="text-[10px] text-slate-400 font-mono">📅 {new Date(rep.tanggal).toLocaleDateString()}</p>
            </div>
            <div className="flex gap-2">
                {(activeSubTab === "draf" || activeSubTab === "revisi") && (
                    <>
                        <button onClick={() => { setEditingReport(rep); }} className="text-orange-600" title="Edit Laporan">
                            <Edit className="w-4 h-4" />
                        </button>
                        <button onClick={() => { onUpdateStatus(rep.id, "Pending"); }} className="text-green-600" title={currentUser.jabatan === "Kepala Subbagian" ? "Kirim ke Sekretaris" : "Kirim Laporan"}>
                            <Send className="w-4 h-4" />
                        </button>
                        {activeSubTab === "draf" && onDelete && (
                            <button onClick={() => onDelete(rep.id)} className="text-red-500 hover:text-red-600" title="Hapus Draf">
                                <Trash2 className="w-4 h-4" />
                            </button>
                        )}
                    </>
                )}
                {activeSubTab === "pending" && (
                    <>
                    <button
                        onClick={() => {
                            if (window.confirm("Apakah Anda yakin ingin membatalkan pengiriman laporan ini? Laporan akan kembali menjadi draf.")) {
                                onUpdateStatus(rep.id, "Draft");
                            }
                        }}
                        className="text-red-500 hover:text-red-600 flex items-center gap-1"
                        title="Batalkan Pengiriman Laporan"
                    >
                        <XCircle className="w-4 h-4" />
                        <span className="text-[10px] font-semibold">Batal Kirim</span>
                    </button>
                    </>
                )}
                {activeSubTab === "pending" && (
                    <button onClick={() => { setEditingReport(rep); }} className="text-blue-500 hover:text-blue-600 flex items-center gap-1" title="Lihat Laporan">
                        <Eye className="w-4 h-4" />
                        <span className="text-[10px] font-semibold">Lihat Laporan</span>
                    </button>
                )}
            </div>
          </div>
        ))}
        {tabs.find(t => t.id === activeSubTab)?.reports.length === 0 && (
            <p className="text-center py-6 text-slate-400">Tidak ada laporan dalam kategori ini.</p>
        )}
      </div>
    </div>
  );
}
