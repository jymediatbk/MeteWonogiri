import React, { useState, useMemo } from "react";
import { ExpandableText } from "./ExpandableText";
import AttachedDocuments from "./AttachedDocuments";
import { UserProfile, LaporanHarian } from "../types";
import { Download, CalendarDays, Filter, FileSpreadsheet } from "lucide-react";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";

interface RekapProps {
  currentUser: UserProfile;
  reports: LaporanHarian[];
  title?: string;
  description?: string;
}

export default function RekapLaporanMingguanBulanan({ currentUser, reports, title, description }: RekapProps) {
  const [rekapType, setRekapType] = useState<"Mingguan" | "Bulanan">("Mingguan");
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() => {
    const d = new Date();
    const day = d.getDay() || 7; 
    d.setDate(d.getDate() - day + 1); // Get Monday
    return d.toISOString().split('T')[0];
  });

  const getWeekRange = (startDateStr: string) => {
    const start = new Date(startDateStr);
    const end = new Date(start);
    end.setDate(start.getDate() + 6); // Sunday
    return { start, end };
  };

  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      if (r._deleted || r.status !== "Disetujui") return false;
      
      // Kasubbag only sees their own division. Sekretaris sees all.
      if (currentUser.jabatan === "Kepala Subbagian") {
        if (r.authorDivisi !== currentUser.divisi) return false;
      }
      
      const rDate = new Date(r.tanggal);
      
      if (rekapType === "Mingguan") {
        const { start, end } = getWeekRange(selectedWeekStart);
        return rDate >= start && rDate <= end;
      } else {
        const rMonth = `${rDate.getFullYear()}-${String(rDate.getMonth() + 1).padStart(2, '0')}`;
        return rMonth === selectedMonth;
      }
    }).sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());
  }, [reports, rekapType, selectedWeekStart, selectedMonth, currentUser]);

  const compiledData = useMemo(() => {
    const result: any[] = [];
    let no = 1;
    filteredReports.forEach(r => {
      if (r.isRekap && r.rekapData) {
        r.rekapData.forEach(rekapRow => {
          result.push({
            no: no++,
            reportId: r.id,
            tanggal: r.tanggal,
            namaPegawai: currentUser?.jabatan === "Sekretaris" ? r.authorName : rekapRow.namaPegawai,
            judulCapaian: rekapRow.judulCapaian,
            uraianDetail: rekapRow.uraianDetail,
            dataDukung: rekapRow.dataDukung,
            dokumentasi: rekapRow.dokumentasi,
          });
        });
      } else {
        result.push({
          no: no++,
          reportId: r.id,
          tanggal: r.tanggal,
          namaPegawai: r.authorName,
          judulCapaian: r.judul,
          uraianDetail: r.uraian,
          dataDukung: r.dokumenData || "-",
          dokumentasi: r.fotoData || null,
        });
      }
    });
    return result;
  }, [filteredReports]);

  const handleDownloadCSV = () => {
    if (compiledData.length === 0) return;
    const nameHeader = currentUser?.jabatan === "Sekretaris" ? "Kepala Subbagian" : "Nama Pegawai";
    const headers = ["No", "Tanggal", nameHeader, "Judul Capaian", "Uraian Detail", "Data Dukung", "Dokumentasi"];
    const rows = compiledData.map(r => [
      r.no,
      r.tanggal,
      r.namaPegawai,
      `"${r.judulCapaian.replace(/"/g, '""')}"`,
      `"${r.uraianDetail.replace(/"/g, '""')}"`,
      r.dataDukung === "-" ? "Tidak Ada" : "Ada File",
      r.dokumentasi ? "Ada Foto" : "Tidak Ada"
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Rekap_${rekapType}_${rekapType === "Mingguan" ? selectedWeekStart : selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDownloadXLSX = () => {
    if (compiledData.length === 0) return;
    const headers = ["No", "Tanggal", "Nama Pegawai", "Judul Capaian", "Uraian Detail", "Lampiran Dokumen", "Lampiran Foto"];
    const rows = compiledData.map(r => {
      const cleanUraian = r.uraianDetail ? r.uraianDetail.replace(/<[^>]*>/g, '') : "";
      return [
        r.no,
        new Date(r.tanggal).toLocaleDateString("id-ID"),
        r.namaPegawai,
        r.judulCapaian,
        cleanUraian,
        r.dataDukung === "-" ? "Tidak Ada" : "Ada File",
        r.dokumentasi ? "Ada Foto" : "Tidak Ada"
      ];
    });

    const wsData = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws["!cols"] = [
      { wch: 6 },   // No
      { wch: 12 },  // Tanggal
      { wch: 25 },  // Nama Pegawai
      { wch: 35 },  // Judul Capaian
      { wch: 60 },  // Uraian Detail
      { wch: 18 },  // Lampiran Dokumen
      { wch: 18 }   // Lampiran Foto
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Kinerja");
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    
    saveAs(
      new Blob([wbout], { type: "application/octet-stream" }),
      `Rekap_${rekapType}_${rekapType === "Mingguan" ? selectedWeekStart : selectedMonth}.xlsx`
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800">{title || `Rekap Kinerja ${rekapType}`}</h2>
          <p className="text-sm text-slate-500">
            {description || (currentUser.jabatan === "Kepala Subbagian" 
              ? `Rekapitulasi capaian kinerja pegawai Subbagian ${currentUser.divisi}.` 
              : "Rekapitulasi capaian kinerja seluruh pegawai.")}
          </p>
        </div>
        <button 
          onClick={handleDownloadCSV}
          disabled={compiledData.length === 0}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Unduh CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-6 bg-slate-50 p-4 rounded-2xl border border-slate-100">
        <div className="flex-1">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Jenis Rekap</label>
          <div className="flex bg-white rounded-xl border border-slate-200 overflow-hidden">
            <button 
              onClick={() => setRekapType("Mingguan")}
              className={`flex-1 py-2 text-xs font-bold transition-colors ${rekapType === "Mingguan" ? "bg-orange-100 text-orange-700" : "text-slate-600 hover:bg-slate-50"}`}
            >
              Mingguan
            </button>
            <div className="w-px bg-slate-200"></div>
            <button 
              onClick={() => setRekapType("Bulanan")}
              className={`flex-1 py-2 text-xs font-bold transition-colors ${rekapType === "Bulanan" ? "bg-orange-100 text-orange-700" : "text-slate-600 hover:bg-slate-50"}`}
            >
              Bulanan
            </button>
          </div>
        </div>
        <div className="flex-1">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Pilih Periode Waktu</label>
          <div className="relative">
            <CalendarDays className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            {rekapType === "Mingguan" ? (
              <input 
                type="date"
                value={selectedWeekStart}
                onChange={(e) => setSelectedWeekStart(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                title="Pilih tanggal mulai (Senin)"
              />
            ) : (
              <input 
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            )}
          </div>
          {rekapType === "Mingguan" && (
            <p className="text-[10px] text-slate-500 mt-1.5">
              Menampilkan 7 hari sejak tanggal terpilih.
            </p>
          )}
        </div>
      </div>

      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[800px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold text-slate-700 w-12 text-center">No</th>
                <th className="px-4 py-3 font-bold text-slate-700 w-32">Tanggal</th>
                <th className="px-4 py-3 font-bold text-slate-700 w-48">
                  {currentUser?.jabatan === "Sekretaris" ? "Kepala Subbagian" : "Nama Pegawai"}
                </th>
                <th className="px-4 py-3 font-bold text-slate-700 w-64">Judul Capaian</th>
                <th className="px-4 py-3 font-bold text-slate-700">Uraian Detail</th>
                <th className="px-4 py-3 font-bold text-slate-700 w-24 text-center">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {compiledData.length > 0 ? (
                compiledData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-center text-slate-500 font-medium">{row.no}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{new Date(row.tanggal).toLocaleDateString('id-ID')}</td>
                    <td className="px-4 py-3 font-bold text-slate-800">{row.namaPegawai}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{row.judulCapaian}</td>
                    <td className="px-4 py-3 align-top">
                      <ExpandableText text={row.uraianDetail} />
                      <AttachedDocuments reportId={row.reportId} />
                    </td>
                    <td className="px-4 py-3 text-center text-xs">
                       <div className="flex flex-col gap-1 items-center">
                         {row.dataDukung && row.dataDukung !== "-" && <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded font-bold">Doc</span>}
                         {row.dokumentasi && <span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded font-bold">Foto</span>}
                         {(!row.dataDukung || row.dataDukung === "-") && !row.dokumentasi && <span className="text-slate-400 font-bold">-</span>}
                       </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Tidak ada data rekap pada periode ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer: Buat & Unduh Rekap Laporan */}
        <div className="p-4 border-t border-slate-150 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-center gap-3">
          <span className="text-[11px] text-slate-500 font-sans">
            Anda dapat mengunduh rekapitulasi data kinerja di atas ke dalam format Excel (.xlsx).
          </span>
          <button
            type="button"
            onClick={handleDownloadXLSX}
            disabled={compiledData.length === 0}
            className="inline-flex items-center gap-2 px-4.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm hover:shadow hover:scale-[1.01]"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
            <span>Buat & Unduh Rekap Laporan</span>
          </button>
        </div>
      </div>
    </div>
  );
}
